import fs from 'node:fs';
import { createHash } from 'node:crypto';
const source = new URL('../src/', import.meta.url);
const digest = text => createHash('sha256').update(text).digest('hex');
const name = i => 'catalogBootstrap.part' + i + '.json';
const index = 'catalogBootstrap.json';
const script = 'bundledTransport.ts';
const small = "import bundledBootstrapJson from './catalogBootstrap.json';\nexport default bundledBootstrapJson;\n";

export function writeBundle(raw, root = source) {
  const write = (file, value) => fs.writeFileSync(new URL(file, root), value);
  for (const file of fs.readdirSync(root)) {
    if (/^catalogBootstrap\.part\d+\.json$/.test(file)) fs.unlinkSync(new URL(file, root));
  }
  if (Buffer.byteLength(raw) < 11_500_000) {
    write(index, raw);
    write(script, small);
    return;
  }
  // Literal imports let Metro discover the exact number of pieces at build time.
  const bytes = Buffer.from(raw);
  const imports = [], ids = [];
  for (let start = 0; start < bytes.length;) {
    let end = Math.min(start + 1048576, bytes.length);
    while (end < bytes.length && (bytes[end] & 192) === 128) end--;
    const i = ids.length;
    const id = 'part' + i;
    write(name(i), JSON.stringify({ text: bytes.toString('utf8', start, end) }));
    imports.push('import ' + id + " from './" + name(i) + "';");
    ids.push(id + '.text');
    start = end;
  }
  write(index, JSON.stringify({ bundledParts: ids.length, sha256: digest(raw) }));
  write(script, imports.join('\n') + '\nexport default JSON.parse([' + ids.join(',') + "].join(''));\n");
  readBundle(root);
}

export function readBundle(root = source) {
  const read = file => {
    const data = fs.readFileSync(new URL(file, root));
    if (data.length >= 12_000_000) throw Error('Oversized startup asset ' + file);
    return JSON.parse(data.toString('utf8'));
  };
  const entry = read(index);
  if (!entry.bundledParts) return entry;
  const raw = Array.from({ length:entry.bundledParts }, (_, i) => read(name(i)).text).join('');
  if (digest(raw) !== entry.sha256) throw Error('Incomplete APK startup snapshot');
  return JSON.parse(raw);
}
