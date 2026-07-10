import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private httpService: HttpService, private config: ConfigService) {}

  @Get()
  async check() {
    const services = [
      { name: 'orders-service', url: `http://${this.config.get('ORDERS_HOST', 'localhost')}:${this.config.get('ORDERS_PORT', '3001')}/health` },
      { name: 'inventory-service', url: `http://${this.config.get('INVENTORY_HOST', 'localhost')}:${this.config.get('INVENTORY_PORT', '3003')}/health` },
      { name: 'notifications-service', url: `http://${this.config.get('NOTIFICATIONS_HOST', 'localhost')}:${this.config.get('NOTIFICATIONS_PORT', '3002')}/health` },
    ];

    const checks: Record<string, string> = {};
    for (const svc of services) {
      try {
        await firstValueFrom(this.httpService.get(svc.url, { timeout: 2000 }));
        checks[svc.name] = 'ok';
      } catch {
        checks[svc.name] = 'unreachable';
      }
    }

    return { status: 'ok', service: 'api-gateway', timestamp: new Date().toISOString(), checks };
  }
}
