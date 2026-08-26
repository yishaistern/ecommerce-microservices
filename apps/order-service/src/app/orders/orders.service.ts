import { Injectable, BadRequestException, ConflictException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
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
  private readonly productServiceUrl = process.env.PRODUCT_SERVICE_URL || 'http://localhost:3000';

  constructor(
    private readonly repository: OrdersRepository,
    private readonly idempotencyRepo: IdempotencyRepository,
    private readonly eventPublisher: EventPublisherService,
    private readonly sagaService: OrderSagaService,
    private readonly http: HttpService,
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

    const products = await Promise.all(
      dto.items.map(item =>
        firstValueFrom(this.http.get(`${this.productServiceUrl}/api/products/${item.productId}`))
          .then(res => res.data)
          .catch(() => null)
      )
    );

    const missing = dto.items.filter((item, i) => !products[i]?.price);
    if (missing.length) {
      throw new BadRequestException(
        `Unknown or unpriced products: ${missing.map(i => i.productId).join(', ')}`,
      );
    }

    const orderItems: OrderItem[] = dto.items.map((item, i) => ({
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: products[i].price,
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

    // Event-driven: OrderSagaEventListenerService will handle confirmation
    // No more synchronous saga execution

    return order;
  }

  async getOrder(orderId: string) {
    return this.repository.getOrder(orderId);
  }
}
