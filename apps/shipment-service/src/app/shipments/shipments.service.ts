import { Injectable, Logger } from '@nestjs/common';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { PaymentRefundRequestedEvent, InventoryReleaseRequestedEvent, DeliveryStatusUpdatedEvent } from '@ecommerce/shared';
import { UpdateShipmentDto, ShipmentStatus } from './shipment.dto';

@Injectable()
export class ShipmentsService {
  private readonly logger = new Logger(ShipmentsService.name);
  private readonly eventBridgeClient: EventBridgeClient;
  private readonly dynamoClient: DynamoDBDocumentClient;

  constructor() {
    const awsConfig = {
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test'
      },
    };

    this.eventBridgeClient = new EventBridgeClient(awsConfig);
    this.dynamoClient = DynamoDBDocumentClient.from(new DynamoDBClient(awsConfig));
  }

  async updateShipment(orderId: string, dto: UpdateShipmentDto) {
    this.logger.log(`Shipment update for order ${orderId}: ${dto.status}`);

    // Fetch order and user data from DynamoDB
    const { Item: order } = await this.dynamoClient.send(
      new GetCommand({ TableName: 'orders', Key: { orderId } })
    );

    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    const { Item: user } = await this.dynamoClient.send(
      new GetCommand({ TableName: 'users', Key: { userId: order.customerId } })
    );

    if (!user) {
      throw new Error(`User ${order.customerId} not found`);
    }

    const deliveryEvent: DeliveryStatusUpdatedEvent = {
      orderId,
      trackingNumber: dto.trackingNumber,
      status: dto.status,
      provider: dto.provider,
      description: dto.description,
      timestamp: new Date().toISOString(),
    };

    // Publish DeliveryStatusUpdated event for order-service to track
    await this.eventBridgeClient.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: 'shipment-service',
            DetailType: 'DeliveryStatusUpdated',
            Detail: JSON.stringify(deliveryEvent),
            EventBusName: process.env.EVENT_BUS_NAME || 'ecommerce-events',
          }
        ],
      })
    );

    // Publish notification events for customer
    const isTerminal = [ShipmentStatus.DELIVERED, ShipmentStatus.FAILED, ShipmentStatus.RETURNED].includes(dto.status);
    if (isTerminal) {
      await this.eventBridgeClient.send(
        new PutEventsCommand({
          Entries: [
            {
              Source: 'shipment-service',
              DetailType: dto.status === ShipmentStatus.DELIVERED ? 'ShipmentCompleted' : 'ShipmentFailed',
              Detail: JSON.stringify({
                orderId,
                customerId: order.customerId,
                userEmail: user.email,
                userFullName: user.fullName,
                status: dto.status,
                trackingNumber: dto.trackingNumber,
                provider: dto.provider,
                message: dto.description || `Shipment ${dto.status} for order ${orderId}`,
              }),
              EventBusName: process.env.EVENT_BUS_NAME || 'ecommerce-events',
            }
          ],
        })
      );
    }

    if (dto.status === ShipmentStatus.FAILED) {
      await this.triggerCompensation(orderId);
    }

    return { orderId, ...dto };
  }

  private async triggerCompensation(orderId: string) {
    const refundEvent: PaymentRefundRequestedEvent = {
      orderId,
      reason: 'Shipment failed'
    };

    const inventoryEvent: InventoryReleaseRequestedEvent = {
      orderId,
      reason: 'Shipment failed'
    };

    await this.eventBridgeClient.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: 'shipment-service',
            DetailType: 'PaymentRefundRequested',
            Detail: JSON.stringify(refundEvent),
            EventBusName: process.env.EVENT_BUS_NAME || 'ecommerce-events',
          },
          {
            Source: 'shipment-service',
            DetailType: 'InventoryReleaseRequested',
            Detail: JSON.stringify(inventoryEvent),
            EventBusName: process.env.EVENT_BUS_NAME || 'ecommerce-events',
          }
        ],
      })
    );

    this.logger.log(`🔄 Compensation triggered for order ${orderId}: refund + inventory release`);
  }
}
