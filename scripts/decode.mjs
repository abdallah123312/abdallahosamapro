import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(join(root, 'data/manifest.json'), 'utf8'));
mkdirSync(join(root, 'public/assets'), { recursive: true });
copyFileSync(join(root, 'index.html'), join(root, 'public/index.html'));
for (const item of manifest) {
  const parts = item.chunks.map(c => readFileSync(join(root, 'data', c), 'utf8').trim());
  const buf = Buffer.from(parts.join(''), 'base64');
  if (buf.length !== item.size) throw new Error(`size mismatch for ${item.out}: ${buf.length} != ${item.size}`);
  const out = join(root, 'public', item.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, buf);
  console.log('wrote', item.out, buf.length);
}
