import React, { createContext, useCallback, useContext, useState } from 'react';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const DataContext = createContext();

export function DataProvider({ children }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [limit] = useState(20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Fetch items from backend. Supports pagination (page, limit) and search (q).
   * Accepts optional AbortSignal; only updates state if signal is not aborted (avoids setState after unmount).
   */
  const fetchItems = useCallback(
    async ({ signal, page: pageNum = 1, limit: limitNum = 20, q = '' } = {}) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set('page', String(pageNum));
        params.set('limit', String(limitNum));
        if (String(q).trim()) params.set('q', String(q).trim());
        const res = await fetch(`${API_BASE}/items?${params}`, { signal });
        if (!res.ok) throw new Error(res.statusText || 'Request failed');
        const json = await res.json();
        if (signal?.aborted) return;
        setItems(json.items ?? []);
        setTotal(json.total ?? 0);
        setPage(json.page ?? 1);
        setTotalPages(json.totalPages ?? 1);
      } catch (err) {
        if (err.name === 'AbortError') return;
        const message =
          err.message === 'Failed to fetch' || err.name === 'TypeError'
            ? 'Cannot reach server. Start the backend (e.g. cd backend && npm start).'
            : err.message;
        setError(message);
        if (!signal?.aborted) setItems([]);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    []
  );

  return (
    <DataContext.Provider
      value={{
        items,
        total,
        page,
        totalPages,
        limit,
        loading,
        error,
        fetchItems,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export const useData = () => useContext(DataContext);
