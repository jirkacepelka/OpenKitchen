import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAsync, useWakeLock } from '../lib/hooks';
import { formatQuantity, ingredientLine } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { CookTimer } from '../components/CookTimer';
import { Notice } from '../components/ui';

export function CookPage(): JSX.Element {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data: recipe, error, loading } = useAsync(() => api.getRecipe(id), [id]);

  // The detail page passes the servings the cook picked, so amounts stay scaled.
  const wantedServings = Number(params.get('servings')) || null;
  const factor = recipe?.servings && wantedServings ? wantedServings / recipe.servings : 1;

  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const awake = useWakeLock(!loading && !done);

  const steps = recipe?.steps ?? [];
  const isLast = index >= steps.length - 1;

  const finish = useCallback(async (): Promise<void> => {
    setDone(true);
    if (recipe) await api.markCooked(recipe.id).catch(() => undefined);
  }, [recipe]);

  const next = useCallback((): void => {
    if (isLast) void finish();
    else setIndex((current) => current + 1);
  }, [isLast, finish]);

  const previous = useCallback((): void => setIndex((current) => Math.max(0, current - 1)), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault();
        next();
      } else if (event.key === 'ArrowLeft') {
        previous();
      } else if (event.key === 'Escape') {
        navigate(`/recipe/${id}`);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [next, previous, navigate, id]);

  if (loading) return <div className="cook"><div className="cook__body">{t('common.loading')}</div></div>;
  if (error || !recipe) {
    return (
      <div className="cook">
        <div className="cook__body">
          <Notice kind="error">{error?.message ?? t('recipe.notFound')}</Notice>
          <Link to="/" className="btn btn--ghost">{t('common.back')}</Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="cook">
        <div className="cook__body" style={{ placeContent: 'center', textAlign: 'center' }}>
          <div>
            <div style={{ fontSize: '4rem' }} aria-hidden="true">🎉</div>
            <h1>{t('cook.done.title')}</h1>
            <p>{t('cook.done.text')}</p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link to={`/recipe/${recipe.id}`} className="btn">{recipe.title}</Link>
              <Link to="/" className="btn btn--ghost">{t('nav.recipes')}</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const step = steps[index];

  return (
    <div className="cook">
      <div className="cook__bar">
        <button type="button" className="btn btn--quiet btn--sm" onClick={() => navigate(`/recipe/${recipe.id}`)}>
          ✕ {t('cook.exit')}
        </button>
        <strong style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {recipe.title}
        </strong>
        <div className="cook__progress" aria-hidden="true">
          <span style={{ width: `${((index + 1) / Math.max(steps.length, 1)) * 100}%` }} />
        </div>
        {awake && <span className="field__hint" title={t('cook.keepAwake')}>👁</span>}
      </div>

      <div className="cook__body">
        <div>
          <p className="cook__label">{t('cook.step', { current: index + 1, total: steps.length })}</p>
          <p className="cook__step">{step?.text ?? ''}</p>
          {step?.timerSeconds ? <CookTimer seconds={step.timerSeconds} /> : null}
        </div>

        <aside className="cook__aside">
          <p className="cook__label">
            {t('cook.ingredients')}
            {factor !== 1 && ` · ${formatQuantity(wantedServings)} ${recipe.servingsUnit || t('common.servings')}`}
          </p>
          <ul className="ingredient-list">
            {recipe.ingredients.map((ingredient, position) => (
              <li
                key={position}
                className={`ingredient${checked.has(position) ? ' ingredient--checked' : ''}`}
                onClick={() => setChecked((current) => {
                  const nextSet = new Set(current);
                  if (nextSet.has(position)) nextSet.delete(position);
                  else nextSet.add(position);
                  return nextSet;
                })}
                role="checkbox"
                aria-checked={checked.has(position)}
                tabIndex={0}
              >
                <span>{ingredientLine(ingredient, factor)}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <div className="cook__foot">
        <button type="button" className="btn btn--ghost btn--lg" onClick={previous} disabled={index === 0}>
          ← {t('cook.prev')}
        </button>
        <div className="spacer" />
        <button type="button" className="btn btn--lg" onClick={next}>
          {isLast ? `✓ ${t('cook.finish')}` : `${t('cook.next')} →`}
        </button>
      </div>
    </div>
  );
}
