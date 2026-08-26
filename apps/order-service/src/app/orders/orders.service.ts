import { Injectable, BadRequestException, ConflictException } from '@nestjs/common';
import { OrdersRepository, OrderItem } from './orders.repository';
import { IdempotencyRepository } from './idempotency.repository';
import { EventPublisherService } from './event-publisher.service';
import { OrderSagaService } from './order-saga.service';

export interface CreateOrderDto {
  customerId: string;
  items: Array<{ productId: string; quantity: number }>;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly repository: OrdersRepository,
    private readonly idempotencyRepo: IdempotencyRepository,
    private readonly eventPublisher: EventPublisherService,
    private readonly sagaService: OrderSagaService,
  ) {}

  async createOrder(dto: CreateOrderDto, idempotencyKey?: string) {
    if (idempotencyKey) {
      const existingOrderId = await this.idempotencyRepo.getOrderId(idempotencyKey);
      if (existingOrderId) {
        const existing = await this.repository.getOrder(existingOrderId);
        if (existing) return existing;
      }
    }

    if (!dto.items?.length) {
      throw new BadRequestException('Order must have at least one item');
    }

    // ponytail: hardcoded prices, fetch from product-service in production
    const prices: Record<string, number> = {
      'prod-1': 199900,
      'prod-2': 99900,
      'prod-3': 149900,
    };

    const orderItems: OrderItem[] = dto.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: prices[item.productId] || 0,
    }));

    const totalAmount = orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

    const order = await this.repository.createOrder(dto.customerId, orderItems, totalAmount);

    if (idempotencyKey) {
      const stored = await this.idempotencyRepo.storeOrderId(idempotencyKey, order.orderId);
      if (!stored) {
        throw new ConflictException('Duplicate idempotency key');
      }
    }

    await this.eventPublisher.publishOrderCreated({
      orderId: order.orderId,
      customerId: order.customerId,
      totalAmount: order.totalAmount,
      items: orderItems.map(item => ({
        productId: item.productId,
        quantity: item.quantity,
        price: item.unitPrice,
      })),
    });

    // Start saga orchestration asynchronously
    this.sagaService.executeOrderSaga(order.orderId, dto.customerId).catch((err) => {
      console.error(`Saga failed for order ${order.orderId}:`, err);
    });

    return order;
  }

  async getOrder(orderId: string) {
    return this.repository.getOrder(orderId);
  }
}
