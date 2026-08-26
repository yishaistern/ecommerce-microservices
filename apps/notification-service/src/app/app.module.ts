import { Module } from '@nestjs/common';
import { NotificationSqsConsumerService } from './notifications/notification-sqs-consumer.service';

@Module({
  providers: [NotificationSqsConsumerService],
})
export class AppModule {}
