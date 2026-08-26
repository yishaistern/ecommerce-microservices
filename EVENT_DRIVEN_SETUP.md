# Event-Driven Architecture: Full Order Flow with Payment + Inventory

## Architecture Flow

```
1. Order Created
   Order Service → publishes OrderCreated → EventBridge

2. Parallel Processing (EventBridge fans out)
   EventBridge → payment-queue → Payment Service (processes, publishes PaymentProcessed)
   EventBridge → inventory-queue → Product Service (reserves, publishes InventoryReserved)

3. Saga Coordination
   EventBridge → order-saga-payment queue → Order Saga Listener
   EventBridge → order-saga-inventory queue → Order Saga Listener
   
   Order Saga Listener tracks BOTH events:
   ✅ Both success → publishes OrderConfirmed
   ❌ Either fails → marks order FAILED

4. Notification
   EventBridge → notification-queue → Notification Service
   📧 Sends email "Order Approved!"
```

## Services

### 1. Order Service (port 3001)
- **OrdersService**: Creates order, publishes `OrderCreated`
- **OrderSagaEventListenerService**: Listens for `PaymentProcessed` + `InventoryReserved`, publishes `OrderConfirmed` when both succeed

### 2. Payment Service (port 3002)
- **SqsConsumerService**: Polls `payment-queue`, processes payment, publishes `PaymentProcessed`

### 3. Product Service (port 3000)
- **InventorySqsConsumerService**: Polls `inventory-queue`, reserves inventory, publishes `InventoryReserved`

### 4. Notification Service (port 3003)
- **NotificationSqsConsumerService**: Polls `notification-queue`, sends email notification

## Shared DTOs (`libs/shared`)
- `OrderCreatedEvent`
- `PaymentProcessedEvent`
- `InventoryReservedEvent`
- `OrderConfirmedEvent`

## EventBridge Rules

| Rule Name | Event Pattern | Target Queue |
|-----------|--------------|-------------|
| order-created-to-payment | OrderCreated from order-service | payment-queue |
| order-created-to-inventory | OrderCreated from order-service | inventory-queue |
| payment-processed-to-saga | PaymentProcessed from payment-service | order-saga-payment |
| inventory-reserved-to-saga | InventoryReserved from product-service | order-saga-inventory |
| order-confirmed-to-notification | OrderConfirmed from order-service | notification-queue |

## Running Locally

```bash
# Start LocalStack
docker-compose up -d

# Initialize AWS resources (EventBridge, SQS, rules)
docker exec -it $(docker ps -q -f name=localstack) sh /scripts/init-localstack.sh

# Terminal 1: Product Service (port 3000)
npm run serve product-service

# Terminal 2: Order Service (port 3001)
npm run serve order-service

# Terminal 3: Payment Service (port 3002)
npm run serve payment-service

# Terminal 4: Notification Service (port 3003)
npm run serve notification-service
```

## Testing the Full Flow

```bash
# Create an order
curl -X POST http://localhost:3001/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "cust-123",
    "items": [
      {"productId": "prod-1", "quantity": 2}
    ]
  }'
```

### Expected Logs

**Product Service:**
```
Reserving inventory for order <orderId>
✅ Inventory reserved for order <orderId>
```

**Payment Service:**
```
Processing payment for order <orderId>
✅ Payment processed for order <orderId>
```

**Order Service (Saga):**
```
Payment event for order <orderId>: success
Inventory event for order <orderId>: success
✅ Both payment and inventory succeeded - confirming order
📧 OrderConfirmed event published
```

**Notification Service:**
```
📧 Sending notification for order <orderId>
   To: user@example.com (John Doe)
   Subject: Order <orderId> - Approved!
✅ Notification sent
```

## Key Points

- **Event-driven**: No synchronous HTTP calls between services
- **Saga pattern**: Order service coordinates via events
- **Fan-out**: One `OrderCreated` triggers both payment AND inventory
- **Convergence**: Saga waits for BOTH before confirming
- **Notification**: Triggered only after confirmation
