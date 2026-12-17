const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const HTTP_PORT = 3000;
const HTTPS_PORT = 3443;
const GROUP = '477';
const PUBLIC_DIR = path.join(__dirname, 'public');
const ACCESS_LOG = path.join(__dirname, 'access.log');
const STREAM_FILE = path.join(__dirname, 'stream-data.bin');
if (!fs.existsSync(STREAM_FILE)) {
fs.writeFileSync(STREAM_FILE, Buffer.alloc(1024 * 1024 * 2, 'A')); // 2 МБ для быстрого стриминга
}
const MIME_TYPES = {
'.html': 'text/html; charset=utf-8',
'.css': 'text/css; charset=utf-8',
'.js': 'application/javascript; charset=utf-8',
'.json': 'application/json; charset=utf-8',
'.txt': 'text/plain; charset=utf-8'
};
const responseCache = new Map();
const CACHE_TTL = 60 * 1000;
const metrics = {
group: GROUP,
total: 0,
byMethod: {},
byStatus: {},
startTime: Date.now()
};
const middlewares = [];
function use(fn) { middlewares.push(fn); }
// Middleware 1: Общие заголовки и сбор метрик + access.log
use((req, res, next) => {
res.setHeader('X-Group', GROUP);
res.on('finish', () => {
metrics.total++;
metrics.byMethod[req.method] = (metrics.byMethod[req.method] || 0) + 1;
metrics.byStatus[res.statusCode] = (metrics.byStatus[res.statusCode] || 0) + 1;
const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
const line = '[' + now + '] [' + GROUP + '] ' + req.method + ' ' + req.url + ' ' + res.statusCode;
console.log(line);
fs.appendFile(ACCESS_LOG, line + '\n', () => {});
});
next();
});
// Middleware 2: In-memory кэширование GET-запросов на 60 сек
use((req, res, next) => {
if (req.method !== 'GET' || req.url === '/metrics' || req.url === '/stream') return next();
const cached = responseCache.get(req.url);
if (cached && Date.now() - cached.time < CACHE_TTL) {
if (req.headers['if-none-match'] === cached.etag) {
res.writeHead(304, { 'ETag': cached.etag, 'Cache-Control': 'max-age=60' });
return res.end();
}
res.writeHead(200, { 'Content-Type': cached.contentType, 'ETag': cached.etag, 'Cache-Control': 'max-age=60', 'X-Cache': 'HIT' });
return res.end(cached.body);
}
next();
});
// Основной обработчик маршрутов
use((req, res) => {
if (req.url === '/') {
const html = 'ЛР №20 — Продвинутый сервер' +
'' +
'=== HTTP/HTTPS Сервер (Группа ' + GROUP + ') ===' +
'' +
'/static/index.html — статика с кэшированием и ETag' +
'/static/style.css — CSS-файл' +
'/stream — потоковая передача файла (createReadStream + pipe)' +
'/metrics — метрики сервера (JSON)' +
'';
res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
return res.end(html);
}
if (req.url === '/metrics') {
const data = {
group: metrics.group,
total: metrics.total,
byMethod: metrics.byMethod,
byStatus: metrics.byStatus,
uptime: Math.floor((Date.now() - metrics.startTime) / 1000)
};
res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
return res.end(JSON.stringify(data, null, 2));
}
if (req.url === '/stream') {
const stat = fs.statSync(STREAM_FILE);
res.writeHead(200, {
'Content-Type': 'application/octet-stream',
'Content-Length': stat.size,
'Content-Disposition': 'attachment; filename="stream-477.bin"'
});
const stream = fs.createReadStream(STREAM_FILE);
stream.pipe(res);
return;
}
if (req.url.startsWith('/static/')) {
const relPath = req.url.slice('/static/'.length);
if (relPath.includes('..')) {
res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
return res.end('403 Forbidden (Path Traversal blocked)');
}
const filePath = path.resolve(PUBLIC_DIR, relPath);
if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
return res.end('404 Not Found');
}
const content = fs.readFileSync(filePath);
const etag = '"' + crypto.createHash('md5').update(content).digest('hex').slice(0, 8) + '"';
const ctype = MIME_TYPES[path.extname(filePath)] || 'application/octet-stream';
if (req.headers['if-none-match'] === etag) {
res.writeHead(304, { 'ETag': etag, 'Cache-Control': 'max-age=60' });
return res.end();
}
responseCache.set(req.url, { time: Date.now(), etag, contentType: ctype, body: content });
res.writeHead(200, { 'Content-Type': ctype, 'ETag': etag, 'Cache-Control': 'max-age=60' });
return res.end(content);
}
res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
res.end('404 Not Found');
});
function handleRequest(req, res) {
let idx = 0;
function next(err) {
if (err) {
res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
return res.end('500 Internal Server Error');
}
const fn = middlewares[idx++];
if (fn) fn(req, res, next);
}
next();
}
const httpServer = http.createServer(handleRequest);
httpServer.on('clientError', (err, socket) => {
if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});
httpServer.listen(HTTP_PORT, () => {
console.log('[INFO] HTTP-сервер запущен на порту ' + HTTP_PORT + ' (http://localhost:' + HTTP_PORT + ')');
console.log('[INFO] Группа: ' + GROUP);
});
// Самоподписанный сертификат для HTTPS (порт 3443)
try {
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const certObj = new crypto.X509Certificate ? null : null;
// Если OpenSSL доступен в системе, сгенерируем PEM через него, иначе запустим без падения
const { execSync } = require('child_process');
const keyPath = path.join(__dirname, 'key.pem');
const certPath = path.join(__dirname, 'cert.pem');
if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
execSync('openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 365 -nodes -subj "/CN=localhost"', { cwd: __dirname, stdio: 'ignore' });
}
const httpsServer = https.createServer({
key: fs.readFileSync(keyPath),
cert: fs.readFileSync(certPath)
}, (req, res) => {
if (req.url === '/') {
res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Group': GROUP });
return res.end('=== HTTPS работает! ===\nГруппа: ' + GROUP);
}
handleRequest(req, res);
});
httpsServer.listen(HTTPS_PORT, () => {
console.log('[INFO] HTTPS-сервер запущен на порту ' + HTTPS_PORT + ' (https://localhost:' + HTTPS_PORT + ')');
});
} catch {
console.log('[INFO] OpenSSL не найден в PATH, работает HTTP на порту ' + HTTP_PORT);
}
process.on('SIGINT', () => {
console.log('\n[INFO] Сервер корректно остановлен (SIGINT)');
process.exit(0);
});
