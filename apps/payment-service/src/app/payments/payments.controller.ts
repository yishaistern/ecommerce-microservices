import { Controller, Post, Body } from '@nestjs/common';
import { PaymentsService } from './payments.service';

interface PaymentValidationRequest {
  customerId: string;
  amount: number;
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('validate')
  async validatePayment(@Body() body: PaymentValidationRequest) {
    const valid = await this.paymentsService.processPayment(
      'manual-' + Date.now(),
      body.amount,
      body.customerId
    );
    return { valid };
  }
}
