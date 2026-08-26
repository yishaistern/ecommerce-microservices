#!/usr/bin/env node
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuid } from 'uuid';

const dynamoClient = DynamoDBDocumentClient.from(
  new DynamoDBClient({
    endpoint: 'http://localhost:4566',
    region: 'us-east-1',
    credentials: {
      accessKeyId: 'test',
      secretAccessKey: 'test',
    },
  }),
);

const s3Client = new S3Client({
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  forcePathStyle: true,
  credentials: {
    accessKeyId: 'test',
    secretAccessKey: 'test',
  },
});

const products = [
  {
    name: 'MacBook Pro 14"',
    description: 'Apple M3 Pro, 18GB RAM, 512GB SSD',
    price: 199900,
    category: 'electronics',
    imageKey: 'products/macbook.jpg',
    stock: 10,
  },
  {
    name: 'iPhone 15 Pro',
    description: '256GB, Titanium',
    price: 99900,
    category: 'electronics',
    imageKey: 'products/iphone.jpg',
    stock: 25,
  },
  {
    name: 'iPad Air',
    description: '11-inch, M2, 128GB',
    price: 59900,
    category: 'electronics',
    imageKey: 'products/ipad.jpg',
    stock: 15,
  },
  {
    name: 'AirPods Pro',
    description: 'USB-C, Active Noise Cancellation',
    price: 24900,
    category: 'accessories',
    imageKey: 'products/airpods.jpg',
    stock: 50,
  },
  {
    name: 'Apple Watch Series 9',
    description: 'GPS, 45mm, Midnight Aluminum',
    price: 42900,
    category: 'electronics',
    imageKey: 'products/watch.jpg',
    stock: 20,
  },
];

const users = [
  {
    userId: 'user-1',
    fullName: 'John Doe',
    email: 'john@example.com',
  },
  {
    userId: 'user-2',
    fullName: 'Jane Smith',
    email: 'jane@example.com',
  },
];

async function seed() {
  console.log('Seeding products...');

  // ponytail: simple placeholder image data
  const placeholderImage = Buffer.from(
    '<svg width="400" height="300" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="300" fill="#ddd"/><text x="50%" y="50%" text-anchor="middle" fill="#666" font-size="20">Product Image</text></svg>',
  );

  for (const product of products) {
    const productId = `prod-${uuid().slice(0, 8)}`;

    await dynamoClient.send(
      new PutCommand({
        TableName: 'products',
        Item: {
          productId,
          ...product,
          createdAt: new Date().toISOString(),
        },
      }),
    );

    await s3Client.send(
      new PutObjectCommand({
        Bucket: 'product-images',
        Key: product.imageKey,
        Body: placeholderImage,
        ContentType: 'image/svg+xml',
      }),
    );

    console.log(`✓ ${product.name} (${productId})`);
  }

  console.log('Seeding users...');
  for (const user of users) {
    await dynamoClient.send(
      new PutCommand({
        TableName: 'users',
        Item: user,
      }),
    );
    console.log(`✓ ${user.fullName} (${user.userId})`);
  }

  console.log('✅ Seed complete!');
}

seed().catch(console.error);
