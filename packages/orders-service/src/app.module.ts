import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users/users.module';
import { OrdersModule } from './orders/orders.module';
import { RabbitMQModule } from './rabbitmq/rabbitmq.module';
import { HealthModule } from './health/health.module';
import { User } from './users/user.entity';
import { Order } from './orders/order.entity';
import { OrderItem } from './orders/order-item.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('ORDERS_DB_HOST', 'localhost'),
        port: +config.get('ORDERS_DB_PORT', '5433'),
        username: config.get('ORDERS_DB_USERNAME', 'postgres'),
        password: config.get('ORDERS_DB_PASSWORD', 'postgres'),
        database: config.get('ORDERS_DB_DATABASE', 'orders_db'),
        entities: [User, Order, OrderItem],
        synchronize: true,
      }),
    }),
    RabbitMQModule,
    UsersModule,
    OrdersModule,
    HealthModule,
  ],
})
export class AppModule {}
