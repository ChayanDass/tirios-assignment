import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function ItemDetail() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE}/items/${id}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          if (res.status === 404) {
            navigate('/');
            return null;
          }
          throw new Error(res.statusText || 'Request failed');
        }
        return res.json();
      })
      .then((data) => {
        if (!controller.signal.aborted && data) setItem(data);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message);
      });
    return () => controller.abort();
  }, [id, navigate]);

  if (error) {
    return (
      <div style={{ padding: 16 }}>
        <p style={{ color: '#721c24' }}>{error}</p>
        <button type="button" onClick={() => navigate('/')}>
          Back to list
        </button>
      </div>
    );
  }

  if (!item) return <p style={{ padding: 16 }}>Loading…</p>;

  return (
    <div style={{ padding: 16, maxWidth: 560, margin: '0 auto' }}>
      <h2 style={{ marginTop: 0 }}>{item.name}</h2>
      <p><strong>Category:</strong> {item.category}</p>
      <p><strong>Price:</strong> ${item.price}</p>
    </div>
  );
}

export default ItemDetail;
