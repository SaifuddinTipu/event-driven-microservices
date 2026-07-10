import { Injectable, OnModuleInit, Logger, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqp-connection-manager';
import { EXCHANGE, EXCHANGE_TYPE, QUEUES, INVENTORY_EVENTS, InventoryReservedEvent, InventoryReservationFailedEvent } from '@ms/shared';
import { OrdersService } from './orders.service';

@Injectable()
export class OrdersConsumer implements OnModuleInit {
  private readonly logger = new Logger(OrdersConsumer.name);

  constructor(
    private config: ConfigService,
    private ordersService: OrdersService,
  ) {}

  async onModuleInit() {
    const url = this.config.get<string>('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672');
    const connection = amqp.connect([url]);
    const channel = connection.createChannel({
      setup: async (ch: any) => {
        await ch.assertExchange(EXCHANGE, EXCHANGE_TYPE, { durable: true });
        await ch.assertQueue(QUEUES.ORDERS_INVENTORY, { durable: true });
        await ch.bindQueue(QUEUES.ORDERS_INVENTORY, EXCHANGE, INVENTORY_EVENTS.RESERVED);
        await ch.bindQueue(QUEUES.ORDERS_INVENTORY, EXCHANGE, INVENTORY_EVENTS.RESERVATION_FAILED);
        await ch.consume(QUEUES.ORDERS_INVENTORY, async (msg: any) => {
          if (!msg) return;
          const event = JSON.parse(msg.content.toString());
          const routingKey = msg.fields.routingKey;
          try {
            if (routingKey === INVENTORY_EVENTS.RESERVED) {
              const e = event as InventoryReservedEvent;
              await this.ordersService.confirmOrder(e.orderId);
            } else if (routingKey === INVENTORY_EVENTS.RESERVATION_FAILED) {
              const e = event as InventoryReservationFailedEvent;
              await this.ordersService.cancelOrderBySystem(e.orderId, 'Insufficient stock');
            }
            ch.ack(msg);
          } catch (err) {
            this.logger.error(`Failed to process ${routingKey}: ${err.message}`);
            ch.nack(msg, false, false);
          }
        });
      },
    });
  }
}
