import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import generator from '@babel/generator';
import * as t from '@babel/types';
import fs from 'fs-extra';
import { glob } from 'glob';
import path from 'path';
import chalk from 'chalk';

async function findFiles(dir) {
  return glob(`${dir}/**/*.{jsx,tsx}`, { ignore: '**/node_modules/**' });
}

function textToKey(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 50);
}

function fileToNamespace(filePath) {
  const name = path.basename(filePath, path.extname(filePath));
  return name
    .replace(/([A-Z])/g, '_$1')
    .toLowerCase()
    .replace(/^_/, '');
}

function injectImport(ast) {
  const alreadyImported = ast.program.body.some(
    node => t.isImportDeclaration(node) && node.source.value === 'react-i18next'
  );
  if (!alreadyImported) {
    const importDeclaration = t.importDeclaration(
      [t.importSpecifier(t.identifier('useTranslation'), t.identifier('useTranslation'))],
      t.stringLiteral('react-i18next')
    );
    ast.program.body.unshift(importDeclaration);
  }
}

function injectUseTranslation(nodePath) {
  const body = nodePath.node.body;
  if (!t.isBlockStatement(body)) return;

  const alreadyHasT = body.body.some(
    node =>
      t.isVariableDeclaration(node) &&
      node.declarations.some(
        d =>
          t.isCallExpression(d.init) &&
          t.isIdentifier(d.init.callee) &&
          d.init.callee.name === 'useTranslation'
      )
  );

  if (!alreadyHasT) {
    const useTranslationCall = t.variableDeclaration('const', [
      t.variableDeclarator(
        t.objectPattern([
          t.objectProperty(t.identifier('t'), t.identifier('t'), false, true)
        ]),
        t.callExpression(t.identifier('useTranslation'), [])
      )
    ]);
    body.body.unshift(useTranslationCall);
  }
}

// function extractFromFile(code, filePath) {
//   const extracted = {};
//   const namespace = fileToNamespace(filePath);
//   let hasText = false;

//   let ast;
//   try {
//     ast = parser.parse(code, {
//       sourceType: 'module',
//       plugins: ['jsx', 'typescript'],
//     });
//   } catch (err) {
//     console.log(chalk.red(`  ✗ ${path.basename(filePath)} parse করা যায়নি: ${err.message}`));
//     return { extracted: {}, modifiedCode: code };
//   }

//   traverse.default(ast, {
//     JSXText(nodePath) {
//       const text = nodePath.node.value.trim();
//       if (!text || text.length === 0) return;

//       const key = textToKey(text);
//       if (!key) return; // key empty হলে skip করো

//       const fullKey = `${namespace}.${key}`;
//       extracted[fullKey] = text;
//       hasText = true;

//       nodePath.replaceWith(
//         t.jsxExpressionContainer(
//           t.callExpression(t.identifier('t'), [t.stringLiteral(fullKey)])
//         )
//       );
//     },

//     JSXAttribute(nodePath) {
//       const attrName = nodePath.node.name.name;
//       const translatableAttrs = ['placeholder', 'title', 'alt', 'aria-label'];

//       if (
//         translatableAttrs.includes(attrName) &&
//         t.isStringLiteral(nodePath.node.value)
//       ) {
//         const text = nodePath.node.value.value.trim();
//         if (!text) return;

//         const key = textToKey(text);
//         if (!key) return;

//         const fullKey = `${namespace}.${key}`;
//         extracted[fullKey] = text;
//         hasText = true;

//         nodePath.node.value = t.jsxExpressionContainer(
//           t.callExpression(t.identifier('t'), [t.stringLiteral(fullKey)])
//         );
//       }
//     },

//     FunctionDeclaration(nodePath) {
//       if (hasText) injectUseTranslation(nodePath);
//     },

//     ArrowFunctionExpression(nodePath) {
//       if (hasText) injectUseTranslation(nodePath);
//     }
//   });

//   if (hasText) injectImport(ast);

//   const output = generator.default(ast, {}, code);
//   return { extracted, modifiedCode: output.code };
// }

function extractFromFile(code, filePath) {
  const extracted = {};
  const namespace = fileToNamespace(filePath);
  let hasText = false;

  const ast = parser.parse(code, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript'],
  });

  traverse.default(ast, {
    JSXText(nodePath) {
      const text = nodePath.node.value.trim();
      if (!text || text.length === 0) return;

      const key = textToKey(text);
      const fullKey = `${namespace}.${key}`;
      extracted[fullKey] = text;
      hasText = true;

      nodePath.replaceWith(
        t.jsxExpressionContainer(
          t.callExpression(t.identifier('t'), [t.stringLiteral(fullKey)])
        )
      );
    },

    JSXAttribute(nodePath) {
      const attrName = nodePath.node.name?.name;
      const translatableAttrs = ['placeholder', 'title', 'alt', 'aria-label'];

      if (
        translatableAttrs.includes(attrName) &&
        t.isStringLiteral(nodePath.node.value)
      ) {
        const text = nodePath.node.value.value;
        if (!text || text.trim().length === 0) return;
        const key = textToKey(text);
        const fullKey = `${namespace}.${key}`;
        extracted[fullKey] = text;
        hasText = true;

        nodePath.node.value = t.jsxExpressionContainer(
          t.callExpression(t.identifier('t'), [t.stringLiteral(fullKey)])
        );
      }
    },
  });

  // Text পাওয়া গেলে import আর useTranslation inject করো
  if (hasText) {
    injectImport(ast);
    injectUseTranslationInAllComponents(ast);
  }

  const output = generator.default(ast, {}, code);
  return { extracted, modifiedCode: output.code };
}

export async function scanProject(dir, selectedLanguages = []) {
    console.log('Received languages:', selectedLanguages); 
  const files = await findFiles(dir);

  if (files.length === 0) {
    console.log(chalk.yellow('  কোনো JSX/TSX file পাওয়া যায়নি!'));
    return {};
  }

  const allExtracted = {};

  for (const file of files) {
    try {
      const code = await fs.readFile(file, 'utf-8');
      const { extracted, modifiedCode } = extractFromFile(code, file);

      if (Object.keys(extracted).length > 0) {
        await fs.writeFile(file, modifiedCode);
        Object.assign(allExtracted, extracted);
        console.log(chalk.gray(`  ✓ ${path.basename(file)} → ${Object.keys(extracted).length} টা text`));
      }
    } catch (err) {
      console.log(chalk.red(`  ✗ ${path.basename(file)} এ error: ${err.message}`));
    }
  }

  // Nested object বানাও
  const nested = {};
  for (const [fullKey, value] of Object.entries(allExtracted)) {
    const [ns, ...rest] = fullKey.split('.');
    if (!nested[ns]) nested[ns] = {};
    nested[ns][rest.join('_')] = value;
  }

  // English JSON
  await fs.ensureDir('./public/locales/en');
  await fs.writeJSON('./public/locales/en/translation.json', nested, { spaces: 2 });
  console.log(chalk.green(`\n  → public/locales/en/translation.json লেখা হয়েছে`));

  // Selected languages এর জন্য empty structure
  const languagesToSetup = selectedLanguages.length > 0
    ? selectedLanguages
    : ['bn', 'es', 'fr', 'de', 'ar'];

  for (const lang of languagesToSetup) {
    const langPath = `./public/locales/${lang}/translation.json`;

    if (!await fs.pathExists(langPath)) {
      const emptyNested = {};
      for (const [ns, keys] of Object.entries(nested)) {
        emptyNested[ns] = {};
        for (const key of Object.keys(keys)) {
          emptyNested[ns][key] = '';
        }
      }
      await fs.ensureDir(`./public/locales/${lang}`);
      await fs.writeJSON(langPath, emptyNested, { spaces: 2 });
      console.log(chalk.green(`  → public/locales/${lang}/translation.json তৈরি হয়েছে`));
    } else {
      console.log(chalk.gray(`  → public/locales/${lang}/translation.json আগে থেকেই আছে, skip`));
    }
  }

  return allExtracted;
}

function injectUseTranslationInAllComponents(ast) {
  traverse.default(ast, {
    // function MyComponent() {} এবং export default function() {}
    FunctionDeclaration(nodePath) {
      if (returnsJSX(nodePath)) {
        injectUseTranslation(nodePath);
      }
    },

    // const MyComponent = () => {} এবং const MyComponent = function() {}
    VariableDeclarator(nodePath) {
      const init = nodePath.node.init;
      if (!init) return;

      if (
        t.isArrowFunctionExpression(init) ||
        t.isFunctionExpression(init)
      ) {
        const funcPath = nodePath.get('init');
        if (returnsJSX(funcPath)) {
          injectUseTranslation(funcPath);
        }
      }
    },

    // export default () => {} 
    ExportDefaultDeclaration(nodePath) {
      const decl = nodePath.node.declaration;
      if (
        t.isArrowFunctionExpression(decl) ||
        t.isFunctionExpression(decl)
      ) {
        const funcPath = nodePath.get('declaration');
        if (returnsJSX(funcPath)) {
          injectUseTranslation(funcPath);
        }
      }
    },
  });
}

// Component টা JSX return করে কিনা check করো
function returnsJSX(nodePath) {
  let hasJSX = false;
  try {
    nodePath.traverse({
      JSXElement() { hasJSX = true; },
      JSXFragment() { hasJSX = true; },
    });
  } catch(e) {}
  return hasJSX;
}