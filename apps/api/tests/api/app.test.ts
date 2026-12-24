import request from 'supertest';
import { app } from '../../src/app';

describe('App & Health Routes', () => {
  it('GET /api/v1/health/live should return 200 OK', async () => {
    const res = await request(app).get('/api/v1/health/live');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /metrics should return prometheus metrics', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('interview_iq_');
  });
});
