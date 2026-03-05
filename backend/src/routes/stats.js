const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

// Same data path as items route: project root/data/items.json
const DATA_PATH = path.join(__dirname, '../../../data/items.json');

let cachedStats = null;
let watcher = null;

/**
 * Compute stats from items array. Uses same logic as before for consistency.
 */
function computeStats(items) {
  if (!items || items.length === 0) {
    return { total: 0, averagePrice: 0 };
  }
  const total = items.length;
  const averagePrice =
    items.reduce((acc, cur) => acc + (cur.price ?? 0), 0) / total;
  return { total, averagePrice };
}

/**
 * Load stats from disk and cache them. Reused when file changes (watcher invalidates).
 */
function loadAndCacheStats(callback) {
  fs.readFile(DATA_PATH, 'utf8', (err, raw) => {
    if (err) return callback(err);
    try {
      const items = JSON.parse(raw);
      cachedStats = computeStats(items);
      callback(null, cachedStats);
    } catch (parseErr) {
      callback(parseErr);
    }
  });
}

/**
 * Ensure file watcher is active so cache is invalidated when data changes.
 */
function ensureWatcher() {
  if (watcher) return;
  try {
    watcher = fs.watch(path.dirname(DATA_PATH), (event, filename) => {
      if (filename === path.basename(DATA_PATH)) {
        cachedStats = null;
      }
    });
  } catch (_) {
    // Watch may fail in some environments; cache still works, just won't auto-invalidate
  }
}

// GET /api/stats — cached; recomputes only when data file changes
router.get('/', (req, res, next) => {
  ensureWatcher();

  if (cachedStats !== null) {
    return res.json(cachedStats);
  }

  loadAndCacheStats((err, stats) => {
    if (err) return next(err);
    res.json(stats);
  });
});

module.exports = router;
