import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { EmailProvider, EmailSendPayload } from './email-provider.interface';

@Injectable()
export class SmtpEmailProvider implements EmailProvider {
  private readonly transporter;
  private readonly fromAddress: string;

  constructor(configService: ConfigService) {
    this.fromAddress = configService.get<string>('email.smtp.from') ?? '';
    this.transporter = nodemailer.createTransport({
      host: configService.get<string>('email.smtp.host'),
      port: configService.get<number>('email.smtp.port'),
      secure: false,
      auth: configService.get<string>('email.smtp.user')
        ? {
            user: configService.get<string>('email.smtp.user'),
            pass: configService.get<string>('email.smtp.pass'),
          }
        : undefined,
    });
  }

  async send(payload: EmailSendPayload) {
    const result = await this.transporter.sendMail({
      from: this.fromAddress,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
      headers: payload.headers,
    });

    return { providerMessageId: result.messageId };
  }
}
