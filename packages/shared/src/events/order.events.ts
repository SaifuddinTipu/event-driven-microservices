export const ORDER_EVENTS = {
  CREATED:   'order.created',
  CONFIRMED: 'order.confirmed',
  CANCELLED: 'order.cancelled',
  FULFILLED: 'order.fulfilled',
} as const;

export interface OrderCreatedEvent {
  orderId: string;
  customerId: string;
  customerEmail: string;
  items: Array<{ productId: string; productName: string; quantity: number; unitPrice: number }>;
  totalAmount: number;
  createdAt: Date;
}

export interface OrderConfirmedEvent {
  orderId: string;
  customerId: string;
  customerEmail: string;
  totalAmount: number;
  confirmedAt: Date;
}

export interface OrderCancelledEvent {
  orderId: string;
  customerId: string;
  customerEmail: string;
  reason: string;
  cancelledAt: Date;
}

export interface OrderFulfilledEvent {
  orderId: string;
  customerId: string;
  customerEmail: string;
  fulfilledAt: Date;
}
