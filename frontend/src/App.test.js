import React from 'react';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import App from './pages/App';

test('renders nav link to Items', () => {
  render(
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
  const link = screen.getByRole('link', { name: /items/i });
  expect(link).toBeInTheDocument();
  expect(link).toHaveAttribute('href', '/');
});
