import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { OrderConfirmedEvent } from '@ecommerce/shared';

@Injectable()
export class NotificationSqsConsumerService implements OnModuleInit {
  private readonly logger = new Logger(NotificationSqsConsumerService.name);
  private readonly sqsClient: SQSClient;
  private readonly queueUrl = process.env.NOTIFICATION_QUEUE_URL || 'http://localhost:4566/000000000000/notification-queue';
  private isPolling = false;

  constructor() {
    this.sqsClient = new SQSClient({
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test'
      },
    });
  }

  onModuleInit() {
    this.startPolling();
  }

  private async startPolling() {
    this.isPolling = true;
    this.logger.log('Starting SQS polling for notification-queue');

    while (this.isPolling) {
      try {
        const result = await this.sqsClient.send(
          new ReceiveMessageCommand({
            QueueUrl: this.queueUrl,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 20,
          })
        );

        if (result.Messages?.length) {
          for (const message of result.Messages) {
            await this.processMessage(message);
            await this.sqsClient.send(
              new DeleteMessageCommand({
                QueueUrl: this.queueUrl,
                ReceiptHandle: message.ReceiptHandle,
              })
            );
          }
        }
      } catch (error) {
        this.logger.error('Error polling SQS', error);
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
  }

  private async processMessage(message: any) {
    try {
      const body = JSON.parse(message.Body);
      const event: OrderConfirmedEvent = JSON.parse(body.detail);

      this.logger.log(`📧 Sending notification for order ${event.orderId}`);
      this.logger.log(`   To: ${event.userEmail} (${event.userFullName})`);
      this.logger.log(`   Subject: Order ${event.orderId} - Approved!`);

      // ponytail: stub email - real SendGrid/SES when needed
      this.logger.log(`✅ Notification sent for order ${event.orderId}`);
    } catch (error) {
      this.logger.error('Error processing message', error);
    }
  }

  onModuleDestroy() {
    this.isPolling = false;
  }
}
