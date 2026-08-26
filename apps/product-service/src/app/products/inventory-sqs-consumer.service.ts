import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { OrderCreatedEvent, InventoryReservedEvent, InventoryReleaseRequestedEvent } from '@ecommerce/shared';
import { InventoryTransactionRepository } from './inventory-transaction.repository';

@Injectable()
export class InventorySqsConsumerService implements OnModuleInit {
  private readonly logger = new Logger(InventorySqsConsumerService.name);
  private readonly sqsClient: SQSClient;
  private readonly eventBridgeClient: EventBridgeClient;
  private readonly queueUrl = process.env.INVENTORY_QUEUE_URL || 'http://localhost:4566/000000000000/inventory-queue';
  private isPolling = false;

  constructor(private readonly transactionRepo: InventoryTransactionRepository) {
    this.sqsClient = new SQSClient({
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test'
      },
    });

    this.eventBridgeClient = new EventBridgeClient({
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
    this.logger.log('Starting SQS polling for inventory-queue');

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
      const detailType = body['detail-type'];

      if (detailType === 'OrderCreated') {
        await this.handleOrderCreated(JSON.parse(body.detail));
      } else if (detailType === 'InventoryReleaseRequested') {
        await this.handleReleaseRequested(JSON.parse(body.detail));
      }
    } catch (error) {
      this.logger.error('Error processing message', error);
    }
  }

  private async handleOrderCreated(event: OrderCreatedEvent) {
    this.logger.log(`Reserving inventory for order ${event.orderId}`);

    // ponytail: stub inventory check - real DB check when needed
    const allInStock = event.items.every(item => item.quantity > 0);

    if (allInStock) {
      await this.transactionRepo.save({
        reservationId: `res-${event.orderId}`,
        orderId: event.orderId,
        items: event.items.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        status: 'reserved',
        createdAt: new Date(),
      });
    }

    const reservationEvent: InventoryReservedEvent = {
      orderId: event.orderId,
      status: allInStock ? 'success' : 'failed',
      items: event.items.map(item => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
      reason: allInStock ? undefined : 'Insufficient stock',
    };

    await this.eventBridgeClient.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: 'product-service',
            DetailType: 'InventoryReserved',
            Detail: JSON.stringify(reservationEvent),
            EventBusName: process.env.EVENT_BUS_NAME || 'ecommerce-events',
          },
        ],
      })
    );

    this.logger.log(`✅ Inventory reserved for order ${event.orderId}`);
  }

  private async handleReleaseRequested(event: InventoryReleaseRequestedEvent) {
    this.logger.log(`Processing inventory release for order ${event.orderId}: ${event.reason}`);

    const transaction = await this.transactionRepo.findByOrderId(event.orderId);
    if (!transaction) {
      this.logger.error(`No reservation found for order ${event.orderId}`);
      return;
    }

    if (transaction.status === 'released') {
      this.logger.log(`Inventory already released for order ${event.orderId}`);
      return;
    }

    // ponytail: stub stock restoration - real DB update when needed
    transaction.status = 'released';
    await this.transactionRepo.save(transaction);

    this.logger.log(`✅ Inventory released for order ${event.orderId}`);
  }

  onModuleDestroy() {
    this.isPolling = false;
  }
}
