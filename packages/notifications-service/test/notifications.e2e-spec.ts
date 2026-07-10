import request from 'supertest';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe, Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { Notification } from '../src/notifications/notification.entity';
import { NotificationsModule } from '../src/notifications/notifications.module';
import { NotificationsConsumer } from '../src/notifications/notifications.consumer';
import { MailService } from '../src/notifications/mail.service';
import { RABBITMQ_PUBLISHER } from '@ms/shared';

const mockPublisher = { publish: jest.fn().mockResolvedValue(undefined) };
const mockMailService = { sendMail: jest.fn().mockResolvedValue(undefined) };

@Global()
@Module({
  providers: [{ provide: RABBITMQ_PUBLISHER, useValue: mockPublisher }],
  exports: [RABBITMQ_PUBLISHER],
})
class MockRabbitMQModule {}

const mockConsumer = { onModuleInit: jest.fn() };

describe('Notifications (e2e)', () => {
  let app: INestApplication;
  let notifId: string;
  const userId = 'user-test-123';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TypeOrmModule.forRoot({
          type: 'better-sqlite3' as any,
          database: ':memory:',
          entities: [Notification],
          synchronize: true,
          dropSchema: true,
        }),
        MockRabbitMQModule,
        NotificationsModule,
      ],
    })
      .overrideProvider(NotificationsConsumer)
      .useValue(mockConsumer)
      .overrideProvider(MailService)
      .useValue(mockMailService)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => { if (app) await app.close(); });

  it('order.created event → creates notification and sends email', async () => {
    const { NotificationsService } = require('../src/notifications/notifications.service');
    const service = app.get(NotificationsService);
    const notif = await service.createAndNotify(
      userId, 'order.created', 'Order Placed',
      'Your order #order-1 has been placed.',
      'test@test.com', { orderId: 'order-1' },
    );
    expect(notif.id).toBeDefined();
    notifId = notif.id;
    expect(mockMailService.sendMail).toHaveBeenCalled();
  });

  it('order.confirmed event → creates notification', async () => {
    const { NotificationsService } = require('../src/notifications/notifications.service');
    const service = app.get(NotificationsService);
    const notif = await service.createAndNotify(
      userId, 'order.confirmed', 'Order Confirmed',
      'Your order #order-1 has been confirmed.',
      'test@test.com', { orderId: 'order-1' },
    );
    expect(notif.type).toBe('order.confirmed');
  });

  it('GET /notifications → returns user notifications', async () => {
    const res = await request(app.getHttpServer())
      .get('/notifications')
      .set('x-user-id', userId);
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.total).toBeGreaterThanOrEqual(2);
  });

  it('PATCH /notifications/:id/read → marks notification as read', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/notifications/${notifId}/read`)
      .set('x-user-id', userId);
    expect(res.status).toBe(200);
    expect(res.body.read).toBe(true);
  });

  it('PATCH /notifications/read-all → marks all read', async () => {
    const res = await request(app.getHttpServer())
      .patch('/notifications/read-all')
      .set('x-user-id', userId);
    expect(res.status).toBe(200);
    expect(res.body.message).toContain('read');
  });
});
