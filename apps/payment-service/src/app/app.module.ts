import { Module } from '@nestjs/common';
import { PaymentsController } from './payments/payments.controller';
import { PaymentsService } from './payments/payments.service';
import { SqsConsumerService } from './payments/sqs-consumer.service';
import { PaymentTransactionRepository } from './payments/payment-transaction.repository';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, SqsConsumerService, PaymentTransactionRepository],
})
export class AppModule {}
