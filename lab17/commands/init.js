const inquirer = require('inquirer');
const fs = require('fs');
const log = require('../utils/logger');

async function runInit(options) {
    const isInteractive = options.interactive !== false && process.stdin.isTTY;
    let answers = {
        name: options.name,
        type: options.type,
        features: [],
        git: Boolean(options.git),
        token: options.token || ''
    };

    if (options.typescript) answers.features.push('TypeScript');
    if (options.prettier) answers.features.push('Prettier');

    if (!answers.name || !answers.type) {
        if (!isInteractive) {
            log.error('В неинтерактивном режиме необходимо указать --name и --type');
            process.exit(1);
        }
        const promptAnswers = await inquirer.prompt([
            { type: 'input', name: 'name', message: 'Введите название проекта:', default: 'my-project', when: !answers.name },
            { type: 'list', name: 'type', message: 'Выберите тип проекта:', choices: ['Web-приложение', 'CLI-утилита', 'Библиотека', 'Микросервис'], when: !answers.type },
            { type: 'checkbox', name: 'features', message: 'Выберите дополнительные опции:', choices: ['TypeScript', 'ESLint', 'Prettier', 'Jest'] },
            { type: 'confirm', name: 'git', message: 'Использовать Git?', default: true },
            { type: 'password', name: 'token', message: 'Введите токен доступа:', mask: '*' }
        ]);
        answers = { ...answers, ...promptAnswers };
    }

    fs.writeFileSync('config.json', JSON.stringify({ project: answers.name, type: answers.type, group: '477' }, null, 2));
    log.success('Проект "' + answers.name + '" успешно инициализирован!');
    console.log('Тип: ' + answers.type);
    console.log('Опции: ' + (answers.features.length ? answers.features.join(', ') : 'базовые'));
    console.log('Git: ' + (answers.git ? 'да' : 'нет'));
}

module.exports = { runInit };
