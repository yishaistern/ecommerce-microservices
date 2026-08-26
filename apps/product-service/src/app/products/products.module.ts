import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { ProductsRepository } from './products.repository';
import { InventorySqsConsumerService } from './inventory-sqs-consumer.service';

@Module({
  controllers: [ProductsController],
  providers: [ProductsService, ProductsRepository, InventorySqsConsumerService],
})
export class ProductsModule {}
