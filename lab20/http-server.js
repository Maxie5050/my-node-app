const http = require('http');

const PORT = 3000;
const GROUP = '477';
const STUDENT = 'Гладкий Максим Вадимович';

const server = http.createServer((req, res) => {
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    let statusCode = 200;
    let body = '';

    if (req.method === 'GET' && req.url === '/') {
        body = '<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>ЛР №20</title></head>' +
               '<body style="font-family:sans-serif;padding:24px;background:#18181b;color:#f4f4f5;">' +
               '<h2>=== Лабораторная работа №20 ===</h2>' +
               '<p><b>Группа:</b> ' + GROUP + '</p>' +
               '<p><b>Метод:</b> ' + req.method + '</p>' +
               '<p><b>URL:</b> ' + req.url + '</p>' +
               '<hr style="border-color:#3f3f46;">' +
               '<ul>' +
               '<li><a href="/about" style="color:#60a5fa;">/about</a> — информация о студенте</li>' +
               '<li><a href="/headers" style="color:#60a5fa;">/headers</a> — входящие HTTP-заголовки (JSON)</li>' +
               '<li><a href="/headers/set" style="color:#60a5fa;">/headers/set</a> — установка кастомных заголовков</li>' +
               '<li><a href="/headers/check" style="color:#60a5fa;">/headers/check</a> — проверка заголовков</li>' +
               '<li><a href="/api/students" style="color:#60a5fa;">/api/students</a> — REST API студентов</li>' +
               '<li><a href="/unknown" style="color:#f87171;">/unknown</a> — тест страницы 404</li>' +
               '</ul></body></html>';
    } else if (req.method === 'GET' && req.url === '/about') {
        body = '<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>О студенте</title></head>' +
               '<body style="font-family:sans-serif;padding:24px;background:#18181b;color:#f4f4f5;">' +
               '<h2>=== О студенте ===</h2>' +
               '<p><b>Группа:</b> ' + GROUP + '</p>' +
               '<p><b>Студент:</b> ' + STUDENT + '</p>' +
               '<a href="/" style="color:#60a5fa;">← На главную</a></body></html>';
    } else if (req.method === 'GET' && req.url === '/headers') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'X-Group': GROUP });
        res.end(JSON.stringify({ headers: req.headers, method: req.method, url: req.url, httpVersion: req.httpVersion }, null, 2));
        console.log('[' + now + '] ' + req.method + ' ' + req.url + ' 200');
        return;
    } else if (req.method === 'GET' && req.url === '/headers/set') {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-Powered-By', 'Node.js');
        res.setHeader('X-Group', GROUP);
        res.setHeader('Cache-Control', 'no-cache');
        res.writeHead(200);
        res.end('<h3>Заголовки установлены (X-Group: ' + GROUP + ', Cache-Control: no-cache)</h3>');
        console.log('[' + now + '] ' + req.method + ' ' + req.url + ' 200');
        return;
    } else if (req.method === 'GET' && req.url === '/headers/check') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('X-Group', GROUP);
        const result = {
            hasContentType: res.hasHeader('Content-Type'),
            hasXGroup: res.hasHeader('X-Group'),
            hasUnknown: res.hasHeader('X-Unknown')
        };
        res.writeHead(200);
        res.end(JSON.stringify(result, null, 2));
        console.log('[' + now + '] ' + req.method + ' ' + req.url + ' 200');
        return;
    } else {
        statusCode = 404;
        body = '<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>404 Not Found</title></head>' +
               '<body style="font-family:sans-serif;padding:24px;background:#18181b;color:#f87171;">' +
               '<h2>=== 404 Not Found ===</h2>' +
               '<p>Путь ' + req.url + ' не найден</p>' +
               '<a href="/" style="color:#60a5fa;">← На главную</a></body></html>';
    }

    res.writeHead(statusCode, { 'Content-Type': 'text/html; charset=utf-8', 'X-Group': GROUP });
    res.end(body);
    console.log('[' + now + '] ' + req.method + ' ' + req.url + ' ' + statusCode);
});

server.listen(PORT, () => {
    console.log('Сервер запущен на порту ' + PORT + ' (http://localhost:' + PORT + ')');
});
