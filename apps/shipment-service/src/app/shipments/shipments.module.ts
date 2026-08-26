import { Module } from '@nestjs/common';
import { ShipmentsService } from './shipments.service';
import { SqsConsumerService } from './sqs-consumer.service';

@Module({
  providers: [ShipmentsService, SqsConsumerService],
})
export class ShipmentsModule {}
