import { Injectable } from '@nestjs/common';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { OrderCreatedEvent, OrderConfirmedEvent, PaymentRefundRequestedEvent, InventoryReleaseRequestedEvent } from '@ecommerce/shared';

@Injectable()
export class EventPublisherService {
  private readonly client: EventBridgeClient;
  private readonly eventBusName = process.env.EVENT_BUS_NAME || 'ecommerce-events';

  constructor() {
    this.client = new EventBridgeClient({
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test'
      },
    });
  }

  async publishOrderCreated(order: OrderCreatedEvent): Promise<void> {
    await this.client.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: 'order-service',
            DetailType: 'OrderCreated',
            Detail: JSON.stringify(order),
            EventBusName: this.eventBusName,
          },
        ],
      }),
    );
  }

  async publishOrderConfirmed(data: OrderConfirmedEvent): Promise<void> {
    await this.client.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: 'order-service',
            DetailType: 'OrderConfirmed',
            Detail: JSON.stringify(data),
            EventBusName: this.eventBusName,
          },
        ],
      }),
    );
  }

  async publishPaymentRefundRequested(data: PaymentRefundRequestedEvent): Promise<void> {
    await this.client.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: 'order-service',
            DetailType: 'PaymentRefundRequested',
            Detail: JSON.stringify(data),
            EventBusName: this.eventBusName,
          },
        ],
      }),
    );
  }

  async publishInventoryReleaseRequested(data: InventoryReleaseRequestedEvent): Promise<void> {
    await this.client.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: 'order-service',
            DetailType: 'InventoryReleaseRequested',
            Detail: JSON.stringify(data),
            EventBusName: this.eventBusName,
          },
        ],
      }),
    );
  }
}
