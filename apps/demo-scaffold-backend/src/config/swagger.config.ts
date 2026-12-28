import { DocumentBuilder } from '@nestjs/swagger';
import { SESSION_COOKIE_NAME } from '@open-kingdom/shared-backend-feature-authentication';

export const globalPrefix = 'api';

export function createSwaggerConfig(): DocumentBuilder {
  return new DocumentBuilder()
    .setTitle('Demo scaffold API')
    .setDescription('API support for the demo scaffold application')
    .setVersion('1.0')
    .addTag('demo-scaffold')
    .addCookieAuth(SESSION_COOKIE_NAME);
}
