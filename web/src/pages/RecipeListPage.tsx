import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, type ListQuery } from '../lib/api';
import { useAsync, useDebounced } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import { RecipeCardView } from '../components/RecipeCardView';
import { EmptyState, Loading, Notice } from '../components/ui';

const SORTS: Array<ListQuery['sort']> = ['recent', 'title', 'rating', 'time', 'cooked'];

export function RecipeListPage(): JSX.Element {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();

  const q = params.get('q') ?? '';
  const tag = params.get('tag') ?? '';
  const sort = (params.get('sort') ?? 'recent') as NonNullable<ListQuery['sort']>;
  const favorite = params.get('favorite') === '1';
  const debouncedQuery = useDebounced(q, 250);

  const update = (changes: Record<string, string | null>): void => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  };

  const list = useAsync(
    () => api.listRecipes({ q: debouncedQuery, tag, sort, favorite, limit: 120 }),
    [debouncedQuery, tag, sort, favorite],
  );
  const tags = useAsync(() => api.listTags(), []);
  const stats = useAsync(() => api.stats(), [list.data]);

  const isFiltered = Boolean(debouncedQuery || tag || favorite);
  const items = list.data?.items ?? [];
  const tagList = useMemo(() => tags.data?.items ?? [], [tags.data]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('list.title')}</h1>
          {stats.data && (
            <div className="stat-row">
              <span><strong>{stats.data.recipes}</strong> {t('stats.recipes')}</span>
              <span><strong>{stats.data.ingredients}</strong> {t('stats.ingredients')}</span>
              <span><strong>{stats.data.cooked}×</strong> {t('stats.cooked')}</span>
            </div>
          )}
        </div>
        <Link to="/recipe/new" className="btn">+ {t('nav.new')}</Link>
      </div>

      <div className="card card--pad section">
        <div className="row">
          <div className="search-bar">
            <span className="search-bar__icon" aria-hidden="true">🔍</span>
            <input
              type="search"
              value={q}
              onChange={(event) => update({ q: event.target.value })}
              placeholder={t('list.searchPlaceholder')}
              aria-label={t('common.search')}
            />
          </div>

          <select value={sort} onChange={(event) => update({ sort: event.target.value })} aria-label={t('list.sort')} style={{ width: 'auto' }}>
            {SORTS.map((option) => (
              <option key={option} value={option}>{t(`list.sort.${option}` as 'list.sort.recent')}</option>
            ))}
          </select>

          <button
            type="button"
            className={`chip${favorite ? ' chip--active' : ''}`}
            onClick={() => update({ favorite: favorite ? null : '1' })}
          >
            ❤️ {t('list.favorites')}
          </button>
        </div>

        {tagList.length > 0 && (
          <div className="row row--tight" style={{ marginTop: '0.7rem' }}>
            <button type="button" className={`chip${tag ? '' : ' chip--active'}`} onClick={() => update({ tag: null })}>
              {t('list.allTags')}
            </button>
            {tagList.map((entry) => (
              <button
                key={entry.slug}
                type="button"
                className={`chip${tag === entry.name ? ' chip--active' : ''}`}
                onClick={() => update({ tag: tag === entry.name ? null : entry.name })}
              >
                {entry.name} <span style={{ opacity: 0.6 }}>{entry.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {list.error && <Notice kind="error">{list.error.message}</Notice>}
      {list.loading && <Loading />}

      {!list.loading && !items.length && (
        isFiltered
          ? <EmptyState icon="🔍" title={t('list.noMatch')} />
          : (
            <EmptyState
              icon="🍳"
              title={t('list.empty')}
              hint={t('list.emptyHint')}
              action={(
                <div className="row" style={{ justifyContent: 'center' }}>
                  <Link to="/recipe/new" className="btn">+ {t('nav.new')}</Link>
                  <Link to="/transfer" className="btn btn--ghost">{t('nav.transfer')}</Link>
                </div>
              )}
            />
          )
      )}

      {items.length > 0 && (
        <>
          <p className="field__hint">{t('list.count', { count: list.data?.total ?? items.length })}</p>
          <div className="grid">
            {items.map((recipe) => <RecipeCardView key={recipe.id} recipe={recipe} />)}
          </div>
        </>
      )}
    </>
  );
}
