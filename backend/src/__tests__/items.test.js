jest.mock('fs', () => ({
  promises: {
    readFile: jest.fn(),
    writeFile: jest.fn(),
  },
}));

const request = require('supertest');
const fs = require('fs');
const app = require('../app');

const readFileMock = fs.promises.readFile;
const writeFileMock = fs.promises.writeFile;

const MOCK_ITEMS = [
  { id: 1, name: 'Laptop Pro', category: 'Electronics', price: 2499 },
  { id: 2, name: 'Headphones', category: 'Electronics', price: 399 },
  { id: 3, name: 'Desk', category: 'Furniture', price: 799 },
];

beforeEach(() => {
  readFileMock.mockReset();
  writeFileMock.mockReset();
  readFileMock.mockResolvedValue(JSON.stringify(MOCK_ITEMS));
});

describe('GET /api/items', () => {
  it('returns all items when no query params (happy path)', async () => {
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('items');
    expect(res.body.items).toHaveLength(3);
    expect(res.body.total).toBe(3);
    expect(res.body.page).toBe(1);
    expect(res.body.totalPages).toBe(1);
    expect(res.body.items[0].name).toBe('Laptop Pro');
  });

  it('filters by search param q', async () => {
    const res = await request(app).get('/api/items').query({ q: 'lap' });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].name).toBe('Laptop Pro');
    expect(res.body.total).toBe(1);
  });

  it('returns empty list when q matches nothing', async () => {
    const res = await request(app).get('/api/items').query({ q: 'xyznone' });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(0);
    expect(res.body.total).toBe(0);
  });

  it('paginates with page and limit', async () => {
    const res = await request(app).get('/api/items').query({ page: 2, limit: 2 });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].name).toBe('Desk');
    expect(res.body.page).toBe(2);
    expect(res.body.limit).toBe(2);
    expect(res.body.totalPages).toBe(2);
  });

  it('returns 500 when read fails', async () => {
    readFileMock.mockRejectedValueOnce(new Error('ENOENT'));
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('error');
  });
});

describe('GET /api/items/:id', () => {
  it('returns item by id (happy path)', async () => {
    const res = await request(app).get('/api/items/1');
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(1);
    expect(res.body.name).toBe('Laptop Pro');
  });

  it('returns 404 when item not found', async () => {
    const res = await request(app).get('/api/items/999');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  it('returns 400 for invalid id', async () => {
    const res = await request(app).get('/api/items/abc');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid/i);
  });

  it('returns 500 when read fails', async () => {
    readFileMock.mockRejectedValueOnce(new Error('ENOENT'));
    const res = await request(app).get('/api/items/1');
    expect(res.status).toBe(500);
  });
});

describe('POST /api/items', () => {
  it('creates item and returns 201 (happy path)', async () => {
    const newItem = { name: 'Keyboard', category: 'Electronics', price: 99 };
    const res = await request(app).post('/api/items').send(newItem);
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.name).toBe('Keyboard');
    expect(res.body.category).toBe('Electronics');
    expect(res.body.price).toBe(99);
    expect(writeFileMock).toHaveBeenCalledTimes(1);
    const written = JSON.parse(writeFileMock.mock.calls[0][1]);
    expect(written).toHaveLength(4);
    expect(written[3].name).toBe('Keyboard');
  });

  it('returns 400 for invalid payload', async () => {
    const res = await request(app)
      .post('/api/items')
      .set('Content-Type', 'application/json')
      .send('[1, 2, 3]');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid/i);
  });

  it('returns 500 when write fails', async () => {
    writeFileMock.mockRejectedValueOnce(new Error('EACCES'));
    const res = await request(app).post('/api/items').send({ name: 'X', category: 'Y', price: 1 });
    expect(res.status).toBe(500);
  });
});
