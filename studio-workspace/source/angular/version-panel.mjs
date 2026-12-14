// Keep the existing Pages paths while separating this build from the recorded-only panel.
import { readFile, writeFile } from 'node:fs/promises';

const output = new URL('../../invoice/index.html', import.meta.url);
const html = await readFile(output, 'utf8');
if (!html.includes('src="main.js"')) throw Error('Check the Angular entry point before publication.');
await writeFile(output, html.replace('src="main.js"', 'src="main.js?snapshot=2"'));

