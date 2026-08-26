import { Module } from '@nestjs/common';
import { PaymentsController } from './payments/payments.controller';
import { PaymentsService } from './payments/payments.service';
import { SqsConsumerService } from './payments/sqs-consumer.service';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, SqsConsumerService],
})
export class AppModule {}
