import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { PaymentProcessedEvent, InventoryReservedEvent } from '@ecommerce/shared';
import { OrdersRepository } from './orders.repository';
import { UsersRepository } from '../users/users.repository';
import { EventPublisherService } from './event-publisher.service';

interface OrderSagaState {
  orderId: string;
  customerId: string;
  paymentSuccess?: boolean;
  inventorySuccess?: boolean;
  paymentId?: string;
}

@Injectable()
export class OrderSagaEventListenerService implements OnModuleInit {
  private readonly logger = new Logger(OrderSagaEventListenerService.name);
  private readonly sqsClient: SQSClient;
  private readonly paymentQueueUrl = process.env.ORDER_SAGA_PAYMENT_QUEUE_URL || 'http://localhost:4566/000000000000/order-saga-payment';
  private readonly inventoryQueueUrl = process.env.ORDER_SAGA_INVENTORY_QUEUE_URL || 'http://localhost:4566/000000000000/order-saga-inventory';
  private isPolling = false;

  // ponytail: in-memory state, DynamoDB when persistence needed
  private readonly sagaStates = new Map<string, OrderSagaState>();

  constructor(
    private readonly ordersRepo: OrdersRepository,
    private readonly usersRepo: UsersRepository,
    private readonly eventPublisher: EventPublisherService,
  ) {
    this.sqsClient = new SQSClient({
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
    this.logger.log('Starting saga event listeners');

    // Poll both queues concurrently
    Promise.all([
      this.pollQueue(this.paymentQueueUrl, 'payment'),
      this.pollQueue(this.inventoryQueueUrl, 'inventory'),
    ]);
  }

  private async pollQueue(queueUrl: string, type: 'payment' | 'inventory') {
    while (this.isPolling) {
      try {
        const result = await this.sqsClient.send(
          new ReceiveMessageCommand({
            QueueUrl: queueUrl,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 20,
          })
        );

        if (result.Messages?.length) {
          for (const message of result.Messages) {
            await this.processEvent(message, type);
            await this.sqsClient.send(
              new DeleteMessageCommand({
                QueueUrl: queueUrl,
                ReceiptHandle: message.ReceiptHandle,
              })
            );
          }
        }
      } catch (error) {
        this.logger.error(`Error polling ${type} queue`, error);
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
  }

  private async processEvent(message: any, type: 'payment' | 'inventory') {
    try {
      const body = JSON.parse(message.Body);
      const event = JSON.parse(body.detail);

      if (type === 'payment') {
        await this.handlePaymentEvent(event as PaymentProcessedEvent);
      } else {
        await this.handleInventoryEvent(event as InventoryReservedEvent);
      }
    } catch (error) {
      this.logger.error(`Error processing ${type} event`, error);
    }
  }

  private async handlePaymentEvent(event: PaymentProcessedEvent) {
    this.logger.log(`Payment event for order ${event.orderId}: ${event.status}`);

    const state = this.getOrCreateState(event.orderId);
    state.paymentSuccess = event.status === 'success';
    state.paymentId = event.paymentId;

    await this.checkAndConfirmOrder(state);
  }

  private async handleInventoryEvent(event: InventoryReservedEvent) {
    this.logger.log(`Inventory event for order ${event.orderId}: ${event.status}`);

    const state = this.getOrCreateState(event.orderId);
    state.inventorySuccess = event.status === 'success';

    await this.checkAndConfirmOrder(state);
  }

  private getOrCreateState(orderId: string): OrderSagaState {
    if (!this.sagaStates.has(orderId)) {
      this.sagaStates.set(orderId, { orderId, customerId: '' });
    }
    return this.sagaStates.get(orderId)!;
  }

  private async checkAndConfirmOrder(state: OrderSagaState) {
    if (state.paymentSuccess === true && state.inventorySuccess === true) {
      this.logger.log(`✅ Both payment and inventory succeeded for order ${state.orderId} - confirming order`);

      const order = await this.ordersRepo.getOrder(state.orderId);
      if (!order) {
        this.logger.error(`Order ${state.orderId} not found`);
        return;
      }

      const user = await this.usersRepo.getUser(order.customerId);
      if (!user) {
        this.logger.error(`User ${order.customerId} not found`);
        await this.ordersRepo.updateOrderStatus(state.orderId, 'FAILED');
        return;
      }

      await this.ordersRepo.updateOrderStatus(state.orderId, 'CONFIRMED');

      await this.eventPublisher.publishOrderConfirmed({
        orderId: state.orderId,
        customerId: order.customerId,
        userEmail: user.email,
        userFullName: user.fullName,
      });

      this.sagaStates.delete(state.orderId);
      this.logger.log(`📧 OrderConfirmed event published for ${state.orderId}`);
    } else if (state.paymentSuccess === false || state.inventorySuccess === false) {
      this.logger.error(`❌ Order ${state.orderId} failed - payment: ${state.paymentSuccess}, inventory: ${state.inventorySuccess}`);

      // If payment succeeded but inventory failed, trigger refund
      if (state.paymentSuccess === true && state.inventorySuccess === false) {
        this.logger.log(`🔄 Triggering payment refund for order ${state.orderId}`);
        await this.eventPublisher.publishPaymentRefundRequested({
          orderId: state.orderId,
          reason: 'Inventory reservation failed',
        });
      }

      // If inventory succeeded but payment failed, trigger inventory release
      if (state.inventorySuccess === true && state.paymentSuccess === false) {
        this.logger.log(`🔄 Triggering inventory release for order ${state.orderId}`);
        await this.eventPublisher.publishInventoryReleaseRequested({
          orderId: state.orderId,
          reason: 'Payment processing failed',
        });
      }

      await this.ordersRepo.updateOrderStatus(state.orderId, 'FAILED');
      this.sagaStates.delete(state.orderId);
    }
  }

  onModuleDestroy() {
    this.isPolling = false;
  }
}
