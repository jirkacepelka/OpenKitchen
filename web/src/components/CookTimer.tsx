import { useCallback, useEffect, useRef, useState } from 'react';
import { formatClock } from '../lib/format';
import { useI18n } from '../lib/i18n';

/** Plays a short chime; silently ignored where autoplay policies block it. */
function chime(): void {
  try {
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const context = new AudioCtor();
    const now = context.currentTime;
    [880, 1174].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      oscillator.type = 'sine';
      gain.gain.setValueAtTime(0.0001, now + index * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.35, now + index * 0.35 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.35 + 0.32);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now + index * 0.35);
      oscillator.stop(now + index * 0.35 + 0.34);
    });
    setTimeout(() => void context.close(), 1200);
  } catch {
    // no audio, no problem
  }
}

/**
 * Counts down the timer attached to a cooking step. The deadline is kept as a
 * timestamp so the countdown stays right when the tab is backgrounded.
 */
export function CookTimer({ seconds }: { seconds: number }): JSX.Element {
  const { t } = useI18n();
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);
  const deadline = useRef<number | null>(null);
  const notified = useRef(false);

  useEffect(() => {
    setRemaining(seconds);
    setRunning(false);
    deadline.current = null;
    notified.current = false;
  }, [seconds]);

  useEffect(() => {
    if (!running) return;
    const tick = (): void => {
      if (deadline.current === null) return;
      const left = Math.max(0, (deadline.current - Date.now()) / 1000);
      setRemaining(left);
      if (left <= 0 && !notified.current) {
        notified.current = true;
        setRunning(false);
        chime();
      }
    };
    const interval = window.setInterval(tick, 250);
    tick();
    return () => window.clearInterval(interval);
  }, [running]);

  const start = useCallback(() => {
    deadline.current = Date.now() + remaining * 1000;
    notified.current = false;
    setRunning(true);
  }, [remaining]);

  const pause = useCallback(() => {
    setRunning(false);
    if (deadline.current !== null) setRemaining(Math.max(0, (deadline.current - Date.now()) / 1000));
  }, []);

  const reset = useCallback(() => {
    setRunning(false);
    deadline.current = null;
    notified.current = false;
    setRemaining(seconds);
  }, [seconds]);

  const finished = remaining <= 0;

  return (
    <div className={`timer${finished ? ' timer--done' : ''}`}>
      <span className="timer__clock" role="timer" aria-live="off">{formatClock(remaining)}</span>
      {finished
        ? <strong>{t('cook.timer.done')}</strong>
        : (
          <button type="button" className="btn" onClick={running ? pause : start}>
            {running ? `⏸ ${t('cook.timer.pause')}` : `▶ ${remaining === seconds ? t('cook.timer.start') : t('cook.timer.resume')}`}
          </button>
        )}
      <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>↺ {t('cook.timer.reset')}</button>
    </div>
  );
}
