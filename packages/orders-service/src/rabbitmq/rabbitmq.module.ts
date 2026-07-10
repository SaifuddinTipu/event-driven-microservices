import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqp-connection-manager';
import { EXCHANGE, EXCHANGE_TYPE, RABBITMQ_PUBLISHER } from '@ms/shared';

@Global()
@Module({
  providers: [
    {
      provide: RABBITMQ_PUBLISHER,
      useFactory: async (config: ConfigService) => {
        const url = config.get<string>('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672');
        const connection = amqp.connect([url]);
        const channel = connection.createChannel({
          json: true,
          setup: async (ch: any) => {
            await ch.assertExchange(EXCHANGE, EXCHANGE_TYPE, { durable: true });
          },
        });
        return {
          publish: async (routingKey: string, payload: any) => {
            console.log(`[RabbitMQ] Publishing ${routingKey}`, payload);
            await channel.publish(EXCHANGE, routingKey, payload, {
              persistent: true,
              contentType: 'application/json',
            });
          },
        };
      },
      inject: [ConfigService],
    },
  ],
  exports: [RABBITMQ_PUBLISHER],
})
export class RabbitMQModule {}
