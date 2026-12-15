const { once } = require('node:events');
const { readFile, realpath, stat } = require('node:fs/promises');
const { createServer } = require('node:http');
const { extname, join, resolve, sep } = require('node:path');

const contentTypes = {
  '.pdf': 'application/pdf',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

async function startLocalSite(root) {
  const directory = await realpath(root);
  const server = createServer(async (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const parts = pathname.split('/').filter(Boolean);
      if (parts.some(part => part.startsWith('.') || part === 'node_modules' || part === 'test-results')) {
        response.writeHead(404).end();
        return;
      }
      let file = resolve(directory, ...parts);
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      file = await realpath(file);
      const type = contentTypes[extname(file)];
      if (!file.startsWith(directory + sep) || !type) {
        response.writeHead(404).end();
        return;
      }
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      response.writeHead(404).end();
    }
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: 'http://127.0.0.1:' + server.address().port,
    close: () => new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
      server.closeAllConnections();
    }),
  };
}

module.exports = { startLocalSite };
