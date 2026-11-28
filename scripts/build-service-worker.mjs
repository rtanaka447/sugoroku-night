import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const worker = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
const entries = await readdir(dist, { recursive: true, withFileTypes: true });
const assets = entries
  .filter(entry => entry.isFile() && entry.name !== '.nojekyll' && entry.name !== 'sw.js')
  .map(entry => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();

const hash = createHash('sha256').update(worker).update(JSON.stringify(assets));
for (const asset of assets) {
  hash.update(createHash('sha256').update(await readFile(join(dist, asset))).digest());
}
const build = hash.digest('hex');

await writeFile(join(dist, 'sw.js'), `const build = ${JSON.stringify(build)};\nconst assets = ${JSON.stringify(assets)};\n${worker}`);
