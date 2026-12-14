import { Body, Controller, Get, HttpStatus, INestApplication, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { IsString, MinLength } from 'class-validator';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Public } from '../src/auth/public.decorator';
import { AppException } from '../src/common/app-exception';

// Test-only routes to exercise the validation pipe and error filter.
class EchoDto {
  @IsString()
  @MinLength(3)
  username!: string;
}

@Public()
@Controller('__test')
class TestController {
  @Post('echo')
  echo(@Body() dto: EchoDto) {
    return { data: dto };
  }

  @Get('business-error')
  businessError(): never {
    throw new AppException('QUIZ_LOCKED', 'Watch the video again.', HttpStatus.CONFLICT);
  }

  @Get('crash')
  crash(): never {
    throw new Error('SELECT * FROM secret_table');
  }
}

describe('HTTP foundation (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestController],
    }).compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns the data envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.data).toMatchObject({ status: 'ok', database: 'up' });
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
  });

  it('sets security headers and hides the framework', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('creates a request id, or reuses a well-formed incoming one', async () => {
    const created = await request(app.getHttpServer()).get('/api/v1/health');
    expect(created.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);

    const reused = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Request-Id', 'proxy-abc-12345');
    expect(reused.headers['x-request-id']).toBe('proxy-abc-12345');

    const rejected = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Request-Id', '<script>');
    expect(rejected.headers['x-request-id']).not.toBe('<script>');
  });

  it('unknown routes return a NOT_FOUND error envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('routes outside /api/v1 are not served', async () => {
    await request(app.getHttpServer()).get('/health').expect(404);
  });

  it('validation errors list each field; unknown properties are rejected', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test/echo')
      .send({ username: 'ab', isAdmin: true })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['username', 'isAdmin']));
  });

  it('malformed JSON returns a 400 error envelope', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test/echo')
      .set('Content-Type', 'application/json')
      .send('{"username":')
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('business errors keep their stable code', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/__test/business-error').expect(409);
    expect(res.body.error).toMatchObject({ code: 'QUIZ_LOCKED', message: 'Watch the video again.' });
  });

  it('unexpected errors never leak internals', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/__test/crash').expect(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('secret_table');
  });
});
