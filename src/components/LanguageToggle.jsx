import { useTranslation } from 'react-i18next';

const languages = [
  {
    "code": "en",
    "label": "English",
    "flag": "🇬🇧"
  }
];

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
