# E-Commerce Microservices

Event-driven e-commerce system built as an Nx monorepo. Services talk over **AWS EventBridge + SQS** using a saga pattern, and run entirely locally against **LocalStack**.

```
                    ┌──────────────────┐
                    │  EventBridge bus │  ecommerce-events
                    └────────┬─────────┘
        OrderCreated ────────┴──────── fan-out ────────┐
             │                                          │
             ▼                                          ▼
      payment-queue                             inventory-queue
             │                                          │
    payment-service                            product-service
             │ PaymentProcessed                         │ InventoryReserved
             ▼                                          ▼
    order-saga-payment ───► order-service ◄─── order-saga-inventory
                            (saga convergence)
                                  │ OrderConfirmed
                                  ▼
                          notification-queue ──► notification-service
```

`shipment-service` is REST-driven (no inbound queue) but publishes shipment / delivery events back onto the bus.

---

## Prerequisites

- Docker (for LocalStack)
- Node 20+ and `npm` (the workspace is npm-locked — `package-lock.json`)

## Quick Start

```sh
# 0. Install deps
npm install

# 1. Start LocalStack — waits until healthy, by which point the init script has
#    created the DynamoDB tables, S3 bucket, EventBridge bus, queues and rules
docker compose up -d --wait

# 2. Seed the product catalog and the two demo users
npm run seed:products

# 3. Start all 5 backend services
npm run serve:backend

# 4. (optional) Start the React storefront on http://localhost:4200
npm run serve:shop-ui
```

Startup takes ~30s (webpack builds all five services). You're ready when you see
`Nest application successfully started` five times plus the SQS pollers:

```
payment-service:      [SqsConsumerService] Starting SQS polling for payment-queue
product-service:      [InventorySqsConsumerService] Starting SQS polling for inventory-queue
notification-service: [NotificationSqsConsumerService] Starting SQS polling for notification-queue
order-service:        [OrderSagaEventListenerService] Starting saga event listeners
order-service:        [DeliveryStatusListenerService] Starting delivery status listener
```

To stop everything: `Ctrl+C` on the Nx process, then `docker compose down`.

> Only the first service to boot gets the Node inspector on 9229; the other four log
> `Starting inspector on localhost:9229 failed: address already in use`. Harmless.

> **Resetting state:** LocalStack persists to `./localstack-data`. The seed is *not*
> idempotent — it mints fresh product ids on every run, so re-seeding a live catalog
> duplicates it. For a clean slate:
> `docker compose down && rm -rf localstack-data && docker compose up -d --wait && npm run seed:products`

### Running one service at a time

```sh
npm run serve:product-service       # or order/payment/shipment/notification
```

---

## Services

Every service mounts its routes under a global **`/api` prefix**.

| Service | Port | Base URL | Swagger | Inbound queues |
|---|---|---|---|---|
| product-service | 3000 | `http://localhost:3000/api` | [`/api`](http://localhost:3000/api) | `inventory-queue` |
| order-service | 3001 | `http://localhost:3001/api` | [`/api`](http://localhost:3001/api) | `order-saga-payment`, `order-saga-inventory`, `delivery-status-queue` |
| payment-service | 3002 | `http://localhost:3002/api` | — | `payment-queue` |
| notification-service | 3003 | `http://localhost:3003/api` | — | `notification-queue` |
| shipment-service | 3004 | `http://localhost:3004/api` | — | none (REST-driven) |
| shop-ui | 4200 | `http://localhost:4200` | — | — |

For product-service and order-service, Swagger UI is served at the prefix root (`/api`) — the same path the REST routes hang off.

## API Reference

All paths include the `/api` prefix.

**product-service** — `:3000`
| Method | Path |
|---|---|
| `GET` | `/api/products` |
| `GET` | `/api/products/:productId` |

**order-service** — `:3001`
| Method | Path | Notes |
|---|---|---|
| `POST` | `/api/orders` | Optional `idempotency-key` header |
| `GET` | `/api/orders/:orderId` | |

**payment-service** — `:3002`
| Method | Path |
|---|---|
| `POST` | `/api/payments/validate` |
| `POST` | `/api/payments/refund` |

**shipment-service** — `:3004`
| Method | Path | Body |
|---|---|---|
| `PUT` | `/api/shipments/:orderId` | `trackingNumber`, `status`, `provider`, `description?` |

`status` is one of `pending`, `picked_up`, `in_transit`, `out_for_delivery`, `delivered`, `failed`, `returned`.

**notification-service** — `:3003` has no public routes; it only consumes `notification-queue`.

---

## Walk the happy path

> **`customerId` must be a seeded user** — `user-1` or `user-2`. The saga looks the
> customer up to build the confirmation email; an unknown id makes the order `FAILED`
> *after* payment and inventory have both already succeeded.

```sh
# 1. Grab a product id from the seeded catalog (note: response is { "products": [...] })
PRODUCT_ID=$(curl -s http://localhost:3000/api/products | jq -r '.products[0].productId')

# 2. Create an order (fires OrderCreated → payment + inventory in parallel)
ORDER_ID=$(curl -s -X POST http://localhost:3001/api/orders \
  -H "Content-Type: application/json" \
  -H "idempotency-key: demo-$(date +%s)" \
  -d "{
    \"customerId\": \"user-1\",
    \"items\": [{ \"productId\": \"$PRODUCT_ID\", \"quantity\": 2, \"priceAtOrder\": 24900 }],
    \"shippingAddress\": {
      \"street\": \"123 Main St\", \"city\": \"San Francisco\",
      \"state\": \"CA\", \"zipCode\": \"94102\", \"country\": \"USA\"
    },
    \"paymentMethod\": { \"type\": \"credit_card\", \"last4\": \"4242\" }
  }" | jq -r '.orderId')

# 3. Poll until the saga converges. PENDING → CONFIRMED in ~2-4s
#    (the mock payment provider sleeps ~2s; inventory returns immediately)
curl -s http://localhost:3001/api/orders/$ORDER_ID | jq '.status'

# 4. Push delivery updates (publishes DeliveryStatusUpdated back to order-service)
curl -X PUT http://localhost:3004/api/shipments/$ORDER_ID \
  -H "Content-Type: application/json" \
  -d '{ "trackingNumber": "TRK-123", "status": "in_transit", "provider": "ups" }'

# 5. The order now carries the shipment state alongside its own status
curl -s http://localhost:3001/api/orders/$ORDER_ID | jq '{status, shipmentStatus, trackingNumber}'
```

Replaying step 2 with the **same** `idempotency-key` returns the original order
instead of creating a second one.

### What you should see in the logs

```
payment-service:      Processing payment for order 8b870ccd…
product-service:      Reserving inventory for order 8b870ccd…
product-service:      ✅ Inventory reserved for order 8b870ccd…
order-service:        Inventory event for order 8b870ccd…: success
payment-service:      ✅ Payment processed for order 8b870ccd…
order-service:        Payment event for order 8b870ccd…: success
order-service:        ✅ Both payment and inventory succeeded — confirming order
order-service:        📧 OrderConfirmed event published for 8b870ccd…
notification-service: 📧 Sending notification for order 8b870ccd…
notification-service:    To: john@example.com (John Doe)
```

The order stays `PENDING` until **both** legs report back; either failure triggers the
compensating events (`PaymentRefundRequested` / `InventoryReleaseRequested`).

## Known limitations

- **Inventory is a stub.** `product-service` records a row in `inventory-transactions`
  and reports success, but never reads or decrements `stock` — the catalog numbers
  never move. See the `ponytail:` note in `inventory-sqs-consumer.service.ts`.
- **Saga state is in-memory.** Restarting `order-service` mid-saga loses the pending
  payment/inventory state for in-flight orders.
- **No compensation on the user-lookup failure path.** If the customer id is unknown,
  the order is marked `FAILED` but the already-captured payment is not refunded.
- **shop-ui does not render the catalog.** It assigns the whole `{products: […]}`
  envelope to its array state, and reads `p.id` / raw cents where the API returns
  `productId` and integer minor units.


---

## Configuration

Services default to LocalStack, so no `.env` is needed locally. Overridable via env vars:

| Variable | Default |
|---|---|
| `PORT` | per-service (3000–3004) |
| `AWS_ENDPOINT_URL` | `http://localhost:4566` |
| `AWS_REGION` | `us-east-1` |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | `test` / `test` |
| `EVENT_BUS_NAME` | `ecommerce-events` |
| `*_QUEUE_URL` | `http://localhost:4566/000000000000/<queue-name>` |

## Inspecting LocalStack

Run inside the container (`docker compose exec localstack <cmd>`) or with `awslocal` installed locally:

```sh
awslocal sqs list-queues
awslocal sqs get-queue-attributes --queue-url <url> --attribute-names All
awslocal events list-rules --event-bus-name ecommerce-events
awslocal dynamodb list-tables
awslocal dynamodb scan --table-name orders
```

Tables: `products`, `orders`, `idempotency`, `users`, `payment-transactions`, `inventory-transactions`. Queues: `payment-queue`, `inventory-queue`, `notification-queue`, `order-saga-payment`, `order-saga-inventory`, `delivery-status-queue`.

## Nx

```sh
npm exec nx graph                     # dependency graph
npm exec nx show project order-service
npm exec nx test order-service
npm exec nx build order-service
npm exec nx run-many -t test
```

## Further reading

- [ARCHITECTURE.md](ARCHITECTURE.md) — service boundaries and data ownership
- [SAGA.md](SAGA.md) — saga states and compensation
- [EVENT_DRIVEN_SETUP.md](EVENT_DRIVEN_SETUP.md) — EventBridge rules and queue wiring
- [DECISIONS.md](DECISIONS.md) — ADRs
