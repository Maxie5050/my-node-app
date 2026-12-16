require('dotenv').config();
const mysql = require('mysql2/promise');

class StudentDAO {
  constructor(pool) { this.pool = pool; }
  validate(d) {
    if (!d.name || d.name.length < 2) throw new Error('name too short (min 2 chars)');
    if (!/^(BBMO-\d{2}-\d{2}|\d{3})$/.test(String(d.group_name))) throw new Error('invalid group_name format');
    if (!Number.isInteger(d.course) || d.course < 1 || d.course > 4) throw new Error('course must be 1..4');
    if (d.grade != null && (d.grade < 0 || d.grade > 5)) throw new Error('grade must be 0..5');
  }
  async create(d) {
    this.validate(d);
    const [r] = await this.pool.query('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', [d.name, d.group_name, d.course, d.grade ?? null]);
    const [rows] = await this.pool.query('SELECT * FROM students WHERE id = ?', [r.insertId]);
    return rows[0];
  }
  async findAll({ limit = 10, offset = 0, group_name, course, grade_min, grade_max } = {}) {
    const w = [], p = [];
    if (group_name) { w.push('group_name = ?'); p.push(group_name); }
    if (course) { w.push('course = ?'); p.push(course); }
    if (grade_min != null) { w.push('grade >= ?'); p.push(grade_min); }
    if (grade_max != null) { w.push('grade <= ?'); p.push(grade_max); }
    const sqlW = w.length ? 'WHERE ' + w.join(' AND ') : '';
    const [[{ total }]] = await this.pool.query('SELECT COUNT(*) AS total FROM students ' + sqlW, p);
    const [data] = await this.pool.query('SELECT * FROM students ' + sqlW + ' LIMIT ? OFFSET ?', [...p, Number(limit), Number(offset)]);
    return { data, pagination: { total, page: Math.floor(offset / limit) + 1, pages: Math.ceil(total / limit) } };
  }
  async search(q) { const [r] = await this.pool.query('SELECT * FROM students WHERE name LIKE ?', ['%' + q + '%']); return r; }
  async getStats() {
    const [[ov]] = await this.pool.query('SELECT COUNT(*) AS total, ROUND(AVG(grade), 2) AS avgGrade, MIN(grade) AS min, MAX(grade) AS max FROM students');
    const [byGroup] = await this.pool.query('SELECT group_name, COUNT(*) AS cnt FROM students GROUP BY group_name');
    return { ...ov, byGroup };
  }
}

async function run() {
  const pool = mysql.createPool({ host: process.env.DB_HOST, port: process.env.DB_PORT, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, allowPublicKeyRetrieval: true, connectionLimit: 10 });
  const dao = new StudentDAO(pool);
  console.log('=== StudentDAO (group 477) ===');
  const s = await dao.create({ name: 'Ivan Ivanov', group_name: '477', course: 2, grade: 4.5 });
  console.log('Created:', s.name);
  try { await dao.create({ name: 'A', group_name: '477', course: 1 }); } catch (e) { console.log('Validation error:', e.message); }
  console.log('Pagination:', await dao.findAll({ limit: 5, offset: 0 }));
  console.log('Filter (477, course 2):', (await dao.findAll({ group_name: '477', course: 2 })).pagination.total);
  console.log('Search Ivan:', (await dao.search('Ivan')).length);
  console.log('Stats:', await dao.getStats());
  await pool.end();
}
run();