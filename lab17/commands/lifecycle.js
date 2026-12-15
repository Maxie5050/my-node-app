const fs = require('fs');
const ora = require('ora');
const cliProgress = require('cli-progress');
const log = require('../utils/logger');
const { processFilesList } = require('../services/reportService');

async function runProcess(options) {
    const files = options.files || [];
    if (!files.length) {
        log.error('Укажите файлы через --files');
        process.exit(1);
    }

    const useVisual = Boolean(process.stdout.isTTY);
    let spinner = null;
    if (useVisual) {
        spinner = ora({ text: 'Обработка файлов...', stream: process.stderr }).start();
        await new Promise(r => setTimeout(r, 400));
        spinner.stop();
    }

    const bar = useVisual ? new cliProgress.SingleBar({ stream: process.stderr }, cliProgress.Presets.shades_classic) : null;
    if (bar) bar.start(files.length, 0);

    for (let i = 0; i < files.length; i++) {
        await new Promise(r => setTimeout(r, 120));
        if (bar) bar.update(i + 1);
    }
    if (bar) bar.stop();

    const { results, missingCount } = processFilesList(files);
    for (const r of results) log.success('Файл ' + r.file + ' обработан');
    for (const f of files) {
        if (!fs.existsSync(f)) log.error('Файл ' + f + ' не найден');
    }

    if (missingCount > 0) {
        log.warn('Пропущено файлов: ' + missingCount);
        if (results.length > 0) log.data(results);
        process.exit(1);
    }

    if (process.stdout.isTTY) {
        log.success('Файлы найдены (' + results.length + ' шт.)');
        log.success('Обработка завершена');
        fs.writeFileSync('output.json', JSON.stringify(results, null, 2));
        console.log('Результат сохранён: output.json');
    } else {
        log.data(results);
    }
}

async function runBuild(options) {
    if (!fs.existsSync(options.config || 'config.json')) {
        const err = new Error('Файл конфигурации "' + (options.config || 'config.json') + '" не найден');
        throw err;
    }
    const spinner = ora({ text: 'Сборка проекта...', stream: process.stderr }).start();
    await new Promise(r => setTimeout(r, 500));
    spinner.succeed('Сборка завершена за 0.5s');
    fs.mkdirSync('dist', { recursive: true });
    fs.writeFileSync('dist/my-app.js', '// Built bundle for group 477\n');
    console.log('Результат: dist/my-app.js');
}

async function runDeploy(options) {
    const inquirer = require('inquirer');
    if (!options.force) {
        log.warn('Вы собираетесь развернуть проект в ' + (options.env || 'production') + '!');
        const { ok } = await inquirer.prompt([{ type: 'confirm', name: 'ok', message: 'Продолжить?', default: false }]);
        if (!ok) {
            log.info('Развёртывание отменено');
            return;
        }
    }
    const spinner = ora({ text: 'Развёртывание...', stream: process.stderr }).start();
    await new Promise(r => setTimeout(r, 500));
    spinner.succeed('Развёрнуто успешно');
    console.log('URL: https://example.com');
}

module.exports = { runProcess, runBuild, runDeploy };
