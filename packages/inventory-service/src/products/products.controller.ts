import { Controller, Post, Get, Patch, Body, Param, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsString, IsNumber, Min } from 'class-validator';
import { ProductsService } from './products.service';

class CreateProductDto {
  @IsString() name: string;
  @IsNumber() @Min(0) price: number;
  @IsNumber() @Min(0) stock: number;
}

class AdjustStockDto {
  @IsNumber() @Min(0) stock: number;
}

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  @Post()
  create(@Req() req: any, @Body() dto: CreateProductDto) {
    const role = req.headers['x-user-role'];
    if (role !== 'admin') throw new Error('Admin only');
    return this.productsService.create(dto);
  }

  @Get()
  findAll() {
    return this.productsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Patch(':id/stock')
  adjustStock(@Req() req: any, @Param('id') id: string, @Body() dto: AdjustStockDto) {
    const role = req.headers['x-user-role'];
    if (role !== 'admin') throw new Error('Admin only');
    return this.productsService.adjustStock(id, dto.stock);
  }
}
