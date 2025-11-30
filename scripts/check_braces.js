const fs = require('fs');
const path = require('path');
const p = path.join(__dirname, '..', 'App.js');
const s = fs.readFileSync(p, 'utf8');
let bal = 0;
let firstNeg = null;
const lines = s.split(/\r?\n/);
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  for (const ch of line) {
    if (ch === '{') bal++;
    if (ch === '}') bal--;
  }
  if (bal < 0 && firstNeg === null) firstNeg = i + 1;
}
console.log('firstNegativeLine=', firstNeg);
console.log('finalBalance=', bal);
console.log('totalLines=', lines.length);

// also print around the firstNeg
if (firstNeg) {
  const start = Math.max(0, firstNeg - 5);
  const end = Math.min(lines.length, firstNeg + 5);
  console.log('--- near firstNegative ---');
  for (let i = start; i < end; i++) {
    console.log((i+1).toString().padStart(4)+': '+lines[i]);
  }
}
