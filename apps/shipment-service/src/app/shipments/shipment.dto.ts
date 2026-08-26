import { IsEnum, IsString, IsOptional } from 'class-validator';

export enum ShipmentStatus {
  PENDING = 'pending',
  PICKED_UP = 'picked_up',
  IN_TRANSIT = 'in_transit',
  OUT_FOR_DELIVERY = 'out_for_delivery',
  DELIVERED = 'delivered',
  FAILED = 'failed',
  RETURNED = 'returned',
}

export class UpdateShipmentDto {
  @IsString()
  trackingNumber: string;

  @IsEnum(ShipmentStatus)
  status: ShipmentStatus;

  @IsString()
  provider: string;

  @IsOptional()
  @IsString()
  description?: string;
}
