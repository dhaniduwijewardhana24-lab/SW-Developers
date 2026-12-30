import { useEffect, useRef, useState, type CSSProperties } from 'react';

interface AnimatedHeadingProps {
  text: string;
  accent?: string;
  as?: 'h2' | 'h3';
  tone?: 'dark' | 'light';
  className?: string;
}

export function AnimatedHeading({
  text,
  accent,
  as: Tag = 'h2',
  tone = 'dark',
  className = '',
}: AnimatedHeadingProps) {
  const ref = useRef<HTMLHeadingElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.22 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const words = text.split(' ');
  const accentWords = accent ? accent.split(' ') : [];

  return (
    <Tag ref={ref} aria-label={accent ? `${text} ${accent}` : text} className={className}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} aria-hidden="true">
          <span
            className={visible ? 'word-lift-run' : 'word-lift-wait inline-block'}
            style={{ '--wl-d': `${idx * 65}ms` } as CSSProperties}
          >
            {word}
          </span>
          {idx < words.length - 1 || accentWords.length > 0 ? ' ' : null}
        </span>
      ))}
      {accentWords.map((word, idx) => (
        <span key={`accent-${word}-${idx}`} aria-hidden="true">
          <span
            className={`${visible ? 'word-lift-run' : 'word-lift-wait inline-block'} ${
              tone === 'dark' ? 'gold-foil-text' : 'gold-foil-light'
            } font-serif italic font-semibold`}
            style={{ '--wl-d': `${(words.length + idx) * 75}ms` } as CSSProperties}
          >
            {word}
          </span>
          {idx < accentWords.length - 1 ? ' ' : null}
        </span>
      ))}
    </Tag>
  );
}
