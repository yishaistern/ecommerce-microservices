import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { OrdersRepository } from './orders.repository';
import { UsersRepository } from '../users/users.repository';
import { EventPublisherService } from './event-publisher.service';

@Injectable()
export class OrderSagaService {
  constructor(
    private readonly ordersRepo: OrdersRepository,
    private readonly usersRepo: UsersRepository,
    private readonly eventPublisher: EventPublisherService,
    private readonly http: HttpService,
  ) {}

  async executeOrderSaga(orderId: string, customerId: string): Promise<void> {
    const order = await this.ordersRepo.getOrder(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    const user = await this.usersRepo.getUser(customerId);
    if (!user) {
      await this.ordersRepo.updateOrderStatus(orderId, 'FAILED');
      throw new HttpException('User not found', HttpStatus.BAD_REQUEST);
    }

    try {
      // Step 1: Check inventory
      await this.checkInventory(order.items);

      // Step 2: Validate payment
      await this.validatePayment(customerId, order.totalAmount);

      // Step 3: Confirm order
      await this.ordersRepo.updateOrderStatus(orderId, 'CONFIRMED');

      // Step 4: Publish notification event
      await this.eventPublisher.publishOrderConfirmed({
        orderId,
        customerId,
        userEmail: user.email,
        userFullName: user.fullName,
      });
    } catch (error) {
      await this.ordersRepo.updateOrderStatus(orderId, 'FAILED');
      throw error;
    }
  }

  private async checkInventory(items: { productId: string; quantity: number }[]): Promise<void> {
    const productServiceUrl = process.env.PRODUCT_SERVICE_URL || 'http://localhost:3001';

    for (const item of items) {
      const { data } = await firstValueFrom(
        this.http.get(`${productServiceUrl}/api/products/${item.productId}`),
      );

      if (!data || data.stock < item.quantity) {
        throw new HttpException(
          `Insufficient stock for product ${item.productId}`,
          HttpStatus.BAD_REQUEST,
        );
      }
    }
  }

  private async validatePayment(customerId: string, amount: number): Promise<void> {
    const paymentServiceUrl = process.env.PAYMENT_SERVICE_URL || 'http://localhost:3002';

    const { data } = await firstValueFrom(
      this.http.post(`${paymentServiceUrl}/api/payments/validate`, {
        customerId,
        amount,
      }),
    );

    if (!data.valid) {
      throw new HttpException('Payment validation failed', HttpStatus.PAYMENT_REQUIRED);
    }
  }
}
