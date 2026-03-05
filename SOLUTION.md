# Solution: Take-Home Assessment

This document describes the approach, implementation choices, and trade-offs for the refactoring and fixes applied to meet the assessment objectives.

---

## Backend (Node.js)

### 1. Refactor blocking I/O (`src/routes/items.js`)

**Approach:** Replaced all synchronous file operations with async equivalents.

- **Before:** `fs.readFileSync()` and `fs.writeFileSync()` in `readData()` and in the POST handler.
- **After:** `fs.promises.readFile()` / `fs.promises.writeFile()` (Node’s `fs.promises` API). All route handlers are `async` and use `await readData()` or `await writeData()`.

**Trade-offs:** No blocking of the event loop on file I/O; the server can handle other requests while waiting on disk. Slightly more code (async/await) but standard and easy to maintain.

---

### 2. Performance: GET /api/stats

**Approach:** In-memory cache with file-based invalidation.

- **Implementation:** `src/routes/stats.js` keeps a `cachedStats` object. On each request, if the cache is set, the response is sent immediately. Otherwise, the data file is read, stats are computed, cached, and then sent. A `fs.watch()` on the data directory clears the cache when `items.json` changes (by name), so edits to the file (e.g. via POST or manual change) cause the next request to recompute.
- **Edge cases:** Empty or missing `price` handled (e.g. `cur.price ?? 0`). If `fs.watch` is unavailable (e.g. some environments), the cache still works but is not auto-invalidated on file change.

**Trade-offs:** Stats are no longer recomputed on every request, which improves performance under load. Cache invalidation is tied to file changes only; if the file is replaced in a way the watcher doesn’t see, a restart or a separate invalidation mechanism would be needed. No TTL was added to keep the design simple and aligned with “invalidate on file change.”

---

### 3. Testing (Jest) for items routes

**Approach:** Supertest against the Express app with `fs` mocked.

- **Setup:** The Express app is exported from `src/app.js` (no `listen`), and `src/index.js` requires it and starts the server. Tests require `../app` and use `supertest(app)` so no real server port is used.
- **Mocking:** `fs` is mocked so `fs.promises.readFile` and `fs.promises.writeFile` are Jest mocks. Each test sets `mockResolvedValue` / `mockRejectedValue` as needed. The real `data/items.json` is never read or written by tests.
- **Coverage:**  
  - **GET /api/items:** full list (happy path), filter by `q`, empty result for no match, pagination (`page`, `limit`), 500 on read failure.  
  - **GET /api/items/:id:** 200 with item, 404 not found, 400 invalid id, 500 on read failure.  
  - **POST /api/items:** 201 creation (happy path), 400 invalid payload (e.g. array body), 500 on write failure.

**Trade-offs:** Tests are fast and deterministic. They don’t cover the real filesystem or the stats route; those could be added later if needed.

---

## Frontend (React)

### 4. Memory leak (Items.js unmount before fetch completes)

**Approach:** Use `AbortController` and only update state when the request is still relevant.

- **In Items:** The effect that fetches items creates an `AbortController`, passes `controller.signal` into `fetchItems({ signal, ... })`, and returns a cleanup that calls `controller.abort()`. When the user navigates away before the request finishes, the cleanup runs and the in-flight request is aborted.
- **In DataContext:** `fetchItems` accepts an optional `signal`. It passes `signal` to `fetch()`. After `await res.json()`, it checks `if (signal?.aborted) return` before calling any `setState`. In the `catch` and `finally` it also skips state updates when `signal?.aborted`. So no state updates happen after unmount.

**Trade-offs:** Avoids “Can’t perform a React state update on an unmounted component” and avoids updating stale UI. Slightly more logic in the context and in the component, but the pattern is standard for React + fetch.

---

### 5. Pagination and server-side search (`q` param)

**Approach:** Backend and frontend both support pagination and search.

- **Backend:** `GET /api/items` already accepted `limit` and `q`. Response shape was extended to a consistent paginated format: `{ items, total, page, limit, totalPages }`. Support for `page` was added (default 1); `limit` and `page` drive `slice(offset, offset + limit)` after applying the `q` filter. Invalid or missing `page`/`limit` are normalized to safe defaults.
- **Frontend:** DataContext’s `fetchItems` accepts `{ page, limit, q }` and builds `URLSearchParams` accordingly. Items page keeps local state for the current search input and a debounced “committed” query (300 ms). The effect depends on the committed query (and limit) and always fetches page 1 when search changes. “Previous” / “Next” call `fetchItems` with `page - 1` / `page + 1` and the current `q` and `limit`. The UI shows “Page X of Y” and result count.

**Trade-offs:** Search is server-side only (no client-side filtering), which scales better for large datasets. Debounce reduces requests while typing. Pagination state lives in context so it’s shared; the list always reflects the last successful response for the current page/query.

---

### 6. Performance: virtualization (react-window)

**Approach:** Use `react-window`’s `FixedSizeList` so only visible rows are rendered.

- **Implementation:** The list of items is rendered with `FixedSizeList`: fixed row height (52px), `itemData={{ items }}`, and a row component that receives `index`, `style`, and `data` and renders a single item (link + name/category/price). The list height is capped (e.g. 420px) so the list doesn’t grow unbounded on large result sets.
- **Compatibility:** The code uses the classic `FixedSizeList` API (`height`, `itemCount`, `itemSize`, `itemData`, child row component). If the installed package is react-window v2 (different exports/API), the import and props would need to be adjusted for that API.

**Trade-offs:** Large pages (e.g. 20–50 items) stay smooth because only visible rows are in the DOM. Scrolling is handled by react-window. Fixed row height is required; variable heights would need `VariableSizeList` and more logic.

---

### 7. UI/UX polish

**Approach:** Clear states, accessibility, and light styling.

- **Loading:** When `loading && items.length === 0`, a “Loading…” message and a skeleton list (several placeholder rows with a subtle shimmer) are shown.
- **Errors:** API errors are shown in an alert region with a short message; connection failures suggest starting the backend.
- **Empty states:** “No items match your search” when there are no results but a search query; “No items yet” when the list is empty and there is no query.
- **Accessibility:** Search input has `aria-label`; result count and page info use `aria-live="polite"` where appropriate; pagination controls have `aria-label`s; list container has `role="list"` and `aria-label="Items"`.
- **Styling:** Simple layout (max-width, padding), borders, focus styles for links/buttons, and a small `index.css` for list rows, skeleton animation, and link hover/focus.

**Trade-offs:** Focus was on clarity and a11y rather than a full design system. More polish (themes, spacing scale, etc.) could be added on top.

---

## Running the app and tests

- **Backend:** `cd backend && npm install && npm start` (default port 5000 from `.env`). Run tests: `npm test`.
- **Frontend:** `cd frontend && npm install && npm start` (default port 3000). Run tests: `npm test` (with `CI=true` or `--watchAll=false` for a single run).
- **API base:** Frontend uses `http://localhost:5000/api` by default; override with `REACT_APP_API_URL` if the backend runs elsewhere.

---

## Summary

| Objective              | Approach                                      | Trade-off / note                                      |
|------------------------|-----------------------------------------------|--------------------------------------------------------|
| Backend async I/O      | `fs.promises` + async route handlers         | No event-loop blocking on file I/O                    |
| Stats performance      | In-memory cache + `fs.watch` invalidation    | No TTL; invalidate on file change only               |
| Backend tests          | Jest + Supertest, mocked `fs`                | Fast, no real disk; stats route not covered           |
| Frontend memory leak   | AbortController + guard state updates        | Standard pattern for async + unmount                  |
| Pagination & search    | Backend `page`/`limit`/`q`; client debounce  | Server-side only; debounce reduces request rate       |
| Virtualization         | react-window `FixedSizeList`                 | Fixed row height; v2 may need different API            |
| UI/UX                  | Skeletons, errors, empty states, a11y, CSS   | Minimal but clear and accessible                      |

All of the above is implemented so that **`npm test` passes in both backend and frontend** and the app runs with the Quick Start commands.
