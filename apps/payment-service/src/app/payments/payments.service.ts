import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  async processPayment(orderId: string, amount: number, customerId: string): Promise<boolean> {
    // ponytail: stub Stripe/PayPal - real gateway integration when needed
    this.logger.log(`Processing payment for order ${orderId}: $${amount}`);

    // Simulate payment processing
    const success = amount > 0 && customerId?.length > 0;

    if (success) {
      this.logger.log(`Payment succeeded for order ${orderId}`);
    } else {
      this.logger.error(`Payment failed for order ${orderId}`);
    }

    return success;
  }
}
