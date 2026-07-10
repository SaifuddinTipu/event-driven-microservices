import { Controller, Get, Patch, Param, Req, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { GatewayService } from './gateway.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsGatewayController {
  private notificationsUrl: string;

  constructor(private gateway: GatewayService, private config: ConfigService) {
    const host = config.get('NOTIFICATIONS_HOST', 'localhost');
    const port = config.get('NOTIFICATIONS_PORT', '3002');
    this.notificationsUrl = `http://${host}:${port}`;
  }

  private headers(req: any) {
    return {
      'x-user-id': req.user.id,
      'x-user-email': req.user.email,
      'x-user-role': req.user.role,
      authorization: req.headers.authorization || '',
    };
  }

  @Get()
  findAll(@Req() req: any, @Query('page') page = '1', @Query('limit') limit = '20') {
    const url = `${this.notificationsUrl}/notifications?page=${page}&limit=${limit}`;
    return this.gateway.proxy('GET', url, this.headers(req));
  }

  @Patch('read-all')
  markAllRead(@Req() req: any) {
    return this.gateway.proxy('PATCH', `${this.notificationsUrl}/notifications/read-all`, this.headers(req));
  }

  @Patch(':id/read')
  markRead(@Req() req: any, @Param('id') id: string) {
    return this.gateway.proxy('PATCH', `${this.notificationsUrl}/notifications/${id}/read`, this.headers(req));
  }
}
