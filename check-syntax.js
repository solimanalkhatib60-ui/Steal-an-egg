'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = __dirname;
const files = ['catalog.js','ws-server.js','database.js','server.js','game-server.js','config.js','crazygames.js','audio.js','models.js','app.js','check-syntax.js','build-crazygames.js','test-multiplayer.js'];
let checked = 0;
let failed = 0;

for (const file of files) {
    const fp = path.join(root, file);
    try {
      execFileSync(process.execPath, ['--check', fp], { stdio: 'pipe' });
      console.log(`OK  ${file}`);
      checked++;
    } catch (err) {
      console.error(`ERR ${file}: ${err.stderr.toString()}`);
      failed++;
    }
}

// Verify catalog counts
const Catalog = require('./catalog');
console.log(`Catalog check: ${Catalog.EGGS.length} eggs, ${Catalog.CREATURES.length} creatures, ${Object.keys(Catalog.RARITIES).length} rarities`);
if (Catalog.EGGS.length < 30 || Catalog.CREATURES.length < 50) {
  console.error('Catalog count below minimum requirements!');
  failed++;
}

if (failed > 0) {
  process.exit(1);
}
console.log(`All ${checked} JavaScript files passed syntax check.`);
