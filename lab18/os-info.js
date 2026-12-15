const os = require('os');

function formatUptime(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    return h + ' ч ' + m + ' мин ' + s + ' сек';
}

const platform = os.platform();
let platformMsg = 'Неизвестная платформа';
if (platform === 'win32') platformMsg = 'Вы работаете в Windows';
else if (platform === 'linux') platformMsg = 'Вы работаете в Linux';
else if (platform === 'darwin') platformMsg = 'Вы работаете в macOS';

console.log('=== Информация о системе (группа 477) ===');
console.log('Студент:      Гладкий Максим Вадимович');
console.log('Платформа:    ' + platform);
console.log('Тип ОС:       ' + os.type());
console.log('Архитектура:  ' + os.arch());
console.log('Версия ОС:    ' + os.release());
console.log('Имя хоста:    ' + os.hostname());
console.log('Время работы: ' + formatUptime(os.uptime()) + ' (' + Math.floor(os.uptime()) + ' сек)');
console.log('\n' + platformMsg);
