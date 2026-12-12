import 'dotenv/config';
import fs from 'fs';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApiApp } from './src/server/apiApp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = createApiApp();

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(indexHtmlPath);
      });
    } else {
      const publicSite =
        process.env.PUBLIC_APP_URL?.trim() ||
        process.env.VITE_PUBLIC_SITE_URL?.trim() ||
        'https://coins-rise.web.app';
      app.get('/', (_req, res) => {
        res.json({
          ok: true,
          service: 'Coins Rise API',
          webAppUrl: publicSite,
          healthEndpoint: '/api/health',
        });
      });
      app.use((_req, res) => {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: 'Endpoint not found on Coins Rise API.',
        });
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Coins Rise server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Coins Rise server:', err);
  process.exit(1);
});
