const EventEmitter = require('events');

class PluginManager extends EventEmitter {
    constructor() {
        super();
        this.plugins = new Map();

        this.on('newListener', (eventName) => {
            if (eventName !== 'newListener' && eventName !== 'removeListener') {
                console.log('[newListener] Добавлен слушатель "' + eventName + '"');
            }
        });

        this.on('removeListener', (eventName) => {
            if (eventName !== 'newListener' && eventName !== 'removeListener') {
                console.log('[removeListener] Удалён слушатель "' + eventName + '"');
            }
        });
    }

    register(name, eventName, handler) {
        this.plugins.set(name, { eventName, handler });
        console.log('\n[PLUGIN] Зарегистрирован: ' + name);
        this.on(eventName, handler);
        this.emit('plugin:registered', name);
    }

    unregister(name) {
        const p = this.plugins.get(name);
        if (!p) return;
        this.removeListener(p.eventName, p.handler);
        this.plugins.delete(name);
        console.log('[PLUGIN] Удалён: ' + name);
        this.emit('plugin:removed', name);
    }
}

console.log('=== Система плагинов ===');
const pm = new PluginManager();
pm.on('plugin:registered', () => {});
pm.on('plugin:removed', () => {});

pm.register('LoggerPlugin', 'log', (msg) => console.log('Log:', msg));
pm.register('AlertPlugin', 'alert', (msg) => console.log('Alert:', msg));
console.log('');
pm.unregister('LoggerPlugin');

console.log('\n=== Демонстрация утечки ===');
const leakEmitter = new EventEmitter();
leakEmitter.setMaxListeners(2000);
for (let i = 0; i < 10; i++) leakEmitter.on('data', () => {});
console.log('Слушателей до: ' + leakEmitter.listenerCount('data'));

for (let i = 0; i < 1000; i++) leakEmitter.on('data', () => {});
console.log('Слушателей после добавления 1000: ' + leakEmitter.listenerCount('data'));

leakEmitter.removeAllListeners('data');
console.log('Слушателей после removeAllListeners: ' + leakEmitter.listenerCount('data'));

console.log('\n=== Асинхронные слушатели ===');
const asyncEmitter = new EventEmitter();
asyncEmitter.on('asyncTask', async () => {
    await new Promise((r) => setTimeout(r, 100));
    console.log('[477] async-слушатель завершён через 100ms');
});

setImmediate(() => {
    console.log('[477] setImmediate выполнен в фазе check');
});

asyncEmitter.emit('asyncTask');
console.log('[477] emit вызван (не ждёт async-слушатель)');
