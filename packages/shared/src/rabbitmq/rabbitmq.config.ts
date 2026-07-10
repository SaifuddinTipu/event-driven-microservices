export const EXCHANGE = 'ms.events';
export const EXCHANGE_TYPE = 'topic';

export const QUEUES = {
  INVENTORY_ORDERS:   'inventory.orders',
  NOTIFICATIONS_ORDERS: 'notifications.orders',
  ORDERS_INVENTORY:   'orders.inventory',
} as const;

export const RABBITMQ_PUBLISHER = 'RABBITMQ_PUBLISHER';
