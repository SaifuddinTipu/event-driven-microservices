import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AuthGatewayController } from './auth-gateway.controller';
import { OrdersGatewayController } from './orders-gateway.controller';
import { ProductsGatewayController } from './products-gateway.controller';
import { NotificationsGatewayController } from './notifications-gateway.controller';
import { GatewayService } from './gateway.service';

@Module({
  imports: [HttpModule],
  controllers: [
    AuthGatewayController,
    OrdersGatewayController,
    ProductsGatewayController,
    NotificationsGatewayController,
  ],
  providers: [GatewayService],
})
export class GatewayModule {}
