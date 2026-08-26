import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { ProductsRepository } from './products.repository';
import { InventorySqsConsumerService } from './inventory-sqs-consumer.service';
import { InventoryTransactionRepository } from './inventory-transaction.repository';

@Module({
  controllers: [ProductsController],
  providers: [ProductsService, ProductsRepository, InventorySqsConsumerService, InventoryTransactionRepository],
})
export class ProductsModule {}
