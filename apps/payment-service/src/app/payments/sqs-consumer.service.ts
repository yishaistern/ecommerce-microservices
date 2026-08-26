import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { OrderCreatedEvent } from '@ecommerce/shared';

@Injectable()
export class SqsConsumerService implements OnModuleInit {
  private readonly logger = new Logger(SqsConsumerService.name);
  private readonly client: SQSClient;
  private readonly queueUrl = 'http://localhost:4566/000000000000/payment-queue';
  private isPolling = false;

  constructor() {
    this.client = new SQSClient({
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: 'us-east-1',
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    });
  }

  onModuleInit() {
    this.startPolling();
  }

  private async startPolling() {
    this.isPolling = true;
    this.logger.log('Starting SQS polling for payment-queue');

    while (this.isPolling) {
      try {
        const result = await this.client.send(
          new ReceiveMessageCommand({
            QueueUrl: this.queueUrl,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 20, // Long polling
          })
        );

        if (result.Messages?.length) {
          for (const message of result.Messages) {
            await this.processMessage(message);
            await this.client.send(
              new DeleteMessageCommand({
                QueueUrl: this.queueUrl,
                ReceiptHandle: message.ReceiptHandle,
              })
            );
          }
        }
      } catch (error) {
        this.logger.error('Error polling SQS', error);
        await new Promise(resolve => setTimeout(resolve, 5000)); // ponytail: fixed backoff, exponential when retry storms happen
      }
    }
  }

  private async processMessage(message: any) {
    try {
      const body = JSON.parse(message.Body);
      const event: OrderCreatedEvent = JSON.parse(body.detail);

      this.logger.log(`Processing payment for order ${event.orderId}`);

      // ponytail: stub payment processing - real Stripe/PayPal integration when needed
      const paymentSuccess = event.totalAmount > 0;

      if (paymentSuccess) {
        this.logger.log(`Payment processed for order ${event.orderId}, amount: $${event.totalAmount}`);
        // TODO: Publish PaymentProcessedEvent back to EventBridge
      } else {
        this.logger.error(`Payment failed for order ${event.orderId}`);
      }
    } catch (error) {
      this.logger.error('Error processing message', error);
    }
  }

  onModuleDestroy() {
    this.isPolling = false;
  }
}
