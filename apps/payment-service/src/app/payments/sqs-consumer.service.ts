import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { OrderCreatedEvent, PaymentProcessedEvent } from '@ecommerce/shared';
import { PaymentsService } from './payments.service';

@Injectable()
export class SqsConsumerService implements OnModuleInit {
  private readonly logger = new Logger(SqsConsumerService.name);
  private readonly sqsClient: SQSClient;
  private readonly eventBridgeClient: EventBridgeClient;
  private readonly queueUrl = process.env.PAYMENT_QUEUE_URL || 'http://localhost:4566/000000000000/payment-queue';
  private isPolling = false;

  constructor(private readonly paymentsService: PaymentsService) {
    this.sqsClient = new SQSClient({
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test'
      },
    });

    this.eventBridgeClient = new EventBridgeClient({
      endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test'
      },
    });
  }

  onModuleInit() {
    this.startPolling();
  }

  private async startPolling() {
    this.isPolling = true;
    this.logger.log('Starting SQS polling for payment-queue');

    while (this.isPolling) {
      try {
        const result = await this.sqsClient.send(
          new ReceiveMessageCommand({
            QueueUrl: this.queueUrl,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 20, // Long polling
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
        await new Promise(resolve => setTimeout(resolve, 5000)); // ponytail: fixed backoff, exponential when retry storms happen
      }
    }
  }

  private async processMessage(message: any) {
    try {
      const body = JSON.parse(message.Body);
      const event: OrderCreatedEvent = JSON.parse(body.detail);

      this.logger.log(`Processing payment for order ${event.orderId}`);

      const result = await this.paymentsService.processPayment(
        event.orderId,
        event.totalAmount,
        event.customerId,
        'mock',
        'APPROVED_DEFAULT'
      );

      const paymentEvent: PaymentProcessedEvent = {
        orderId: event.orderId,
        paymentId: result.confirmationKey,
        status: result.success ? 'success' : 'failed',
        amount: event.totalAmount,
      };

      await this.eventBridgeClient.send(
        new PutEventsCommand({
          Entries: [
            {
              Source: 'payment-service',
              DetailType: 'PaymentProcessed',
              Detail: JSON.stringify(paymentEvent),
              EventBusName: process.env.EVENT_BUS_NAME || 'ecommerce-events',
            },
          ],
        })
      );

      this.logger.log(`✅ Payment processed for order ${event.orderId}`);
    } catch (error) {
      this.logger.error('Error processing message', error);
    }
  }

  onModuleDestroy() {
    this.isPolling = false;
  }
}
