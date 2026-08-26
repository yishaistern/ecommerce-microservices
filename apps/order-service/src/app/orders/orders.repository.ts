import { Injectable } from '@nestjs/common';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { v4 as uuid } from 'uuid';

export interface OrderItem {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  orderId: string;
  customerId: string;
  items: OrderItem[];
  totalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'FAILED';
  shipmentStatus?: string;
  trackingNumber?: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class OrdersRepository {
  private readonly client: DynamoDBDocumentClient;
  private readonly tableName = 'orders';

  constructor() {
    this.client = DynamoDBDocumentClient.from(
      new DynamoDBClient({
        endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
        region: process.env.AWS_REGION || 'us-east-1',
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test'
        },
      }),
    );
  }

  async createOrder(customerId: string, items: OrderItem[], totalAmount: number): Promise<Order> {
    const order: Order = {
      orderId: uuid(),
      customerId,
      items,
      totalAmount,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await this.client.send(
      new PutCommand({
        TableName: this.tableName,
        Item: order,
      }),
    );

    return order;
  }

  async getOrder(orderId: string): Promise<Order | null> {
    const { Item } = await this.client.send(
      new GetCommand({ TableName: this.tableName, Key: { orderId } }),
    );
    return (Item as Order) ?? null;
  }

  async updateOrderStatus(orderId: string, status: Order['status']): Promise<void> {
    const order = await this.getOrder(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    order.status = status;
    order.updatedAt = new Date().toISOString();

    await this.client.send(
      new PutCommand({ TableName: this.tableName, Item: order }),
    );
  }

  async updateShipmentStatus(orderId: string, shipmentStatus: string, trackingNumber: string): Promise<void> {
    const order = await this.getOrder(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    order.shipmentStatus = shipmentStatus;
    order.trackingNumber = trackingNumber;
    order.updatedAt = new Date().toISOString();

    await this.client.send(
      new PutCommand({ TableName: this.tableName, Item: order }),
    );
  }
}
