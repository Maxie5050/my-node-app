const { Readable, Transform, Writable, pipeline } = require('node:stream');

class UpperCaseTransform extends Transform {
  _transform(chunk, enc, cb) {
    cb(null, `[477] ${chunk.toString().toUpperCase()}\n`);
  }
}

class JsonParserTransform extends Transform {
  constructor() { super({ objectMode: true }); }
  _transform(chunk, enc, cb) {
    try { cb(null, JSON.parse(chunk.toString())); } catch (e) { cb(e); }
  }
}

class FilterTransform extends Transform {
  constructor(group) { super({ objectMode: true }); this.group = group; }
  _transform(obj, enc, cb) {
    if (obj.group === this.group) this.push(obj);
    cb();
  }
}

async function run() {
  console.log('=== Демонстрация Transform-потока ===');
  const uc = new UpperCaseTransform();
  uc.on('data', (d) => process.stdout.write(`Выход: "${d.toString().trim()}"\n`));
  console.log('Вход: "группа 477"'); uc.write('группа 477');
  console.log('Вход: "студент гладкий"'); uc.write('студент гладкий');
  uc.end();

  await new Promise((r) => setTimeout(r, 50));
  console.log('\n=== Демонстрация Object Mode + JsonParser + Filter ===');
  const users = [
    { id: 1, name: 'Максим', group: '477' },
    { id: 2, name: 'Мария', group: '478' },
    { id: 3, name: 'Петр', group: '477' }
  ];
  users.forEach((u) => console.log('[OBJECT]', u));

  console.log('\nПосле фильтрации (только 477):');
  const rawStream = Readable.from(users.map((u) => JSON.stringify(u) + '\n'));
  const collector = new Writable({
    objectMode: true,
    write(obj, enc, cb) { console.log('[OBJECT]', obj); cb(); }
  });
  await new Promise((res) => pipeline(rawStream, new JsonParserTransform(), new FilterTransform('477'), collector, res));

  console.log('\n=== Демонстрация async iterator ===');
  const asyncSrc = Readable.from(['Данные 1', 'Данные 2', 'Данные 3']);
  let i = 0;
  for await (const chunk of asyncSrc) console.log(`[ASYNC] Получен чанк ${++i}: "${chunk}"`);
  console.log('[ASYNC] Поток завершён');

  console.log('\n=== Цепочка Transform ===');
  const lines = Array.from({ length: 10 }, (_, idx) => JSON.stringify({ id: idx + 1, group: idx < 7 ? '477' : 'OTHER' }));
  let passed = 0;
  const countStream = new Writable({ objectMode: true, write(o, e, cb) { passed++; cb(); } });
  await new Promise((res) => pipeline(Readable.from(lines), new JsonParserTransform(), new FilterTransform('477'), countStream, res));
  console.log(`Читаем → JsonParser → Filter → Записываем\n✔ Обработано 10 строк, отфильтровано ${passed}`);
}
run();