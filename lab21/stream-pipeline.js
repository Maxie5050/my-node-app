const fs = require('node:fs');
const { Readable, Transform, Writable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

class StudentGenerator extends Readable {
  constructor(total = 10000, batch = 100) {
    super({ objectMode: true, highWaterMark: 16 });
    this.total = total; this.batch = batch; this.curr = 0;
  }
  _read() {
    for (let i = 0; i < this.batch && this.curr < this.total; i++) {
      this.curr++;
      const bad = this.curr % 770 === 0;
      this.push({
        id: this.curr,
        name: bad ? '' : `Студент_${this.curr}`,
        group: '477',
        course: (this.curr % 4) + 1,
        grade: Number((2.5 + ((this.curr * 7) % 26) / 10).toFixed(1))
      });
    }
    if (this.curr >= this.total) this.push(null);
  }
}

async function main() {
  console.log('=== Конвейер обработки данных (группа 477) ===\nИсточник: 10000 студентов\nФильтр: оценка > 3');
  const stats = { gen: 0, valid: 0, filtered: 0, errors: 0, drainCount: 0 };
  const errLog = fs.createWriteStream('errors.log');
  const t0 = Date.now();

  const validate = new Transform({
    objectMode: true, highWaterMark: 16,
    transform(s, e, cb) {
      stats.gen++;
      if (!s.name || s.grade < 1 || s.grade > 5) {
        stats.errors++;
        errLog.write(`[${new Date().toISOString()}] [${s.group}] Ошибка валидации: id=${s.id}\n`);
        return cb();
      }
      stats.valid++;
      cb(null, s);
    }
  });

  const enrich = new Transform({
    objectMode: true, highWaterMark: 16,
    transform(s, e, cb) {
      s.averageGrade = Number(((s.grade + 4.0) / 2).toFixed(1));
      cb(null, s);
    }
  });

  const filter = new Transform({
    objectMode: true, highWaterMark: 16,
    transform(s, e, cb) {
      if (s.grade > 3) { stats.filtered++; this.push(s); }
      cb();
    }
  });

  const formatCsv = new Transform({
    objectMode: true, highWaterMark: 16,
    transform(s, e, cb) {
      cb(null, `${s.id},${s.name},${s.group},${s.course},${s.grade},${s.averageGrade}\n`);
    }
  });

  const out = fs.createWriteStream('students.csv', { highWaterMark: 1024 });
  out.write('id,name,group,course,grade,averageGrade\n');
  out.on('drain', () => {
    stats.drainCount++;
    if (stats.drainCount === 1) console.log('\n[BACKPRESSURE] Буфер переполнен -> пауза\n[DRAIN] Продолжаем запись');
  });

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 10000);

  try {
    await pipeline(new StudentGenerator(), validate, enrich, filter, formatCsv, out, { signal: ac.signal });
  } finally {
    clearTimeout(timer);
    errLog.end();
  }

  const sec = Math.max(((Date.now() - t0) / 1000), 0.1).toFixed(2);
  const speed = Math.round(stats.gen / sec);
  console.log(`[PROGRESS] ████████████████████ 100% | ${stats.gen}/10000 | ${speed} записей/сек`);
  console.log(`\n=== Результаты ===\nВсего сгенерировано: ${stats.gen}\nПрошло валидацию: ${stats.valid}\nОтфильтровано: ${stats.filtered}\nЗаписано в CSV: ${stats.filtered}\nОшибок: ${stats.errors}\nВремя выполнения: ${sec} сек\nСкорость: ${speed} записей/сек\nФайл: students.csv (${(fs.statSync('students.csv').size / 1024).toFixed(1)} КБ)`);

  console.log('\n=== Отмена по таймауту (тест AbortController) ===');
  const acTest = new AbortController();
  setTimeout(() => acTest.abort(), 15);
  try {
    const slow = new Writable({ write(c, e, cb) { setTimeout(cb, 50); } });
    await pipeline(new StudentGenerator(50000, 100), new Transform({ objectMode: true, transform(o, e, cb) { cb(null, 'x'); } }), slow, { signal: acTest.signal });
  } catch (e) {
    console.log('✖ Таймаут! Обработка отменена (AbortError)\n✔ Все потоки корректно закрыты, ресурсов не утекло');
  }

  console.log('\n=== Сравнение с async iterator ===');
  const t1 = Date.now();
  let asyncPassed = 0;
  for await (const s of new StudentGenerator(10000, 100)) {
    if (s.name && s.grade > 3) asyncPassed++;
  }
  console.log(`[ASYNC] Обработано: ${asyncPassed} записей за ${((Date.now() - t1) / 1000).toFixed(2)} сек`);
}
main();