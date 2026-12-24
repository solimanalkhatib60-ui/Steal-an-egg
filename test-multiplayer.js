'use strict';

const assert = require('assert');
const crypto = require('crypto');
const net = require('net');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const Catalog = require('./catalog');

class TestWSClient {
  constructor(port, wsPath = '/ws') {
    this.port = port;
    this.wsPath = wsPath;
    this.messages = [];
    this.waiters = [];
    this.buf = Buffer.alloc(0);
  }

  connect() {
    return new Promise((resolve, reject) => {
      const key = crypto.randomBytes(16).toString('base64');
      this.socket = net.createConnection({ port: this.port, host: '127.0.0.1' }, () => {
        const req = [
          `GET ${this.wsPath} HTTP/1.1`,
          `Host: 127.0.0.1:${this.port}`,
          'Upgrade: websocket',
          'Connection: Upgrade',
          `Sec-WebSocket-Key: ${key}`,
          'Sec-WebSocket-Version: 13',
          '\r\n',
        ].join('\r\n');
        this.socket.write(req);
      });

      let upgraded = false;
      this.socket.on('data', (chunk) => {
        if (!upgraded) {
          const str = chunk.toString('utf8');
          const idx = str.indexOf('\r\n\r\n');
          if (idx === -1) return;
          if (!str.startsWith('HTTP/1.1 101')) {
            return reject(new Error('Upgrade failed: ' + str.slice(0, 80)));
          }
          upgraded = true;
          const rest = chunk.subarray(Buffer.byteLength(str.slice(0, idx + 4)));
          if (rest.length) this._parseFrames(rest);
          resolve();
        } else {
          this._parseFrames(chunk);
        }
      });
      this.socket.on('error', reject);
    });
  }

  _parseFrames(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]);
    while (this.buf.length >= 2) {
      const opcode = this.buf[0] & 0x0f;
      let len = this.buf[1] & 0x7f;
      let off = 2;
      if (len === 126) {
        if (this.buf.length < 4) return;
        len = this.buf.readUInt16BE(2);
        off = 4;
      } else if (len === 127) {
        if (this.buf.length < 10) return;
        len = this.buf.readUInt32BE(6);
        off = 10;
      }
      if (this.buf.length < off + len) return;
      const payload = this.buf.subarray(off, off + len);
      this.buf = this.buf.subarray(off + len);
      if (opcode === 0x01) {
        const msg = JSON.parse(payload.toString('utf8'));
        this.messages.push(msg);
        for (let i = this.waiters.length - 1; i >= 0; i--) {
          const w = this.waiters[i];
          if (w.pred(msg)) {
            this.waiters.splice(i, 1);
            w.resolve(msg);
          }
        }
      }
    }
  }

  send(obj) {
    const payload = Buffer.from(JSON.stringify(obj), 'utf8');
    const mask = crypto.randomBytes(4);
    const len = payload.length;
    let header;
    if (len < 126) {
      header = Buffer.allocUnsafe(2);
      header[0] = 0x81;
      header[1] = 0x80 | len;
    } else if (len < 65536) {
      header = Buffer.allocUnsafe(4);
      header[0] = 0x81;
      header[1] = 0x80 | 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.allocUnsafe(10);
      header[0] = 0x81;
      header[1] = 0x80 | 127;
      header.writeUInt32BE(0, 2);
      header.writeUInt32BE(len, 6);
    }
    const masked = Buffer.allocUnsafe(len);
    for (let i = 0; i < len; i++) masked[i] = payload[i] ^ mask[i & 3];
    this.socket.write(Buffer.concat([header, mask, masked]));
  }

  waitFor(pred, timeoutMs = 4500, label = 'message') {
    for (const m of this.messages) {
      if (pred(m)) return Promise.resolve(m);
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${label}`)), timeoutMs);
      this.waiters.push({
        pred,
        resolve: (m) => { clearTimeout(timer); resolve(m); },
      });
    });
  }

  clearMessages() {
    this.messages = [];
  }

  close() {
    if (this.socket) this.socket.destroy();
  }
}

function httpGet(port, reqPath) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: reqPath }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    }).on('error', reject);
  });
}

async function walkTo(client, start, target, maxSteps = 85) {
  let x = start.x;
  let z = start.z;
  for (let step = 0; step < maxSteps; step++) {
    const dx = target.x - x;
    const dz = target.z - z;
    const d = Math.hypot(dx, dz);
    if (d < 1.2) break;
    x += (dx / d) * Math.min(d, 1.1);
    z += (dz / d) * Math.min(d, 1.1);
    client.send({ type: 'move', x, y: 0, z, rotY: 0, anim: 'walk' });
    await new Promise((r) => setTimeout(r, 90));
  }
  return { x, z };
}

async function run() {
  const TEST_PORT = 18091;
  const TEST_DB = path.join(__dirname, 'test-mp-db.json');
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);

  const serverProc = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    env: {
      ...process.env,
      PORT: String(TEST_PORT),
      DATABASE_PATH: TEST_DB,
      SAVE_INTERVAL_MS: '1000',
      ALLOWED_ORIGINS: '*',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  await new Promise((res) => {
    serverProc.stdout.on('data', (d) => {
      if (d.toString().includes('listening')) res();
    });
  });

  const cA = new TestWSClient(TEST_PORT);
  const cB = new TestWSClient(TEST_PORT);
  const results = [];

  try {
    const health = await httpGet(TEST_PORT, '/api/health');
    assert.strictEqual(health.status, 200);
    results.push('PASS  HTTP /api/health returns 200');

    await cA.connect();
    await cB.connect();
    await cA.waitFor((m) => m.type === 'welcome');
    await cB.waitFor((m) => m.type === 'welcome');
    results.push('PASS  Two independent WebSocket clients connected');

    cA.send({ type: 'create_room', displayName: 'RenderAlice', platform: 'render' });
    const joinedA = await cA.waitFor((m) => m.type === 'joined', 4000, 'joinedA');
    assert.strictEqual(joinedA.roomCode.length, 6);
    results.push(`PASS  Private room created with 6-char code (${joinedA.roomCode})`);

    cB.send({ type: 'join_room', roomCode: joinedA.roomCode, displayName: 'CrazyBob', platform: 'crazygames' });
    const joinedB = await cB.waitFor((m) => m.type === 'joined', 4000, 'joinedB');
    assert.strictEqual(joinedB.roomCode, joinedA.roomCode);
    assert.notStrictEqual(joinedA.baseIndex, joinedB.baseIndex);
    results.push('PASS  Cross-platform join (CrazyGames joined Render room)');

    const snap = await cA.waitFor((m) => m.type === 'snapshot' && m.players.length === 2, 4000, '2-player snapshot');
    assert.strictEqual(snap.players.length, 2);
    results.push('PASS  Real players synchronized in shared room snapshot');

    cA.clearMessages();
    cA.send({ type: 'buy_egg', eggId: 'egg_lv_1', autoPlace: true });
    const bought = await cA.waitFor((m) => m.type === 'egg_bought', 4000, 'egg_bought');
    assert.strictEqual(bought.autoPlaced, true);
    assert.strictEqual(bought.cash, 125);
    results.push('PASS  Buy Egg Lv.1 & auto-place in base ($150 -> $125)');

    cA.clearMessages();
    cA.send({ type: 'toggle_gate' });
    await cA.waitFor((m) => m.type === 'gate_changed' && m.locked === true, 4000, 'gate locked');

    cB.clearMessages();
    cB.send({ type: 'steal_egg', ownerId: joinedA.playerId, eggUid: bought.eggUid });
    const blockedErr = await cB.waitFor((m) => m.type === 'error', 4000, 'locked error');
    assert(blockedErr.message.toLowerCase().includes('locked'));
    results.push('PASS  Base gate lock blocks egg theft');

    cA.send({ type: 'toggle_gate' });
    await cA.waitFor((m) => m.type === 'gate_changed' && m.locked === false, 4000, 'gate unlocked');

    const slot0World = Catalog.localToWorld(joinedA.baseIndex, Catalog.WORLD.slotOffsets[0].x, Catalog.WORLD.slotOffsets[0].z);
    const bobStart = Catalog.localToWorld(joinedB.baseIndex, 0, 11.5);
    const aliceStart = Catalog.localToWorld(joinedA.baseIndex, 0, 11.5);

    const bobPos = await walkTo(cB, bobStart, slot0World, 55);

    cA.clearMessages();
    cB.clearMessages();
    cB.send({ type: 'steal_egg', ownerId: joinedA.playerId, eggUid: bought.eggUid });
    const stealStart = await cA.waitFor((m) => m.type === 'steal_started', 4000, 'steal_started');
    assert.strictEqual(stealStart.thiefId, joinedB.playerId);
    results.push('PASS  Real egg stealing triggered & owner alerted immediately');

    await walkTo(cA, aliceStart, bobPos, 30);
    cA.send({ type: 'catch_thief', thiefId: joinedB.playerId });
    const caught = await cA.waitFor((m) => m.type === 'thief_caught', 4000, 'thief_caught');
    assert.strictEqual(caught.ownerId, joinedA.playerId);
    assert.strictEqual(caught.reward, 25);
    results.push('PASS  Owner caught thief, egg returned & defense reward paid (+$25)');

    cA.send({ type: 'customize_base', baseName: 'Sky Citadel', baseTheme: 'azure' });
    const custProf = await cA.waitFor((m) => m.type === 'profile' && m.baseName === 'Sky Citadel', 4000, 'customize_base');
    assert.strictEqual(custProf.baseTheme, 'azure');
    results.push('PASS  Base customization persisted in profile');

    await new Promise((r) => setTimeout(r, 1200));
    assert(fs.existsSync(TEST_DB));
    const saved = JSON.parse(fs.readFileSync(TEST_DB, 'utf8'));
    assert(Object.keys(saved.accounts).length >= 2);
    results.push('PASS  Player accounts & progress saved permanently to disk DB');

    console.log('\n=== MULTIPLAYER TEST REPORT ===');
    results.forEach((r) => console.log(r));
    console.log(`ALL ${results.length}/${results.length} CHECKS PASSED.`);
  } finally {
    cA.close();
    cB.close();
    serverProc.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 300));
    if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
