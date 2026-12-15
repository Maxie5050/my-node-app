const EventEmitter = require('events');

class DatabaseConnection extends EventEmitter {
    constructor(group) {
        super();
        this.group = group;
        this.connected = false;
    }

    connect() {
        console.log('[EVENT] Подключение к БД...');
        this.connected = true;
        this.emit('connect', { group: this.group, status: 'OK' });
    }

    query(sql) {
        if (!this.connected) {
            this.error(new Error('Нет активного соединения с БД'));
            return;
        }
        const rows = sql.startsWith('SELECT') ? '50 записей' : '1 запись добавлена';
        this.emit('query', { sql, result: rows });
    }

    close() {
        console.log('[EVENT] Закрытие соединения');
        this.connected = false;
        this.emit('close', { group: this.group });
    }

    error(err) {
        this.emit('error', err);
    }
}

const db = new DatabaseConnection('477');

db.on('connect', (info) => console.log('[EVENT] Соединение установлено (группа ' + info.group + ')'));
db.on('query', (data) => {
    console.log('[EVENT] Выполнение запроса: ' + data.sql);
    console.log('[EVENT] Результат: ' + data.result);
});
db.on('close', () => console.log('[EVENT] Соединение закрыто'));
db.on('error', (err) => console.log('[EVENT] Ошибка: ' + err.message));

console.log('=== DatabaseConnection (группа 477) ===');
db.connect();
db.query('SELECT * FROM students');
db.query('INSERT INTO students VALUES ("Максим", 477)');
db.close();

console.log('\n=== Демонстрация ошибки ===');
db.error(new Error('Connection timeout'));
console.log('(без слушателя error — процесс упал бы с исключением)');
