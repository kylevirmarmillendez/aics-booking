import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import next from 'next';

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = parseInt(process.env.PORT || '3000', 10);
const httpsPort = parseInt(process.env.HTTPS_PORT || '3443', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

await app.prepare();

http
  .createServer((req, res) => {
    handle(req, res);
  })
  .listen(port, hostname, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
  });

const keyPath = process.env.SSL_KEY_PATH || '/app/certs/localhost-key.pem';
const certPath = process.env.SSL_CERT_PATH || '/app/certs/localhost.pem';

if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  const httpsOptions = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
  https
    .createServer(httpsOptions, (req, res) => {
      handle(req, res);
    })
    .listen(httpsPort, hostname, () => {
      console.log(`> Ready on https://${hostname}:${httpsPort}`);
    });
}
