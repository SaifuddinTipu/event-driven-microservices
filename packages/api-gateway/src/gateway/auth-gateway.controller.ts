import { Controller, Post, Body, Req, HttpCode } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { GatewayService } from './gateway.service';

@ApiTags('auth')
@Controller('auth')
export class AuthGatewayController {
  private ordersUrl: string;

  constructor(private gateway: GatewayService, private config: ConfigService) {
    const host = config.get('ORDERS_HOST', 'localhost');
    const port = config.get('ORDERS_PORT', '3001');
    this.ordersUrl = `http://${host}:${port}`;
  }

  @Post('register')
  register(@Body() body: any) {
    return this.gateway.proxy('POST', `${this.ordersUrl}/internal/users/register`, {}, body);
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() body: any) {
    return this.gateway.proxy('POST', `${this.ordersUrl}/internal/users/login`, {}, body);
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() body: any) {
    return this.gateway.proxy('POST', `${this.ordersUrl}/internal/users/refresh`, {}, body);
  }
}
