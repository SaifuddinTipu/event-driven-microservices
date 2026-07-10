import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order } from './order.entity';
import { OrderItem } from './order-item.entity';
import { User } from '../users/user.entity';
import { RABBITMQ_PUBLISHER, ORDER_EVENTS, OrderCreatedEvent, OrderCancelledEvent, OrderConfirmedEvent } from '@ms/shared';

interface CreateOrderDto {
  items: Array<{ productId: string; productName: string; quantity: number; unitPrice: number }>;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private ordersRepo: Repository<Order>,
    @InjectRepository(OrderItem) private itemsRepo: Repository<OrderItem>,
    @InjectRepository(User) private usersRepo: Repository<User>,
    @Inject(RABBITMQ_PUBLISHER) private publisher: { publish: (key: string, payload: any) => Promise<void> },
  ) {}

  async create(userId: string, dto: CreateOrderDto) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const totalAmount = dto.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    const order = this.ordersRepo.create({
      userId,
      customerEmail: user.email,
      totalAmount,
      status: 'pending',
    });
    await this.ordersRepo.save(order);

    const items = dto.items.map((i) =>
      this.itemsRepo.create({ ...i, orderId: order.id }),
    );
    await this.itemsRepo.save(items);
    order.items = items;

    const event: OrderCreatedEvent = {
      orderId: order.id,
      customerId: userId,
      customerEmail: user.email,
      items: dto.items,
      totalAmount,
      createdAt: order.createdAt,
    };
    await this.publisher.publish(ORDER_EVENTS.CREATED, event);
    return order;
  }

  async findAll(userId: string) {
    return this.ordersRepo.find({ where: { userId }, relations: { items: true }, order: { createdAt: 'DESC' } });
  }

  async findOne(id: string, userId: string) {
    const order = await this.ordersRepo.findOne({ where: { id }, relations: { items: true } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== userId) throw new ForbiddenException();
    return order;
  }

  async cancel(id: string, userId: string, reason: string) {
    const order = await this.ordersRepo.findOne({ where: { id }, relations: { items: true } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== userId) throw new ForbiddenException();
    if (!['pending', 'confirmed'].includes(order.status)) {
      throw new BadRequestException('Order cannot be cancelled');
    }
    await this.ordersRepo.update(id, { status: 'cancelled', cancellationReason: reason });
    order.status = 'cancelled';

    const event: OrderCancelledEvent = {
      orderId: id,
      customerId: userId,
      customerEmail: order.customerEmail,
      reason,
      cancelledAt: new Date(),
    };
    await this.publisher.publish(ORDER_EVENTS.CANCELLED, event);
    return { ...order, status: 'cancelled', cancellationReason: reason };
  }

  async confirmOrder(orderId: string) {
    const order = await this.ordersRepo.findOne({ where: { id: orderId } });
    if (!order) return;
    await this.ordersRepo.update(orderId, { status: 'confirmed' });
    const event: OrderConfirmedEvent = {
      orderId,
      customerId: order.userId,
      customerEmail: order.customerEmail,
      totalAmount: +order.totalAmount,
      confirmedAt: new Date(),
    };
    await this.publisher.publish(ORDER_EVENTS.CONFIRMED, event);
  }

  async cancelOrderBySystem(orderId: string, reason: string) {
    const order = await this.ordersRepo.findOne({ where: { id: orderId } });
    if (!order) return;
    await this.ordersRepo.update(orderId, { status: 'cancelled', cancellationReason: reason });
    const event: OrderCancelledEvent = {
      orderId,
      customerId: order.userId,
      customerEmail: order.customerEmail,
      reason,
      cancelledAt: new Date(),
    };
    await this.publisher.publish(ORDER_EVENTS.CANCELLED, event);
  }
}
