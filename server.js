'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { GameDB } = require('./db');
const { GameServer } = require('./game');
const { attachWebSocketServer } = require('./ws');

// Built-in HTTPS Realtime Fallback (automatic when WebSocket /ws is blocked with code 1006)
const EventEmitter = require('events');
const crypto = require('crypto');
const rtClients = new Map();

class HttpRTClient extends EventEmitter {
  constructor() {
    super();
    this.id = 'rt_' + crypto.randomBytes(6).toString('hex');
    this.closed = false;
    this.queue = [];
    this.lastSeen = Date.now();
    this._msgTimestamps = [];
  }
  allowRate(maxPerSec = 45) {
    const now = Date.now();
    const cutoff = now - 1000;
    while (this._msgTimestamps.length && this._msgTimestamps[0] < cutoff) this._msgTimestamps.shift();
    if (this._msgTimestamps.length >= maxPerSec) return false;
    this._msgTimestamps.push(now);
    return true;
  }
  send(obj) {
    if (this.closed) return;
    this.queue.push(typeof obj === 'string' ? obj : JSON.stringify(obj));
    if (this.queue.length > 250) this.queue.shift();
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    rtClients.delete(this.id);
    this.emit('close');
  }
}

setInterval(() => {
  const cutoff = Date.now() - 25000;
  for (const c of rtClients.values()) {
    if (c.lastSeen < cutoff) c.close();
  }
}, 10000).unref();

function readJsonBody(req, cb) {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    if (body.length > 65536) { req.destroy(); cb(null); }
  });
  req.on('end', () => {
    try { cb(body ? JSON.parse(body) : {}); } catch (_e) { cb(null); }
  });
  req.on('error', () => cb(null));
}


const PORT = Number(process.env.PORT) || 10000;
const DATABASE_PATH = process.env.DATABASE_PATH || path.join(__dirname, '..', 'data', 'hatch-and-snatch-db.json');
// This project is deployed as a flat GitHub repository: static game files live beside server.js.
const PUBLIC_DIR = __dirname;

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://*.onrender.com,https://*.crazygames.com,https://*.crazygames.*,http://localhost:*,http://127.0.0.1:*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function matchOriginPattern(origin, pattern) {
  if (pattern === '*') return true;
  if (origin === pattern) return true;
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i').test(origin);
}

function isOriginAllowed(origin, req) {
  if (!origin) return true;
  if (req && req.headers && req.headers.host) {
    const h = String(req.headers.host).toLowerCase();
    const o = String(origin).toLowerCase();
    if (o === 'https://' + h || o === 'http://' + h) return true;
  }
  return ALLOWED_ORIGINS.some((pat) => matchOriginPattern(origin, pat));
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
};

const db = new GameDB(DATABASE_PATH);
const gameServer = new GameServer(db, {
  maxPlayersPerRoom: process.env.MAX_PLAYERS_PER_ROOM || 8,
  saveIntervalMs: process.env.SAVE_INTERVAL_MS || 10000,
  reconnectGraceMs: process.env.RECONNECT_GRACE_MS || 45000,
});

function setCors(req, res) {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin, req)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer((req, res) => {
  setCors(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  if (pathname === '/api/health') {
    sendJson(res, 200, {
      status: 'ok',
      service: 'hatch-and-snatch',
      uptimeSec: Math.floor(process.uptime()),
      ...gameServer.getStats(),
    });
    return;
  }

  if (pathname === '/api/rooms') {
    sendJson(res, 200, {
      rooms: gameServer.getPublicRoomsList(),
      ...gameServer.getStats(),
    });
    return;
  }

  if (pathname === '/api/leaderboard') {
    const sort = parsedUrl.searchParams.get('sort') === 'speed' ? 'speed' : 'cash';
    const list = db.getGlobalLeaderboard(50);
    if (sort === 'speed') {
      list.sort((a, b) => (b.speedLevel || 1) - (a.speedLevel || 1) || (b.racesWon || 0) - (a.racesWon || 0));
    }
    sendJson(res, 200, { sort, leaderboard: list.slice(0, 25) });
    return;
  }


  if (pathname === '/api/rt/open') {
    const c = new HttpRTClient();
    rtClients.set(c.id, c);
    gameServer.handleConnection(c);
    sendJson(res, 200, { cid: c.id });
    return;
  }

  if (pathname === '/api/rt/send' && req.method === 'POST') {
    readJsonBody(req, (data) => {
      if (!data || !data.cid) return sendJson(res, 400, { error: 'missing cid' });
      const c = rtClients.get(data.cid);
      if (!c || c.closed) return sendJson(res, 404, { error: 'closed' });
      c.lastSeen = Date.now();
      const msgs = Array.isArray(data.msgs) ? data.msgs : (data.msg ? [data.msg] : []);
      for (const m of msgs) {
        c.emit('message', typeof m === 'string' ? m : JSON.stringify(m));
      }
      const out = c.queue;
      c.queue = [];
      sendJson(res, 200, { msgs: out });
    });
    return;
  }

  if (pathname === '/api/rt/poll') {
    const cid = parsedUrl.searchParams.get('cid');
    const c = cid && rtClients.get(cid);
    if (!c || c.closed) return sendJson(res, 404, { error: 'closed' });
    c.lastSeen = Date.now();
    const out = c.queue;
    c.queue = [];
    sendJson(res, 200, { msgs: out });
    return;
  }

  if (pathname === '/api/config') {
    sendJson(res, 200, {
      platform: 'render',
      wsPath: '/ws',
      maxPlayersPerRoom: gameServer.maxPlayersPerRoom,
    });
    return;
  }

  // Serve shared catalog cleanly at /shared/catalog.js
  if (pathname === '/shared/catalog.js') {
    const file = path.join(__dirname, 'catalog.js');
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' });
      res.end(data);
    });
    return;
  }

  // Static files from public/
  let relPath = pathname === '/' ? '/index.html' : pathname;
  if (relPath.includes('..')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const publicFiles = new Set([
    '/index.html', '/app.js', '/audio.js', '/catalog.js', '/config.js',
    '/crazygames.js', '/models.js', '/styles.css'
  ]);
  if (!publicFiles.has(relPath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const fullPath = path.join(PUBLIC_DIR, relPath);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      // SPA fallback to index.html for unknown non-api paths
      if (!path.extname(relPath)) {
        const fallback = path.join(PUBLIC_DIR, 'index.html');
        fs.readFile(fallback, (ferr, fdata) => {
          if (ferr) {
            res.writeHead(404);
            res.end('Not found');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(fdata);
        });
        return;
      }
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': (ext === '.html' || ext === '.js' || ext === '.css') ? 'no-cache, no-store, must-revalidate' : 'public, max-age=300',
    });
    fs.createReadStream(fullPath).pipe(res);
  });
});

const wss = attachWebSocketServer(server, {
  pathPrefix: '/ws',
  verifyOrigin: isOriginAllowed,
  onConnection: (ws) => gameServer.handleConnection(ws),
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Hatch & Snatch] Authoritative server listening on port ${PORT}`);
  console.log(`[Hatch & Snatch] Database path: ${db.dbPath}`);
});

function gracefulShutdown(signal) {
  console.log(`[Hatch & Snatch] Received ${signal}, saving database and closing...`);
  wss.closeAll();
  gameServer.shutdown();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2500).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
