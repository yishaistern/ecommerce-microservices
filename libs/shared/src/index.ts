// Event DTOs
export interface OrderCreatedEvent {
  orderId: string;
  customerId: string;
  totalAmount: number;
  items: Array<{ productId: string; quantity: number; price: number }>;
}

export interface OrderConfirmedEvent {
  orderId: string;
  customerId: string;
  userEmail: string;
  userFullName: string;
}

export interface PaymentProcessedEvent {
  orderId: string;
  paymentId: string;
  status: 'success' | 'failed';
  amount: number;
}

export interface InventoryReservedEvent {
  orderId: string;
  status: 'success' | 'failed';
  items: Array<{ productId: string; quantity: number }>;
  reason?: string;
}

export interface ShipmentCreatedEvent {
  orderId: string;
  trackingNumber: string;
  carrier: string;
  status: 'shipped' | 'pending' | 'failed';
}

export interface PaymentRefundRequestedEvent {
  orderId: string;
  reason: string;
}

export interface InventoryReleaseRequestedEvent {
  orderId: string;
  reason: string;
}

export interface DeliveryStatusUpdatedEvent {
  orderId: string;
  trackingNumber: string;
  status: 'pending' | 'picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'failed' | 'returned';
  provider: string;
  description?: string;
  timestamp: string;
}
