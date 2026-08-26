import { Injectable } from '@nestjs/common';
import { ProductsRepository, Product } from './products.repository';

@Injectable()
export class ProductsService {
  constructor(private readonly repository: ProductsRepository) {}

  async listProducts() {
    return this.repository.listProducts();
  }

  async getProduct(productId: string) {
    const product = await this.repository.getProduct(productId);
    if (!product) return null;

    const imageUrl = await this.repository.getImageUrl(product.imageKey);
    return { ...product, imageUrl };
  }
}
