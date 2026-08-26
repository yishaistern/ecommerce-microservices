export interface IPaymentProvider {
  processPayment(orderId: string, amount: number, customerId: string, approveKey: string): Promise<boolean>;
}
