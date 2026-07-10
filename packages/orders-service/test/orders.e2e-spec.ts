import request from 'supertest';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe, Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { User } from '../src/users/user.entity';
import { Order } from '../src/orders/order.entity';
import { OrderItem } from '../src/orders/order-item.entity';
import { UsersModule } from '../src/users/users.module';
import { OrdersModule } from '../src/orders/orders.module';
import { OrdersConsumer } from '../src/orders/orders.consumer';
import { RABBITMQ_PUBLISHER } from '@ms/shared';

const mockPublisher = { publish: jest.fn().mockResolvedValue(undefined) };

@Global()
@Module({
  providers: [{ provide: RABBITMQ_PUBLISHER, useValue: mockPublisher }],
  exports: [RABBITMQ_PUBLISHER],
})
class MockRabbitMQModule {}

const mockConsumer = { onModuleInit: jest.fn() };

describe('Orders (e2e)', () => {
  let app: INestApplication;
  let userId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TypeOrmModule.forRoot({
          type: 'better-sqlite3' as any,
          database: ':memory:',
          entities: [User, Order, OrderItem],
          synchronize: true,
          dropSchema: true,
        }),
        JwtModule.register({ secret: 'test-secret', global: true }),
        MockRabbitMQModule,
        UsersModule,
        OrdersModule,
      ],
    })
      .overrideProvider(OrdersConsumer)
      .useValue(mockConsumer)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => { if (app) await app.close(); });

  it('POST /internal/users/register → 201', async () => {
    const res = await request(app.getHttpServer())
      .post('/internal/users/register')
      .send({ email: 'test@orders.dev', password: 'password123', firstName: 'Test', lastName: 'User' });
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeDefined();
    userId = res.body.user.id;
  });

  it('POST /orders → 201 and publishes order.created', async () => {
    mockPublisher.publish.mockClear();
    const res = await request(app.getHttpServer())
      .post('/orders')
      .set('x-user-id', userId)
      .send({ items: [{ productId: 'prod-1', productName: 'Widget', quantity: 2, unitPrice: 9.99 }] });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(mockPublisher.publish).toHaveBeenCalledWith('order.created', expect.objectContaining({ orderId: res.body.id }));
  });

  it('GET /orders → lists user orders', async () => {
    const res = await request(app.getHttpServer())
      .get('/orders')
      .set('x-user-id', userId);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('POST /orders/:id/cancel → 200 and publishes order.cancelled', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/orders')
      .set('x-user-id', userId)
      .send({ items: [{ productId: 'prod-2', productName: 'Gadget', quantity: 1, unitPrice: 49.99 }] });
    const orderId = createRes.body.id;

    mockPublisher.publish.mockClear();
    const cancelRes = await request(app.getHttpServer())
      .post(`/orders/${orderId}/cancel`)
      .set('x-user-id', userId)
      .send({ reason: 'Changed my mind' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe('cancelled');
    expect(mockPublisher.publish).toHaveBeenCalledWith('order.cancelled', expect.objectContaining({ orderId }));
  });

  it('POST /orders/:id/cancel with wrong user → 403', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/orders')
      .set('x-user-id', userId)
      .send({ items: [{ productId: 'prod-3', productName: 'Thing', quantity: 1, unitPrice: 5.00 }] });
    const orderId = createRes.body.id;

    const res = await request(app.getHttpServer())
      .post(`/orders/${orderId}/cancel`)
      .set('x-user-id', 'different-user-id')
      .send({ reason: 'nope' });
    expect(res.status).toBe(403);
  });
});
