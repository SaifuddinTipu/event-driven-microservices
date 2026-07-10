export const INVENTORY_EVENTS = {
  RESERVED:           'inventory.reserved',
  RESERVATION_FAILED: 'inventory.reservation_failed',
  RELEASED:           'inventory.released',
} as const;

export interface InventoryReservedEvent {
  orderId: string;
  items: Array<{ productId: string; quantity: number }>;
  reservedAt: Date;
}

export interface InventoryReservationFailedEvent {
  orderId: string;
  productId: string;
  requested: number;
  available: number;
  failedAt: Date;
}

export interface InventoryReleasedEvent {
  orderId: string;
  items: Array<{ productId: string; quantity: number }>;
  releasedAt: Date;
}
