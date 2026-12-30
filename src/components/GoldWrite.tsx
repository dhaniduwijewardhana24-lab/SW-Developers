import { useEffect, useRef, useState, type CSSProperties } from 'react';

type Phase = 'waiting' | 'writing' | 'done';

const TOTAL_MS = 3800;
const WRITE_MS = 2100;

export function GoldWrite({
  text,
  as: Tag = 'p',
  className = '',
  swell = 1.03,
}: {
  text: string;
  as?: 'p' | 'span';
  className?: string;
  swell?: number;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [phase, setPhase] = useState<Phase>('waiting');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('done');
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          setPhase('writing');
        }
      },
      { threshold: 0.3 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (phase !== 'writing') return;
    const id = window.setTimeout(() => setPhase('done'), TOTAL_MS + 100);
    return () => window.clearTimeout(id);
  }, [phase]);

  const setRef = (el: HTMLElement | null) => {
    ref.current = el;
  };

  if (phase !== 'writing') {
    return (
      <Tag ref={setRef} className={`${className} ${phase === 'waiting' ? 'gw-waiting' : ''}`}>
        {text}
      </Tag>
    );
  }

  const words = text.split(' ');
  const letters = text.replace(/ /g, '').length || 1;
  const step = WRITE_MS / letters;
  let n = 0;

  return (
    <Tag
      ref={setRef}
      aria-label={text}
      className={`${className} gw-writing`}
      style={{ '--gw-swell': swell } as CSSProperties}
    >
      {words.map((word, wi) => (
        <span key={wi} aria-hidden="true">
          <span className="gw-word">
            {Array.from(word).map((ch, ci) => {
              const i = n++;
              const style = {
                '--gw-d': `${Math.round(i * step)}ms`,
                '--gw-x': `${((i * 37) % 9) - 4}px`,
                '--gw-x2': `${((i * 53) % 11) - 5}px`,
              } as CSSProperties;
              return (
                <span key={ci} className={`gw-char ${i % 2 === 0 ? 'gw-dust' : ''}`} style={style}>
                  {ch}
                </span>
              );
            })}
          </span>
          {wi < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </Tag>
  );
}
