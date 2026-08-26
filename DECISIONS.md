# Architectural Decisions

## 1. DynamoDB vs PostgreSQL

**Decision**: Use AWS DynamoDB for data storage

**Rationale**:
- ✅ AWS-native, works seamlessly with LocalStack for local development
- ✅ Scales well for high-read product catalog use case
- ✅ Simple key-value lookups are fast and cheap
- ✅ TTL support built-in for idempotency records

**Tradeoffs**:
- ❌ No full-text search capabilities (limited to Scan operations)
- ❌ Limited query flexibility compared to SQL

**Production Considerations**:
- Add ElasticSearch or OpenSearch for advanced product search
- Implement autocomplete and faceted search
- Consider DynamoDB Streams for real-time indexing to search engine

## 2. S3 for Product Images

**Decision**: Store product images in S3 with signed URLs

**Rationale**:
- ✅ Separates static assets from application data
- ✅ CDN-ready pattern (CloudFront integration path)
- ✅ Presigned URLs provide time-limited secure access
- ✅ Cheaper storage costs for media files

**Production Considerations**:
- Add CloudFront CDN for global edge distribution
- Implement image optimization (WebP, responsive sizes)
- Consider image compression pipeline (Lambda@Edge or separate service)

## 3. REST vs Event-Driven Architecture

**Decision**: Hybrid approach - REST for client-facing, events for internal workflows

**REST APIs** (Synchronous):
- `GET /products` - Client needs immediate response
- `POST /orders` - Client needs order confirmation immediately
- Simple CRUD operations requiring immediate feedback

**Event-Driven** (Asynchronous):
- `OrderCreated` → Payment processing
- `OrderCreated` → Inventory reservation
- `OrderCreated` → Email notifications
- Cross-service orchestration where eventual consistency is acceptable

**Rationale**:
- ✅ Decouples services (payment/shipping can be added without changing order-service)
- ✅ Retryable workflows (EventBridge + SQS handles transient failures)
- ✅ Better scalability (async processing doesn't block order creation)

**Tradeoffs**:
- ❌ More complex debugging (distributed tracing needed)
- ❌ Eventual consistency model (order status updates are not instant)

## 4. Idempotency Pattern

**Decision**: Header-based idempotency with 48-hour TTL

**Implementation**:
- Client sends `idempotency-key` header (UUID v4)
- Stored in DynamoDB with TTL (48 hours)
- Conditional write prevents duplicate entries

**Rationale**:
- ✅ Prevents duplicate orders on network retries
- ✅ Simple client-side implementation (generate UUID on first attempt)
- ✅ Automatic cleanup via DynamoDB TTL (no manual garbage collection)

**Production Considerations**:
- Monitor idempotency table for size (TTL failures)
- Add CloudWatch alarms for high duplicate rates (may indicate client issues)

## 5. Price Calculation in Backend

**Decision**: Order service calculates total price, not client

**Rationale**:
- ✅ Prevents client-side price tampering
- ✅ Single source of truth for product prices
- ✅ Captures price at time of order (historical record)

**Current Implementation**:
- Hardcoded prices in order-service (ponytail: simplest working solution)

**Production Path**:
- Order service calls product-service API to fetch current prices
- Alternative: Share DynamoDB table access (less coupling, same data source)

## 6. LocalStack for Development

**Decision**: Use LocalStack to simulate AWS services locally

**Rationale**:
- ✅ No AWS account required for development/testing
- ✅ Fast feedback loop (no network latency)
- ✅ Free for DynamoDB, S3, EventBridge, SQS

**Tradeoffs**:
- ❌ Not 100% API-compatible with real AWS
- ❌ Some edge cases may behave differently in production

**Production Deployment**:
- Same code works with real AWS (only endpoint URLs change)
- Infrastructure as Code (Terraform/CDK) for reproducible deployments

## 7. Monorepo with Nx

**Decision**: Nx monorepo for managing microservices

**Rationale**:
- ✅ Shared TypeScript configuration
- ✅ Dependency graph visualization
- ✅ Efficient builds (only rebuild affected services)
- ✅ Easy to add shared libraries (DynamoDB clients, event schemas)

**Future Structure**:
```
apps/
  product-service/
  order-service/
  payment-service/
  shipping-service/
libs/
  aws-clients/     # Shared DynamoDB/S3 setup
  event-schemas/   # EventBridge event types
  common/          # Shared utilities
```

## Deferred for Later Phases

**Not Implemented**:
1. ~~**Payment Service** - Stripe integration~~ ✅ Basic validation stub implemented
2. **Shipping Service** - Tracking number generation
3. ~~**Notification Service** - Email/SMS updates~~ ✅ Event published, consumer pending
4. ~~**Inventory Service** - Stock management and reservation~~ ✅ Stock check via product-service
5. **Full-text Search** - ElasticSearch integration
6. **API Gateway** - Unified entry point with auth
7. **Distributed Tracing** - AWS X-Ray or OpenTelemetry

**Implemented**:
- ✅ Saga pattern orchestration in order-service
- ✅ Payment validation service (stub for now)
- ✅ Inventory checks via product-service
- ✅ Users table for notifications
- ✅ OrderConfirmed event for notification triggers

## Key Metrics to Monitor (Production)

1. **Order Service**:
   - Idempotency key collision rate
   - EventBridge publish failures
   - Order creation latency (p50, p99)

2. **Product Service**:
   - S3 presigned URL generation time
   - DynamoDB Scan performance (consider GSI for common queries)

3. **Cross-Service**:
   - Event processing lag (EventBridge → SQS → Consumer)
   - Dead letter queue depth
