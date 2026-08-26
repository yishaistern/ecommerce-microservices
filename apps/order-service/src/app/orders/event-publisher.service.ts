import { Injectable } from '@nestjs/common';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { OrderCreatedEvent, OrderConfirmedEvent } from '@ecommerce/shared';

@Injectable()
export class EventPublisherService {
  private readonly client: EventBridgeClient;
  private readonly eventBusName = 'ecommerce-events';

  constructor() {
    this.client = new EventBridgeClient({
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: 'us-east-1',
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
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
}
