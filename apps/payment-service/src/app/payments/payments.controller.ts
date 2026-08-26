import { Controller, Post, Body } from '@nestjs/common';
import { PaymentsService } from './payments.service';

interface PaymentValidationRequest {
  customerId: string;
  amount: number;
  provider?: string;
  approveKey?: string;
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('validate')
  async validatePayment(@Body() body: PaymentValidationRequest) {
    const result = await this.paymentsService.processPayment(
      'manual-' + Date.now(),
      body.amount,
      body.customerId,
      body.provider,
      body.approveKey
    );
    return { valid: result.success, confirmationKey: result.confirmationKey };
  }

  @Post('refund')
  async refundPayment(@Body() body: { confirmationKey: string }) {
    const success = await this.paymentsService.refundPayment(body.confirmationKey);
    return { success };
  }
}
