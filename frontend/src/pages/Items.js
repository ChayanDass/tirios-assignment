import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FixedSizeList as List } from 'react-window';
import { useData } from '../state/DataContext';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const ROW_HEIGHT = 52;
const LIST_HEIGHT = 420;

// Row renderer for FixedSizeList (v1): receives index, style, data
function ItemRow({ index, style, data }) {
  const item = data?.items?.[index];
  if (!item) return null;
  return (
    <div style={style} className="item-row">
      <Link
        to={`/items/${item.id}`}
        className="item-link"
        style={{ display: 'block', padding: '12px 16px' }}
      >
        <span className="item-name">{item.name}</span>
        <span className="item-meta" aria-hidden="true">
          {item.category} · ${item.price}
        </span>
      </Link>
    </div>
  );
}

function SkeletonRow({ style }) {
  return (
    <div style={style} className="skeleton-row" aria-hidden="true">
      <span className="skeleton-line" style={{ width: '50%' }} />
      <span className="skeleton-line" style={{ width: '25%' }} />
    </div>
  );
}

function Items() {
  const {
    items,
    total,
    page,
    totalPages,
    limit,
    loading,
    error,
    fetchItems,
  } = useData();

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Fetch items: abort on unmount to avoid memory leak
  useEffect(() => {
    const controller = new AbortController();
    fetchItems({
      signal: controller.signal,
      page: 1,
      limit,
      q: searchQuery,
    });
    return () => controller.abort();
  }, [searchQuery, limit, fetchItems]);

  // Fetch stats from GET /api/stats (cached on backend)
  useEffect(() => {
    const controller = new AbortController();
    setStatsLoading(true);
    fetch(`${API_BASE}/stats`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(res.statusText))))
      .then((data) => {
        if (!controller.signal.aborted) setStats(data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError' && !controller.signal.aborted) setStats(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setStatsLoading(false);
      });
    return () => controller.abort();
  }, []);

  const goToPage = useCallback(
    (newPage) => {
      if (newPage < 1 || newPage > totalPages) return;
      const controller = new AbortController();
      fetchItems({
        signal: controller.signal,
        page: newPage,
        limit,
        q: searchQuery,
      });
    },
    [totalPages, limit, searchQuery, fetchItems]
  );

  const itemCount = items.length;
  const showList = itemCount > 0 && !loading;

  return (
    <div className="items-page" style={{ maxWidth: 640, margin: '0 auto', padding: 24 }}>
      <header className="items-header" style={{ marginBottom: 20 }}>
        <h1 style={{ margin: '0 0 12px', fontSize: '1.5rem' }}>Items</h1>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <input
            type="search"
            placeholder="Search by name…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search items by name"
            className="search-input"
            style={{
              padding: '10px 14px',
              fontSize: 16,
              border: '1px solid #ccc',
              borderRadius: 8,
              minWidth: 220,
            }}
          />
          {!loading && (
            <span style={{ fontSize: 14, color: '#666' }} aria-live="polite">
              {total} result{total !== 1 ? 's' : ''}
            </span>
          )}
        </div>
        {/* Stats from GET /api/stats — cached on backend */}
        <div className="stats-bar" style={{ fontSize: 14, color: '#555' }} role="region" aria-label="Statistics">
          {statsLoading && <span>Loading stats…</span>}
          {!statsLoading && stats != null && (
            <span>
              <strong>Catalog:</strong> {stats.total} items · <strong>Avg price:</strong> ${typeof stats.averagePrice === 'number' ? stats.averagePrice.toFixed(2) : '—'}
            </span>
          )}
        </div>
      </header>

      {error && (
        <div role="alert" className="items-error" style={{ padding: 12, marginBottom: 16, background: '#f8d7da', color: '#721c24', borderRadius: 8 }}>
          {error}
        </div>
      )}

      {loading && items.length === 0 && (
        <div className="items-loading" aria-busy="true">
          <p style={{ color: '#666', marginBottom: 8 }}>Loading…</p>
          <div className="skeleton-list" style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonRow key={i} style={{ height: ROW_HEIGHT }} />
            ))}
          </div>
        </div>
      )}

      {showList && (
        <>
          <div className="virtual-list-container" style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }} role="list" aria-label="Items">
            <List
              height={Math.min(LIST_HEIGHT, itemCount * ROW_HEIGHT)}
              itemCount={itemCount}
              itemSize={ROW_HEIGHT}
              width="100%"
              itemData={{ items }}
              aria-label="Items"
            >
              {ItemRow}
            </List>
          </div>

          {totalPages > 1 && (
            <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 20 }} aria-label="Pagination">
              <button
                type="button"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
                aria-label="Previous page"
                style={{ padding: '8px 16px', border: '1px solid #ccc', borderRadius: 6, background: '#fff', cursor: page <= 1 ? 'not-allowed' : 'pointer', opacity: page <= 1 ? 0.6 : 1 }}
              >
                Previous
              </button>
              <span style={{ fontSize: 14, color: '#666' }} aria-live="polite">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => goToPage(page + 1)}
                disabled={page >= totalPages}
                aria-label="Next page"
                style={{ padding: '8px 16px', border: '1px solid #ccc', borderRadius: 6, background: '#fff', cursor: page >= totalPages ? 'not-allowed' : 'pointer', opacity: page >= totalPages ? 0.6 : 1 }}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}

      {!loading && !error && items.length === 0 && searchQuery && (
        <p style={{ color: '#666' }}>No items match your search.</p>
      )}
      {!loading && !error && items.length === 0 && !searchQuery && (
        <p style={{ color: '#666' }}>No items yet.</p>
      )}
    </div>
  );
}

export default Items;
