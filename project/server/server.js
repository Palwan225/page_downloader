// server.js — точка входа приложения
'use strict';

const http    = require('http');
const fs      = require('fs');
const path    = require('path');
const { downloadAll } = require('./downloader');
const { saveAll }     = require('./storage');

const PORT       = process.env.PORT || 3000;
const CLIENT_DIR = path.join(__dirname, '..', 'client');

// ─── Вспомогательная функция: раздача статических файлов ────────────────────
function serveStatic(res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

// ─── Вспомогательная функция: чтение тела POST-запроса ──────────────────────
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try { resolve(JSON.parse(body)); }
      catch (e) { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

// ─── Основной обработчик запросов ────────────────────────────────────────────
const server = http.createServer(async (req, res) => {

  // CORS-заголовки
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Preflight OPTIONS-запрос
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // GET / → index.html
  if (req.method === 'GET' && req.url === '/') {
    serveStatic(res, path.join(CLIENT_DIR, 'index.html'), 'text/html; charset=utf-8');
    return;
  }

  // GET /client/* → статические файлы
  if (req.method === 'GET' && req.url.startsWith('/client/')) {
    const fileName = req.url.replace('/client/', '');
    const ext      = path.extname(fileName);
    const types    = {
      '.css': 'text/css; charset=utf-8',
      '.js':  'application/javascript; charset=utf-8',
    };
    serveStatic(
      res,
      path.join(CLIENT_DIR, fileName),
      types[ext] || 'text/plain; charset=utf-8'
    );
    return;
  }

  // POST /download → основной API-эндпоинт
  if (req.method === 'POST' && req.url === '/download') {
    try {
      const body = await readBody(req);

      // Валидация входных данных
      if (!Array.isArray(body.urls) || body.urls.length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'urls must be a non-empty array' }));
        return;
      }

      // Загрузка и сохранение
      const results = await downloadAll(body.urls);
      const saved   = await saveAll(results);

      // Формирование ответа
      const response = results.map(r => ({
        url:   r.url,
        error: r.error,
        file:  saved.find(s => s.url === r.url)?.file || null,
      }));

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ results: response }));

    } catch (err) {
      console.error('[server] Ошибка обработки запроса:', err.message);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // Все остальные маршруты → 404
  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Not Found' }));
});

server.listen(PORT, () => {
  console.log('─'.repeat(50));
  console.log(`  Сервер запущен: http://localhost:${PORT}`);
  console.log('─'.repeat(50));
});
