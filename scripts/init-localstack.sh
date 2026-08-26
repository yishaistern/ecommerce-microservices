#!/bin/bash
set -e

echo "Creating DynamoDB tables..."
awslocal dynamodb create-table \
  --table-name products \
  --attribute-definitions AttributeName=productId,AttributeType=S \
  --key-schema AttributeName=productId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST

awslocal dynamodb create-table \
  --table-name orders \
  --attribute-definitions AttributeName=orderId,AttributeType=S \
  --key-schema AttributeName=orderId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST

awslocal dynamodb create-table \
  --table-name idempotency \
  --attribute-definitions AttributeName=idempotencyKey,AttributeType=S \
  --key-schema AttributeName=idempotencyKey,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST

awslocal dynamodb create-table \
  --table-name users \
  --attribute-definitions AttributeName=userId,AttributeType=S \
  --key-schema AttributeName=userId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST

awslocal dynamodb create-table \
  --table-name payment-transactions \
  --attribute-definitions AttributeName=confirmationKey,AttributeType=S \
  --key-schema AttributeName=confirmationKey,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST

awslocal dynamodb create-table \
  --table-name inventory-transactions \
  --attribute-definitions AttributeName=reservationId,AttributeType=S \
  --key-schema AttributeName=reservationId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST

echo "Creating S3 bucket..."
awslocal s3 mb s3://product-images

echo "Creating EventBridge bus..."
awslocal events create-event-bus --name ecommerce-events

echo "Creating SQS queues..."
awslocal sqs create-queue --queue-name payment-queue
awslocal sqs create-queue --queue-name inventory-queue
awslocal sqs create-queue --queue-name notification-queue
awslocal sqs create-queue --queue-name order-saga-payment
awslocal sqs create-queue --queue-name order-saga-inventory
awslocal sqs create-queue --queue-name shipment-queue
awslocal sqs create-queue --queue-name delivery-status-queue

echo "Creating EventBridge rules to route events to SQS..."
PAYMENT_QUEUE_ARN="arn:aws:sqs:us-east-1:000000000000:payment-queue"
INVENTORY_QUEUE_ARN="arn:aws:sqs:us-east-1:000000000000:inventory-queue"
NOTIFICATION_QUEUE_ARN="arn:aws:sqs:us-east-1:000000000000:notification-queue"
ORDER_SAGA_PAYMENT_ARN="arn:aws:sqs:us-east-1:000000000000:order-saga-payment"
ORDER_SAGA_INVENTORY_ARN="arn:aws:sqs:us-east-1:000000000000:order-saga-inventory"
SHIPMENT_QUEUE_ARN="arn:aws:sqs:us-east-1:000000000000:shipment-queue"
DELIVERY_STATUS_QUEUE_ARN="arn:aws:sqs:us-east-1:000000000000:delivery-status-queue"

# OrderCreated → Payment Queue
awslocal events put-rule \
  --name order-created-to-payment \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["order-service"],"detail-type":["OrderCreated"]}'

awslocal events put-targets \
  --rule order-created-to-payment \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$PAYMENT_QUEUE_ARN"

# OrderCreated → Inventory Queue
awslocal events put-rule \
  --name order-created-to-inventory \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["order-service"],"detail-type":["OrderCreated"]}'

awslocal events put-targets \
  --rule order-created-to-inventory \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$INVENTORY_QUEUE_ARN"

# PaymentProcessed → Order Saga
awslocal events put-rule \
  --name payment-processed-to-saga \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["payment-service"],"detail-type":["PaymentProcessed"]}'

awslocal events put-targets \
  --rule payment-processed-to-saga \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$ORDER_SAGA_PAYMENT_ARN"

# InventoryReserved → Order Saga
awslocal events put-rule \
  --name inventory-reserved-to-saga \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["product-service"],"detail-type":["InventoryReserved"]}'

awslocal events put-targets \
  --rule inventory-reserved-to-saga \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$ORDER_SAGA_INVENTORY_ARN"

# OrderConfirmed → Notification Queue
awslocal events put-rule \
  --name order-confirmed-to-notification \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["order-service"],"detail-type":["OrderConfirmed"]}'

awslocal events put-targets \
  --rule order-confirmed-to-notification \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$NOTIFICATION_QUEUE_ARN"

# OrderConfirmed → Shipment Queue
awslocal events put-rule \
  --name order-confirmed-to-shipment \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["order-service"],"detail-type":["OrderConfirmed"]}'

awslocal events put-targets \
  --rule order-confirmed-to-shipment \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$SHIPMENT_QUEUE_ARN"

# PaymentRefundRequested → Payment Queue
awslocal events put-rule \
  --name payment-refund-to-payment \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["order-service"],"detail-type":["PaymentRefundRequested"]}'

awslocal events put-targets \
  --rule payment-refund-to-payment \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$PAYMENT_QUEUE_ARN"

# InventoryReleaseRequested → Inventory Queue
awslocal events put-rule \
  --name inventory-release-to-inventory \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["order-service"],"detail-type":["InventoryReleaseRequested"]}'

awslocal events put-targets \
  --rule inventory-release-to-inventory \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$INVENTORY_QUEUE_ARN"

# Shipment compensation events
awslocal events put-rule \
  --name shipment-refund-to-payment \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["shipment-service"],"detail-type":["PaymentRefundRequested"]}'

awslocal events put-targets \
  --rule shipment-refund-to-payment \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$PAYMENT_QUEUE_ARN"

awslocal events put-rule \
  --name shipment-release-to-inventory \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["shipment-service"],"detail-type":["InventoryReleaseRequested"]}'

awslocal events put-targets \
  --rule shipment-release-to-inventory \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$INVENTORY_QUEUE_ARN"

# ShipmentCompleted → Notification Queue
awslocal events put-rule \
  --name shipment-completed-to-notification \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["shipment-service"],"detail-type":["ShipmentCompleted"]}'

awslocal events put-targets \
  --rule shipment-completed-to-notification \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$NOTIFICATION_QUEUE_ARN"

# ShipmentFailed → Notification Queue
awslocal events put-rule \
  --name shipment-failed-to-notification \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["shipment-service"],"detail-type":["ShipmentFailed"]}'

awslocal events put-targets \
  --rule shipment-failed-to-notification \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$NOTIFICATION_QUEUE_ARN"

# DeliveryStatusUpdated → Order Service
awslocal events put-rule \
  --name delivery-status-to-order \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["shipment-service"],"detail-type":["DeliveryStatusUpdated"]}'

awslocal events put-targets \
  --rule delivery-status-to-order \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$DELIVERY_STATUS_QUEUE_ARN"

echo "✅ LocalStack initialized"
