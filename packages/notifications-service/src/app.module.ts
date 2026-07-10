import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from './notifications/notification.entity';
import { NotificationsModule } from './notifications/notifications.module';
import { RabbitMQModule } from './rabbitmq/rabbitmq.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('NOTIFICATIONS_DB_HOST', 'localhost'),
        port: +config.get('NOTIFICATIONS_DB_PORT', '5435'),
        username: config.get('NOTIFICATIONS_DB_USERNAME', 'postgres'),
        password: config.get('NOTIFICATIONS_DB_PASSWORD', 'postgres'),
        database: config.get('NOTIFICATIONS_DB_DATABASE', 'notifications_db'),
        entities: [Notification],
        synchronize: true,
      }),
    }),
    RabbitMQModule,
    NotificationsModule,
    HealthModule,
  ],
})
export class AppModule {}
