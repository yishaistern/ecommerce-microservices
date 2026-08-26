import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { OrderConfirmedEvent, ShipmentCreatedEvent } from '@ecommerce/shared';
import { ShipmentsService } from './shipments.service';

@Injectable()
export class SqsConsumerService implements OnModuleInit {
  private readonly logger = new Logger(SqsConsumerService.name);
  private readonly sqsClient: SQSClient;
  private readonly eventBridgeClient: EventBridgeClient;
  private readonly queueUrl = process.env.SHIPMENT_QUEUE_URL || 'http://localhost:4566/000000000000/shipment-queue';
  private isPolling = false;

  constructor(private readonly shipmentsService: ShipmentsService) {
    const awsConfig = {
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test'
      },
    };

    this.sqsClient = new SQSClient(awsConfig);
    this.eventBridgeClient = new EventBridgeClient(awsConfig);
  }

  onModuleInit() {
    this.startPolling();
  }

  private async startPolling() {
    this.isPolling = true;
    this.logger.log('Starting SQS polling for shipment-queue');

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

      this.logger.log(`Creating shipment for order ${event.orderId}`);

      const { trackingNumber, carrier } = await this.shipmentsService.createShipment(
        event.orderId,
        event.customerId
      );

      const shipmentEvent: ShipmentCreatedEvent = {
        orderId: event.orderId,
        trackingNumber,
        carrier,
        status: 'shipped',
      };

      await this.eventBridgeClient.send(
        new PutEventsCommand({
          Entries: [
            {
              Source: 'shipment-service',
              DetailType: 'ShipmentCreated',
              Detail: JSON.stringify(shipmentEvent),
              EventBusName: process.env.EVENT_BUS_NAME || 'ecommerce-events',
            },
          ],
        })
      );

      this.logger.log(`✅ Shipment created for order ${event.orderId}: ${trackingNumber}`);
    } catch (error) {
      this.logger.error('Error processing message', error);
    }
  }

  onModuleDestroy() {
    this.isPolling = false;
  }
}
