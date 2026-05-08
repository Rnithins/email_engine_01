import { DynamicModule, Module } from '@nestjs/common';
import { ApplicationRole } from '../../app.module';
import { AuditModule } from '../audit/audit.module';
import { EmailController } from './email.controller';
import { EmailService, EMAIL_PROVIDER_TOKEN } from './email.service';
import { EmailWorker } from './email.worker';
import { SesEmailProvider } from './providers/ses-email.provider';
import { SmtpEmailProvider } from './providers/smtp-email.provider';
import { ConfigService } from '@nestjs/config';

@Module({})
export class EmailModule {
  static register(role: ApplicationRole): DynamicModule {
    return {
      module: EmailModule,
      global: true,
      imports: [AuditModule],
      controllers: role === 'api' ? [EmailController] : [],
      providers: [
        EmailService,
        SmtpEmailProvider,
        SesEmailProvider,
        {
          provide: EMAIL_PROVIDER_TOKEN,
          inject: [ConfigService, SmtpEmailProvider, SesEmailProvider],
          useFactory: (
            configService: ConfigService,
            smtpProvider: SmtpEmailProvider,
            sesProvider: SesEmailProvider,
          ) => {
            return configService.get<string>('email.provider') === 'ses'
              ? sesProvider
              : smtpProvider;
          },
        },
        ...(role === 'worker' ? [EmailWorker] : []),
      ],
      exports: [EmailService],
    };
  }
}
