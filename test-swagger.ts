import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './apps/demo-scaffold-backend/src/app/app.module';
import {
  createSwaggerConfig,
  globalPrefix,
} from './apps/demo-scaffold-backend/src/config/swagger.config';

async function test() {
  console.log('Creating Nest app...');
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix(globalPrefix);
  const config = createSwaggerConfig().build();
  try {
    console.log('Generating Swagger document...');
    const document = SwaggerModule.createDocument(app, config);
    console.log('Success!');
    // Check for twin paths
    const paths = Object.keys(document.paths);
    console.log(`Total paths: ${paths.length}`);
    const twinPaths = paths.filter((p) => p.includes('twin'));
    console.log(`Twin paths: ${twinPaths.length}`);
    if (twinPaths.length > 0) {
      console.log(twinPaths);
    }
    await app.close();
    process.exit(0);
  } catch (error) {
    console.error('Error generating Swagger:', error);
    console.error(error.stack);
    await app.close();
    process.exit(1);
  }
}

test().catch(console.error);
