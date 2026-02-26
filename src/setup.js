import fs from 'fs-extra';
import chalk from 'chalk';

export async function setupI18n(extracted, languages) {
  const allLanguages = ['en', ...languages];

  // i18n.js
  const i18nConfig = `import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import HttpApi from 'i18next-http-backend';
import LanguageDetector from 'i18next-browser-languagedetector';

i18n
  .use(HttpApi)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    supportedLngs: ${JSON.stringify(allLanguages)},
    fallbackLng: 'en',
    debug: false,
    ns: ['translation'],
    defaultNS: 'translation',
    backend: {
      loadPath: '/locales/{{lng}}/translation.json',
    },
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
`;

  await fs.writeFile('./src/i18n.js', i18nConfig);
  console.log(chalk.green('  → src/i18n.js ✓'));

  // Flag map
const flagMap = {
  en: { label: 'English', flag: '🇬🇧' },
  bn: { label: 'বাংলা', flag: '🇧🇩' },
  es: { label: 'Español', flag: '🇪🇸' },
  fr: { label: 'Français', flag: '🇫🇷' },
  de: { label: 'Deutsch', flag: '🇩🇪' }, 
  ar: { label: 'العربية', flag: '🇸🇦' },
};

  // allLanguages দিয়ে array বানাও — এটাই আগে bug ছিল
  const langArray = allLanguages.map(code => ({
    code,
    label: flagMap[code]?.label ?? code,
    flag: flagMap[code]?.flag ?? '🌐',
  }));

  const toggleComponent = `import { useTranslation } from 'react-i18next';

const languages = ${JSON.stringify(langArray, null, 2)};

export default function LanguageToggle() {
  const { i18n } = useTranslation();
  const current = i18n.language;

  return (
    <div style={{ display: 'flex', gap: '8px' }}>
      {languages.map((lang) => (
        <button
          key={lang.code}
          onClick={() => i18n.changeLanguage(lang.code)}
          style={{
            padding: '6px 12px',
            borderRadius: '6px',
            border: current === lang.code ? '2px solid #4f46e5' : '2px solid #e5e7eb',
            background: current === lang.code ? '#4f46e5' : 'white',
            color: current === lang.code ? 'white' : '#374151',
            cursor: 'pointer',
            fontWeight: current === lang.code ? 'bold' : 'normal',
          }}
        >
          {lang.flag} {lang.label}
        </button>
      ))}
    </div>
  );
}
`;

  await fs.ensureDir('./src/components');
  await fs.writeFile('./src/components/LanguageToggle.jsx', toggleComponent);
  console.log(chalk.green('  → src/components/LanguageToggle.jsx ✓'));
}