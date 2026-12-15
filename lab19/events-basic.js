const EventEmitter = require('events');

const emitter = new EventEmitter();

emitter.on('greet', (name) => {
    console.log('[greet] Привет, ' + name + '!');
});

emitter.on('info', () => {
    console.log('[info] Группа: 477 (Гладкий Максим Вадимович)');
});

emitter.on('bye', () => {
    console.log('[bye] До свидания!');
});

console.log('=== Демонстрация EventEmitter ===');
const hasGreet = emitter.emit('greet', 'Максим');
emitter.emit('info');
emitter.emit('bye');

const hasUnknown = emitter.emit('unknown');
console.log('\nСобытие "unknown" без слушателей: ' + hasUnknown);
console.log('Событие "greet" со слушателями: ' + hasGreet);
