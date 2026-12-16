require('dotenv').config();
const mysql = require('mysql2/promise');

async function run() {
  const pool = mysql.createPool({ host: process.env.DB_HOST, port: process.env.DB_PORT, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, allowPublicKeyRetrieval: true, connectionLimit: 10 });
  await pool.query('DROP TABLE IF EXISTS students');
  await pool.query('CREATE TABLE students (id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(100) NOT NULL, group_name VARCHAR(20) NOT NULL, course INT NOT NULL, grade DECIMAL(3,2), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  console.log('Table students created');

  const [r1] = await pool.query('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Maxim Gladkiy', '477', 2, 4.50]);
  console.log('INSERT 1: id=' + r1.insertId + ', affectedRows=' + r1.affectedRows);

  const [r2] = await pool.query('INSERT INTO students (name, group_name, course, grade) VALUES ?', [[['Maria', '477', 2, 3.80], ['Petr', '477', 2, 4.20], ['Anna', '478', 1, 4.90]]]);
  console.log('INSERT batch: affectedRows=' + r2.affectedRows);

  const [filtered] = await pool.query('SELECT id, name, grade FROM students WHERE group_name = ? ORDER BY grade DESC LIMIT 10 OFFSET 0', ['477']);
  console.log('SELECT (group 477, sorted by grade):', filtered);

  const [u1] = await pool.query('UPDATE students SET grade = ? WHERE id = ?', [4.75, 1]);
  const [u2] = await pool.query('UPDATE students SET grade = ? WHERE id = ?', [4.75, 1]);
  console.log('UPDATE 1: affected=' + u1.affectedRows + ', changed=' + u1.changedRows + ' | UPDATE 2: affected=' + u2.affectedRows + ', changed=' + u2.changedRows);

  const [d1] = await pool.query('DELETE FROM students WHERE id = ?', [1]);
  console.log('DELETE id=1: affectedRows=' + d1.affectedRows);

  await pool.query('SELECT * FROM students WHERE name = ?', ["'; DROP TABLE students; --"]);
  const [[chk]] = await pool.query('SELECT COUNT(*) AS cnt FROM students');
  console.log('SQL injection protected (rows left: ' + chk.cnt + ')');
  await pool.end();
}
run();