import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set and at least 32 characters');
  }
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  app.enableCors({
    origin: (process.env.WEB_ORIGIN ?? '').split(',').map((s) => s.trim()).filter(Boolean), // explicit allow-list
    credentials: true,
  });
  // whitelist strips unknown props; forbidNonWhitelisted rejects them (e.g. a client-sent organizationId).
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('HireFlow API').setVersion('0.1').addCookieAuth('hf_token').build());
  SwaggerModule.setup('docs', app, doc); // JSON at /docs-json -> feed to openapi-typescript on the frontend

  await app.listen(Number(process.env.PORT ?? 4000));
}
bootstrap();
