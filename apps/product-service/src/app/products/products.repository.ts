import { Injectable } from '@nestjs/common';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface Product {
  productId: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageKey: string;
  stock: number;
  createdAt: string;
}

@Injectable()
export class ProductsRepository {
  private readonly dynamoClient: DynamoDBDocumentClient;
  private readonly s3Client: S3Client;
  private readonly tableName = 'products';
  private readonly bucketName = 'product-images';

  constructor() {
    const endpoint = process.env.AWS_ENDPOINT_URL || 'http://localhost:4566';
    this.dynamoClient = DynamoDBDocumentClient.from(
      new DynamoDBClient({
        endpoint,
        region: 'us-east-1',
        credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
      }),
    );
    this.s3Client = new S3Client({
      endpoint,
      region: 'us-east-1',
      forcePathStyle: true,
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    });
  }

  async listProducts(): Promise<Product[]> {
    const { Items } = await this.dynamoClient.send(
      new ScanCommand({ TableName: this.tableName }),
    );
    return (Items as Product[]) || [];
  }

  async getProduct(productId: string): Promise<Product | null> {
    const { Item } = await this.dynamoClient.send(
      new GetCommand({ TableName: this.tableName, Key: { productId } }),
    );
    return (Item as Product) ?? null;
  }

  async getImageUrl(imageKey: string): Promise<string> {
    return getSignedUrl(
      this.s3Client,
      new GetObjectCommand({ Bucket: this.bucketName, Key: imageKey }),
      { expiresIn: 3600 },
    );
  }
}
