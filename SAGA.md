# Saga Pattern Implementation

## Overview

Order service acts as the saga orchestrator, coordinating payment validation and inventory checks in a distributed transaction pattern.

## Flow

1. **Order Created** (PENDING status)
   - Order service creates order in DynamoDB
   - Publishes `OrderCreated` event to EventBridge
   - Starts saga orchestration asynchronously

2. **Saga Orchestration** (order-saga.service.ts)
   - Step 1: Check user exists
   - Step 2: Check inventory (product-service validates stock availability)
   - Step 3: Validate payment (payment-service validates payment method)
   - If any step fails → Order status = FAILED, saga terminates
   - If all succeed → Order status = CONFIRMED

3. **Success Path**
   - Publishes `OrderConfirmed` event with user email/name
   - Notification service (future) can consume this event

## Services

### Order Service (Port 3000)
- Saga orchestrator
- Manages order state machine (PENDING → CONFIRMED/FAILED)
- Calls product-service and payment-service HTTP APIs

### Product Service (Port 3001)
- Inventory check via `GET /api/products/:id`
- Returns product with stock count

### Payment Service (Port 3002)  
- Payment validation via `POST /api/payments/validate`
- Stub implementation (returns valid if amount > 0)
- Replace with Stripe/payment gateway in production

## Tables

- **orders**: orderId (PK), customerId, items, totalAmount, status, timestamps
- **users**: userId (PK), fullName, email
- **products**: productId (PK), name, price, stock, etc.
- **idempotency**: idempotencyKey (PK), orderId, TTL

## Setup

```bash
# Start LocalStack
docker-compose up -d

# Initialize tables
docker exec -it localstack bash /scripts/init-localstack.sh

# Seed data (products + users)
npm run seed:products

# Start services
npm run serve:order-service    # port 3000
npm run serve:product-service  # port 3001
npm run serve:payment-service  # port 3002
```

## Testing Saga

```bash
# Create order for user-1 (from seed data)
curl -X POST http://localhost:3000/api/orders \\
  -H "Content-Type: application/json" \\
  -d '{
    "customerId": "user-1",
    "items": [{"productId": "prod-xxx", "quantity": 2}]
  }'

# Check order status
curl http://localhost:3000/api/orders/{orderId}

# Status will be:
# - PENDING (initial)
# - CONFIRMED (saga succeeded)
# - FAILED (inventory/payment check failed)
```

## Future: Compensating Transactions

When order fails after inventory reservation:
- Release inventory (call product-service to increment stock)
- Refund payment (call payment-service rollback)

ponytail: Add compensation when inventory reservation is implemented
