import { Controller, Get } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

@Controller()
class TestController {
  @Get('/health')
  health() {
    return { status: 'ok' };
  }
}

describe('App E2E', () => {
  it('responds with a healthy payload', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TestController],
    }).compile();

    const app = moduleRef.createNestApplication();
    await app.init();

    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok' });

    await app.close();
  });
});
