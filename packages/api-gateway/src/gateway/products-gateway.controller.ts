import { Controller, Post, Get, Patch, Body, Param, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { GatewayService } from './gateway.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('products')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('products')
export class ProductsGatewayController {
  private inventoryUrl: string;

  constructor(private gateway: GatewayService, private config: ConfigService) {
    const host = config.get('INVENTORY_HOST', 'localhost');
    const port = config.get('INVENTORY_PORT', '3003');
    this.inventoryUrl = `http://${host}:${port}`;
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
    return this.gateway.proxy('POST', `${this.inventoryUrl}/products`, this.headers(req), body);
  }

  @Get()
  findAll(@Req() req: any) {
    return this.gateway.proxy('GET', `${this.inventoryUrl}/products`, this.headers(req));
  }

  @Get(':id')
  findOne(@Req() req: any, @Param('id') id: string) {
    return this.gateway.proxy('GET', `${this.inventoryUrl}/products/${id}`, this.headers(req));
  }

  @Patch(':id/stock')
  adjustStock(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.gateway.proxy('PATCH', `${this.inventoryUrl}/products/${id}/stock`, this.headers(req), body);
  }
}
