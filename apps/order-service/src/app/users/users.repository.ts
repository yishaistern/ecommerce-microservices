import { Injectable } from '@nestjs/common';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';

export interface User {
  userId: string;
  fullName: string;
  email: string;
}

@Injectable()
export class UsersRepository {
  private readonly client: DynamoDBDocumentClient;
  private readonly tableName = 'users';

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

  async getUser(userId: string): Promise<User | null> {
    const { Item } = await this.client.send(
      new GetCommand({ TableName: this.tableName, Key: { userId } }),
    );
    return (Item as User) ?? null;
  }

  async createUser(user: User): Promise<void> {
    await this.client.send(
      new PutCommand({ TableName: this.tableName, Item: user }),
    );
  }
}
