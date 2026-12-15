const fs = require('fs');
const path = require('path');

function validateReportType(type) {
    const allowed = ['html', 'pdf', 'json', 'csv'];
    if (!allowed.includes(type)) {
        const err = new Error('Недопустимый тип отчёта "' + type + '". Допустимые значения: ' + allowed.join(', '));
        err.code = 'VALIDATION_ERROR';
        throw err;
    }
    return true;
}

function generateReportContent(type, group = '477') {
    validateReportType(type);
    const now = new Date().toISOString();
    if (type === 'json') return JSON.stringify({ lab: 17, group, student: 'Гладкий Максим Вадимович', generatedAt: now }, null, 2);
    if (type === 'csv') return 'lab,group,student,date\n17,' + group + ',"Гладкий Максим Вадимович",' + now;
    if (type === 'html') return '<h1>Отчёт ЛР №17 — Группа ' + group + '</h1><p>Гладкий Максим Вадимович</p>';
    return '%PDF-1.4 Report Lab 17 Group ' + group;
}

function processFilesList(files) {
    const results = [];
    let missingCount = 0;
    for (const file of files) {
        if (fs.existsSync(file)) {
            const stat = fs.statSync(file);
            results.push({ file, size: stat.size, status: 'processed' });
        } else {
            missingCount++;
        }
    }
    return { results, missingCount };
}

module.exports = { validateReportType, generateReportContent, processFilesList };
