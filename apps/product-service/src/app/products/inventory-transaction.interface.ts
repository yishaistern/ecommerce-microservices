export interface InventoryTransaction {
  reservationId: string;
  orderId: string;
  items: Array<{ productId: string; quantity: number }>;
  status: 'reserved' | 'released';
  createdAt: string;
}
