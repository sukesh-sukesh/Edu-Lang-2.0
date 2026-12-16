import fs from 'fs';

const content = fs.readFileSync('.env', 'utf8');
const lines = content.split(/\r?\n/);
console.log('Total lines in .env:', lines.length);
lines.forEach((line, idx) => {
  const trimmed = line.trim();
  if (!trimmed) {
    console.log(`Line ${idx + 1}: [EMPTY]`);
  } else if (trimmed.startsWith('#')) {
    console.log(`Line ${idx + 1}: [COMMENT]`);
  } else if (trimmed.includes('=')) {
    const key = trimmed.split('=')[0].trim();
    const val = trimmed.slice(trimmed.indexOf('=') + 1).trim();
    console.log(`Line ${idx + 1}: KEY="${key}" (value length=${val.length})`);
  } else {
    console.log(`Line ${idx + 1}: [NO EQUALS] "${trimmed.slice(0, 10)}..."`);
  }
});
