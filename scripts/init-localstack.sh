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

echo "Creating S3 bucket..."
awslocal s3 mb s3://product-images

echo "Creating EventBridge bus..."
awslocal events create-event-bus --name ecommerce-events

echo "Creating SQS queues..."
awslocal sqs create-queue --queue-name payment-queue
awslocal sqs create-queue --queue-name inventory-queue
awslocal sqs create-queue --queue-name notification-queue

echo "Creating EventBridge rule to route OrderCreated to SQS..."
PAYMENT_QUEUE_ARN="arn:aws:sqs:us-east-1:000000000000:payment-queue"

awslocal events put-rule \
  --name order-created-to-payment \
  --event-bus-name ecommerce-events \
  --event-pattern '{"source":["order-service"],"detail-type":["OrderCreated"]}'

awslocal events put-targets \
  --rule order-created-to-payment \
  --event-bus-name ecommerce-events \
  --targets "Id"="1","Arn"="$PAYMENT_QUEUE_ARN"

echo "✅ LocalStack initialized"
