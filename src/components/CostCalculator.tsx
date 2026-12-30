import { useMemo, useState } from 'react';
import { CheckCircle2, FileDown } from 'lucide-react';
import {
  CALCULATOR_MATERIALS,
  CALCULATOR_TIMESCALES,
  formatGBP,
  type RoofFinish,
  type RoofFinishId,
} from '../data/roofData';
import { generateBrandedQuotePdf } from '../utils/quotePdf';
import { AnimatedHeading } from './AnimatedHeading';

interface CostCalculatorProps {
  selectedFinish?: RoofFinish;
  environmentName?: string;
  onLockInSurvey: (payload: {
    areaSqm: number;
    materialLabel: string;
    timescaleLabel: string;
    estimateRange: string;
    suggestedFinishId: RoofFinishId;
  }) => void;
}

export default function CostCalculator({
  selectedFinish,
  environmentName,
  onLockInSurvey,
}: CostCalculatorProps) {
  const [areaSqm, setAreaSqm] = useState(120);
  const [materialId, setMaterialId] = useState<(typeof CALCULATOR_MATERIALS)[number]['id']>('clay');
  const [timescaleId, setTimescaleId] = useState<(typeof CALCULATOR_TIMESCALES)[number]['id']>('planning');
  const [clientName, setClientName] = useState('');
  const [postcode, setPostcode] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);

  const calculation = useMemo(() => {
    const mat =
      CALCULATOR_MATERIALS.find((m) => m.id === materialId) ?? CALCULATOR_MATERIALS[1];
    const time =
      CALCULATOR_TIMESCALES.find((t) => t.id === timescaleId) ?? CALCULATOR_TIMESCALES[0];

    const scaffoldAndSkip = 1800;
    const low = Math.round((areaSqm * mat.lowRate + scaffoldAndSkip) * time.multiplier);
    const high = Math.round((areaSqm * mat.highRate + scaffoldAndSkip + 1200) * time.multiplier);

    return {
      material: mat,
      timescale: time,
      low,
      high,
      formatted: `${formatGBP(low)} – ${formatGBP(high)}`,
    };
  }, [areaSqm, materialId, timescaleId]);

  const handleDownloadPdf = () => {
    const trimmedContact = clientContact.trim();
    const isEmail = trimmedContact.includes('@');
    const fileName = generateBrandedQuotePdf({
      clientName: clientName.trim() || undefined,
      postcode: postcode.trim() || undefined,
      clientEmail: isEmail ? trimmedContact : undefined,
      clientPhone: !isEmail && trimmedContact ? trimmedContact : undefined,
      areaSqm,
      materialLabel: calculation.material.label,
      timescaleLabel: calculation.timescale.label,
      lowRate: calculation.material.lowRate,
      highRate: calculation.material.highRate,
      multiplier: calculation.timescale.multiplier,
      lowTotal: calculation.low,
      highTotal: calculation.high,
      selectedFinish,
      environmentName,
    });
    setDownloadedFile(fileName);
  };

  return (
    <section
      id="calculator"
      className="py-20 lg:py-28 bg-[#0b0f19] text-white border-t border-white/10"
    >
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="max-w-2xl mb-12">
          <p className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#f59e0b] mb-3">
            <span className="eyebrow-rule bg-[#f59e0b]" aria-hidden="true" />
            Cost Calculator
          </p>
          <AnimatedHeading
            text="Estimate your roofing project in three"
            accent="steps."
            tone="dark"
            className="text-[clamp(2rem,3.6vw,3rem)] font-extrabold leading-[1.08] text-white"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Interactive Steps */}
          <div className="lg:col-span-7 rounded-3xl border border-white/12 bg-[#121826] p-6 sm:p-8 space-y-8">
            <div>
              <div className="flex items-center justify-between gap-4 mb-4">
                <label htmlFor="roof-area-input" className="text-sm font-semibold text-white">
                  Step 1: Approximate Roof Area (sq metres)
                </label>
                <div className="flex items-center gap-1.5 border border-white/15 rounded-xl px-3 py-1.5 bg-[#0b0f19]">
                  <input
                    id="roof-area-input"
                    type="number"
                    min={40}
                    max={400}
                    value={areaSqm}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (Number.isFinite(next)) {
                        setAreaSqm(Math.max(40, Math.min(400, next)));
                      }
                    }}
                    className="w-14 bg-transparent text-right font-mono-tabular text-sm font-semibold text-[#f59e0b] focus:outline-none"
                  />
                  <span className="text-xs text-white/55">sq m</span>
                </div>
              </div>
              <input
                type="range"
                min={40}
                max={320}
                step={5}
                value={areaSqm}
                onChange={(e) => setAreaSqm(Number(e.target.value))}
                className="arch-range"
              />
              <div className="flex justify-between text-[11px] text-white/50 font-mono-tabular mt-2">
                <span>40 sq m (Terrace)</span>
                <span>120 sq m (3–4 Bed)</span>
                <span>320 sq m (Estate)</span>
              </div>
            </div>

            <div className="pt-6 border-t border-white/10">
              <p className="text-sm font-semibold text-white mb-4">Step 2: Choose Material</p>
              <div className="space-y-2.5">
                {CALCULATOR_MATERIALS.map((mat) => {
                  const selected = mat.id === materialId;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => setMaterialId(mat.id)}
                      className={`w-full text-left px-4 py-3.5 rounded-2xl border transition-all flex items-center justify-between gap-4 cursor-pointer ${
                        selected
                          ? 'border-[#f59e0b] bg-[#f59e0b]/12'
                          : 'border-white/12 bg-[#0b0f19]/60 hover:border-white/30'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{mat.label}</p>
                        <p className="text-xs text-white/60 mt-0.5">{mat.note}</p>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-[#f59e0b] shrink-0">
                        £{mat.lowRate}–£{mat.highRate}/m²
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-6 border-t border-white/10">
              <p className="text-sm font-semibold text-white mb-4">Step 3: Timescale</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {CALCULATOR_TIMESCALES.map((t) => {
                  const selected = t.id === timescaleId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTimescaleId(t.id)}
                      className={`px-3.5 py-2.5 rounded-xl border text-[13px] font-semibold transition-all text-center cursor-pointer ${
                        selected
                          ? 'border-[#f59e0b] bg-[#d97706] text-[#0b0f19]'
                          : 'border-white/15 bg-[#0b0f19]/60 text-white/75 hover:border-white/35'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Guide Price Result Card */}
          <div className="lg:col-span-5 rounded-3xl border border-[#f59e0b]/35 bg-gradient-to-br from-[#161e2e] to-[#0b0f19] p-7 sm:p-9 shadow-2xl shadow-black/40 sticky top-28">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f59e0b]">
              Estimated Guide Price
            </p>
            <p
              key={calculation.formatted}
              className="price-pop text-[clamp(2.2rem,3.6vw,3.1rem)] font-extrabold leading-tight mt-2 text-white font-mono-tabular"
            >
              {calculation.formatted}
            </p>
            <p className="text-xs text-white/60 mt-3 font-mono-tabular">
              {areaSqm} sq m · {calculation.material.label}
            </p>

            {selectedFinish && (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/12 bg-[#0b0f19]/65 px-3.5 py-2.5">
                <span
                  className="h-6 w-6 rounded-full border-2 border-[#f59e0b] shrink-0"
                  style={{ backgroundColor: selectedFinish.color }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f59e0b]">
                    PDF Finish Swatch
                  </p>
                  <p className="text-xs font-semibold text-white truncate">
                    {selectedFinish.name}
                    {environmentName ? ` · ${environmentName}` : ''}
                  </p>
                </div>
              </div>
            )}

            <div className="my-6 pt-5 border-t border-white/12">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/80 mb-2">
                Includes:
              </p>
              <p className="text-sm leading-relaxed text-white/75">
                Scaffolding, skip hire, materials, labour, and 25-year guarantee.
              </p>
            </div>

            {/* Optional Personalisation for Branded PDF Quote */}
            <div className="mb-5 pt-5 border-t border-white/12 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/65">
                Personalise PDF Quote (Optional)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Your name"
                  aria-label="Your name for PDF quote"
                  className="w-full rounded-xl border border-white/15 bg-[#0b0f19]/80 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#f59e0b] focus:outline-none"
                />
                <input
                  type="text"
                  value={postcode}
                  onChange={(e) => setPostcode(e.target.value)}
                  placeholder="Postcode (e.g. KT13)"
                  aria-label="Postcode for PDF quote"
                  className="w-full rounded-xl border border-white/15 bg-[#0b0f19]/80 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#f59e0b] focus:outline-none"
                />
              </div>
              <input
                type="text"
                value={clientContact}
                onChange={(e) => setClientContact(e.target.value)}
                placeholder="Phone or email"
                aria-label="Phone or email for PDF quote"
                className="w-full rounded-xl border border-white/15 bg-[#0b0f19]/80 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#f59e0b] focus:outline-none"
              />
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() =>
                  onLockInSurvey({
                    areaSqm,
                    materialLabel: calculation.material.label,
                    timescaleLabel: calculation.timescale.label,
                    estimateRange: calculation.formatted,
                    suggestedFinishId: calculation.material.finishId,
                  })
                }
                className="w-full py-3.5 px-5 rounded-full bg-[#d97706] text-[#0b0f19] text-sm font-bold shadow-[0_0_28px_-4px_rgba(245,158,11,0.65)] hover:bg-[#f59e0b] transition-all cursor-pointer"
              >
                Lock In Free Drone Survey
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="w-full py-3 px-5 rounded-full border border-[#f59e0b]/60 bg-[#0b0f19]/80 text-[#f59e0b] text-sm font-semibold hover:bg-[#f59e0b]/12 hover:border-[#f59e0b] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileDown className="w-4 h-4 shrink-0" />
                Download Branded PDF Quote
              </button>
            </div>

            {downloadedFile && (
              <p className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Downloaded {downloadedFile}</span>
              </p>
            )}

            <p className="mt-4 text-[11px] text-white/50">
              Final written quote confirmed after free aerial drone measurement. No obligation.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
