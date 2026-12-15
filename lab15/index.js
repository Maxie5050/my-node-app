const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');

const app = new Koa();
const router = new Router();

// Middleware обработки ошибок (Задание 3.2)
app.use(async (ctx, next) => {
    try {
        await next();
    } catch (err) {
        const status = err.status || 500;
        ctx.status = status;
        ctx.body = {
            error: err.message || 'Внутренняя ошибка сервера',
            status
        };
    }
});

// Middleware логирования (Задание 3.1)
app.use(async (ctx, next) => {
    const start = Date.now();
    await next();
    const ms = Date.now() - start;
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    console.log(`[${now}] ${ctx.method} ${ctx.url} - ${ms}ms`);
});

app.use(bodyParser());

// Middleware авторизации (Задание 3.3)
const authMiddleware = async (ctx, next) => {
    if (!ctx.headers['authorization']) {
        ctx.throw(401, 'Требуется заголовок Authorization');
    }
    await next();
};

// === ЗАДАНИЕ 1: Главная HTML-страница ===
router.get('/', (ctx) => {
    const now = new Date().toLocaleString('ru-RU');
    ctx.type = 'html';
    ctx.body = `
        <!DOCTYPE html>
        <html lang="ru">
        <head><meta charset="UTF-8"><title>Лабораторная работа №15</title></head>
        <body style="font-family: sans-serif; padding: 30px; background: #18181b; color: #f4f4f5;">
            <h1>Лабораторная работа №15</h1>
            <p><b>Студент:</b> Гладкий Максим Вадимович</p>
            <p><b>Группа:</b> 477</p>
            <p><b>Текущая дата и время:</b> ${now}</p>
            <p>Добро пожаловать на веб-сервер Koa.js!</p>
            <hr style="border-color: #3f3f46;">
            <p>Быстрые ссылки для проверки API (Задания 2–5):</p>
            <ul>
                <li><a href="/api/users" style="color: #60a5fa;">GET /api/users</a> — список пользователей</li>
                <li><a href="/students?limit=10&offset=0&sort=name&search=Ан" style="color: #60a5fa;">GET /students?limit=10&offset=0&sort=name&search=Ан</a> — поиск, сортировка и пагинация</li>
                <li><a href="/students?group=477" style="color: #60a5fa;">GET /students?group=477</a> — фильтр по группе 477</li>
                <li><a href="/students/1" style="color: #60a5fa;">GET /students/1</a> — студент с ID 1</li>
                <li><a href="/protected" style="color: #f87171;">GET /protected</a> — тест ошибки 401 (без заголовка Authorization)</li>
                <li><a href="/error" style="color: #f87171;">GET /error</a> — тест глобального обработчика ошибок (500)</li>
            </ul>
        </body>
        </html>
    `;
});

// === ЗАДАНИЕ 3: Защищенный маршрут и маршрут ошибки ===
router.get('/protected', authMiddleware, (ctx) => {
    ctx.body = { message: 'Доступ разрешен!', user: 'Гладкий Максим Вадимович' };
});

router.get('/error', () => {
    throw new Error('Тестовая внутренняя ошибка сервера');
});

// === ЗАДАНИЕ 2: CRUD для /api/users ===
let users = [
    { id: 1, name: 'Гладкий Максим', group: '477' },
    { id: 2, name: 'Иванов Иван', group: '477' }
];

router.get('/api/users', (ctx) => { ctx.body = users; });

router.post('/api/users', (ctx) => {
    const { name, group } = ctx.request.body || {};
    if (!name || !group) ctx.throw(400, 'Поля name и group обязательны');
    const newId = users.length > 0 ? Math.max(...users.map(u => u.id)) + 1 : 1;
    const newUser = { id: newId, name, group: String(group) };
    users.push(newUser);
    ctx.status = 201;
    ctx.body = newUser;
});

router.put('/api/users/:id', (ctx) => {
    const id = Number(ctx.params.id);
    const user = users.find(u => u.id === id);
    if (!user) ctx.throw(404, 'Пользователь не найден');
    const { name, group } = ctx.request.body || {};
    if (!name && !group) ctx.throw(400, 'Невалидные данные для обновления');
    if (name) user.name = name;
    if (group) user.group = String(group);
    ctx.body = user;
});

router.delete('/api/users/:id', (ctx) => {
    const id = Number(ctx.params.id);
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) ctx.throw(404, 'Пользователь не найден');
    users.splice(idx, 1);
    ctx.body = { message: `Пользователь с ID ${id} успешно удален` };
});

// === ЗАДАНИЯ 4 и 5: Автогенерация 50 студентов и REST API /students ===
const firstNames = ['Александр', 'Анна', 'Алексей', 'Анастасия', 'Максим', 'Мария', 'Дмитрий', 'Дарья', 'Артем', 'Елена'];
const lastNames = ['Смирнов', 'Иванов', 'Кузнецов', 'Соколов', 'Попов', 'Лебедев', 'Козлов', 'Новиков', 'Морозов', 'Гладкий'];
const groups = ['477', '478', '479', 'ББМО-01-23'];

let students = Array.from({ length: 50 }, (_, i) => {
    const fName = firstNames[i % firstNames.length];
    const lName = lastNames[Math.floor(i / 5) % lastNames.length];
    return {
        id: i + 1,
        name: `${fName} ${lName}`,
        group: groups[i % groups.length],
        course: (i % 4) + 1
    };
});

router.get('/students', (ctx) => {
    let result = [...students];
    const { group, search, sort, limit, offset } = ctx.query;

    if (group) {
        result = result.filter(s => s.group.toLowerCase() === String(group).toLowerCase());
    }
    if (search) {
        const q = String(search).toLowerCase();
        result = result.filter(s => s.name.toLowerCase().includes(q));
    }
    if (sort) {
        const desc = String(sort).startsWith('-');
        const field = desc ? String(sort).slice(1) : String(sort);
        result.sort((a, b) => {
            if (a[field] < b[field]) return desc ? 1 : -1;
            if (a[field] > b[field]) return desc ? -1 : 1;
            return 0;
        });
    }

    const total = result.length;
    if (limit !== undefined || offset !== undefined) {
        const lim = limit !== undefined ? Math.max(1, parseInt(limit, 10)) : 10;
        const off = offset !== undefined ? Math.max(0, parseInt(offset, 10)) : 0;
        ctx.body = { total, limit: lim, offset: off, data: result.slice(off, off + lim) };
        return;
    }
    ctx.body = result;
});

router.get('/students/:id', (ctx) => {
    const id = Number(ctx.params.id);
    const student = students.find(s => s.id === id);
    if (!student) ctx.throw(404, 'Студент не найден');
    ctx.body = student;
});

router.post('/students', (ctx) => {
    const { name, group, course } = ctx.request.body || {};
    if (!name || !group || !course) ctx.throw(400, 'Обязательные поля: name, group, course');
    const courseNum = Number(course);
    if (isNaN(courseNum) || courseNum < 1 || courseNum > 6) ctx.throw(400, 'Некорректный курс (1-6)');
    const newId = students.length > 0 ? Math.max(...students.map(s => s.id)) + 1 : 1;
    const newStudent = { id: newId, name: String(name), group: String(group), course: courseNum };
    students.push(newStudent);
    ctx.status = 201;
    ctx.body = newStudent;
});

router.put('/students/:id', (ctx) => {
    const id = Number(ctx.params.id);
    const student = students.find(s => s.id === id);
    if (!student) ctx.throw(404, 'Студент не найден');
    const { name, group, course } = ctx.request.body || {};
    if (name) student.name = String(name);
    if (group) student.group = String(group);
    if (course !== undefined) student.course = Number(course);
    ctx.body = student;
});

router.delete('/students/:id', (ctx) => {
    const id = Number(ctx.params.id);
    const idx = students.findIndex(s => s.id === id);
    if (idx === -1) ctx.throw(404, 'Студент не найден');
    students.splice(idx, 1);
    ctx.body = { message: `Студент с ID ${id} удален` };
});

app.use(router.routes()).use(router.allowedMethods());

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Сервер Koa.js запущен на http://localhost:${PORT}`);
});
