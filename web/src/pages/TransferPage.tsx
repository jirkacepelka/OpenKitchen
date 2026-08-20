import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type Recipe, type RecipeInput } from '../lib/api';
import { ingredientLine } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { Notice } from '../components/ui';

type Preview = { recipe: RecipeInput; more: number; file?: File; url?: string };

export function TransferPage(): JSX.Element {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);

  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saved, setSaved] = useState<Recipe | null>(null);

  const run = async (task: () => Promise<Preview>): Promise<void> => {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      setPreview(await task());
    } catch (cause) {
      setError((cause as Error).message);
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const fromFile = (file: File | undefined): void => {
    if (!file) return;
    void run(async () => {
      const result = await api.importFile(file, false);
      return { recipe: result.recipe, more: result.more, file };
    });
  };

  const fromUrl = (): void => {
    if (!url.trim()) return;
    void run(async () => {
      const result = await api.importUrl(url.trim(), false);
      return { recipe: result.recipe, more: result.more, url: url.trim() };
    });
  };

  const save = async (): Promise<void> => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const result = preview.file
        ? await api.importFile(preview.file, true)
        : preview.url
          ? await api.importUrl(preview.url, true)
          : { recipe: await api.createRecipe(preview.recipe), saved: true, more: 0 };
      setSaved(result.recipe as Recipe);
      setPreview(null);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('transfer.title')}</h1>
          <p>{t('transfer.lead')}</p>
        </div>
      </div>

      {error && <Notice kind="error">{error}</Notice>}

      {saved && (
        <Notice kind="ok">
          {t('transfer.saved', { title: saved.title })}{' '}
          <Link to={`/recipe/${saved.id}`}>{t('transfer.openSaved')} →</Link>
        </Notice>
      )}

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <section className="card card--pad">
          <h2>⬆ {t('transfer.fromFile')}</h2>
          <p className="field__hint">{t('transfer.fromFileHint')}</p>
          <div
            className={`image-drop${over ? ' image-drop--over' : ''}`}
            onClick={() => fileRef.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setOver(false);
              fromFile(event.dataTransfer.files[0]);
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => { if (event.key === 'Enter') fileRef.current?.click(); }}
          >
            📄 {t('transfer.pickFile')}
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json,.html,text/html"
              className="visually-hidden"
              onChange={(event) => fromFile(event.target.files?.[0])}
            />
          </div>
        </section>

        <section className="card card--pad">
          <h2>🌐 {t('transfer.fromUrl')}</h2>
          <p className="field__hint">{t('transfer.fromUrlHint')}</p>
          <div className="row">
            <input
              type="url"
              value={url}
              placeholder={t('transfer.urlPlaceholder')}
              onChange={(event) => setUrl(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') fromUrl(); }}
            />
            <button type="button" className="btn" onClick={fromUrl} disabled={busy || !url.trim()}>
              {busy ? t('transfer.importing') : t('transfer.load')}
            </button>
          </div>
        </section>

        <section className="card card--pad">
          <h2>⬇ {t('transfer.export')}</h2>
          <p className="field__hint">{t('transfer.exportHint')}</p>
          <Link to="/" className="btn btn--ghost">{t('transfer.exportOpen')}</Link>
        </section>
      </div>

      {preview && (
        <section className="card card--pad" style={{ marginTop: '1.6rem' }}>
          <div className="section__title">
            <h2 style={{ margin: 0 }}>{t('transfer.preview')}</h2>
            <button type="button" className="btn" onClick={() => void save()} disabled={busy}>
              ✓ {t('transfer.save')}
            </button>
          </div>
          <p className="field__hint">{t('transfer.previewHint')}</p>
          {preview.more > 0 && <Notice kind="info">{t('transfer.more')}</Notice>}

          <h3>{preview.recipe.title}</h3>
          {preview.recipe.description && <p style={{ color: 'var(--text-soft)' }}>{preview.recipe.description}</p>}

          <div className="detail__columns">
            <div>
              <h4>{t('recipe.ingredients')}</h4>
              <ul className="ingredient-list">
                {preview.recipe.ingredients.map((ingredient, index) => (
                  <li key={index} className="ingredient">{ingredientLine(ingredient)}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4>{t('recipe.steps')}</h4>
              <ol className="steps">
                {preview.recipe.steps.map((step, index) => (
                  <li key={index} className="step">
                    <span className="step__number" aria-hidden="true" />
                    <p className="step__text">{step.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
