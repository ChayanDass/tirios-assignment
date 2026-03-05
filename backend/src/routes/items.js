const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const router = express.Router();

// Data file path: from backend/src/routes -> project root/data/items.json
const DATA_PATH = path.join(__dirname, '../../../data/items.json');

/**
 * Read items from disk (non-blocking).
 * @returns {Promise<Array>} Parsed items array
 */
async function readData() {
  const raw = await fs.readFile(DATA_PATH, 'utf8');
  return JSON.parse(raw);
}

/**
 * Write items to disk (non-blocking).
 * @param {Array} data - Items array to persist
 */
async function writeData(data) {
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
}

// GET /api/items — list with optional search (q), pagination (page, limit)
router.get('/', async (req, res, next) => {
  try {
    const data = await readData();
    const { limit, page, q } = req.query;

    let results = data;

    if (q && typeof q === 'string') {
      const term = q.toLowerCase().trim();
      results = results.filter((item) =>
        item.name.toLowerCase().includes(term)
      );
    }

    const total = results.length;
    const limitNum = limit ? Math.max(1, parseInt(limit, 10) || 10) : total;
    const pageNum = page ? Math.max(1, parseInt(page, 10) || 1) : 1;
    const offset = (pageNum - 1) * limitNum;
    const paginated = results.slice(offset, offset + limitNum);

    res.json({
      items: paginated,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/:id
router.get('/:id', async (req, res, next) => {
  try {
    const data = await readData();
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      const err = new Error('Invalid id');
      err.status = 400;
      throw err;
    }
    const item = data.find((i) => i.id === id);
    if (!item) {
      const err = new Error('Item not found');
      err.status = 404;
      throw err;
    }
    res.json(item);
  } catch (err) {
    next(err);
  }
});

// POST /api/items
router.post('/', async (req, res, next) => {
  try {
    const item = req.body;
    if (item == null || typeof item !== 'object' || Array.isArray(item)) {
      const err = new Error('Invalid payload');
      err.status = 400;
      throw err;
    }
    const data = await readData();
    item.id = Date.now();
    data.push(item);
    await writeData(data);
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
