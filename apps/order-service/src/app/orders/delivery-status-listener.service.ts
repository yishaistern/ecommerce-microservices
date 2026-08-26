import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { DeliveryStatusUpdatedEvent } from '@ecommerce/shared';
import { OrdersRepository } from './orders.repository';

@Injectable()
export class DeliveryStatusListenerService implements OnModuleInit {
  private readonly logger = new Logger(DeliveryStatusListenerService.name);
  private readonly sqsClient: SQSClient;
  private readonly queueUrl = process.env.DELIVERY_STATUS_QUEUE_URL || 'http://localhost:4566/000000000000/delivery-status-queue';
  private isPolling = false;

  constructor(private readonly ordersRepo: OrdersRepository) {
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
    this.logger.log('Starting delivery status listener');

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
            await this.processEvent(message);
            await this.sqsClient.send(
              new DeleteMessageCommand({
                QueueUrl: this.queueUrl,
                ReceiptHandle: message.ReceiptHandle,
              })
            );
          }
        }
      } catch (error) {
        this.logger.error('Error polling delivery status queue', error);
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
  }

  private async processEvent(message: any) {
    try {
      const body = JSON.parse(message.Body);
      const event: DeliveryStatusUpdatedEvent = JSON.parse(body.detail);

      this.logger.log(`Delivery status update for order ${event.orderId}: ${event.status}`);

      await this.ordersRepo.updateShipmentStatus(event.orderId, event.status, event.trackingNumber);
    } catch (error) {
      this.logger.error('Error processing delivery status event', error);
    }
  }

  onModuleDestroy() {
    this.isPolling = false;
  }
}
