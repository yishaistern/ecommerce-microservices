import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { OrdersRepository } from './orders.repository';
import { IdempotencyRepository } from './idempotency.repository';
import { EventPublisherService } from './event-publisher.service';
import { OrderSagaService } from './order-saga.service';
import { OrderSagaEventListenerService } from './order-saga-event-listener.service';
import { UsersRepository } from '../users/users.repository';
import { DeliveryStatusListenerService } from './delivery-status-listener.service';

@Module({
  imports: [HttpModule],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    OrdersRepository,
    IdempotencyRepository,
    EventPublisherService,
    OrderSagaService,
    OrderSagaEventListenerService,
    UsersRepository,
    DeliveryStatusListenerService,
  ],
})
export class OrdersModule {}
