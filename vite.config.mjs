// Vite settings: dev server with hot reload for client/, and the production build into dist/
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const DEFAULT_API_PORT = 3000; // same fallback as src/server.js
const BOOK_PAGE_PATH = /^\/book\/[^/.]+\/?$/; // /book/<slug>, without a file extension

// Dev only: /book/<slug> is not a real file, so answer it with book.html.
// In production Express does the same (src/server.js, GET /book/:slug).
function bookPageRoute() {
  return {
    name: 'book-page-route',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (BOOK_PAGE_PATH.test(req.url.split('?')[0])) req.url = '/book.html';
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ''); // reads PORT from .env
  const apiPort = env.PORT || DEFAULT_API_PORT;

  return {
    root: 'client',
    publicDir: false, // no files to copy as-is: everything in client/ goes through the build
    // react(): turns JSX into JavaScript and keeps component state on hot reload
    plugins: [react(), bookPageRoute()],
    server: {
      // The browser talks only to Vite; Vite forwards API calls to Express
      // '/api/' with the slash, so the client file /api.js isn't sent to Express too
      proxy: { '/api/': `http://localhost:${apiPort}` },
    },
    build: {
      outDir: resolve(import.meta.dirname, 'dist'),
      emptyOutDir: true,
      // Two pages, so two entry points
      rolldownOptions: {
        input: {
          main: resolve(import.meta.dirname, 'client/index.html'),
          book: resolve(import.meta.dirname, 'client/book.html'),
        },
      },
    },
  };
});
