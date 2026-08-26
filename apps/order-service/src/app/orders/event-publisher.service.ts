import { Injectable } from '@nestjs/common';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';

@Injectable()
export class EventPublisherService {
  private readonly client: EventBridgeClient;
  private readonly eventBusName = 'ecommerce-events';

  constructor() {
    this.client = new EventBridgeClient({
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: 'us-east-1',
    });
  }

  async publishOrderCreated(order: {
    orderId: string;
    customerId: string;
    totalAmount: number;
  }): Promise<void> {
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
}
