import { Injectable, Logger } from '@nestjs/common';
import { IPaymentProvider, PaymentResult } from './payment-provider.interface';
import { StripeProvider } from './providers/stripe.provider';
import { PayPalProvider } from './providers/paypal.provider';
import { MockProvider } from './providers/mock.provider';
import { PaymentTransactionRepository } from './payment-transaction.repository';
import { PaymentTransaction } from './payment-transaction.interface';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly providers: Map<string, IPaymentProvider>;

  constructor(private readonly transactionRepo: PaymentTransactionRepository) {
    this.providers = new Map<string, IPaymentProvider>([
      ['stripe', new StripeProvider()],
      ['paypal', new PayPalProvider()],
      ['mock', new MockProvider()],
    ]);
  }

  async processPayment(
    orderId: string,
    amount: number,
    customerId: string,
    provider: string = 'mock',
    approveKey: string = 'APPROVED_DEFAULT'
  ): Promise<PaymentResult> {
    const paymentProvider = this.providers.get(provider.toLowerCase());

    if (!paymentProvider) {
      this.logger.error(`Unknown payment provider: ${provider}`);
      return { success: false, confirmationKey: '' };
    }

    const result = await paymentProvider.processPayment(orderId, amount, customerId, approveKey);

    if (result.success) {
      const transaction: PaymentTransaction = {
        confirmationKey: result.confirmationKey,
        provider,
        orderId,
        amount,
        customerId,
        status: 'success',
        createdAt: new Date().toISOString(),
      };
      await this.transactionRepo.save(transaction);
    }

    return result;
  }

  async refundPayment(confirmationKey: string): Promise<boolean> {
    const transaction = await this.transactionRepo.findByConfirmationKey(confirmationKey);
    if (!transaction) {
      this.logger.error(`Transaction not found: ${confirmationKey}`);
      return false;
    }

    if (transaction.status === 'refunded') {
      this.logger.log(`Transaction already refunded: ${confirmationKey}`);
      return true;
    }

    const paymentProvider = this.providers.get(transaction.provider.toLowerCase());
    if (!paymentProvider) {
      this.logger.error(`Unknown payment provider: ${transaction.provider}`);
      return false;
    }

    const success = await paymentProvider.refundPayment(confirmationKey);

    if (success) {
      transaction.status = 'refunded';
      await this.transactionRepo.save(transaction);
    }

    return success;
  }
}
