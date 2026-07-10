import { Controller, Post, Get, Body, Param, Req, HttpCode } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { IsArray, IsNumber, IsString, IsUUID, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { OrdersService } from './orders.service';

class OrderItemDto {
  @IsString() productId: string;
  @IsString() productName: string;
  @IsNumber() @Min(1) quantity: number;
  @IsNumber() @Min(0) unitPrice: number;
}

class CreateOrderDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => OrderItemDto)
  items: OrderItemDto[];
}

class CancelOrderDto {
  @IsString() reason: string;
}

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Post()
  create(@Req() req: any, @Body() dto: CreateOrderDto) {
    const userId = req.headers['x-user-id'];
    return this.ordersService.create(userId, dto);
  }

  @Get()
  findAll(@Req() req: any) {
    const userId = req.headers['x-user-id'];
    return this.ordersService.findAll(userId);
  }

  @Get(':id')
  findOne(@Req() req: any, @Param('id') id: string) {
    const userId = req.headers['x-user-id'];
    return this.ordersService.findOne(id, userId);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Req() req: any, @Param('id') id: string, @Body() dto: CancelOrderDto) {
    const userId = req.headers['x-user-id'];
    return this.ordersService.cancel(id, userId, dto.reason);
  }
}
