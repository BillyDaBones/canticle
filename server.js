const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = Bun.serve({
  port: process.env.PORT || 3000,
  async fetch(req) {
    const url = new URL(req.url);
    const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = Bun.file('.' + pathname);

    if (!(await file.exists())) {
      return new Response('Not found', { status: 404 });
    }

    const ext = pathname.slice(pathname.lastIndexOf('.'));
    const contentType = MIME[ext] || 'application/octet-stream';
    return new Response(file, { headers: { 'Content-Type': contentType } });
  },
});

console.log(`Canticle running at http://localhost:${server.port}`);
