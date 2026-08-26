export interface PaymentTransaction {
  confirmationKey: string;
  provider: string;
  orderId: string;
  amount: number;
  customerId: string;
  status: 'success' | 'failed' | 'refunded';
  createdAt: string;
}
