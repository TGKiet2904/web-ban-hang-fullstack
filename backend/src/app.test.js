import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import app from './app.js';
import { requireRole } from './middleware/auth.js';

describe('API foundation', () => {
  it('returns health status', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.headers.etag).toBeUndefined();
  });
  it('rejects unauthenticated requests across admin resource routes', async () => {
    const probes = [
      request(app).get('/api/admin/overview'),
      request(app).get('/api/admin/orders'),
      request(app).get('/api/admin/orders/export.csv'),
      request(app).get('/api/admin/users'),
      request(app).get('/api/admin/feedback'),
      request(app).get('/api/admin/products'),
      request(app).get('/api/admin/inventory'),
      request(app).get('/api/admin/returns'),
      request(app).get('/api/admin/reports'),
      request(app).post('/api/admin/products').send({})
    ];
    const responses = await Promise.all(probes);
    expect(responses.map(response => response.status)).toEqual([401, 401, 401, 401, 401, 401, 401, 401, 401, 401]);
  });
  it('validates customer feedback before database insertion', async () => {
    const response = await request(app).post('/api/feedback').send({});
    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
  });
  it('forbids authenticated users without the admin role', () => {
    const req = { user: { role: 'customer' } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    requireRole('admin')(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
