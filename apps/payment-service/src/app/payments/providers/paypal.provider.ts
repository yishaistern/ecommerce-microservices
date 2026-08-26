import { Logger } from '@nestjs/common';
import { IPaymentProvider } from '../payment-provider.interface';

export class PayPalProvider implements IPaymentProvider {
  private readonly logger = new Logger(PayPalProvider.name);

  async processPayment(orderId: string, amount: number, customerId: string, approveKey: string): Promise<boolean> {
    try {
      this.logger.log(`[PayPal] Processing payment for order ${orderId}: $${amount}`);

      // ponytail: mock approval key validation
      const isApproved = approveKey?.startsWith('APPROVED');

      if (!isApproved) {
        throw new Error('Invalid approval key');
      }

      // Simulate 2-second processing delay
      await new Promise(resolve => setTimeout(resolve, 2000));

      this.logger.log(`[PayPal] Payment succeeded for order ${orderId}`);
      return true;
    } catch (error) {
      this.logger.error(`[PayPal] Payment failed for order ${orderId}: ${error.message}`);
      return false;
    }
  }
}
