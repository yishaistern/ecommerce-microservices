import { Controller, Put, Body, Logger, Param } from '@nestjs/common';
import { ShipmentsService } from './shipments.service';
import { UpdateShipmentDto } from './shipment.dto';

@Controller('shipments')
export class ShipmentsController {
  private readonly logger = new Logger(ShipmentsController.name);

  constructor(private readonly shipmentsService: ShipmentsService) {}

  @Put(':orderId')
  async updateShipment(@Param('orderId') orderId: string, @Body() dto: UpdateShipmentDto) {
    this.logger.log(`Shipment update for ${orderId}: ${dto.status}`);
    return this.shipmentsService.updateShipment(orderId, dto);
  }
}
