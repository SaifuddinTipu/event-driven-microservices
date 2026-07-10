import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqp-connection-manager';
import { EXCHANGE, EXCHANGE_TYPE, QUEUES, ORDER_EVENTS, OrderCreatedEvent, OrderCancelledEvent, OrderFulfilledEvent } from '@ms/shared';
import { ProductsService } from './products.service';

@Injectable()
export class InventoryConsumer implements OnModuleInit {
  private readonly logger = new Logger(InventoryConsumer.name);

  constructor(
    private config: ConfigService,
    private productsService: ProductsService,
  ) {}

  async onModuleInit() {
    const url = this.config.get<string>('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672');
    const connection = amqp.connect([url]);
    connection.createChannel({
      setup: async (ch: any) => {
        await ch.assertExchange(EXCHANGE, EXCHANGE_TYPE, { durable: true });
        await ch.assertQueue(QUEUES.INVENTORY_ORDERS, { durable: true });
        await ch.bindQueue(QUEUES.INVENTORY_ORDERS, EXCHANGE, ORDER_EVENTS.CREATED);
        await ch.bindQueue(QUEUES.INVENTORY_ORDERS, EXCHANGE, ORDER_EVENTS.CANCELLED);
        await ch.bindQueue(QUEUES.INVENTORY_ORDERS, EXCHANGE, ORDER_EVENTS.FULFILLED);
        await ch.consume(QUEUES.INVENTORY_ORDERS, async (msg: any) => {
          if (!msg) return;
          const event = JSON.parse(msg.content.toString());
          const routingKey = msg.fields.routingKey;
          try {
            if (routingKey === ORDER_EVENTS.CREATED) {
              await this.productsService.reserveStock(event as OrderCreatedEvent);
            } else if (routingKey === ORDER_EVENTS.CANCELLED) {
              await this.productsService.releaseStock((event as OrderCancelledEvent).orderId);
            } else if (routingKey === ORDER_EVENTS.FULFILLED) {
              await this.productsService.fulfillStock((event as OrderFulfilledEvent).orderId);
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
