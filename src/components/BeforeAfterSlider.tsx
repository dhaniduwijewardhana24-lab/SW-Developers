import { useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { SITE_IMAGES } from '../data/roofData';
import { AnimatedHeading } from './AnimatedHeading';

export default function BeforeAfterSlider() {
  const [position, setPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(4, Math.min(96, pct)));
  };

  return (
    <section id="recent-work" className="py-20 lg:py-28 bg-[#fafafa]">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#d97706] mb-3">
              <span className="eyebrow-rule bg-[#d97706]" aria-hidden="true" />
              Recent Transformation
            </p>
            <AnimatedHeading
              text="From storm-damaged to weather-tight in"
              accent="9 days."
              tone="light"
              className="text-[clamp(2rem,3.6vw,3rem)] font-extrabold leading-[1.08] text-[#0b0f19]"
            />
          </div>
          <div className="lg:col-span-5">
            <p className="text-[15px] leading-relaxed text-slate-600">
              A detached property in Surrey stripped back to the rafters, fitted with breathable membrane, treated battens, new lead valleys, and natural Spanish slate.
            </p>
          </div>
        </div>

        <div
          ref={containerRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateFromClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="relative w-full aspect-[16/9] max-h-[680px] rounded-3xl overflow-hidden border border-slate-200 shadow-2xl shadow-slate-900/10 select-none touch-none cursor-ew-resize bg-[#0b0f19]"
        >
          <img
            src={SITE_IMAGES.afterRoof}
            alt="After roof replacement: immaculate dark architectural roof"
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover"
          />

          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <img
              src={SITE_IMAGES.beforeRoof}
              alt="Before roof replacement: weathered storm-damaged mossy roof"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover"
            />
          </div>

          <div
            className="absolute top-0 bottom-0 w-0.5 bg-[#f59e0b] shadow-[0_0_16px_rgba(245,158,11,0.8)] pointer-events-none"
            style={{ left: `${position}%` }}
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-12 h-12 rounded-full bg-[#0b0f19] border-2 border-[#f59e0b] text-[#f59e0b] shadow-2xl flex items-center justify-center">
              <MoveHorizontal className="w-5 h-5" />
            </div>
          </div>

          <div className="absolute top-4 left-4 rounded-full bg-[#0b0f19]/85 border border-white/15 px-3.5 py-1 text-xs font-semibold text-white pointer-events-none">
            Before
          </div>
          <div className="absolute top-4 right-4 rounded-full bg-[#d97706] px-3.5 py-1 text-xs font-bold text-[#0b0f19] pointer-events-none">
            After
          </div>

          <input
            type="range"
            min={4}
            max={96}
            value={Math.round(position)}
            aria-label="Compare before and after roof photographs"
            onChange={(e) => setPosition(Number(e.target.value))}
            className="sr-only"
          />
        </div>

        <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500">Location</p>
            <p className="font-bold text-[#0b0f19] mt-1">Surrey, KT22</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500">Programme</p>
            <p className="font-mono-tabular font-bold text-[#0b0f19] mt-1">9 working days</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500">Specification</p>
            <p className="font-bold text-[#0b0f19] mt-1">Spanish Slate &amp; Code 5 Lead</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500">Guarantee</p>
            <p className="font-mono-tabular font-bold text-[#d97706] mt-1">25-year workmanship</p>
          </div>
        </div>
      </div>
    </section>
  );
}
