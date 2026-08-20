import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useI18n } from './lib/i18n';
import { useTheme } from './lib/hooks';
import { RecipeListPage } from './pages/RecipeListPage';
import { RecipeDetailPage } from './pages/RecipeDetailPage';
import { RecipeEditorPage } from './pages/RecipeEditorPage';
import { CookPage } from './pages/CookPage';
import { PantryPage } from './pages/PantryPage';
import { TransferPage } from './pages/TransferPage';

export function App(): JSX.Element {
  const { t, language, setLanguage } = useI18n();
  const [theme, toggleTheme] = useTheme();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Cooking mode takes over the whole screen, so it renders without the shell.
  const bare = /\/cook$/.test(location.pathname);

  if (bare) {
    return (
      <Routes>
        <Route path="/recipe/:id/cook" element={<CookPage />} />
      </Routes>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header__inner">
          <NavLink to="/" className="brand">
            <span className="brand__mark" aria-hidden="true">🍲</span>
            <span>
              {t('app.name')}
              <span className="brand__sub">{t('app.tagline')}</span>
            </span>
          </NavLink>

          <nav className="nav">
            <NavLink to="/" end className={({ isActive }) => `nav__link${isActive ? ' nav__link--active' : ''}`}>
              {t('nav.recipes')}
            </NavLink>
            <NavLink to="/pantry" className={({ isActive }) => `nav__link${isActive ? ' nav__link--active' : ''}`}>
              {t('nav.pantry')}
            </NavLink>
            <NavLink to="/transfer" className={({ isActive }) => `nav__link${isActive ? ' nav__link--active' : ''}`}>
              {t('nav.transfer')}
            </NavLink>

            <button
              type="button"
              className="btn btn--quiet btn--icon"
              onClick={toggleTheme}
              title={t('nav.theme')}
              aria-label={t('nav.theme')}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => setLanguage(language === 'cs' ? 'en' : 'cs')}
              title={t('nav.language')}
              aria-label={t('nav.language')}
            >
              {language === 'cs' ? 'EN' : 'CS'}
            </button>
            <NavLink to="/recipe/new" className="btn btn--sm nav__cta">+ {t('nav.new')}</NavLink>
          </nav>
        </div>
      </header>

      <main className="main">
        <Routes>
          <Route path="/" element={<RecipeListPage />} />
          <Route path="/pantry" element={<PantryPage />} />
          <Route path="/transfer" element={<TransferPage />} />
          <Route path="/recipe/new" element={<RecipeEditorPage />} />
          <Route path="/recipe/:id" element={<RecipeDetailPage />} />
          <Route path="/recipe/:id/edit" element={<RecipeEditorPage />} />
          <Route path="*" element={<p>404</p>} />
        </Routes>
      </main>

      <footer className="footer">
        Open Kitchen · <a href="https://github.com/jirkacepelka/openkitchen" target="_blank" rel="noreferrer">GitHub</a> · MIT
      </footer>
    </div>
  );
}
