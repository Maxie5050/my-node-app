const { Writable } = require('node:stream');

const items = [
  'Группа: 477',
  'Студент: Гладкий Максим',
  'Лабораторная работа: №21',
  'Тема: Потоки в Node.js'
];
let written = 0;

const writable = new Writable({
  highWaterMark: 16,
  write(chunk, encoding, cb) {
    console.log(`[WRITE] ${chunk.toString()}`);
    written++;
    setTimeout(cb, 100);
  }
});

writable.on('drain', () => console.log('[DRAIN] Буфер освобождён, продолжаем запись'));
writable.on('finish', () => console.log(`\n[FINISH] Все данные записаны\nВсего записано: ${written} чанка`));
writable.on('error', (err) => console.error('[ERROR]', err.message));

console.log('=== Демонстрация Writable-потока ===\n');
let i = 0;

function writeNext() {
  let ok = true;
  while (i < items.length && ok) {
    ok = writable.write(items[i++]);
    console.log(ok ? 'write() вернул: true' : 'write() вернул: false ← буфер переполнен!');
  }
  if (i < items.length) writable.once('drain', writeNext);
  else writable.end();
}
writeNext();