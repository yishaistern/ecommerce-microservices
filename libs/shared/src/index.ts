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
