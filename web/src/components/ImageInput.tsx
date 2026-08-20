import { useRef, useState } from 'react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { Notice } from './ui';

export function ImageInput({ value, onChange }: { value: string; onChange: (url: string) => void }): JSX.Element {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const { url } = await api.uploadImage(file);
      onChange(url);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (value) {
    return (
      <div className="image-preview">
        <img src={value} alt="" />
        <button type="button" className="btn btn--danger btn--sm" onClick={() => onChange('')}>
          {t('editor.imageRemove')}
        </button>
      </div>
    );
  }

  return (
    <>
      <div
        className={`image-drop${over ? ' image-drop--over' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void upload(event.dataTransfer.files[0]);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => { if (event.key === 'Enter') inputRef.current?.click(); }}
      >
        {busy ? t('transfer.importing') : `📷 ${t('editor.imageUpload')}`}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="visually-hidden"
          onChange={(event) => void upload(event.target.files?.[0])}
        />
      </div>
      {error && <Notice kind="error">{error}</Notice>}
    </>
  );
}
