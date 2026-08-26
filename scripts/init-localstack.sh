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

echo "Creating S3 bucket..."
awslocal s3 mb s3://product-images

echo "Creating EventBridge bus..."
awslocal events create-event-bus --name ecommerce-events

echo "Creating SQS queues..."
awslocal sqs create-queue --queue-name payment-queue
awslocal sqs create-queue --queue-name inventory-queue
awslocal sqs create-queue --queue-name notification-queue

echo "✅ LocalStack initialized"
