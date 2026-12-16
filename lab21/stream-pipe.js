const fs = require('node:fs');
const { Transform, pipeline } = require('node:stream');

fs.writeFileSync('input.txt', 'hello streams in node.js '.repeat(40));

console.log('=== Демонстрация pipe() ===');
const src1 = fs.createReadStream('input.txt');
const dst1 = fs.createWriteStream('output-pipe.txt');

src1.pipe(dst1);
dst1.on('finish', () => {
  console.log('Чтение: input.txt\nЗапись: output-pipe.txt\n✔ Копирование завершено\nРазмер:', fs.statSync('output-pipe.txt').size, 'байт\n');

  console.log('=== Демонстрация pipe() с ошибкой ===');
  const badSrc = fs.createReadStream('missing.txt');
  const leakyDst = fs.createWriteStream('output-leak.txt');
  badSrc.on('error', (err) => {
    console.log('Чтение: missing.txt\n✖ Ошибка:', err.message);
    console.log('⚠ Внимание: pipe() не закрыл целевой поток! closed =', leakyDst.closed, '\n⚠ Возможна утечка памяти.\n');
    leakyDst.destroy();

    console.log('=== Демонстрация pipeline() ===');
    pipeline(fs.createReadStream('input.txt'), fs.createWriteStream('output-pipeline.txt'), (err) => {
      if (!err) console.log('Чтение: input.txt\nЗапись: output-pipeline.txt\n✔ Копирование завершено\n');

      console.log('=== Демонстрация pipeline() с ошибкой ===');
      const safeDst = fs.createWriteStream('output-safe.txt');
      pipeline(fs.createReadStream('missing.txt'), safeDst, (err2) => {
        console.log('Чтение: missing.txt\n✖ Ошибка:', err2.message);
        console.log('✔ Все потоки автоматически закрыты (destroyed =', safeDst.destroyed, ')\n✔ Утечек нет\n');

        console.log('=== Цепочка потоков ===');
        const upper = new Transform({ transform(c, e, cb) { cb(null, c.toString().toUpperCase()); } });
        const rev = new Transform({ transform(c, e, cb) { cb(null, c.toString().split('').reverse().join('')); } });

        fs.createReadStream('input.txt')
          .pipe(upper)
          .pipe(rev)
          .pipe(fs.createWriteStream('output-chain.txt'))
          .on('finish', () => console.log('input.txt → uppercase → reverse → output-chain.txt\n✔ Обработка завершена'));
      });
    });
  });
  badSrc.pipe(leakyDst);
});