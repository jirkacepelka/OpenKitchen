import { useState } from 'react';
import { useI18n } from '../lib/i18n';

export function TagInput({ value, onChange, suggestions = [] }: {
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions?: string[];
}): JSX.Element {
  const { t } = useI18n();
  const [draft, setDraft] = useState('');

  const add = (raw: string): void => {
    const tag = raw.trim();
    if (!tag || value.some((existing) => existing.toLowerCase() === tag.toLowerCase())) return;
    onChange([...value, tag]);
    setDraft('');
  };

  const unused = suggestions.filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase())).slice(0, 8);

  return (
    <div>
      <div className="row row--tight" style={{ marginBottom: value.length ? '0.5rem' : 0 }}>
        {value.map((tag) => (
          <span key={tag} className="chip chip--active chip--static">
            {tag}
            <button
              type="button"
              className="chip__remove"
              onClick={() => onChange(value.filter((item) => item !== tag))}
              aria-label={`${t('common.remove')} ${tag}`}
            >×</button>
          </span>
        ))}
      </div>

      <input
        type="text"
        value={draft}
        placeholder={t('editor.tagsPlaceholder')}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ',') {
            event.preventDefault();
            add(draft);
          } else if (event.key === 'Backspace' && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => add(draft)}
      />

      {unused.length > 0 && (
        <div className="suggestions" style={{ marginTop: '0.45rem' }}>
          {unused.map((tag) => (
            <button key={tag} type="button" className="chip" onClick={() => add(tag)}>+ {tag}</button>
          ))}
        </div>
      )}
    </div>
  );
}
