const http = require('http');
const { URL } = require('url');
const querystring = require('querystring');

const PORT = 3000;
const GROUP = '477';
const MAX_BODY_SIZE = 1024 * 1024; // 1 МБ

let students = [
    { id: 1, name: 'Гладкий Максим', group: '477' },
    { id: 2, name: 'Иванов Иван', group: '477' },
    { id: 3, name: 'Петров Пётр', group: '478' }
];

function readBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let totalBytes = 0;
        req.on('data', (chunk) => {
            totalBytes += chunk.length;
            if (totalBytes > MAX_BODY_SIZE) {
                const err = new Error('Payload Too Large');
                err.status = 413;
                reject(err);
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => resolve({ buffer: Buffer.concat(chunks), size: totalBytes }));
        req.on('error', reject);
    });
}

function sendJson(res, status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'X-Group': GROUP });
    res.end(JSON.stringify(data, null, 2));
}

const routes = [
    {
        method: 'POST',
        pattern: /^\/echo$/,
        handler: async (req, res) => {
            const { buffer, size } = await readBody(req);
            console.log('[' + GROUP + '] POST /echo размер тела: ' + size + ' байт');
            const ctype = (req.headers['content-type'] || 'text/plain').split(';')[0].trim();
            if (ctype === 'application/json') {
                const parsed = JSON.parse(buffer.toString('utf8') || '{}');
                parsed.group = GROUP;
                return sendJson(res, 200, parsed);
            }
            if (ctype === 'application/x-www-form-urlencoded') {
                return sendJson(res, 200, querystring.parse(buffer.toString('utf8')));
            }
            res.writeHead(200, { 'Content-Type': ctype + '; charset=utf-8', 'X-Group': GROUP });
            res.end(buffer);
        }
    },
    {
        method: 'POST',
        pattern: /^\/form$/,
        handler: async (req, res) => {
            const { buffer, size } = await readBody(req);
            console.log('[' + GROUP + '] POST /form размер тела: ' + size + ' байт');
            const parsed = querystring.parse(buffer.toString('utf8'));
            sendJson(res, 200, parsed);
        }
    },
    {
        method: 'GET',
        pattern: /^\/search$/,
        handler: async (req, res, params, query) => {
            sendJson(res, 200, { q: query.q || '', limit: Number(query.limit || 10), group: GROUP });
        }
    },
    {
        method: 'GET',
        pattern: /^\/users\/(?<userId>\d+)\/posts\/(?<postId>\d+)$/,
        handler: async (req, res, params) => {
            sendJson(res, 200, { userId: Number(params.userId), postId: Number(params.postId), group: GROUP });
        }
    },
    {
        method: 'GET',
        pattern: /^\/api\/students$/,
        handler: async (req, res, params, query) => {
            let list = [...students];
            if (query.group) list = list.filter((s) => s.group === query.group);
            sendJson(res, 200, list);
        }
    },
    {
        method: 'GET',
        pattern: /^\/api\/students\/(?<id>\d+)$/,
        handler: async (req, res, params) => {
            const st = students.find((s) => s.id === Number(params.id));
            if (!st) return sendJson(res, 404, { error: 'Студент не найден' });
            sendJson(res, 200, st);
        }
    },
    {
        method: 'POST',
        pattern: /^\/api\/students$/,
        handler: async (req, res) => {
            const { buffer, size } = await readBody(req);
            console.log('[' + GROUP + '] POST /api/students размер тела: ' + size + ' байт');
            const body = JSON.parse(buffer.toString('utf8') || '{}');
            const newId = students.length ? Math.max(...students.map((s) => s.id)) + 1 : 1;
            const created = { id: newId, name: body.name || 'Без имени', group: body.group || GROUP };
            students.push(created);
            sendJson(res, 201, created);
        }
    },
    {
        method: 'PUT',
        pattern: /^\/api\/students\/(?<id>\d+)$/,
        handler: async (req, res, params) => {
            const st = students.find((s) => s.id === Number(params.id));
            if (!st) return sendJson(res, 404, { error: 'Студент не найден' });
            const { buffer } = await readBody(req);
            const body = JSON.parse(buffer.toString('utf8') || '{}');
            if (body.name) st.name = body.name;
            if (body.group) st.group = body.group;
            sendJson(res, 200, st);
        }
    },
    {
        method: 'DELETE',
        pattern: /^\/api\/students\/(?<id>\d+)$/,
        handler: async (req, res, params) => {
            const idx = students.findIndex((s) => s.id === Number(params.id));
if (idx === -1) return sendJson(res, 404, { error: 'Студент не найден' });
const [del] = students.splice(idx, 1);
sendJson(res, 200, { deleted: true, id: del.id });
}
}
];
const server = http.createServer(async (req, res) => {
const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
const parsedUrl = new URL(req.url, 'http://localhost:' + PORT);
const pathname = decodeURIComponent(parsedUrl.pathname);
const query = Object.fromEntries(parsedUrl.searchParams.entries());
let pathMatched = false;
for (const route of routes) {
const match = pathname.match(route.pattern);
if (match) {
pathMatched = true;
if (route.method === req.method) {
try {
await route.handler(req, res, match.groups || {}, query);
console.log('[' + now + '] [' + GROUP + '] ' + req.method + ' ' + req.url + ' ' + res.statusCode);
} catch (err) {
const code = err.status || 400;
res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
res.end(code === 413 ? '413 Payload Too Large' : err.message);
console.log('[' + now + '] [' + GROUP + '] ' + req.method + ' ' + req.url + ' ' + code);
}
return;
}
}
}
if (pathMatched) {
res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
res.end('405 Method Not Allowed');
console.log('[' + now + '] [' + GROUP + '] ' + req.method + ' ' + req.url + ' 405');
} else {
res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
res.end('404 Not Found');
console.log('[' + now + '] [' + GROUP + '] ' + req.method + ' ' + req.url + ' 404');
}
});
server.listen(PORT, () => {
console.log('REST & POST сервер (Задания 3-4) запущен на http://localhost:' + PORT);
});
