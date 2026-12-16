const { Readable } = require('node:stream');

const data = [
  'Группа: 477',
  'Студент: Гладкий Максим',
  'Лабораторная работа: №21',
  'Тема: Потоки в Node.js'
];
let idx = 0;

const readable = new Readable({
  read() {
    this.push(idx < data.length ? data[idx++] : null);
  }
});

let count = 0, bytes = 0;
console.log('=== Демонстрация Readable-потока ===\n');

readable.on('data', (chunk) => {
  count++;
  bytes += chunk.length;
  console.log(`[CHUNK ${count}] ${chunk.toString()}`);
});

readable.on('end', () => {
  console.log(`\n[END] Поток завершён\nВсего получено чанков: ${count}\nОбщий размер данных: ${bytes} байт`);
});

readable.on('error', (err) => console.error('[ERROR]', err.message));