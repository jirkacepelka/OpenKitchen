import { Link } from 'react-router-dom';
import type { RecipeCard } from '../lib/api';
import { api } from '../lib/api';
import { formatDuration } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { Stars } from './ui';

export function RecipeCardView({ recipe, footer }: { recipe: RecipeCard; footer?: JSX.Element }): JSX.Element {
  const { t } = useI18n();
  const total = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);

  return (
    <article className="card recipe-card">
      <Link to={`/recipe/${recipe.id}`} className="recipe-card__media" aria-label={recipe.title}>
        {recipe.image
          ? <img src={recipe.image} alt="" loading="lazy" />
          : <div className="recipe-card__placeholder" aria-hidden="true">🍽️</div>}
        {recipe.favorite && <span className="recipe-card__fav" title={t('recipe.favorite')}>❤️</span>}
      </Link>

      <div className="recipe-card__body">
        <Link to={`/recipe/${recipe.id}`} className="recipe-card__title">{recipe.title}</Link>
        {recipe.description && <p className="recipe-card__desc">{recipe.description}</p>}

        {recipe.tags.length > 0 && (
          <div className="row row--tight">
            {recipe.tags.slice(0, 3).map((tag) => (
              <Link key={tag} to={`/?tag=${encodeURIComponent(tag)}`} className="chip">{tag}</Link>
            ))}
          </div>
        )}

        <div className="recipe-card__meta">
          {total > 0 && <span>⏱ {formatDuration(total, t)}</span>}
          <span>🥕 {t('list.ingredientCount', { count: recipe.ingredientCount })}</span>
          {recipe.rating > 0 && <Stars value={recipe.rating} />}
        </div>

        {footer ?? (
          <div className="row row--tight">
            <Link to={`/recipe/${recipe.id}/cook`} className="btn btn--sm">▶ {t('recipe.cook.start')}</Link>
            <a
              className="btn btn--ghost btn--sm"
              href={api.downloadUrl(recipe.id)}
              title={t('recipe.download')}
              aria-label={t('recipe.download')}
            >
              ⬇
            </a>
          </div>
        )}
      </div>
    </article>
  );
}
