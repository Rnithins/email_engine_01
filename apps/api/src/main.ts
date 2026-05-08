import 'reflect-metadata';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { MetricsInterceptor } from './common/interceptors/metrics.interceptor';
import { SerializationInterceptor } from './common/interceptors/serialization.interceptor';
import { TraceInterceptor } from './common/interceptors/trace.interceptor';
import { RolesGuard } from './common/guards/roles.guard';

async function bootstrap() {
  const app = await NestFactory.create(AppModule.register('api'), {
    bufferLogs: true,
  });

  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN?.split(',') ?? ['http://localhost'],
    credentials: true,
  });
  app.setGlobalPrefix(process.env.API_PREFIX ?? 'api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(app.get(AllExceptionsFilter));
  app.useGlobalInterceptors(
    app.get(TraceInterceptor),
    app.get(MetricsInterceptor),
    new SerializationInterceptor(),
  );
  app.useGlobalGuards(app.get(JwtAuthGuard), app.get(RolesGuard));

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Upload Email Platform API')
    .setDescription('Production-grade CSV/XLSX upload and email automation API')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.APP_PORT ?? 4000);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
