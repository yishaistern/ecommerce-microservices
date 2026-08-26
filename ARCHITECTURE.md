## 🎯 Complete Event-Driven Order Flow

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         1. ORDER CREATION                                    │
│  POST /api/orders                                                           │
│      ↓                                                                      │
│  Order Service → publishes OrderCreated → EventBridge                       │
└─────────────────────────────────────────────────────────────────────────────┘
                                   │
                    ┌──────────────┴──────────────┐
                    │                             │
                    ↓                             ↓
┌──────────────────────────────┐   ┌──────────────────────────────┐
│  2a. PAYMENT PROCESSING      │   │  2b. INVENTORY CHECK         │
│  payment-queue               │   │  inventory-queue             │
│      ↓                       │   │      ↓                       │
│  Payment Service             │   │  Product Service             │
│  - Process payment           │   │  - Reserve inventory         │
│  - Publish PaymentProcessed  │   │  - Publish InventoryReserved │
└──────────────────────────────┘   └──────────────────────────────┘
                    │                             │
                    └──────────────┬──────────────┘
                                   ↓
              ┌───────────────────────────────────────────┐
              │  3. SAGA COORDINATION (Order Service)     │
              │  OrderSagaEventListenerService            │
              │  - Polls order-saga-payment queue         │
              │  - Polls order-saga-inventory queue       │
              │  - Tracks state: {payment: ?, inventory: ?}│
              │                                           │
              │  ✅ Both success → Publish OrderConfirmed │
              │  ❌ Either fails → Mark order FAILED      │
              └───────────────────────────────────────────┘
                                   │
                                   ↓
              ┌───────────────────────────────────────────┐
              │  4. NOTIFICATION & SHIPMENT               │
              │                                           │
              │  notification-queue    shipment-queue    │
              │      ↓                      ↓             │
              │  Notification Service   Shipment Service │
              │  📧 Email              🚚 Create shipment │
              │                           Call vendor API │
              │                           Publish tracking│
              └───────────────────────────────────────────┘
```

### Event Flow Timeline

```
T0:  Order created → OrderCreated event published
T1:  Payment Service starts processing (from payment-queue)
T1:  Product Service starts checking inventory (from inventory-queue)
T2:  Payment Service → PaymentProcessed event
T2:  Product Service → InventoryReserved event
T3:  Saga receives both events
T4:  Saga publishes OrderConfirmed
T5:  Notification Service sends email
```

### Services & Ports

| Service | Port | Responsibility |
|---------|------|---------------|
| Order Service | 3001 | Create orders, coordinate saga |
| Payment Service | 3002 | Process payments |
| Product Service | 3000 | Reserve inventory |
| Notification Service | 3003 | Send email notifications |
| Shipment Service | 3004 | Create shipments, track delivery |

### SQS Queues

| Queue | Consumer | Publisher |
|-------|----------|-----------|
| payment-queue | Payment Service | EventBridge (OrderCreated) |
| inventory-queue | Product Service | EventBridge (OrderCreated) |
| order-saga-payment | Order Saga Listener | EventBridge (PaymentProcessed) |
| order-saga-inventory | Order Saga Listener | EventBridge (InventoryReserved) |
| notification-queue | Notification Service | EventBridge (OrderConfirmed) |
| shipment-queue | Shipment Service | EventBridge (OrderConfirmed) |

### Key Features

✅ **Event-Driven**: No synchronous HTTP between services  
✅ **Parallel Processing**: Payment + Inventory happen simultaneously  
✅ **Saga Pattern**: Order service coordinates via event listeners  
✅ **Fan-out/Fan-in**: One OrderCreated → multiple consumers → converge at saga  
✅ **Idempotency**: Built into order creation  
✅ **Shared DTOs**: Type-safe events via `@ecommerce/shared`  

### What Makes This Interview-Ready

1. **AWS Primitives**: EventBridge + SQS (standard enterprise pattern)
2. **Microservices**: 4 independent services, each with one job
3. **Event-Driven**: No tight coupling, services don't know about each other
4. **Saga Orchestration**: Handles distributed transaction coordination
5. **Production Patterns**: Long polling, idempotency, error handling
6. **Scalable**: Each service can scale independently
