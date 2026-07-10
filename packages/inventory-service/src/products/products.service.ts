import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Inject, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Product } from './product.entity';
import { StockReservation } from './stock-reservation.entity';
import { RABBITMQ_PUBLISHER, INVENTORY_EVENTS, InventoryReservedEvent, InventoryReservationFailedEvent, OrderCreatedEvent } from '@ms/shared';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Product) private productsRepo: Repository<Product>,
    @InjectRepository(StockReservation) private reservationsRepo: Repository<StockReservation>,
    @Inject(RABBITMQ_PUBLISHER) private publisher: { publish: (key: string, payload: any) => Promise<void> },
    private dataSource: DataSource,
  ) {}

  async create(dto: { name: string; price: number; stock: number }) {
    const product = this.productsRepo.create(dto);
    return this.productsRepo.save(product);
  }

  async findAll() {
    return this.productsRepo.find({ where: { isActive: true } });
  }

  async findOne(id: string) {
    const p = await this.productsRepo.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Product not found');
    return p;
  }

  async adjustStock(id: string, stock: number) {
    const p = await this.productsRepo.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Product not found');
    await this.productsRepo.update(id, { stock });
    return { ...p, stock };
  }

  async reserveStock(event: OrderCreatedEvent) {
    await this.dataSource.transaction(async (manager) => {
      for (const item of event.items) {
        const product = await manager.findOne(Product, { where: { id: item.productId } });
        if (!product || product.stock - product.reservedStock < item.quantity) {
          const available = product ? product.stock - product.reservedStock : 0;
          const failEvent: InventoryReservationFailedEvent = {
            orderId: event.orderId,
            productId: item.productId,
            requested: item.quantity,
            available,
            failedAt: new Date(),
          };
          await this.publisher.publish(INVENTORY_EVENTS.RESERVATION_FAILED, failEvent);
          return;
        }
      }

      const reservations: StockReservation[] = [];
      for (const item of event.items) {
        const product = await manager.findOne(Product, { where: { id: item.productId } });
        await manager.update(Product, item.productId, { reservedStock: product.reservedStock + item.quantity });
        const res = manager.create(StockReservation, { orderId: event.orderId, productId: item.productId, quantity: item.quantity });
        reservations.push(await manager.save(StockReservation, res));
      }

      const reservedEvent: InventoryReservedEvent = {
        orderId: event.orderId,
        items: event.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        reservedAt: new Date(),
      };
      await this.publisher.publish(INVENTORY_EVENTS.RESERVED, reservedEvent);
    });
  }

  async releaseStock(orderId: string) {
    const reservations = await this.reservationsRepo.find({ where: { orderId, status: 'active' } });
    for (const res of reservations) {
      const product = await this.productsRepo.findOne({ where: { id: res.productId } });
      if (product) {
        await this.productsRepo.update(res.productId, { reservedStock: Math.max(0, product.reservedStock - res.quantity) });
      }
      await this.reservationsRepo.update(res.id, { status: 'released' });
    }
  }

  async fulfillStock(orderId: string) {
    const reservations = await this.reservationsRepo.find({ where: { orderId, status: 'active' } });
    for (const res of reservations) {
      const product = await this.productsRepo.findOne({ where: { id: res.productId } });
      if (product) {
        await this.productsRepo.update(res.productId, {
          stock: Math.max(0, product.stock - res.quantity),
          reservedStock: Math.max(0, product.reservedStock - res.quantity),
        });
      }
      await this.reservationsRepo.update(res.id, { status: 'fulfilled' });
    }
  }
}
