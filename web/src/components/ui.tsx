import { useEffect, type ReactNode } from 'react';
import { useI18n } from '../lib/i18n';

export function Notice({ kind, children }: { kind: 'error' | 'ok' | 'info'; children: ReactNode }): JSX.Element {
  return <div className={`notice notice--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function Loading(): JSX.Element {
  const { t } = useI18n();
  return (
    <div className="grid" aria-busy="true" aria-label={t('common.loading')}>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="skeleton" style={{ height: 240 }} />
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, hint, action }: {
  icon: string; title: string; hint?: string; action?: ReactNode;
}): JSX.Element {
  return (
    <div className="empty">
      <div className="empty__icon" aria-hidden="true">{icon}</div>
      <h3>{title}</h3>
      {hint && <p>{hint}</p>}
      {action}
    </div>
  );
}

export function Stars({ value, onChange }: { value: number; onChange?: (value: number) => void }): JSX.Element {
  const { t } = useI18n();
  if (!onChange) {
    return (
      <span className="stars stars--static" title={`${value}/5`} aria-label={`${t('recipe.rating')}: ${value}/5`}>
        {'★'.repeat(value)}{'☆'.repeat(5 - value)}
      </span>
    );
  }
  return (
    <span className="stars" role="radiogroup" aria-label={t('recipe.rating')}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star}/5`}
          onClick={() => onChange(value === star ? 0 : star)}
        >
          {star <= value ? '★' : '☆'}
        </button>
      ))}
    </span>
  );
}

export function ConfirmDialog({ message, onConfirm, onCancel }: {
  message: string; onConfirm: () => void; onCancel: () => void;
}): JSX.Element {
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="dialog-backdrop" onClick={onCancel} role="presentation">
      <div className="dialog" onClick={(event) => event.stopPropagation()} role="alertdialog" aria-label={message}>
        <p>{message}</p>
        <div className="row">
          <button type="button" className="btn btn--danger" onClick={onConfirm} autoFocus>{t('common.delete')}</button>
          <button type="button" className="btn btn--ghost" onClick={onCancel}>{t('common.cancel')}</button>
        </div>
      </div>
    </div>
  );
}
