const chalk = require('chalk');
const isTTY = Boolean(process.stdout.isTTY);
const c = new chalk.Instance({ level: isTTY ? 3 : 0 });

module.exports = {
    success: (msg) => console.error(c.green('✔ ' + msg)),
    warn: (msg) => console.error(c.yellow('⚠ ' + msg)),
    error: (msg) => console.error(c.red('✖ ' + msg)),
    info: (msg) => console.error(c.blue('ℹ ' + msg)),
    data: (obj) => console.log(typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2))
};
