'use strict';

const fs = require('fs');
const path = require('path');

const root = __dirname;
const outDir = path.join(root, 'crazygames-build');
const backendUrl = (process.env.PUBLIC_SERVER_URL || 'https://hatch-and-snatch.onrender.com').replace(/\/+$/, '');

if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const filesToCopy = ['index.html', 'styles.css', 'app.js', 'models.js', 'audio.js', 'crazygames.js', 'catalog.js'];
for (const file of filesToCopy) {
  fs.copyFileSync(path.join(root, file), path.join(outDir, file));
}

const cgConfig = `(function () {
  window.GAME_CONFIG = {
    PLATFORM: 'crazygames',
    BACKEND_URL: ${JSON.stringify(backendUrl)},
    WS_PATH: '/ws',
    getWsUrl: function () {
      var base = (this.BACKEND_URL || '').replace(/\\\\/+$/, '');
      if (base.indexOf('https://') === 0) return 'wss://' + base.slice(8) + this.WS_PATH;
      if (base.indexOf('http://') === 0) return 'ws://' + base.slice(7) + this.WS_PATH;
      return 'wss://' + base + this.WS_PATH;
    },
  };
})();
`;
fs.writeFileSync(path.join(outDir, 'config.js'), cgConfig, 'utf8');

console.log(`[CrazyGames Build] Complete! Output: ${outDir}`);
console.log(`[CrazyGames Build] Backend URL: ${backendUrl}`);
