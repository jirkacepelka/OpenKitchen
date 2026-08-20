import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, emptyRecipe, type Ingredient, type RecipeInput, type Step } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import { TagInput } from '../components/TagInput';
import { ImageInput } from '../components/ImageInput';
import { Notice } from '../components/ui';

const blankIngredient = (): Ingredient => ({ group: '', quantity: null, unit: '', name: '', note: '', optional: false });
const blankStep = (): Step => ({ text: '', timerSeconds: null });

export function RecipeEditorPage(): JSX.Element {
  const { id } = useParams();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [draft, setDraft] = useState<RecipeInput>(emptyRecipe);
  const [ready, setReady] = useState(!id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bulk, setBulk] = useState('');
  const [showBulk, setShowBulk] = useState(false);

  const existing = useAsync(async () => (id ? api.getRecipe(id) : null), [id]);
  const tags = useAsync(() => api.listTags(), []);

  useEffect(() => {
    if (existing.data) {
      setDraft(existing.data);
      setReady(true);
    }
  }, [existing.data]);

  const set = <K extends keyof RecipeInput>(key: K, value: RecipeInput[K]): void =>
    setDraft((current) => ({ ...current, [key]: value }));

  const setIngredient = (index: number, changes: Partial<Ingredient>): void =>
    setDraft((current) => ({
      ...current,
      ingredients: current.ingredients.map((item, position) => (position === index ? { ...item, ...changes } : item)),
    }));

  const setStep = (index: number, changes: Partial<Step>): void =>
    setDraft((current) => ({
      ...current,
      steps: current.steps.map((item, position) => (position === index ? { ...item, ...changes } : item)),
    }));

  const move = <T,>(list: T[], from: number, to: number): T[] => {
    if (to < 0 || to >= list.length) return list;
    const copy = [...list];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    return copy;
  };

  const applyBulk = async (): Promise<void> => {
    if (!bulk.trim()) return;
    try {
      const { items } = await api.parseIngredients(bulk);
      setDraft((current) => ({
        ...current,
        ingredients: [...current.ingredients.filter((row) => row.name.trim()), ...items],
      }));
      setBulk('');
      setShowBulk(false);
    } catch (cause) {
      setError((cause as Error).message);
    }
  };

  const submit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!draft.title.trim()) {
      setError(t('editor.titleRequired'));
      return;
    }
    setSaving(true);
    setError(null);

    const payload: RecipeInput = {
      ...draft,
      title: draft.title.trim(),
      ingredients: draft.ingredients.filter((item) => item.name.trim()),
      steps: draft.steps.filter((item) => item.text.trim()),
    };

    try {
      const saved = id ? await api.updateRecipe(id, payload) : await api.createRecipe(payload);
      navigate(`/recipe/${saved.id}`);
    } catch (cause) {
      setError((cause as Error).message || t('editor.saveError'));
      setSaving(false);
    }
  };

  if (id && !ready) return <p>{t('common.loading')}</p>;
  if (existing.error) return <Notice kind="error">{existing.error.message}</Notice>;

  return (
    <form className="editor" onSubmit={(event) => void submit(event)}>
      <div className="page-head">
        <h1>{id ? t('editor.editTitle') : t('editor.newTitle')}</h1>
        <div className="row">
          <button type="button" className="btn btn--ghost" onClick={() => navigate(-1)}>{t('common.cancel')}</button>
          <button type="submit" className="btn" disabled={saving}>{saving ? t('transfer.importing') : t('common.save')}</button>
        </div>
      </div>

      {error && <Notice kind="error">{error}</Notice>}

      <section className="card card--pad">
        <h2>{t('editor.basics')}</h2>

        <div className="field">
          <label className="field__label" htmlFor="title">{t('editor.title')}</label>
          <input
            id="title"
            type="text"
            value={draft.title}
            placeholder={t('editor.titlePlaceholder')}
            onChange={(event) => set('title', event.target.value)}
            required
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="description">{t('editor.description')}</label>
          <textarea
            id="description"
            value={draft.description}
            onChange={(event) => set('description', event.target.value)}
            style={{ minHeight: '3.5rem' }}
          />
        </div>

        <div className="field">
          <span className="field__label">{t('editor.image')}</span>
          <ImageInput value={draft.image} onChange={(url) => set('image', url)} />
        </div>

        <div className="editor__grid">
          <div className="field">
            <label className="field__label" htmlFor="servings">{t('editor.servings')}</label>
            <input
              id="servings"
              type="number"
              min="0"
              step="0.5"
              value={draft.servings ?? ''}
              onChange={(event) => set('servings', event.target.value ? Number(event.target.value) : null)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="servingsUnit">{t('editor.servingsUnit')}</label>
            <input
              id="servingsUnit"
              type="text"
              value={draft.servingsUnit}
              placeholder={t('common.servings')}
              onChange={(event) => set('servingsUnit', event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="prep">{t('editor.prepMinutes')}</label>
            <input
              id="prep"
              type="number"
              min="0"
              value={draft.prepMinutes ?? ''}
              onChange={(event) => set('prepMinutes', event.target.value ? Number(event.target.value) : null)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="cook">{t('editor.cookMinutes')}</label>
            <input
              id="cook"
              type="number"
              min="0"
              value={draft.cookMinutes ?? ''}
              onChange={(event) => set('cookMinutes', event.target.value ? Number(event.target.value) : null)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="difficulty">{t('editor.difficulty')}</label>
            <select
              id="difficulty"
              value={draft.difficulty}
              onChange={(event) => set('difficulty', event.target.value as RecipeInput['difficulty'])}
            >
              <option value="">—</option>
              <option value="easy">{t('recipe.difficulty.easy')}</option>
              <option value="medium">{t('recipe.difficulty.medium')}</option>
              <option value="hard">{t('recipe.difficulty.hard')}</option>
            </select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="cuisine">{t('editor.cuisine')}</label>
            <input id="cuisine" type="text" value={draft.cuisine} onChange={(event) => set('cuisine', event.target.value)} />
          </div>
        </div>

        <div className="field">
          <span className="field__label">{t('editor.tags')}</span>
          <TagInput
            value={draft.tags}
            onChange={(next) => set('tags', next)}
            suggestions={(tags.data?.items ?? []).map((entry) => entry.name)}
          />
        </div>
      </section>

      <section className="card card--pad">
        <div className="section__title">
          <h2 style={{ margin: 0 }}>{t('editor.ingredients')}</h2>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShowBulk((current) => !current)}>
            📋 {t('editor.bulkAdd')}
          </button>
        </div>

        {showBulk && (
          <div className="field">
            <span className="field__hint">{t('editor.bulkHint')}</span>
            <textarea
              aria-label={t('editor.bulkAdd')}
              value={bulk}
              onChange={(event) => setBulk(event.target.value)}
              rows={5}
            />
            <div className="row">
              <button type="button" className="btn btn--sm" onClick={() => void applyBulk()}>{t('editor.bulkApply')}</button>
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => setShowBulk(false)}>{t('common.cancel')}</button>
            </div>
          </div>
        )}

        {draft.ingredients.map((ingredient, index) => (
          <div className="line-row" key={index}>
            <input
              type="number"
              step="any"
              min="0"
              aria-label={t('editor.ingredientQuantity')}
              placeholder={t('editor.ingredientQuantity')}
              value={ingredient.quantity ?? ''}
              onChange={(event) => setIngredient(index, { quantity: event.target.value ? Number(event.target.value) : null })}
            />
            <input
              type="text"
              aria-label={t('editor.ingredientUnit')}
              placeholder={t('editor.ingredientUnit')}
              value={ingredient.unit}
              onChange={(event) => setIngredient(index, { unit: event.target.value })}
            />
            <input
              type="text"
              aria-label={t('editor.ingredientName')}
              placeholder={t('editor.ingredientName')}
              value={ingredient.name}
              onChange={(event) => setIngredient(index, { name: event.target.value })}
            />
            <input
              type="text"
              className="line-row__note"
              aria-label={t('editor.ingredientNote')}
              placeholder={t('editor.ingredientNote')}
              value={ingredient.note}
              onChange={(event) => setIngredient(index, { note: event.target.value })}
            />
            <div className="row row--tight">
              <button
                type="button"
                className={`chip${ingredient.optional ? ' chip--active' : ''}`}
                title={t('common.optional')}
                onClick={() => setIngredient(index, { optional: !ingredient.optional })}
              >?</button>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                aria-label="↑"
                onClick={() => set('ingredients', move(draft.ingredients, index, index - 1))}
              >↑</button>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                aria-label="↓"
                onClick={() => set('ingredients', move(draft.ingredients, index, index + 1))}
              >↓</button>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                aria-label={t('common.remove')}
                onClick={() => set('ingredients', draft.ingredients.filter((_, position) => position !== index))}
              >✕</button>
            </div>
          </div>
        ))}

        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => set('ingredients', [...draft.ingredients, blankIngredient()])}
        >
          + {t('editor.addIngredient')}
        </button>
      </section>

      <section className="card card--pad">
        <h2>{t('editor.steps')}</h2>

        {draft.steps.map((step, index) => (
          <div className="step-row" key={index}>
            <span className="step-row__index">{index + 1}.</span>
            <div>
              <textarea
                value={step.text}
                placeholder={t('editor.stepPlaceholder')}
                onChange={(event) => setStep(index, { text: event.target.value })}
                rows={2}
              />
              <div className="row row--tight" style={{ marginTop: '0.3rem' }}>
                <label className="field__hint" htmlFor={`timer-${index}`}>⏲ {t('editor.timer')}</label>
                <input
                  id={`timer-${index}`}
                  type="number"
                  min="0"
                  style={{ width: '6rem' }}
                  value={step.timerSeconds ? Math.round(step.timerSeconds / 60) : ''}
                  placeholder={t('common.minutes')}
                  onChange={(event) => setStep(index, {
                    timerSeconds: event.target.value ? Math.max(1, Number(event.target.value)) * 60 : null,
                  })}
                />
                <span className="field__hint">{t('common.minutes')}</span>
              </div>
            </div>
            <div className="row row--tight">
              <button type="button" className="btn btn--quiet btn--sm" aria-label="↑" onClick={() => set('steps', move(draft.steps, index, index - 1))}>↑</button>
              <button type="button" className="btn btn--quiet btn--sm" aria-label="↓" onClick={() => set('steps', move(draft.steps, index, index + 1))}>↓</button>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                aria-label={t('common.remove')}
                onClick={() => set('steps', draft.steps.filter((_, position) => position !== index))}
              >✕</button>
            </div>
          </div>
        ))}

        <button type="button" className="btn btn--ghost btn--sm" onClick={() => set('steps', [...draft.steps, blankStep()])}>
          + {t('editor.addStep')}
        </button>
      </section>

      <section className="card card--pad">
        <div className="field">
          <label className="field__label" htmlFor="notes">{t('editor.notes')}</label>
          <textarea id="notes" value={draft.notes} onChange={(event) => set('notes', event.target.value)} />
        </div>
        <div className="editor__grid">
          <div className="field">
            <label className="field__label" htmlFor="sourceName">{t('editor.sourceName')}</label>
            <input id="sourceName" type="text" value={draft.sourceName} onChange={(event) => set('sourceName', event.target.value)} />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="sourceUrl">{t('editor.source')}</label>
            <input id="sourceUrl" type="url" value={draft.sourceUrl} onChange={(event) => set('sourceUrl', event.target.value)} />
          </div>
        </div>
      </section>

      <div className="row">
        <button type="submit" className="btn btn--lg" disabled={saving}>{t('common.save')}</button>
        <button type="button" className="btn btn--ghost" onClick={() => navigate(-1)}>{t('common.cancel')}</button>
      </div>
    </form>
  );
}
