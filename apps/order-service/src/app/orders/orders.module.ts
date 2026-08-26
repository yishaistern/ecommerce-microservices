import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { OrdersRepository } from './orders.repository';
import { IdempotencyRepository } from './idempotency.repository';
import { EventPublisherService } from './event-publisher.service';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrdersRepository, IdempotencyRepository, EventPublisherService],
})
export class OrdersModule {}
