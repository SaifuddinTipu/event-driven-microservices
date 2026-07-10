import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from './product.entity';
import { StockReservation } from './stock-reservation.entity';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { InventoryConsumer } from './inventory.consumer';

@Module({
  imports: [TypeOrmModule.forFeature([Product, StockReservation])],
  providers: [ProductsService, InventoryConsumer],
  controllers: [ProductsController],
})
export class ProductsModule {}
