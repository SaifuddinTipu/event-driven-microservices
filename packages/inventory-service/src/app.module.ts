import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductsModule } from './products/products.module';
import { RabbitMQModule } from './rabbitmq/rabbitmq.module';
import { Product } from './products/product.entity';
import { StockReservation } from './products/stock-reservation.entity';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('INVENTORY_DB_HOST', 'localhost'),
        port: +config.get('INVENTORY_DB_PORT', '5434'),
        username: config.get('INVENTORY_DB_USERNAME', 'postgres'),
        password: config.get('INVENTORY_DB_PASSWORD', 'postgres'),
        database: config.get('INVENTORY_DB_DATABASE', 'inventory_db'),
        entities: [Product, StockReservation],
        synchronize: true,
      }),
    }),
    RabbitMQModule,
    ProductsModule,
    HealthModule,
  ],
})
export class AppModule {}
