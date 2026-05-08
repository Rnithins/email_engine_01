import path from 'node:path';
import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { appConfig } from './common/config/app.config';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { RolesGuard } from './common/guards/roles.guard';
import { MetricsInterceptor } from './common/interceptors/metrics.interceptor';
import { TraceInterceptor } from './common/interceptors/trace.interceptor';
import { MetricsModule } from './common/metrics/metrics.module';
import { MetricsService } from './common/metrics/metrics.service';
import { PrismaModule } from './common/prisma.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { EmailModule } from './modules/email/email.module';
import { HealthModule } from './modules/health/health.module';
import { ImportsModule } from './modules/imports/imports.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { ProcessingModule } from './modules/processing/processing.module';
import { QueueModule } from './modules/queue/queue.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { SegmentsModule } from './modules/segments/segments.module';
import { SuppressionModule } from './modules/suppression/suppression.module';
import { TagsModule } from './modules/tags/tags.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { UsersModule } from './modules/users/users.module';

export type ApplicationRole = 'api' | 'worker';

const repoRoot = path.resolve(__dirname, '../../../');
const envFilePath = Array.from(
  new Set([
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(process.cwd(), '.env'),
    path.resolve(repoRoot, '.env.local'),
    path.resolve(repoRoot, '.env'),
  ]),
);

@Module({})
export class AppModule {
  static register(role: ApplicationRole): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath,
          load: [appConfig],
        }),
        PrismaModule,
        MetricsModule,
        LoggerModule.forRoot({
          pinoHttp: {
            autoLogging: role === 'api',
            transport:
              process.env.NODE_ENV !== 'production'
                ? {
                    target: 'pino-pretty',
                    options: {
                      singleLine: true,
                      translateTime: 'SYS:standard',
                    },
                  }
                : undefined,
            redact: ['req.headers.authorization', 'req.headers.cookie'],
          },
        }),
        UsersModule,
        AuthModule,
        UploadsModule,
        JobsModule,
        ImportsModule,
        ContactsModule,
        TagsModule,
        SegmentsModule,
        SuppressionModule,
        AuditModule,
        EmailModule.register(role),
        QueueModule.register(role),
        ProcessingModule.register(role),
        RealtimeModule.register(role),
        HealthModule.register(role),
      ],
      providers: [
        AllExceptionsFilter,
        TraceInterceptor,
        MetricsInterceptor,
        RolesGuard,
      ],
    };
  }
}
