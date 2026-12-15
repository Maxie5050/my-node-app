#!/usr/bin/env node
const { Command } = require('commander');
const log = require('../utils/logger');
const { runInit } = require('../commands/init');
const { runGenerate } = require('../commands/generate');
const { runProcess, runBuild, runDeploy } = require('../commands/lifecycle');

function handleFatalError(err) {
    if (err && typeof err.exitCode === 'number') {
        process.exit(err.exitCode);
    }
    const isDev = process.env.NODE_ENV === 'development';
    log.error(err.message || String(err));
    if (isDev && err.stack) {
        console.error(err.stack);
    }
    process.exit(1);
}

process.on('uncaughtException', handleFatalError);
process.on('unhandledRejection', handleFatalError);

const program = new Command();

program
    .name('my-cli')
    .description('CLI-приложение для лабораторной работы №17 (Группа 477)')
    .version('1.0.0', '-V, --version', 'вывести версию приложения')
    .option('-v, --verbose', 'подробный вывод');

program
    .command('greet <name>')
    .description('поприветствовать пользователя')
    .action((name) => {
        console.log('Привет, ' + name + '! Добро пожаловать в CLI-приложение группы 477.');
    });

program
    .command('info')
    .description('вывести информацию о группе')
    .action(() => {
        const today = new Date().toISOString().slice(0, 10);
        console.log('Группа: 477');
        console.log('Студент: Гладкий Максим Вадимович');
        console.log('Лабораторная работа: №17');
        console.log('Дата: ' + today);
    });

program
    .command('generate')
    .description('сгенерировать отчёт')
    .option('-t, --type <type>', 'тип отчёта (html, pdf, json, csv)', 'html')
    .option('-o, --output <path>', 'путь для сохранения')
    .option('-f, --force', 'перезаписать существующий файл')
    .option('--dry-run', 'показать что будет сделано без выполнения')
    .action((opts) => runGenerate(opts, program.opts()));

program
    .command('init')
    .description('инициализация проекта')
    .option('-n, --name <name>', 'название проекта')
    .option('-t, --type <type>', 'тип проекта')
    .option('--typescript', 'добавить TypeScript')
    .option('--prettier', 'добавить Prettier')
    .option('--git', 'использовать Git')
    .option('--no-interactive', 'отключить интерактивный режим')
    .action((opts) => runInit(opts));

program
    .command('process')
    .description('обработка файлов с прогресс-баром и разделением потоков')
    .option('--files <files...>', 'список файлов')
    .action((opts) => runProcess(opts));

program
    .command('build')
    .description('сборка проекта')
    .option('-c, --config <path>', 'путь к конфигу', 'config.json')
    .action((opts) => runBuild(opts));

program
    .command('deploy')
    .description('развёртывание проекта')
    .option('-e, --env <env>', 'окружение', 'production')
    .option('-f, --force', 'без подтверждения')
    .action((opts) => runDeploy(opts));

program.on('command:*', (operands) => {
    log.error('неизвестная команда "' + operands[0] + '"');
    console.error('Для справки используйте: my-cli --help');
    process.exit(1);
});

if (process.argv.length <= 2) {
    console.log('Использование: my-cli <команда> [аргументы]');
    console.log('Доступные команды:');
    console.log('  greet <имя>  - поприветствовать пользователя');
    console.log('  info         - вывести информацию о группе');
    console.log('  generate     - сгенерировать отчёт');
    console.log('  init         - инициализировать проект');
    console.log('  process      - обработать файлы');
    console.log('  build        - собрать проект');
    console.log('  deploy       - развернуть проект');
    process.exit(0);
}

program.parseAsync(process.argv).catch(handleFatalError);
