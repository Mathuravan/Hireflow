import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { securityHeaders } from './common/security-headers';
import { parseTrustProxyHops } from './common/trust-proxy';
import { swaggerEnabled } from './common/swagger-flag';

async function bootstrap() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set and at least 32 characters');
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const log = new Logger('Bootstrap');

  // Behind a reverse proxy every request appears to come from the proxy, so the rate limiter would count all users together.
  // Opt in with TRUST_PROXY_HOPS=<number of proxies>. Unset means off.
  const hops = parseTrustProxyHops(process.env.TRUST_PROXY_HOPS);
  if (hops === null) log.warn('TRUST_PROXY_HOPS must be a whole number from 0 to 10; ignoring it');
  else if (hops > 0) app.set('trust proxy', hops);

  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(cookieParser());
  app.enableCors({
    origin: (process.env.WEB_ORIGIN ?? '').split(',').map((s) => s.trim()).filter(Boolean), // explicit allow-list
    credentials: true,
  });
  // whitelist strips unknown props; forbidNonWhitelisted rejects them (e.g. a client-sent organizationId).
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  if (swaggerEnabled()) {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('HireFlow API').setVersion('0.1').addCookieAuth('hf_token').build(),
    );
    SwaggerModule.setup('docs', app, doc); // JSON at /docs-json -> feed to openapi-typescript on the frontend
  }

  await app.listen(Number(process.env.PORT ?? 4000));
}
bootstrap();
