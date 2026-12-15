const fs = require('fs');
const log = require('../utils/logger');
const { generateReportContent } = require('../services/reportService');

function runGenerate(options, globalOpts) {
    const type = options.type || 'html';
    const outFile = options.output || ('./output.' + type);

    if (globalOpts.verbose) {
        console.log('[VERBOSE] Запуск генерации отчёта...');
        console.log('[VERBOSE] Тип отчёта: ' + type);
        console.log('[VERBOSE] Путь сохранения: ' + outFile);
    }

    if (options.dryRun) {
        generateReportContent(type);
        console.log('[DRY-RUN] Будет сгенерирован отчёт типа: ' + type);
        console.log('[DRY-RUN] Файл будет сохранён в: ' + outFile);
        console.log('[DRY-RUN] Действия не выполнены (режим проверки)');
        return;
    }

    const content = generateReportContent(type);
    fs.writeFileSync(outFile, content, 'utf8');
    log.success('Отчёт успешно сгенерирован: ' + outFile);
}

module.exports = { runGenerate };
