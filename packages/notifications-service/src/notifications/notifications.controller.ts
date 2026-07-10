import { Controller, Get, Patch, Param, Req, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private notificationsService: NotificationsService) {}

  @Get()
  findAll(@Req() req: any, @Query('page') page = '1', @Query('limit') limit = '20') {
    const userId = req.headers['x-user-id'];
    return this.notificationsService.findAll(userId, +page, +limit);
  }

  @Patch('read-all')
  markAllRead(@Req() req: any) {
    const userId = req.headers['x-user-id'];
    return this.notificationsService.markAllRead(userId);
  }

  @Patch(':id/read')
  markRead(@Req() req: any, @Param('id') id: string) {
    const userId = req.headers['x-user-id'];
    return this.notificationsService.markRead(id, userId);
  }
}
