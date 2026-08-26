import { Injectable, Logger } from '@nestjs/common';
import { IPaymentProvider } from './payment-provider.interface';
import { StripeProvider } from './providers/stripe.provider';
import { PayPalProvider } from './providers/paypal.provider';
import { MockProvider } from './providers/mock.provider';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly providers: Map<string, IPaymentProvider>;

  constructor() {
    this.providers = new Map([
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
  ): Promise<boolean> {
    const paymentProvider = this.providers.get(provider.toLowerCase());

    if (!paymentProvider) {
      this.logger.error(`Unknown payment provider: ${provider}`);
      return false;
    }

    return paymentProvider.processPayment(orderId, amount, customerId, approveKey);
  }
}
