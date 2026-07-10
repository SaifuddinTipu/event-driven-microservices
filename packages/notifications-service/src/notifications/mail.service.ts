import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private config: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: config.get('MAIL_HOST', 'smtp.ethereal.email'),
      port: +config.get('MAIL_PORT', '587'),
      auth: {
        user: config.get('MAIL_USER', ''),
        pass: config.get('MAIL_PASS', ''),
      },
    });
  }

  async sendMail(to: string, subject: string, text: string) {
    try {
      const info = await this.transporter.sendMail({
        from: this.config.get('MAIL_FROM', 'noreply@shop.dev'),
        to,
        subject,
        text,
      });
      this.logger.log(`Email sent to ${to}: ${nodemailer.getTestMessageUrl(info)}`);
    } catch (err) {
      this.logger.warn(`Email failed: ${err.message}`);
    }
  }
}
