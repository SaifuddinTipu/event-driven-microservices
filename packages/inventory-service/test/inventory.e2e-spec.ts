import request from 'supertest';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe, Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { Product } from '../src/products/product.entity';
import { StockReservation } from '../src/products/stock-reservation.entity';
import { ProductsModule } from '../src/products/products.module';
import { InventoryConsumer } from '../src/products/inventory.consumer';
import { RABBITMQ_PUBLISHER } from '@ms/shared';

const mockPublisher = { publish: jest.fn().mockResolvedValue(undefined) };

@Global()
@Module({
  providers: [{ provide: RABBITMQ_PUBLISHER, useValue: mockPublisher }],
  exports: [RABBITMQ_PUBLISHER],
})
class MockRabbitMQModule {}

const mockConsumer = { onModuleInit: jest.fn() };

describe('Inventory (e2e)', () => {
  let app: INestApplication;
  let productId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TypeOrmModule.forRoot({
          type: 'better-sqlite3' as any,
          database: ':memory:',
          entities: [Product, StockReservation],
          synchronize: true,
          dropSchema: true,
        }),
        MockRabbitMQModule,
        ProductsModule,
      ],
    })
      .overrideProvider(InventoryConsumer)
      .useValue(mockConsumer)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => { if (app) await app.close(); });

  it('POST /products as admin → 201', async () => {
    const res = await request(app.getHttpServer())
      .post('/products')
      .set('x-user-role', 'admin')
      .send({ name: 'Widget', price: 9.99, stock: 100 });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    productId = res.body.id;
  });

  it('GET /products → lists products', async () => {
    const res = await request(app.getHttpServer()).get('/products');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('PATCH /products/:id/stock → adjusts stock', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/products/${productId}/stock`)
      .set('x-user-role', 'admin')
      .send({ stock: 50 });
    expect(res.status).toBe(200);
    expect(+res.body.stock).toBe(50);
  });

  it('order.created with sufficient stock → publishes inventory.reserved', async () => {
    mockPublisher.publish.mockClear();
    const { ProductsService } = require('../src/products/products.service');
    const service = app.get(ProductsService);
    await service.reserveStock({
      orderId: 'order-1',
      customerId: 'user-1',
      customerEmail: 'test@test.com',
      items: [{ productId, productName: 'Widget', quantity: 5, unitPrice: 9.99 }],
      totalAmount: 49.95,
      createdAt: new Date(),
    });
    expect(mockPublisher.publish).toHaveBeenCalledWith('inventory.reserved', expect.objectContaining({ orderId: 'order-1' }));
  });

  it('order.created with insufficient stock → publishes inventory.reservation_failed', async () => {
    mockPublisher.publish.mockClear();
    const { ProductsService } = require('../src/products/products.service');
    const service = app.get(ProductsService);
    await service.reserveStock({
      orderId: 'order-2',
      customerId: 'user-1',
      customerEmail: 'test@test.com',
      items: [{ productId, productName: 'Widget', quantity: 9999, unitPrice: 9.99 }],
      totalAmount: 99990,
      createdAt: new Date(),
    });
    expect(mockPublisher.publish).toHaveBeenCalledWith('inventory.reservation_failed', expect.objectContaining({ orderId: 'order-2' }));
  });

  it('releaseStock → releases reservations', async () => {
    const { ProductsService } = require('../src/products/products.service');
    const service = app.get(ProductsService);
    await service.releaseStock('order-1');
    const product = await request(app.getHttpServer()).get(`/products/${productId}`);
    expect(+product.body.reservedStock).toBe(0);
  });
});
