// Build step: collect the files needed at runtime into dist/.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
fs.copyFileSync(path.join(root, 'server.js'), path.join(dist, 'server.js'));
console.log('build complete: dist/server.js');
