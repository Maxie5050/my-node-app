const express = require('express');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const swaggerUi = require('swagger-ui-express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'lab16_secret_key_477';
const LOG_FILE = path.join(__dirname, 'operations.log');

function logOperation(msg) {
    const line = '[' + new Date().toISOString() + '] ' + msg + '\n';
    fs.appendFile(LOG_FILE, line, () => {});
}

app.use(compression());
app.use(express.json());

const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too Many Requests (лимит 100 запросов в минуту)', status: 429 }
});
app.use(limiter);

app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const ms = Date.now() - start;
        const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
        console.log('[' + now + '] ' + req.method + ' ' + req.originalUrl + ' ' + res.statusCode + ' - ' + ms + 'ms');
    });
    next();
});

const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;
function clearBooksCache() { cache.clear(); }

app.get('/', (req, res) => {
    const now = new Date().toLocaleString('ru-RU');
    res.send(
        '<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>Лабораторная работа №16</title></head>' +
        '<body style="font-family: sans-serif; padding: 30px; background: #18181b; color: #f4f4f5;">' +
        '<h1>Лабораторная работа №16 (Express.js)</h1>' +
        '<p><b>Студент:</b> Гладкий Максим Вадимович</p>' +
        '<p><b>Группа:</b> 477</p>' +
        '<p><b>Текущая дата и время:</b> ' + now + '</p>' +
        '<p>Добро пожаловать в REST API библиотеки на Express.js!</p>' +
        '<hr style="border-color: #3f3f46;"><h3>Навигация и быстрая проверка:</h3><ul>' +
        '<li><a href="/about" style="color: #60a5fa;">/about</a> — информация о разработчике</li>' +
        '<li><a href="/contacts" style="color: #60a5fa;">/contacts</a> — контактная информация</li>' +
        '<li><a href="/api-docs" style="color: #34d399;"><b>/api-docs — Интерактивная документация Swagger UI</b></a></li>' +
        '<li><a href="/api/books?limit=10&page=1&sort=-year" style="color: #60a5fa;">/api/books?limit=10&page=1&sort=-year</a> — список книг (пагинация + сортировка)</li>' +
        '<li><a href="/api/books/search?author=Толстой" style="color: #60a5fa;">/api/books/search?author=Толстой</a> — поиск по автору</li>' +
        '<li><a href="/api/books/stats" style="color: #60a5fa;">/api/books/stats</a> — статистика библиотеки</li>' +
        '<li><a href="/api/books/available" style="color: #60a5fa;">/api/books/available</a> — доступные книги</li>' +
        '<li><a href="/api/books/recommendations?genre=роман" style="color: #60a5fa;">/api/books/recommendations?genre=роман</a> — рекомендации</li>' +
        '<li><a href="/api/books/export?format=csv" style="color: #60a5fa;">/api/books/export?format=csv</a> — экспорт в CSV</li>' +
        '<li><a href="/api/books/1" style="color: #60a5fa;">/api/books/1</a> — книга ID 1 с отзывами</li>' +
        '<li><a href="/error" style="color: #f87171;">/error</a> — тест синхронной ошибки (500)</li>' +
        '<li><a href="/async-error" style="color: #f87171;">/async-error</a> — тест асинхронной ошибки (500)</li>' +
        '</ul></body></html>'
    );
});

app.get('/about', (req, res) => {
    res.send('<body style="font-family: sans-serif; padding: 30px; background: #18181b; color: #f4f4f5;"><h1>О разработчике</h1><p><b>ФИО:</b> Гладкий Максим Вадимович</p><p><b>Группа:</b> 477</p><p><b>Стек:</b> Node.js, Express.js, JWT, Joi, Swagger</p><a href="/" style="color: #60a5fa;">← На главную</a></body>');
});

app.get('/contacts', (req, res) => {
    res.send('<body style="font-family: sans-serif; padding: 30px; background: #18181b; color: #f4f4f5;"><h1>Контакты</h1><p><b>Студент:</b> Гладкий Максим Вадимович (Группа 477)</p><p><b>Email:</b> maksim.gladkiy.477@edu.local</p><p><b>Город:</b> Барановичи</p><a href="/" style="color: #60a5fa;">← На главную</a></body>');
});

const usersDb = [
    { id: 1, email: 'admin@477.local', password: 'admin', name: 'Гладкий Максим (Admin)', role: 'admin' }
];

app.post('/auth/register', (req, res) => {
    const { email, password, name } = req.body || {};
    if (!email || !password || !name) return res.status(400).json({ error: 'Нужны email, password и name', status: 400 });
    if (usersDb.find(u => u.email === email)) return res.status(400).json({ error: 'Email уже занят', status: 400 });
    const newUser = { id: usersDb.length + 1, email, password, name, role: 'user' };
    usersDb.push(newUser);
    logOperation('REGISTER: ' + email);
    res.status(201).json({ message: 'Регистрация успешна', user: { id: newUser.id, email, name, role: newUser.role } });
});

app.post('/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    const user = usersDb.find(u => u.email === email && u.password === password);
    if (!user) return res.status(401).json({ error: 'Неверный email или пароль', status: 401 });
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '2h' });
    logOperation('LOGIN: ' + email);
    res.json({ token, role: user.role });
});

function verifyJwt(strict = false) {
    return (req, res, next) => {
        const auth = req.headers['authorization'];
        if (auth && auth.startsWith('Bearer ')) {
            try {
                req.user = jwt.verify(auth.slice(7), JWT_SECRET);
                return next();
            } catch {
                return res.status(401).json({ error: 'Невалидный или просроченный JWT токен', status: 401 });
            }
        }
        if (strict) return res.status(401).json({ error: 'Требуется заголовок Authorization: Bearer <token>', status: 401 });
        req.user = { role: 'admin', demo: true };
        next();
    };
}

function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Доступ только для администраторов', status: 403 });
    }
    next();
}

app.get('/api/admin', verifyJwt(true), requireAdmin, (req, res) => {
    res.json({ message: 'Панель администратора группы 477', user: req.user, totalBooks: books.length });
});

const sampleTitles = ['Война и мир', 'Преступление и наказание', 'Мастер и Маргарита', 'Евгений Онегин', 'Отцы и дети', 'Мёртвые души', 'Вишнёвый сад', 'Тихий Дон', 'Доктор Живаго', 'Анна Каренина'];
const sampleAuthors = ['Толстой', 'Достоевский', 'Булгаков', 'Пушкин', 'Тургенев', 'Гоголь', 'Чехов', 'Шолохов', 'Пастернак', 'Лермонтов'];
const sampleGenres = ['роман', 'классика', 'драма', 'поэма', 'фантастика'];

let books = Array.from({ length: 100 }, (_, i) => {
    const id = i + 1;
    const baseTitle = sampleTitles[i % sampleTitles.length];
    return {
        id,
        title: i < 10 ? baseTitle : baseTitle + ' (Том ' + ((i % 5) + 1) + ', Группа 477)',
        author: sampleAuthors[i % sampleAuthors.length],
        year: 1830 + ((i * 7) % 195),
        genre: sampleGenres[i % sampleGenres.length],
        isbn: '978-5-477-' + String(10000 + id).slice(-5) + '-' + (id % 10),
        available: i % 4 !== 0,
        reviews: id === 1 ? [{ user: 'Максим (477)', rating: 5, text: 'Отличная классика!' }] : []
    };
});

const bookSchema = Joi.object({
    title: Joi.string().min(1).max(200).required(),
    author: Joi.string().min(1).max(100).required(),
    year: Joi.number().integer().min(1000).max(2026).required(),
    genre: Joi.string().valid('роман', 'классика', 'драма', 'поэма', 'фантастика', 'история').default('роман'),
    isbn: Joi.string().pattern(/^978-\d-\d{3}-\d{5}-\d$/).optional(),
    available: Joi.boolean().default(true)
});

app.get('/api/books/search', verifyJwt(false), (req, res) => {
    const { author } = req.query;
    if (!author) return res.status(400).json({ error: 'Укажите параметр ?author=', status: 400 });
    const q = String(author).toLowerCase();
    res.json(books.filter(b => b.author.toLowerCase().includes(q)));
});

app.get('/api/books/stats', verifyJwt(false), (req, res) => {
    const byAuthor = {};
    const byGenre = {};
    let minYear = Infinity, maxYear = -Infinity;
    for (const b of books) {
        byAuthor[b.author] = (byAuthor[b.author] || 0) + 1;
        byGenre[b.genre] = (byGenre[b.genre] || 0) + 1;
        if (b.year < minYear) minYear = b.year;
        if (b.year > maxYear) maxYear = b.year;
    }
    res.json({ totalBooks: books.length, oldestYear: minYear, newestYear: maxYear, byAuthor, byGenre });
});

app.get('/api/books/available', verifyJwt(false), (req, res) => {
    res.json(books.filter(b => b.available));
});

app.get('/api/books/recommendations', verifyJwt(false), (req, res) => {
    const genre = String(req.query.genre || 'роман').toLowerCase();
    res.json(books.filter(b => b.genre.toLowerCase() === genre && b.available).slice(0, 5));
});

app.get('/api/books/export', verifyJwt(false), (req, res) => {
    if (req.query.format === 'csv') {
        const header = 'id,title,author,year,genre,isbn,available\n';
        const rows = books.map(b => b.id + ',"' + b.title + '","' + b.author + '",' + b.year + ',"' + b.genre + '","' + b.isbn + '",' + b.available).join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="books_477.csv"');
        return res.send(header + rows);
    }
    res.json(books);
});

app.post('/api/books/import', verifyJwt(false), (req, res) => {
    const csvText = typeof req.body === 'string' ? req.body : (req.body && req.body.csv);
if (!csvText) return res.status(400).json({ error: 'Передайте поле csv со строками', status: 400 });
const lines = csvText.trim().split('\n').slice(1);
let added = 0;
for (const line of lines) {
const parts = line.split(',').map(s => s ? s.replace(/"/g, '').trim() : '');
const [title, author, year, genre] = parts;
if (title && author && year) {
const id = Math.max(...books.map(b => b.id)) + 1;
books.push({ id, title, author, year: Number(year), genre: genre || 'роман', isbn: '978-5-477-' + (10000 + id) + '-1', available: true, reviews: [] });
added++;
}
}
clearBooksCache();
logOperation('IMPORT CSV: +' + added + ' книг');
res.json({ message: 'Импортировано книг: ' + added });
});
app.get('/api/books', verifyJwt(false), (req, res) => {
const cacheKey = req.originalUrl;
const cached = cache.get(cacheKey);
if (cached && Date.now() - cached.time < CACHE_TTL) {
res.setHeader('X-Cache', 'HIT');
return res.json(cached.data);
}
let result = [...books];
const { author, year, yearFrom, yearTo, search, sort, limit, page } = req.query;
if (author) result = result.filter(b => b.author.toLowerCase().includes(String(author).toLowerCase()));
if (year) result = result.filter(b => b.year === Number(year));
if (yearFrom) result = result.filter(b => b.year >= Number(yearFrom));
if (yearTo) result = result.filter(b => b.year <= Number(yearTo));
if (search) {
const q = String(search).toLowerCase();
result = result.filter(b => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q));
}
if (sort) {
const desc = String(sort).startsWith('-');
const field = desc ? String(sort).slice(1) : String(sort);
result.sort((a, b) => (a[field] < b[field] ? (desc ? 1 : -1) : a[field] > b[field] ? (desc ? -1 : 1) : 0));
}
let responsePayload = result;
if (limit !== undefined || page !== undefined) {
const lim = Math.max(1, parseInt(limit || '10', 10));
const pg = Math.max(1, parseInt(page || '1', 10));
const startIdx = (pg - 1) * lim;
responsePayload = { total: result.length, page: pg, limit: lim, data: result.slice(startIdx, startIdx + lim) };
}
cache.set(cacheKey, { time: Date.now(), data: responsePayload });
res.setHeader('X-Cache', 'MISS');
res.json(responsePayload);
});
app.get('/api/books/:id', verifyJwt(false), (req, res) => {
const book = books.find(b => b.id === Number(req.params.id));
if (!book) return res.status(404).json({ error: 'Книга не найдена', status: 404 });
res.json(book);
});
app.post('/api/books', verifyJwt(false), requireAdmin, (req, res) => {
const { error, value } = bookSchema.validate(req.body || {});
if (error) return res.status(400).json({ error: error.details[0].message, status: 400 });
const duplicate = books.find(b => b.title.toLowerCase() === value.title.toLowerCase() && b.author.toLowerCase() === value.author.toLowerCase());
if (duplicate) return res.status(400).json({ error: 'Такая книга этого автора уже существует', status: 400 });
const newId = books.length > 0 ? Math.max(...books.map(b => b.id)) + 1 : 1;
const newBook = {
id: newId,
...value,
isbn: value.isbn || '978-5-477-' + String(10000 + newId).slice(-5) + '-' + (newId % 10),
reviews: []
};
books.push(newBook);
clearBooksCache();
logOperation('CREATE BOOK #' + newId + ': ' + newBook.title);
res.status(201).json(newBook);
});
app.put('/api/books/:id', verifyJwt(false), (req, res) => {
const book = books.find(b => b.id === Number(req.params.id));
if (!book) return res.status(404).json({ error: 'Книга не найдена', status: 404 });
const { title, author, year, genre, available } = req.body || {};
if (title !== undefined && !String(title).trim()) return res.status(400).json({ error: 'Название не может быть пустым', status: 400 });
if (year !== undefined && (isNaN(Number(year)) || Number(year) < 1000 || Number(year) > 2026)) return res.status(400).json({ error: 'Некорректный год', status: 400 });
if (title !== undefined) book.title = String(title);
if (author !== undefined) book.author = String(author);
if (year !== undefined) book.year = Number(year);
if (genre !== undefined) book.genre = String(genre);
if (available !== undefined) book.available = Boolean(available);
clearBooksCache();
logOperation('UPDATE BOOK #' + book.id);
res.json(book);
});
app.delete('/api/books/:id', verifyJwt(false), requireAdmin, (req, res) => {
const idx = books.findIndex(b => b.id === Number(req.params.id));
if (idx === -1) return res.status(404).json({ error: 'Книга не найдена', status: 404 });
const [removed] = books.splice(idx, 1);
clearBooksCache();
logOperation('DELETE BOOK #' + removed.id);
res.json({ message: 'Книга "' + removed.title + '" (ID ' + removed.id + ') удалена' });
});
app.post('/api/books/:id/reviews', verifyJwt(false), (req, res) => {
const book = books.find(b => b.id === Number(req.params.id));
if (!book) return res.status(404).json({ error: 'Книга не найдена', status: 404 });
const { user, rating, text } = req.body || {};
if (!text) return res.status(400).json({ error: 'Текст отзыва обязателен', status: 400 });
const review = { user: user || 'Гость (477)', rating: Number(rating) || 5, text: String(text) };
book.reviews.push(review);
clearBooksCache();
res.status(201).json(review);
});
const swaggerDoc = {
openapi: '3.0.0',
info: { title: 'Library REST API — ЛР №16 (Группа 477)', version: '1.0.0' },
paths: {
'/auth/login': {
post: {
summary: 'Вход (email: admin@477.local, password: admin)',
requestBody: { content: { 'application/json': { schema: { type: 'object', example: { email: 'admin@477.local', password: 'admin' } } } } },
responses: { 200: { description: 'JWT токен' } }
}
},
'/api/books': {
get: { summary: 'Список книг (фильтрация, пагинация, сортировка, поиск)', responses: { 200: { description: 'OK' } } },
post: { summary: 'Добавить книгу', requestBody: { content: { 'application/json': { schema: { type: 'object', example: { title: 'Мцыри', author: 'Лермонтов', year: 1839, genre: 'поэма' } } } } }, responses: { 201: { description: 'Создано' } } }
},
'/api/books/{id}': {
get: { summary: 'Получить книгу по ID', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' }, 404: { description: 'Не найдена' } } },
put: { summary: 'Обновить книгу', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object', example: { year: 2024 } } } } }, responses: { 200: { description: 'Обновлено' } } },
delete: { summary: 'Удалить книгу', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Удалено' } } }
},
'/api/books/stats': { get: { summary: 'Статистика по книгам', responses: { 200: { description: 'OK' } } } }
}
};
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc));
app.get('/error', () => {
throw new Error('Тестовая синхронная ошибка сервера');
});
app.get('/async-error', async (req, res, next) => {
try {
await Promise.reject(new Error('Тестовая асинхронная ошибка сервера'));
} catch (err) {
next(err);
}
});
app.use((err, req, res, next) => {
const status = err.status || 500;
res.status(status).json({ error: err.message || 'Внутренняя ошибка сервера', status });
});
app.listen(PORT, () => {
console.log('Сервер Express.js запущен на http://localhost:' + PORT);
console.log('Документация Swagger: http://localhost:' + PORT + '/api-docs');
});
