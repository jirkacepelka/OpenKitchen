import { useEffect, useState } from 'react';
import { api, type PantryMatch } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import { RecipeCardView } from '../components/RecipeCardView';
import { EmptyState, Notice } from '../components/ui';

const STORAGE_KEY = 'open-kitchen.pantry';

function loadPantry(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function PantryPage(): JSX.Element {
  const { t } = useI18n();
  const [items, setItems] = useState<string[]>(loadPantry);
  const [exclude, setExclude] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [maxMissing, setMaxMissing] = useState(2);
  const [assumeStaples, setAssumeStaples] = useState(true);
  const [ignoreOptional, setIgnoreOptional] = useState(true);

  const [matches, setMatches] = useState<PantryMatch[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const known = useAsync(() => api.listIngredients(), []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const add = (raw: string): void => {
    const value = raw.trim();
    if (!value) return;
    setItems((current) => (current.some((item) => item.toLowerCase() === value.toLowerCase()) ? current : [...current, value]));
    setDraft('');
  };

  const search = async (): Promise<void> => {
    if (!items.length) return;
    setSearching(true);
    setError(null);
    try {
      const { items: found } = await api.searchPantry({
        ingredients: items,
        exclude,
        maxMissing,
        assumeStaples,
        ignoreOptional,
        limit: 60,
      });
      setMatches(found);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const suggestions = (known.data?.items ?? [])
    .filter((entry) => !items.some((item) => item.toLowerCase() === entry.name.toLowerCase()))
    .slice(0, 14);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('pantry.title')}</h1>
          <p>{t('pantry.lead')}</p>
        </div>
      </div>

      <section className="card card--pad section">
        <div className="row row--tight" style={{ marginBottom: items.length ? '0.7rem' : 0 }}>
          {items.map((item) => (
            <span key={item} className="chip chip--green chip--static">
              {item}
              <button
                type="button"
                className="chip__remove"
                aria-label={`${t('common.remove')} ${item}`}
                onClick={() => setItems((current) => current.filter((entry) => entry !== item))}
              >×</button>
            </span>
          ))}
        </div>

        <div className="row">
          <div className="search-bar">
            <span className="search-bar__icon" aria-hidden="true">🥕</span>
            <input
              type="text"
              value={draft}
              placeholder={t('pantry.placeholder')}
              list="known-ingredients"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ',') {
                  event.preventDefault();
                  add(draft);
                }
              }}
            />
            <datalist id="known-ingredients">
              {(known.data?.items ?? []).map((entry) => <option key={entry.name} value={entry.name} />)}
            </datalist>
          </div>
          <button type="button" className="btn btn--ghost" onClick={() => add(draft)}>+ {t('pantry.add')}</button>
          <button type="button" className="btn" onClick={() => void search()} disabled={!items.length || searching}>
            🔍 {searching ? t('transfer.importing') : t('pantry.search')}
          </button>
          {items.length > 0 && (
            <button type="button" className="btn btn--quiet" onClick={() => { setItems([]); setMatches(null); }}>
              {t('pantry.clear')}
            </button>
          )}
        </div>

        {suggestions.length > 0 && (
          <div style={{ marginTop: '0.8rem' }}>
            <span className="field__hint">{t('pantry.suggestions')}</span>
            <div className="suggestions" style={{ marginTop: '0.35rem' }}>
              {suggestions.map((entry) => (
                <button key={entry.name} type="button" className="chip" onClick={() => add(entry.name)}>
                  + {entry.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <details style={{ marginTop: '1rem' }}>
          <summary className="field__label" style={{ cursor: 'pointer' }}>⚙︎ {t('list.sort')}…</summary>
          <div style={{ marginTop: '0.8rem' }}>
            <div className="field">
              <label className="field__label" htmlFor="max-missing">
                {t('pantry.maxMissing')}: <strong>{maxMissing}</strong>
              </label>
              <input
                id="max-missing"
                type="range"
                min="0"
                max="6"
                value={maxMissing}
                onChange={(event) => setMaxMissing(Number(event.target.value))}
              />
            </div>
            <label className="checkbox">
              <input type="checkbox" checked={assumeStaples} onChange={(event) => setAssumeStaples(event.target.checked)} />
              {t('pantry.assumeStaples')}
            </label>
            <label className="checkbox" style={{ marginTop: '0.4rem' }}>
              <input type="checkbox" checked={ignoreOptional} onChange={(event) => setIgnoreOptional(event.target.checked)} />
              {t('pantry.ignoreOptional')}
            </label>
            <div className="field" style={{ marginTop: '0.8rem' }}>
              <span className="field__label">{t('pantry.exclude')}</span>
              <div className="row row--tight" style={{ marginBottom: exclude.length ? '0.4rem' : 0 }}>
                {exclude.map((item) => (
                  <span key={item} className="chip chip--danger chip--static">
                    {item}
                    <button
                      type="button"
                      className="chip__remove"
                      aria-label={`${t('common.remove')} ${item}`}
                      onClick={() => setExclude((current) => current.filter((entry) => entry !== item))}
                    >×</button>
                  </span>
                ))}
              </div>
              <input
                type="text"
                placeholder={t('pantry.placeholder')}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  const value = event.currentTarget.value.trim();
                  if (value) setExclude((current) => [...current, value]);
                  event.currentTarget.value = '';
                }}
              />
            </div>
          </div>
        </details>
      </section>

      {error && <Notice kind="error">{error}</Notice>}

      {matches !== null && (
        matches.length ? (
          <>
            <h2>{t('pantry.results')}</h2>
            <div className="grid">
              {matches.map((match) => (
                <RecipeCardView
                  key={match.recipe.id}
                  recipe={match.recipe}
                  footer={(
                    <div>
                      <div className="coverage-bar" aria-hidden="true">
                        <span style={{ width: `${Math.round(match.coverage * 100)}%` }} />
                      </div>
                      <div className="field__hint">
                        {match.missing.length === 0
                          ? <strong style={{ color: 'var(--green)' }}>✓ {t('pantry.complete')}</strong>
                          : (
                            <>
                              {t('pantry.coverage', { percent: Math.round(match.coverage * 100) })} · {t('pantry.missing')}:{' '}
                              {match.missing.join(', ')}
                            </>
                          )}
                      </div>
                    </div>
                  )}
                />
              ))}
            </div>
          </>
        ) : <EmptyState icon="🤷" title={t('pantry.noResults')} />
      )}

      {matches === null && !items.length && <EmptyState icon="🧺" title={t('pantry.emptyState')} />}
    </>
  );
}
