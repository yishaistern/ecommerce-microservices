import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class ShipmentsService {
  private readonly logger = new Logger(ShipmentsService.name);

  async createShipment(orderId: string, customerId: string): Promise<{ trackingNumber: string; carrier: string }> {
    // ponytail: mock vendor API, replace with actual HTTP call when vendor details known
    const trackingNumber = `TRK-${Date.now()}-${orderId.slice(0, 8)}`;
    const carrier = Math.random() > 0.5 ? 'FedEx' : 'DHL';

    this.logger.log(`Created shipment for order ${orderId}: ${trackingNumber} via ${carrier}`);

    return { trackingNumber, carrier };
  }
}
