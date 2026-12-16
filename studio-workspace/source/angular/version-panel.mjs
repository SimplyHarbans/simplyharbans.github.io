// Keep stable Pages paths while invalidating the browser cache when the bundle changes.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const output = new URL('../../invoice/index.html', import.meta.url);
const html = await readFile(output, 'utf8');
if (!html.includes('src="main.js"')) throw Error('Check the Angular entry point before publication.');
const bundle = await readFile(new URL('./main.js', output));
const version = createHash('sha256').update(bundle).digest('hex').slice(0, 10);
await writeFile(output, html.replace('src="main.js"', `src="main.js?v=${version}"`));

