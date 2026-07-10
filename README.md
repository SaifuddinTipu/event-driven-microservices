# Event-Driven Microservices

![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=flat&logo=nestjs&logoColor=white)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-FF6600?style=flat&logo=rabbitmq&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white)
![TypeORM](https://img.shields.io/badge/TypeORM-FE0902?style=flat)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white)
![Jest](https://img.shields.io/badge/Jest-C21325?style=flat&logo=jest&logoColor=white)

Production-grade event-driven microservices system with async inter-service communication via RabbitMQ topic exchange, database-per-service isolation, and an API Gateway for JWT auth and request routing.

## Architecture

```
                    ┌─────────────────┐
   Client ────────► │   API Gateway   │ :3000
                    │  (JWT + proxy)  │
                    └────────┬────────┘
                             │ HTTP proxy
          ┌──────────────────┼──────────────────┐
          ▼                  ▼                  ▼
  ┌───────────────┐  ┌───────────────┐  ┌─────────────────────┐
  │ orders-svc    │  │ inventory-svc │  │ notifications-svc   │
  │ :3001         │  │ :3003         │  │ :3002               │
  │ orders_db     │  │ inventory_db  │  │ notifications_db    │
  └───────┬───────┘  └───────┬───────┘  └─────────────────────┘
          │                  │                  ▲
          └──────────────────┴──────────────────┘
                    RabbitMQ topic exchange
                         ms.events
```

## Event Flow

```
POST /orders  →  api-gateway  →  orders-service
                                      │
                          order.created (RabbitMQ)
                         ╱                        ╲
              inventory-service            notifications-service
           (reserve stock)              (send email + in-app notif)
                  │
    inventory.reserved / inventory.reservation_failed
                  │
          orders-service
        (confirmed / cancelled)
                  │
          order.confirmed / order.cancelled
                  │
          notifications-service
        (send confirmation / cancellation email)
```

## Services

| Service | Port | Database | Responsibility |
|---------|------|----------|---------------|
| `api-gateway` | 3000 | — | JWT auth, HTTP proxy, rate limiting |
| `orders-service` | 3001 | orders_db | Order lifecycle, user auth |
| `inventory-service` | 3003 | inventory_db | Stock tracking, reservations |
| `notifications-service` | 3002 | notifications_db | In-app notifications + email |

## RabbitMQ Events

| Routing Key | Producer | Consumers |
|-------------|----------|-----------|
| `order.created` | orders-service | inventory-service, notifications-service |
| `order.confirmed` | orders-service | notifications-service |
| `order.cancelled` | orders-service | inventory-service, notifications-service |
| `order.fulfilled` | orders-service | inventory-service, notifications-service |
| `inventory.reserved` | inventory-service | orders-service |
| `inventory.reservation_failed` | inventory-service | orders-service |

## Local Development

```bash
cp .env.example .env
docker-compose up -d
# Start each service in a separate terminal:
npm run start:orders
npm run start:inventory
npm run start:notifications
npm run start:gateway
```

**URLs:**
- API Gateway: http://localhost:3000
- Gateway Swagger: http://localhost:3000/api/docs
- Orders Swagger: http://localhost:3001/api/docs
- Inventory Swagger: http://localhost:3003/api/docs
- Notifications Swagger: http://localhost:3002/api/docs
- RabbitMQ Management: http://localhost:15672 (guest/guest)

## Tests

```bash
# Each service independently:
cd packages/orders-service && npx jest --config test/jest-e2e.json
cd packages/inventory-service && npx jest --config test/jest-e2e.json
cd packages/notifications-service && npx jest --config test/jest-e2e.json
```

16 integration tests across all services using SQLite in-memory + mocked RabbitMQ.

## API Endpoints (via Gateway)

| Group | Route |
|-------|-------|
| Auth | `POST /auth/register` · `POST /auth/login` · `POST /auth/refresh` |
| Orders | `POST /orders` · `GET /orders` · `GET /orders/:id` · `POST /orders/:id/cancel` |
| Products | `POST /products` · `GET /products` · `PATCH /products/:id/stock` |
| Notifications | `GET /notifications` · `PATCH /notifications/:id/read` · `PATCH /notifications/read-all` |
| Health | `GET /health` (each service + gateway aggregated) |
