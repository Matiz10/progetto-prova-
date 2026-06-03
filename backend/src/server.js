import { createReadStream, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { config } from './config.js';
import { handleAi } from './routes/ai.js';
import { handleDrivers } from './routes/autisti.js';
import { handleCustomers } from './routes/clienti.js';
import { handleVehicles } from './routes/mezzi.js';
import { handleShipments } from './routes/spedizioni.js';
import { handleStatistics } from './routes/statistiche.js';
import { handleVault } from './routes/vault.js';

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

function decorateResponse(response) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  response.json = (payload, status = 200) => {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(payload));
  };
}

async function readJsonBody(request) {
  if (!['POST', 'PUT', 'PATCH'].includes(request.method)) return {};

  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};

  try {
    return JSON.parse(raw);
  } catch {
    const error = new Error('JSON non valido');
    error.status = 400;
    throw error;
  }
}

async function serveStatic(url, response) {
  const requestedPath = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const safePath = normalize(requestedPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = join(config.frontendPath, safePath);

  if (!filePath.startsWith(config.frontendPath) || !existsSync(filePath)) {
    response.json({ error: 'Risorsa non trovata' }, 404);
    return;
  }

  response.writeHead(200, { 'Content-Type': mimeTypes[extname(filePath)] || 'application/octet-stream' });
  createReadStream(filePath).pipe(response);
}

async function route(request, response) {
  decorateResponse(response);

  if (request.method === 'OPTIONS') {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  const body = await readJsonBody(request);

  if (url.pathname === '/api/health') {
    const packageJson = JSON.parse(await readFile(join(config.projectRoot, 'backend', 'package.json'), 'utf8'));
    return response.json({
      status: 'ok',
      app: 'LogOS',
      version: packageJson.version,
      vaultPath: config.vaultPath
    });
  }

  if (url.pathname === '/api/spedizioni') return handleShipments(request, response, url, body);
  if (url.pathname === '/api/clienti') return handleCustomers(request, response);
  if (url.pathname === '/api/autisti') return handleDrivers(request, response);
  if (url.pathname === '/api/mezzi') return handleVehicles(request, response);
  if (url.pathname === '/api/statistiche') return handleStatistics(request, response, url);
  if (url.pathname === '/api/magazzino' || url.pathname === '/api/vault') return handleVault(request, response);
  if (url.pathname.startsWith('/api/ai')) return handleAi(request, response, url, body);
  if (url.pathname.startsWith('/api/')) return response.json({ error: 'Endpoint non trovato' }, 404);

  return serveStatic(url, response);
}

createServer(async (request, response) => {
  try {
    await route(request, response);
  } catch (error) {
    const status = error.status || 500;
    response.json({ error: error.message || 'Errore interno' }, status);
  }
}).listen(config.port, () => {
  console.log(`LogOS backend avviato su http://localhost:${config.port}`);
  console.log(`Vault: ${config.vaultPath}`);
});
