#!/usr/bin/env node

import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { scanProject } from '../src/scanner.js';
import { setupI18n } from '../src/setup.js';

console.log(chalk.blue.bold('\n🌍 React i18n Auto Setup\n'));

const { languages } = await inquirer.prompt([
  {
    type: 'checkbox',
    name: 'languages',
    message: 'কোন language add করতে চাও?',
    choices: [
      { name: 'Bengali (bn)', value: 'bn' },
      { name: 'Spanish (es)', value: 'es' },
      { name: 'French (fr)', value: 'fr' },
      { name: 'German (de)', value: 'de' },
      { name: 'Arabic (ar)', value: 'ar' },
    ],
    validate(answer) {
      if (answer.length === 0) {
        return 'কমপক্ষে একটা language select করো!';
      }
      return true;
    }
  }
]);

const { autoTranslate } = await inquirer.prompt([
  {
    type: 'confirm',
    name: 'autoTranslate',
    message: 'Auto translate করবে? (API key লাগবে)',
    default: false
  }
]);

// Debug
console.log('Selected languages:', languages);

try {
  const spinner = ora('Project scan করছি...').start();
  const extracted = await scanProject('./src', languages);

  const count = Array.isArray(extracted)
    ? extracted.length
    : Object.keys(extracted).length;

  spinner.succeed(`${count} টা text পাওয়া গেছে!`);

  console.log(chalk.green.bold('\n✅ Setup complete!\n'));
  console.log(chalk.yellow('এখন public/locales/ এ গিয়ে translation বসাও\n'));
} catch (error) {
  console.error(chalk.red(`\n❌ Error: ${error.message}\n`));
  process.exit(1);
}