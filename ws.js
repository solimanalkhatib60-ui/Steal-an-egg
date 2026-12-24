'use strict';

const crypto = require('crypto');
const EventEmitter = require('events');

const WS_MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0C85B11C';
const MAX_FRAME_BYTES = 1024 * 64; // 64KB max message per client frame

class WSClient extends EventEmitter {
  constructor(socket, req) {
    super();
    this.socket = socket;
    this.req = req;
    this.id = crypto.randomBytes(8).toString('hex');
    this.isAlive = true;
    this.closed = false;
    this._buffer = Buffer.alloc(0);
    this._fragOpcode = 0;
    this._fragChunks = [];
    this._msgTimestamps = [];

    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('close', () => this._handleClose());
    socket.on('error', () => this._handleClose());
    socket.on('end', () => this._handleClose());
  }

  _handleClose() {
    if (this.closed) return;
    this.closed = true;
    this.emit('close');
  }

  allowRate(maxPerSec = 45) {
    const now = Date.now();
    const cutoff = now - 1000;
    while (this._msgTimestamps.length && this._msgTimestamps[0] < cutoff) {
      this._msgTimestamps.shift();
    }
    if (this._msgTimestamps.length >= maxPerSec) return false;
    this._msgTimestamps.push(now);
    return true;
  }

  _onData(chunk) {
    if (this.closed) return;
    this._buffer = Buffer.concat([this._buffer, chunk]);
    if (this._buffer.length > MAX_FRAME_BYTES * 2) {
      this.close(1009, 'Message too large');
      return;
    }

    while (this._buffer.length >= 2) {
      const b0 = this._buffer[0];
      const b1 = this._buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this._buffer.length < 4) return;
        payloadLen = this._buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this._buffer.length < 10) return;
        const hi = this._buffer.readUInt32BE(2);
        const lo = this._buffer.readUInt32BE(6);
        if (hi !== 0 || lo > MAX_FRAME_BYTES) {
          this.close(1009, 'Frame too large');
          return;
        }
        payloadLen = lo;
        offset = 10;
      }

      if (payloadLen > MAX_FRAME_BYTES) {
        this.close(1009, 'Frame too large');
        return;
      }

      const maskLen = masked ? 4 : 0;
      if (this._buffer.length < offset + maskLen + payloadLen) return;

      let mask = null;
      if (masked) {
        mask = this._buffer.subarray(offset, offset + 4);
        offset += 4;
      }

      const payload = Buffer.from(this._buffer.subarray(offset, offset + payloadLen));
      this._buffer = this._buffer.subarray(offset + payloadLen);

      if (masked && mask) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= mask[i & 3];
        }
      }

      if (opcode === 0x08) {
        this.close(1000, 'Normal closure');
        return;
      }
      if (opcode === 0x09) {
        this._sendFrame(0x0a, payload);
        continue;
      }
      if (opcode === 0x0a) {
        this.isAlive = true;
        continue;
      }

      if (opcode === 0x01 || opcode === 0x02) {
        if (fin) {
          this.emit('message', payload.toString('utf8'));
        } else {
          this._fragOpcode = opcode;
          this._fragChunks = [payload];
        }
      } else if (opcode === 0x00 && this._fragOpcode) {
        this._fragChunks.push(payload);
        const totalSize = this._fragChunks.reduce((s, c) => s + c.length, 0);
        if (totalSize > MAX_FRAME_BYTES) {
          this.close(1009, 'Fragmented message too large');
          return;
        }
        if (fin) {
          const full = Buffer.concat(this._fragChunks).toString('utf8');
          this._fragOpcode = 0;
          this._fragChunks = [];
          this.emit('message', full);
        }
      }
    }
  }

  _sendFrame(opcode, payloadBuf) {
    if (this.closed || !this.socket.writable) return;
    const len = payloadBuf.length;
    let header;
    if (len < 126) {
      header = Buffer.allocUnsafe(2);
      header[0] = 0x80 | opcode;
      header[1] = len;
    } else if (len < 65536) {
      header = Buffer.allocUnsafe(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.allocUnsafe(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeUInt32BE(0, 2);
      header.writeUInt32BE(len, 6);
    }
    try {
      this.socket.write(Buffer.concat([header, payloadBuf]));
    } catch (_err) {
      this._handleClose();
    }
  }

  send(obj) {
    if (this.closed) return;
    const str = typeof obj === 'string' ? obj : JSON.stringify(obj);
    this._sendFrame(0x01, Buffer.from(str, 'utf8'));
  }

  ping() {
    if (this.closed) return;
    this.isAlive = false;
    this._sendFrame(0x09, Buffer.alloc(0));
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    const rBuf = Buffer.from(reason, 'utf8');
    const payload = Buffer.allocUnsafe(2 + rBuf.length);
    payload.writeUInt16BE(code, 0);
    rBuf.copy(payload, 2);
    this._sendFrame(0x08, payload);
    this.closed = true;
    try {
      this.socket.end();
    } catch (_err) {
      // ignore
    }
    this.emit('close');
  }
}

function attachWebSocketServer(httpServer, { pathPrefix = '/ws', verifyOrigin, onConnection }) {
  const clients = new Set();

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      socket.on('error', (err) => console.error('[WS socket error]', err && err.message));
      const reqUrl = (req.url || '').split('?')[0];
      if (pathPrefix && reqUrl !== pathPrefix && !reqUrl.startsWith(pathPrefix + '/')) {
        console.warn('[WS reject 404]', reqUrl);
        socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
        socket.destroy();
        return;
      }

      const origin = req.headers.origin;
      if (verifyOrigin && origin && !verifyOrigin(origin, req)) {
        console.warn('[WS reject 403 origin]', origin, 'host:', req.headers.host);
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }

      const key = (req.headers['sec-websocket-key'] || '').trim();
      const upgrade = (req.headers.upgrade || '').toLowerCase();
      if (!key || !upgrade.includes('websocket')) {
        console.warn('[WS reject 400]', upgrade, 'key:', !!key);
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      const accept = crypto
        .createHash('sha1')
        .update(key + WS_MAGIC)
        .digest('base64');

      const headers = [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '',
        '',
      ];
      socket.setNoDelay(true);
      socket.write(headers.join('\r\n'));
      socket.resume();

      const client = new WSClient(socket, req);
      console.log('[WS open]', client.id, 'origin:', origin || 'none', 'url:', reqUrl);
      clients.add(client);
      client.on('close', () => {
        clients.delete(client);
        console.log('[WS close]', client.id);
      });

      if (head && head.length) {
        client._onData(head);
      }

      onConnection(client, req);
    } catch (err) {
      console.error('[WS upgrade exception]', err);
      try { socket.destroy(); } catch (_e) {}
    }
  });

  const heartbeat = setInterval(() => {
    for (const c of clients) {
      if (!c.isAlive) {
        c.close(1001, 'Ping timeout');
        continue;
      }
      c.ping();
    }
  }, 25000);
  heartbeat.unref();

  return {
    clients,
    closeAll() {
      clearInterval(heartbeat);
      for (const c of clients) c.close(1001, 'Server shutting down');
    },
  };
}

module.exports = { attachWebSocketServer, WSClient };
