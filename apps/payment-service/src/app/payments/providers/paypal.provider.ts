import { Logger } from '@nestjs/common';
import { IPaymentProvider, PaymentResult } from '../payment-provider.interface';
import { v4 as uuid } from 'uuid';

export class PayPalProvider implements IPaymentProvider {
  private readonly logger = new Logger(PayPalProvider.name);

  async processPayment(orderId: string, amount: number, customerId: string, approveKey: string): Promise<PaymentResult> {
    try {
      this.logger.log(`[PayPal] Processing payment for order ${orderId}: $${amount}`);

      const isApproved = approveKey?.startsWith('APPROVED');
      if (!isApproved) throw new Error('Invalid approval key');

      await new Promise(resolve => setTimeout(resolve, 2000));

      const confirmationKey = `paypal_${uuid()}`;
      this.logger.log(`[PayPal] Payment succeeded for order ${orderId} - confirmation: ${confirmationKey}`);
      return { success: true, confirmationKey };
    } catch (error) {
      this.logger.error(`[PayPal] Payment failed for order ${orderId}: ${error.message}`);
      return { success: false, confirmationKey: '' };
    }
  }

  async refundPayment(confirmationKey: string): Promise<boolean> {
    try {
      this.logger.log(`[PayPal] Refunding payment ${confirmationKey}`);
      await new Promise(resolve => setTimeout(resolve, 2000));
      this.logger.log(`[PayPal] Refund succeeded for ${confirmationKey}`);
      return true;
    } catch (error) {
      this.logger.error(`[PayPal] Refund failed for ${confirmationKey}: ${error.message}`);
      return false;
    }
  }
}
