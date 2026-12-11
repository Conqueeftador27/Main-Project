import 'dotenv/config';
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { getEnvironment } from './config/environment';

async function bootstrap(): Promise<void> {
  const env = getEnvironment();
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.enableCors({ origin: env.corsOrigins, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidUnknownValues: false,
    }),
  );
  await app.listen(env.port, env.host);
  // eslint-disable-next-line no-console
  console.log(`API listening on http://${env.host}:${env.port}/api/v1`);
}

void bootstrap();
