const os = require('os');

const cpus = os.cpus();
const coreCount = cpus.length;
const model = cpus[0] ? cpus[0].model.trim() : 'Неизвестно';
const avgSpeed = Math.round(cpus.reduce((sum, c) => sum + c.speed, 0) / coreCount);

console.log('=== Информация о процессоре ===');
console.log('Количество логических ядер: ' + coreCount);
console.log('Модель процессора:          ' + model);
cpus.forEach((c, idx) => {
    console.log('  Ядро #' + (idx + 1) + ': ' + c.speed + ' МГц');
});
console.log('Средняя частота:            ' + avgSpeed + ' МГц');

const totalMem = os.totalmem();
const freeMem = os.freemem();
const usedMem = totalMem - freeMem;
const usedPercent = ((usedMem / totalMem) * 100).toFixed(1);
const freePercent = (freeMem / totalMem) * 100;

const toGB = (bytes) => (bytes / (1024 ** 3)).toFixed(2);

console.log('\n=== Информация о памяти ===');
console.log('Общий объём:  ' + toGB(totalMem) + ' ГБ');
console.log('Свободно:     ' + toGB(freeMem) + ' ГБ (' + freePercent.toFixed(1) + '%)');
console.log('Использовано: ' + toGB(usedMem) + ' ГБ (' + usedPercent + '%)');

const load = os.loadavg();
console.log('\n=== Средняя загрузка (1, 5, 15 мин) ===');
if (os.platform() === 'win32') {
    console.log('LoadAvg: [' + load.join(', ') + '] (в Windows метрика недоступна)');
} else {
    console.log('LoadAvg: [' + load.map(n => n.toFixed(2)).join(', ') + ']');
}

console.log('\nГруппа: 477');
if (freePercent < 20) {
    console.log('ВНИМАНИЕ: Свободной памяти меньше 20%!');
} else {
    console.log('Память в норме');
}
