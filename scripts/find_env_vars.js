import fs from 'fs';
import path from 'path';

function scan(dir) {
  const res = [];
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git'].includes(f.name)) continue;
    const p = path.join(dir, f.name);
    if (f.isDirectory()) {
      res.push(...scan(p));
    } else if (f.name.endsWith('.js') || f.name.endsWith('.jsx')) {
      const content = fs.readFileSync(p, 'utf8');
      const regexes = [
        /(?:process\.env|Deno\.env\.get|import\.meta\.env)\.([A-Za-z0-9_]+)/g,
        /getEnv\(['"]([A-Za-z0-9_]+)['"]\)/g,
        /Deno\.env\.get\(['"]([A-Za-z0-9_]+)['"]\)/g,
      ];
      for (const re of regexes) {
        for (const m of content.matchAll(re)) {
          res.push({ file: p, envVar: m[1] });
        }
      }
    }
  }
  return res;
}

const all = scan('.');
const byVar = {};
all.forEach(x => {
  byVar[x.envVar] = byVar[x.envVar] || [];
  if (!byVar[x.envVar].includes(x.file)) {
    byVar[x.envVar].push(x.file);
  }
});
console.log(JSON.stringify(byVar, null, 2));
