const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const { validateReportType, generateReportContent } = require('../services/reportService');
test('Unit: валидация допустимого типа отчёта', () => {
assert.strictEqual(validateReportType('json'), true);
assert.ok(generateReportContent('json', '477').includes('477'));
});
test('Unit: ошибка при неверном типе отчёта', () => {
assert.throws(() => validateReportType('unknown'), /Недопустимый тип/);
});
test('Integration: --version выводит 1.0.0', () => {
const res = spawnSync(process.execPath, ['bin/my-cli.js', '--version'], { encoding: 'utf8' });
assert.strictEqual(res.status, 0);
assert.strictEqual(res.stdout.trim(), '1.0.0');
});
test('Integration: неизвестная команда возвращает код 1', () => {
const res = spawnSync(process.execPath, ['bin/my-cli.js', 'unknown'], { encoding: 'utf8' });
assert.strictEqual(res.status, 1);
});
