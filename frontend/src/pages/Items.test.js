import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Items from './Items';

const mockFetchItems = jest.fn();
let mockData = {};

jest.mock('../state/DataContext', () => ({
  useData: () => mockData,
}));

jest.mock('react-window', () => ({
  FixedSizeList: ({ itemCount, itemData, children: Row }) => (
    <div data-testid="virtual-list">
      {itemData?.items && Array.from({ length: itemCount }).map((_, i) => (
        <div key={i}>{Row({ index: i, style: {}, data: itemData })}</div>
      ))}
    </div>
  ),
}));

beforeEach(() => {
  mockFetchItems.mockClear();
  mockData = {
    items: [],
    total: 0,
    page: 1,
    totalPages: 1,
    limit: 20,
    loading: false,
    error: null,
    fetchItems: mockFetchItems,
  };
});

test('renders Items title and search input', () => {
  render(
    <MemoryRouter>
      <Items />
    </MemoryRouter>
  );
  expect(screen.getByRole('heading', { name: /items/i })).toBeInTheDocument();
  expect(screen.getByPlaceholderText(/search by name/i)).toBeInTheDocument();
});

test('calls fetchItems on mount with abort signal', () => {
  render(
    <MemoryRouter>
      <Items />
    </MemoryRouter>
  );
  expect(mockFetchItems).toHaveBeenCalledTimes(1);
  const call = mockFetchItems.mock.calls[0][0];
  expect(call).toHaveProperty('signal');
  expect(call.signal).toBeInstanceOf(AbortSignal);
  expect(call.page).toBe(1);
  expect(call.q).toBe('');
});

test('shows loading state when loading and no items', () => {
  mockData = { ...mockData, loading: true, items: [] };
  render(
    <MemoryRouter>
      <Items />
    </MemoryRouter>
  );
  expect(screen.getByText('Loading…')).toBeInTheDocument();
});

test('shows error when error is set', () => {
  mockData = { ...mockData, error: 'Network error' };
  render(
    <MemoryRouter>
      <Items />
    </MemoryRouter>
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Network error');
});

test('shows empty state when no items and not loading', () => {
  mockData = { ...mockData, items: [], loading: false };
  render(
    <MemoryRouter>
      <Items />
    </MemoryRouter>
  );
  expect(screen.getByText(/no items yet/i)).toBeInTheDocument();
});

test('renders list when items are provided', () => {
  mockData = {
    ...mockData,
    items: [{ id: 1, name: 'Laptop', category: 'Electronics', price: 999 }],
    total: 1,
    totalPages: 1,
    loading: false,
  };
  render(
    <MemoryRouter>
      <Items />
    </MemoryRouter>
  );
  expect(screen.getByTestId('virtual-list')).toBeInTheDocument();
  expect(screen.getByText('Laptop')).toBeInTheDocument();
});
