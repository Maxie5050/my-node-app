const os = require('os');
const fs = require('fs');
const path = require('path');

const GROUP = '477';
const LOG_FILE = path.join(__dirname, 'monitor.log');

function getCpuTimes() {
    const cpus = os.cpus();
    let idle = 0;
    let total = 0;
    for (const cpu of cpus) {
        for (const type in cpu.times) {
            total += cpu.times[type];
        }
        idle += cpu.times.idle;
    }
    return { idle, total };
}

function logAnomaly(msg) {
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const line = '[' + now + '] [' + GROUP + '] Предупреждение: ' + msg + '\n';
    fs.appendFileSync(LOG_FILE, line, 'utf8');
}

const snapshot = {
    timestamp: new Date().toISOString(),
    group: GROUP,
    platform: os.platform(),
    hostname: os.hostname(),
    cpuCores: os.cpus().length,
    totalMemGB: (os.totalmem() / (1024 ** 3)).toFixed(2)
};

console.log('Первичный снимок системы:', JSON.stringify(snapshot));
console.log('Мониторинг (группа ' + GROUP + '). Ctrl+C для выхода.');

let prevCpu = getCpuTimes();
let warningsCount = 0;

function checkSystem() {
    const currCpu = getCpuTimes();
    const idleDiff = currCpu.idle - prevCpu.idle;
    const totalDiff = currCpu.total - prevCpu.total;
    prevCpu = currCpu;

    const busyDiff = totalDiff - idleDiff;
    const cpuLoad = totalDiff > 0 ? ((busyDiff / totalDiff) * 100) : 0;

    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMemPercent = (((totalMem - freeMem) / totalMem) * 100).toFixed(1);
    const freeMemPercent = (freeMem / totalMem) * 100;
    const freeMemGB = (freeMem / (1024 ** 3)).toFixed(2);

    let statusBadge = '';
    if (cpuLoad > 80) {
        statusBadge = ' [КРИТИЧНО]';
        warningsCount++;
        logAnomaly('Критическая нагрузка CPU: ' + cpuLoad.toFixed(1) + '%');
    } else if (cpuLoad > 50) {
        statusBadge = ' [ПРЕДУПРЕЖДЕНИЕ]';
        warningsCount++;
        logAnomaly('Повышенная нагрузка CPU: ' + cpuLoad.toFixed(1) + '%');
    }

    if (freeMemPercent < 10) {
        statusBadge += ' [МАЛО ПАМЯТИ]';
        warningsCount++;
        logAnomaly('Мало свободной RAM: ' + freeMemPercent.toFixed(1) + '%');
    }

    const line = 'CPU: ' + cpuLoad.toFixed(1) + '% | RAM: ' + usedMemPercent + '% (' + freeMemGB + ' ГБ свободно)' + statusBadge + '   ';
    process.stdout.write('\r' + line);
}

const timer = setInterval(checkSystem, 2000);

process.on('SIGINT', () => {
    clearInterval(timer);
    console.log('\nМониторинг остановлен. Предупреждений: ' + warningsCount);
    process.exit(0);
});
