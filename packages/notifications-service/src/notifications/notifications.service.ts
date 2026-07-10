import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './notification.entity';
import { MailService } from './mail.service';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification) private notifRepo: Repository<Notification>,
    private mailService: MailService,
  ) {}

  async createAndNotify(userId: string, type: string, title: string, body: string, email: string, metadata?: any) {
    const notif = this.notifRepo.create({ userId, type, title, body, metadata });
    await this.notifRepo.save(notif);
    await this.mailService.sendMail(email, title, body);
    return notif;
  }

  async findAll(userId: string, page = 1, limit = 20) {
    const [items, total] = await this.notifRepo.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { items, total, page, limit };
  }

  async markRead(id: string, userId: string) {
    const notif = await this.notifRepo.findOne({ where: { id } });
    if (!notif) throw new NotFoundException('Notification not found');
    if (notif.userId !== userId) throw new NotFoundException('Notification not found');
    await this.notifRepo.update(id, { read: true });
    return { ...notif, read: true };
  }

  async markAllRead(userId: string) {
    await this.notifRepo.update({ userId, read: false }, { read: true });
    return { message: 'All notifications marked as read' };
  }
}
