const EventEmitter = require('events');
const os = require('os');
const http = require('http');

class EventBus extends EventEmitter {
    constructor(group = '477') {
        super();
        this.group = group;
        this.prioritizedListeners = new Map();
        this.anyListeners = [];
        this.metrics = {
            events: {},
            errors: {},
            total: 0,
            lastCalledAt: null
        };
    }

    on(event, listener, priority = 0) {
        if (!this.prioritizedListeners.has(event)) {
            this.prioritizedListeners.set(event, []);
        }
        const list = this.prioritizedListeners.get(event);
        list.push({ listener, priority, once: false });
        list.sort((a, b) => b.priority - a.priority);
        return this;
    }

    once(event, listener, priority = 0) {
        if (!this.prioritizedListeners.has(event)) {
            this.prioritizedListeners.set(event, []);
        }
        const list = this.prioritizedListeners.get(event);
        list.push({ listener, priority, once: true });
        list.sort((a, b) => b.priority - a.priority);
        return this;
    }

    onAny(listener) {
        this.anyListeners.push(listener);
        return this;
    }

    off(event, listener) {
        if (!this.prioritizedListeners.has(event)) return this;
        const filtered = this.prioritizedListeners.get(event).filter((item) => item.listener !== listener);
        this.prioritizedListeners.set(event, filtered);
        return this;
    }

    emit(event, ...args) {
        this.metrics.total++;
        this.metrics.events[event] = (this.metrics.events[event] || 0) + 1;
        this.metrics.lastCalledAt = new Date().toISOString();

        for (const anyFn of this.anyListeners) {
            try {
                anyFn(event, args);
            } catch (err) {
                this.metrics.errors[event] = (this.metrics.errors[event] || 0) + 1;
                console.log('[ERROR] [' + this.group + '] Ошибка в onAny "' + event + '": ' + err.message);
            }
        }

        const list = this.prioritizedListeners.get(event);
        if (!list || list.length === 0) return false;

        const snapshot = [...list];
        const remaining = [];

        for (const item of snapshot) {
            try {
                item.listener(...args);
            } catch (err) {
                this.metrics.errors[event] = (this.metrics.errors[event] || 0) + 1;
                console.log('[ERROR] [' + this.group + '] Ошибка в слушателе "' + event + '": ' + err.message);
            }
            if (!item.once) {
                remaining.push(item);
            }
        }

        this.prioritizedListeners.set(event, remaining);
        return true;
    }

    getMetrics() {
        const listenersCount = {};
        for (const [ev, list] of this.prioritizedListeners.entries()) {
            if (list.length > 0) listenersCount[ev] = list.length;
        }
        return {
            group: this.group,
            events: this.metrics.events,
            errors: this.metrics.errors,
            total: this.metrics.total,
            lastCalledAt: this.metrics.lastCalledAt,
            listeners: listenersCount
        };
    }
}

const bus = new EventBus('477');

console.log('=== EventBus (группа 477) ===\n');

console.log('--- Приоритеты ---');
bus.on('priorityTest', () => console.log('[priority 0] Низкий приоритет'), 0);
bus.on('priorityTest', () => console.log('[priority 10] Высокий приоритет'), 10);
bus.on('priorityTest', () => console.log('[priority 5] Средний приоритет'), 5);
bus.emit('priorityTest');
console.log('\n--- Wildcard ---');
const wildcardFn = (ev, args) => console.log('[onAny] Событие "' + ev + '" с аргументами: ' + JSON.stringify(args));
bus.onAny(wildcardFn);
bus.on('greet', () => {});
bus.on('info', () => {});
bus.emit('greet', 'Максим');
bus.emit('info', '477');
bus.anyListeners = [];
console.log('\n--- Once-кэш ---');
let tickOnceCount = 0;
bus.on('tick', (n) => console.log('[tick] Вызов ' + n));
bus.once('tick', () => { tickOnceCount++; }, 5);
bus.emit('tick', 1);
bus.emit('tick', 2);
bus.emit('tick', 3);
console.log('once-слушатель вызван: ' + tickOnceCount + ' раз');
console.log('\n--- Обработка ошибок ---');
bus.on('error', (err) => console.log('[ERROR] [477] Критический перехват error: ' + err.message), 100);
bus.on('test', () => { throw new Error('Сбой в обработчике 1'); });
bus.on('test', () => { throw new Error('Сбой в обработчике 2'); });
bus.emit('test');
console.log('\n--- Интеграция с модулем OS ---');
bus.on('system:check', (memFreeMB) => console.log('[OS] Свободно RAM: ' + memFreeMB + ' МБ (хост: ' + os.hostname() + ')'));
bus.emit('system:check', Math.round(os.freemem() / 1024 / 1024));
console.log('\n--- Метрики ---');
console.log(JSON.stringify(bus.getMetrics(), null, 2));
const server = http.createServer((req, res) => {
bus.emit('request', req.url);
res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
if (req.url === '/metrics') {
res.end(JSON.stringify(bus.getMetrics(), null, 2));
} else {
res.end(JSON.stringify({ message: 'EventBus HTTP сервер группы 477', metricsUrl: 'http://localhost:3000/metrics' }, null, 2));
}
});
server.listen(3000, () => {
console.log('\nHTTP-сервер EventBus запущен: http://localhost:3000/metrics (Ctrl+C для выхода)');
});
