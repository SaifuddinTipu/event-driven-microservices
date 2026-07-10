import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqp-connection-manager';
import {
  EXCHANGE, EXCHANGE_TYPE, QUEUES, ORDER_EVENTS,
  OrderCreatedEvent, OrderConfirmedEvent, OrderCancelledEvent, OrderFulfilledEvent,
} from '@ms/shared';
import { NotificationsService } from './notifications.service';

@Injectable()
export class NotificationsConsumer implements OnModuleInit {
  private readonly logger = new Logger(NotificationsConsumer.name);

  constructor(
    private config: ConfigService,
    private notificationsService: NotificationsService,
  ) {}

  async onModuleInit() {
    const url = this.config.get<string>('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672');
    const connection = amqp.connect([url]);
    connection.createChannel({
      setup: async (ch: any) => {
        await ch.assertExchange(EXCHANGE, EXCHANGE_TYPE, { durable: true });
        await ch.assertQueue(QUEUES.NOTIFICATIONS_ORDERS, { durable: true });
        for (const key of Object.values(ORDER_EVENTS)) {
          await ch.bindQueue(QUEUES.NOTIFICATIONS_ORDERS, EXCHANGE, key);
        }
        await ch.consume(QUEUES.NOTIFICATIONS_ORDERS, async (msg: any) => {
          if (!msg) return;
          const event = JSON.parse(msg.content.toString());
          const routingKey = msg.fields.routingKey;
          try {
            await this.handleEvent(routingKey, event);
            ch.ack(msg);
          } catch (err) {
            this.logger.error(`Failed to process ${routingKey}: ${err.message}`);
            ch.nack(msg, false, false);
          }
        });
      },
    });
  }

  private async handleEvent(routingKey: string, event: any) {
    if (routingKey === ORDER_EVENTS.CREATED) {
      const e = event as OrderCreatedEvent;
      const itemsList = e.items.map((i) => `${i.productName} x${i.quantity}`).join(', ');
      await this.notificationsService.createAndNotify(
        e.customerId, 'order.created', 'Order Placed',
        `Your order #${e.orderId} has been placed. Items: ${itemsList}. Total: $${e.totalAmount}`,
        e.customerEmail, { orderId: e.orderId },
      );
    } else if (routingKey === ORDER_EVENTS.CONFIRMED) {
      const e = event as OrderConfirmedEvent;
      await this.notificationsService.createAndNotify(
        e.customerId, 'order.confirmed', 'Order Confirmed',
        `Your order #${e.orderId} has been confirmed and is being prepared.`,
        e.customerEmail, { orderId: e.orderId },
      );
    } else if (routingKey === ORDER_EVENTS.CANCELLED) {
      const e = event as OrderCancelledEvent;
      await this.notificationsService.createAndNotify(
        e.customerId, 'order.cancelled', 'Order Cancelled',
        `Your order #${e.orderId} has been cancelled. Reason: ${e.reason}`,
        e.customerEmail, { orderId: e.orderId, reason: e.reason },
      );
    } else if (routingKey === ORDER_EVENTS.FULFILLED) {
      const e = event as OrderFulfilledEvent;
      await this.notificationsService.createAndNotify(
        e.customerId, 'order.fulfilled', 'Order Fulfilled',
        `Your order #${e.orderId} has been shipped!`,
        e.customerEmail, { orderId: e.orderId },
      );
    }
  }
}
