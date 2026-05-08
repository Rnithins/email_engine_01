import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

async function bootstrapWorker() {
  const app = await NestFactory.createApplicationContext(
    AppModule.register('worker'),
    { bufferLogs: true },
  );
  app.useLogger(app.get(Logger));
  app.get(Logger).log('Worker application context started');
}

void bootstrapWorker();
