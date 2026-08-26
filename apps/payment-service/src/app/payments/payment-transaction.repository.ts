import { Injectable } from '@nestjs/common';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, GetCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { PaymentTransaction } from './payment-transaction.interface';

@Injectable()
export class PaymentTransactionRepository {
  private readonly client: DynamoDBDocumentClient;
  private readonly tableName = 'payment-transactions';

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

  async save(transaction: PaymentTransaction): Promise<void> {
    await this.client.send(
      new PutCommand({
        TableName: this.tableName,
        Item: transaction,
      }),
    );
  }

  async findByConfirmationKey(confirmationKey: string): Promise<PaymentTransaction | null> {
    const { Item } = await this.client.send(
      new GetCommand({ TableName: this.tableName, Key: { confirmationKey } }),
    );
    return (Item as PaymentTransaction) ?? null;
  }

  async findByOrderId(orderId: string): Promise<PaymentTransaction | null> {
    // ponytail: scan for orderId, GSI when query volume needs it
    const { Items } = await this.client.send(
      new ScanCommand({
        TableName: this.tableName,
        FilterExpression: 'orderId = :orderId',
        ExpressionAttributeValues: { ':orderId': orderId },
      }),
    );
    return Items?.[0] as PaymentTransaction ?? null;
  }
}
