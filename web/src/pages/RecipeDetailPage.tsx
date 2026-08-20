import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, type Recipe } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { formatDuration, formatQuantity, scaleIngredient } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { ConfirmDialog, Notice, Stars } from '../components/ui';

export function RecipeDetailPage(): JSX.Element {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { data: recipe, error, loading, setData } = useAsync(() => api.getRecipe(id), [id]);

  const [servings, setServings] = useState<number | null>(null);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const factor = useMemo(() => {
    if (!recipe?.servings || !servings) return 1;
    return servings / recipe.servings;
  }, [recipe?.servings, servings]);

  const groups = useMemo(() => {
    const map = new Map<string, Array<{ index: number; ingredient: Recipe['ingredients'][number] }>>();
    recipe?.ingredients.forEach((ingredient, index) => {
      const list = map.get(ingredient.group) ?? [];
      list.push({ index, ingredient });
      map.set(ingredient.group, list);
    });
    return [...map.entries()];
  }, [recipe]);

  if (loading) return <p>{t('common.loading')}</p>;
  if (error || !recipe) return <Notice kind="error">{error?.message ?? t('recipe.notFound')}</Notice>;

  const patch = async (changes: Partial<Recipe>): Promise<void> => {
    setActionError(null);
    try {
      setData(await api.updateRecipe(recipe.id, { ...recipe, ...changes }));
    } catch (cause) {
      setActionError((cause as Error).message);
    }
  };

  const remove = async (): Promise<void> => {
    try {
      await api.deleteRecipe(recipe.id);
      navigate('/');
    } catch (cause) {
      setActionError((cause as Error).message);
      setConfirming(false);
    }
  };

  const toggleChecked = (index: number): void => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const total = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
  const currentServings = servings ?? recipe.servings;

  return (
    <>
      {actionError && <Notice kind="error">{actionError}</Notice>}

      <div className="detail__hero">
        <div>
          <div className="row row--tight" style={{ marginBottom: '0.6rem' }}>
            {recipe.tags.map((tag) => (
              <Link key={tag} to={`/?tag=${encodeURIComponent(tag)}`} className="chip">{tag}</Link>
            ))}
          </div>

          <h1>{recipe.title}</h1>
          {recipe.description && <p style={{ color: 'var(--text-soft)' }}>{recipe.description}</p>}

          <div className="detail__facts">
            {recipe.prepMinutes ? (
              <div className="fact">
                <span className="fact__label">{t('recipe.prep')}</span>
                <span className="fact__value">{formatDuration(recipe.prepMinutes, t)}</span>
              </div>
            ) : null}
            {recipe.cookMinutes ? (
              <div className="fact">
                <span className="fact__label">{t('recipe.cook')}</span>
                <span className="fact__value">{formatDuration(recipe.cookMinutes, t)}</span>
              </div>
            ) : null}
            {total > 0 && (
              <div className="fact">
                <span className="fact__label">{t('recipe.total')}</span>
                <span className="fact__value">{formatDuration(total, t)}</span>
              </div>
            )}
            {recipe.difficulty && (
              <div className="fact">
                <span className="fact__label">{t('recipe.difficulty')}</span>
                <span className="fact__value">{t(`recipe.difficulty.${recipe.difficulty}` as 'recipe.difficulty.easy')}</span>
              </div>
            )}
            {recipe.cookedCount > 0 && (
              <div className="fact">
                <span className="fact__label">{t('stats.cooked')}</span>
                <span className="fact__value">{t('recipe.cookedTimes', { count: recipe.cookedCount })}</span>
              </div>
            )}
          </div>

          <div className="row">
            <Link
              to={`/recipe/${recipe.id}/cook${factor === 1 ? '' : `?servings=${currentServings}`}`}
              className="btn btn--lg"
            >
              ▶ {t('recipe.cook.start')}
            </Link>
            <Link to={`/recipe/${recipe.id}/edit`} className="btn btn--ghost">✎ {t('common.edit')}</Link>
            <a className="btn btn--ghost" href={api.downloadUrl(recipe.id)}>⬇ {t('recipe.download')}</a>
            <button
              type="button"
              className="btn btn--ghost"
              aria-pressed={recipe.favorite}
              onClick={() => void patch({ favorite: !recipe.favorite })}
            >
              {recipe.favorite ? '❤️' : '🤍'} {t('recipe.favorite')}
            </button>
            <button type="button" className="btn btn--quiet" onClick={() => setConfirming(true)}>🗑 {t('common.delete')}</button>
          </div>

          <div className="row" style={{ marginTop: '0.9rem' }}>
            <span className="field__label">{t('recipe.rating')}</span>
            <Stars value={recipe.rating} onChange={(rating) => void patch({ rating })} />
          </div>
        </div>

        {recipe.image && (
          <div className="detail__image">
            <img src={recipe.image} alt={recipe.title} />
          </div>
        )}
      </div>

      <div className="detail__columns">
        <section className="card card--pad">
          <div className="section__title">
            <h2 style={{ margin: 0 }}>{t('recipe.ingredients')}</h2>
          </div>

          {recipe.servings ? (
            <div className="row" style={{ marginBottom: '0.6rem' }}>
              <span className="field__label">{t('recipe.scale')}</span>
              <div className="scaler">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setServings(Math.max(0.5, (currentServings ?? 1) - 1))}
                  aria-label="-1"
                >−</button>
                <span className="scaler__value">{formatQuantity(currentServings)}</span>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setServings((currentServings ?? 1) + 1)}
                  aria-label="+1"
                >+</button>
              </div>
              <span className="field__hint">{recipe.servingsUnit || t('common.servings')}</span>
              {servings !== null && servings !== recipe.servings && (
                <button type="button" className="btn btn--quiet btn--sm" onClick={() => setServings(null)}>
                  ↺ {t('recipe.scaleReset')}
                </button>
              )}
            </div>
          ) : null}

          <ul className="ingredient-list">
            {groups.map(([group, entries]) => (
              <li key={group || 'default'}>
                {group && <div className="ingredient-list__group">{group}</div>}
                <ul className="ingredient-list">
                  {entries.map(({ index, ingredient }) => (
                    <li
                      key={index}
                      className={`ingredient${checked.has(index) ? ' ingredient--checked' : ''}`}
                      onClick={() => toggleChecked(index)}
                      role="checkbox"
                      aria-checked={checked.has(index)}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          toggleChecked(index);
                        }
                      }}
                    >
                      <span className="ingredient__amount">
                        {scaleIngredient(ingredient, factor)} {ingredient.unit}
                      </span>
                      <span>
                        {ingredient.name}
                        {ingredient.note && <span className="ingredient__note"> · {ingredient.note}</span>}
                        {ingredient.optional && <span className="ingredient__note"> · {t('common.optional')}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>{t('recipe.steps')}</h2>
          <ol className="steps">
            {recipe.steps.map((step, index) => (
              <li key={index} className="step">
                <span className="step__number" aria-hidden="true" />
                <div>
                  <p className="step__text">{step.text}</p>
                  {step.timerSeconds && (
                    <span className="step__timer">⏲ {Math.round(step.timerSeconds / 60)} {t('common.minutes')}</span>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {recipe.notes && (
            <div className="card card--pad" style={{ marginTop: '1.4rem' }}>
              <h3>{t('recipe.notes')}</h3>
              <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{recipe.notes}</p>
            </div>
          )}

          {(recipe.sourceUrl || recipe.sourceName) && (
            <p className="field__hint" style={{ marginTop: '1.2rem' }}>
              {t('recipe.source')}:{' '}
              {recipe.sourceUrl
                ? <a href={recipe.sourceUrl} target="_blank" rel="noreferrer">{recipe.sourceName || recipe.sourceUrl}</a>
                : recipe.sourceName}
            </p>
          )}
        </section>
      </div>

      {confirming && (
        <ConfirmDialog
          message={t('recipe.deleteConfirm', { title: recipe.title })}
          onConfirm={() => void remove()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
