import { Controller, Post, Get, Body, Param, Req, HttpCode, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { GatewayService } from './gateway.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersGatewayController {
  private ordersUrl: string;

  constructor(private gateway: GatewayService, private config: ConfigService) {
    const host = config.get('ORDERS_HOST', 'localhost');
    const port = config.get('ORDERS_PORT', '3001');
    this.ordersUrl = `http://${host}:${port}`;
  }

  private headers(req: any) {
    return {
      'x-user-id': req.user.id,
      'x-user-email': req.user.email,
      'x-user-role': req.user.role,
      authorization: req.headers.authorization || '',
    };
  }

  @Post()
  create(@Req() req: any, @Body() body: any) {
    return this.gateway.proxy('POST', `${this.ordersUrl}/orders`, this.headers(req), body);
  }

  @Get()
  findAll(@Req() req: any) {
    return this.gateway.proxy('GET', `${this.ordersUrl}/orders`, this.headers(req));
  }

  @Get(':id')
  findOne(@Req() req: any, @Param('id') id: string) {
    return this.gateway.proxy('GET', `${this.ordersUrl}/orders/${id}`, this.headers(req));
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.gateway.proxy('POST', `${this.ordersUrl}/orders/${id}/cancel`, this.headers(req), body);
  }
}
