const EventEmitter = require('events');

const emitter = new EventEmitter();
let onCount = 0;
let onceCount = 0;

emitter.on('tick', (n) => {
    onCount++;
    console.log('[tick #' + n + '] on-слушатель');
});

emitter.once('tick', (n) => {
    onceCount++;
    console.log('[tick #' + n + '] once-слушатель');
});

console.log('=== Сравнение on и once ===');
emitter.emit('tick', 1);
emitter.emit('tick', 2);
emitter.emit('tick', 3);

console.log('\non-слушатель вызван: ' + onCount + ' раза');
console.log('once-слушатель вызван: ' + onceCount + ' раз');

console.log('\n=== Управление подписками ===');
const l1 = () => console.log('1. Первый слушатель (группа 477)');
const l2 = () => console.log('2. Второй слушатель');
const l3 = () => console.log('3. Третий слушатель');

emitter.addListener('demo', l1);
emitter.on('demo', l2);
emitter.on('demo', l3);

console.log('Слушателей до удаления: ' + emitter.listenerCount('demo'));
console.log('Массив слушателей (длина): ' + emitter.listeners('demo').length);

console.log('\n=== Порядок вызова ===');
emitter.emit('demo');

emitter.removeListener('demo', l2);
console.log('\nСлушателей после удаления одного: ' + emitter.listenerCount('demo'));

emitter.removeAllListeners('demo');
console.log('Слушателей после removeAllListeners: ' + emitter.listenerCount('demo'));
