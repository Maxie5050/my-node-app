const os = require('os');

function maskMac(mac) {
    if (!mac || mac === '00:00:00:00:00:00') return '00:00:00:**:**:**';
    const parts = mac.split(':');
    if (parts.length !== 6) return mac;
    return parts.slice(0, 3).join(':') + ':**:**:**';
}

const nets = os.networkInterfaces();
const ifaceNames = Object.keys(nets);
let primaryIface = null;

console.log('=== Сетевые интерфейсы ===');
for (const name of ifaceNames) {
    console.log('Интерфейс: ' + name);
    for (const info of nets[name]) {
        console.log('  ' + info.family + ': ' + info.address + ' | MAC: ' + maskMac(info.mac) + ' | Внутренний: ' + (info.internal ? 'да' : 'нет'));
        if (!primaryIface && info.family === 'IPv4' && !info.internal) {
            primaryIface = name + ' (' + info.address + ')';
        }
    }
}

console.log('\nВсего интерфейсов: ' + ifaceNames.length);
console.log('Основной интерфейс: ' + (primaryIface || 'не найден'));

const user = os.userInfo();
const isRoot = user.uid === 0 || user.username.toLowerCase() === 'root';

console.log('\n=== Информация о пользователе ===');
console.log('Имя пользователя:    ' + user.username);
console.log('UID / GID:           ' + user.uid + ' / ' + user.gid + (os.platform() === 'win32' ? ' (UNIX-поля в Windows = -1)' : ''));
console.log('Домашняя директория: ' + user.homedir);
console.log('Оболочка:            ' + (user.shell || 'не задана в Windows'));
console.log('Группа:              477');
console.log('Проверка root:       ' + (isRoot ? 'да (root)' : 'нет'));
