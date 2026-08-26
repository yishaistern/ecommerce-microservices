export interface PaymentResult {
  success: boolean;
  confirmationKey: string;
}

export interface IPaymentProvider {
  processPayment(orderId: string, amount: number, customerId: string, approveKey: string): Promise<PaymentResult>;
  refundPayment(confirmationKey: string): Promise<boolean>;
}
