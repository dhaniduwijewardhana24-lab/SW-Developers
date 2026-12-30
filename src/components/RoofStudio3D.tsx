import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  RotateCcw,
  Sun,
  Sunset,
  Moon,
  Upload,
  Building2,
  Trees,
  Home,
  Check,
  AlertCircle,
  Loader2,
  X,
  Plane,
  Download,
  Sparkles,
  Clapperboard,
  ShieldCheck,
  Clock,
  Wrench,
  Square,
} from 'lucide-react';
import { AnimatedHeading } from './AnimatedHeading';
import {
  DEFAULT_HOUSE_PROFILE,
  ENVIRONMENTS,
  ROOF_FINISHES,
  createCustomRoofFinish,
  type CameraPresetId,
  type EnvironmentId,
  type HousePhotoAngle,
  type HouseProfile,
  type LightingPresetId,
  type RoofFinish,
} from '../data/roofData';
import type { SceneController } from '../three/roofScene';

interface RoofStudio3DProps {
  selectedFinish: RoofFinish;
  onSelectFinish: (finish: RoofFinish) => void;
  selectedEnv: EnvironmentId;
  onSelectEnv: (env: EnvironmentId) => void;
  onBookWithFinish: (finish: RoofFinish, envId: EnvironmentId) => void;
}

const CAMERA_LABELS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'front', label: 'Front Garden View' },
  { id: 'aerial', label: 'Aerial Drone View' },
  { id: 'walkaround', label: '360° Walkaround' },
];

const DRONE_DURATIONS: Array<15 | 20 | 30> = [15, 20, 30];

export default function RoofStudio3D({
  selectedFinish,
  onSelectFinish,
  selectedEnv,
  onSelectEnv,
  onBookWithFinish,
}: RoofStudio3DProps) {
  const [mode, setMode] = useState<'3d' | 'photo'>('3d');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('front');
  const [lighting, setLighting] = useState<LightingPresetId>('morning');
  const [dronePlaying, setDronePlaying] = useState(false);
  const [droneDuration, setDroneDuration] = useState<15 | 20 | 30>(20);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);

  // 4-angle around-the-house photo uploader state
  type UploadedAnglePhoto = {
    name: string;
    dataUrl: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    base64: string;
  };
  const ANGLE_SLOTS: Array<{ id: HousePhotoAngle; label: string; hint: string }> = [
    { id: 'front', label: 'Front', hint: 'Main entrance side' },
    { id: 'back', label: 'Back', hint: 'Garden / rear side' },
    { id: 'left', label: 'Left Side', hint: 'Left wall elevation' },
    { id: 'right', label: 'Right Side', hint: 'Right wall elevation' },
  ];
  const [anglePhotos, setAnglePhotos] = useState<Partial<Record<HousePhotoAngle, UploadedAnglePhoto>>>({});
  const [customRoofColor, setCustomRoofColor] = useState<string>(selectedFinish.color);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analyzedProfile, setAnalyzedProfile] = useState<HouseProfile | null>(null);
  const [activeProfile, setActiveProfile] = useState<HouseProfile>(DEFAULT_HOUSE_PROFILE);
  const [dragOver, setDragOver] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingAngleRef = useRef<HousePhotoAngle | null>(null);

  // Initialize Three.js lazily when in 3D mode (keeps initial hero paint blazing fast)
  useEffect(() => {
    if (mode !== '3d' || !canvasMountRef.current || controllerRef.current) {
      return;
    }

    let cancelled = false;
    import('../three/roofScene')
      .then(({ createRoofStudioScene }) => {
        if (cancelled || !canvasMountRef.current) return;
        const ctrl = createRoofStudioScene(
          canvasMountRef.current,
          activeProfile,
          selectedFinish,
          selectedEnv,
          lighting,
          () => setWebglError(true)
        );
        controllerRef.current = ctrl;
        setSceneReady(true);
      })
      .catch(() => {
        if (!cancelled) setWebglError(true);
      });

    return () => {
      cancelled = true;
      if (controllerRef.current) {
        controllerRef.current.dispose();
        controllerRef.current = null;
        setSceneReady(false);
      }
    };
    // Mount WebGL canvas once per 3D view session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    return () => {
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setFinish(selectedFinish);
  }, [selectedFinish]);

  useEffect(() => {
    controllerRef.current?.setEnvironment(selectedEnv);
  }, [selectedEnv]);

  useEffect(() => {
    controllerRef.current?.setLighting(lighting);
  }, [lighting]);

  useEffect(() => {
    if (!sceneReady) return;
    controllerRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset, sceneReady]);

  useEffect(() => {
    controllerRef.current?.setHouseProfile(activeProfile);
  }, [activeProfile]);

  const uploadedList = ANGLE_SLOTS.filter((s) => Boolean(anglePhotos[s.id])).map((s) => ({
    angle: s.id,
    ...anglePhotos[s.id]!,
  }));

  const readFileAsPhoto = async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAnalyzeError('Please upload JPG, PNG, or WebP house photographs.');
      return null;
    }
    if (file.size > 3.2 * 1024 * 1024) {
      setAnalyzeError('Each image should be under 3MB for fast 3D house generation.');
      return null;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Read error'));
      reader.readAsDataURL(file);
    });
    return {
      name: file.name,
      dataUrl,
      mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
      base64: dataUrl.split(',')[1] || '',
    };
  };

  const handleFiles = useCallback(async (fileList: FileList | null, targetAngle?: HousePhotoAngle | null) => {
    if (!fileList || fileList.length === 0) return;
    setAnalyzeError(null);

    const files = Array.from(fileList).slice(0, 4);
    const decoded: Array<{
      name: string;
      dataUrl: string;
      mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
      base64: string;
    }> = [];
    for (const f of files) {
      const p = await readFileAsPhoto(f);
      if (p) decoded.push(p);
    }
    if (decoded.length === 0) return;

    setAnglePhotos((prev) => {
      const next = { ...prev };
      if (targetAngle && decoded.length === 1) {
        next[targetAngle] = decoded[0];
        return next;
      }
      const order: HousePhotoAngle[] = ['front', 'back', 'left', 'right'];
      let cursor = 0;
      for (const ang of order) {
        if (cursor >= decoded.length) break;
        if (!next[ang]) {
          next[ang] = decoded[cursor++];
        }
      }
      // Overwrite sequentially if all slots were already full
      for (let i = 0; cursor < decoded.length && i < order.length; i++) {
        next[order[i]] = decoded[cursor++];
      }
      return next;
    });
    setAnalyzedProfile(null);
  }, []);

  const buildCustomPhotoMap = (): Partial<Record<HousePhotoAngle, string>> => {
    const map: Partial<Record<HousePhotoAngle, string>> = {};
    for (const s of ANGLE_SLOTS) {
      if (anglePhotos[s.id]) map[s.id] = anglePhotos[s.id]!.dataUrl;
    }
    return map;
  };

  const handleAnalyzePhotos = async () => {
    if (uploadedList.length === 0) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    const customPhotos = buildCustomPhotoMap();

    try {
      const response = await fetch('/api/analyze-house', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: uploadedList.map((p) => ({
            angle: p.angle,
            mimeType: p.mimeType,
            data: p.base64,
          })),
        }),
      });
      const payload = (await response.json()) as { profile?: HouseProfile; error?: string };
      if (!response.ok || !payload.profile) {
        throw new Error(payload.error || 'Could not analyse the uploaded photos.');
      }

      const combined: HouseProfile = { ...payload.profile, customPhotos };
      setAnalyzedProfile(combined);
      setActiveProfile(combined);

      const matched = ROOF_FINISHES.find((f) => f.id === payload.profile?.suggestedFinishId);
      if (matched) {
        onSelectFinish(matched);
        setCustomRoofColor(matched.color);
      }
      setMode('3d');
      setCameraPreset('walkaround');
    } catch {
      // Seamless fallback: build the 4-sided 3D house directly from the user's real uploaded photos!
      const fallback: HouseProfile = {
        ...DEFAULT_HOUSE_PROFILE,
        roofStyle: 'hip',
        pitchDegrees: 32,
        stories: 2,
        architecturalNotes: `3D model wrapped directly with your ${uploadedList.length} uploaded house photo${uploadedList.length === 1 ? '' : 's'}. Pick any swatch or custom roof colour to preview it around your home.`,
        customPhotos,
      };
      setAnalyzedProfile(fallback);
      setActiveProfile(fallback);
      setMode('3d');
      setCameraPreset('walkaround');
    } finally {
      setAnalyzing(false);
    }
  };

  const resetToDefaultHouse = () => {
    setActiveProfile(DEFAULT_HOUSE_PROFILE);
    setAnalyzedProfile(null);
    setAnglePhotos({});
    setAnalyzeError(null);
  };

  const envIcon = (id: EnvironmentId) => {
    if (id === 'estate') return <Trees className="w-4 h-4 shrink-0" />;
    if (id === 'city') return <Building2 className="w-4 h-4 shrink-0" />;
    return <Home className="w-4 h-4 shrink-0" />;
  };

  const handleSelectColor = (finish: RoofFinish) => {
    onSelectFinish(finish);
    setCustomRoofColor(finish.color);
    setPulseKey((k) => k + 1);
  };

  const handleCustomHexChange = (hex: string) => {
    setCustomRoofColor(hex);
    onSelectFinish(createCustomRoofFinish(hex, selectedFinish));
    setPulseKey((k) => k + 1);
  };

  const handleSnapshot = () => {
    if (!controllerRef.current) return;
    const url = controllerRef.current.captureSnapshot();
    const link = document.createElement('a');
    link.download = `sw-developers-${selectedFinish.id}-${selectedEnv}-${lighting}.png`;
    link.href = url;
    link.click();
  };

  const isCustomHouse = activeProfile !== DEFAULT_HOUSE_PROFILE;

  const shortLifespan = selectedFinish.lifespan.split(' ')[0];
  const shortGrade = selectedFinish.grade.replace('Weatherproof ', '');
  const shortMaint = selectedFinish.maintenance.replace(' Maintenance', '');

  return (
    <section
      id="studio"
      className="py-20 lg:py-28 bg-[#0b0f19] text-white border-y border-white/10"
    >
      <div className="max-w-7xl mx-auto px-5 md:px-8">
        {/* Section Heading & Mode Switch */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#f59e0b] mb-3">
              <span className="eyebrow-rule bg-[#f59e0b]" aria-hidden="true" />
              Interactive 3D &amp; Photo Studio
            </p>
            <AnimatedHeading
              text="See how a new roof looks on your home before you spend a"
              accent="penny."
              tone="dark"
              className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold leading-[1.12] tracking-tight text-white"
            />
            <p className="mt-4 text-[15px] leading-relaxed text-white/68">
              Rotate our 3D townhouse model to test 10 roof finishes, switch between Garden Estate, UK City &amp; Night View traffic, or upload a photo of your own home.
            </p>
          </div>

          <div
            className="inline-flex p-1 bg-[#121826] border border-white/15 rounded-full self-start lg:self-end shrink-0"
            role="tablist"
            aria-label="Studio mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === '3d'}
              onClick={() => setMode('3d')}
              className={`px-4 py-2.5 text-[13px] font-bold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === '3d'
                  ? 'bg-[#f59e0b] text-[#0b0f19] shadow-[0_0_20px_-4px_rgba(245,158,11,0.65)]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Explore 3D Townhouse
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'photo'}
              onClick={() => setMode('photo')}
              className={`px-4 py-2.5 text-[13px] font-bold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'photo'
                  ? 'bg-[#f59e0b] text-[#0b0f19] shadow-[0_0_20px_-4px_rgba(245,158,11,0.65)]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Upload Your Home Photo
            </button>
          </div>
        </div>

        {/* Original Repo 2-Column Studio Grid: Viewport & Pill Task Bars (Left) + Selected Finish Circular Swatch Card (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
          {/* LEFT COLUMN: 3D Stage / Photo Uploader + Original Pill Task Bar + Cinematic Drone Shot Card */}
          <div className="flex flex-col gap-4 min-w-0">
            {mode === '3d' ? (
              <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#0f1624] shadow-[0_24px_64px_rgba(0,0,0,0.55)] h-[460px] sm:h-[520px] lg:h-[560px]">
                {/* Isolated WebGL mount container */}
                <div
                  ref={canvasMountRef}
                  className="absolute inset-0 w-full h-full"
                  aria-label="Interactive 3D architectural house and roof finish visualiser"
                />

                {!sceneReady && !webglError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b0f19] text-white/75 z-10">
                    <Loader2 className="w-6 h-6 animate-spin text-[#f59e0b] mb-3" />
                    <p className="text-sm font-medium">Loading interactive 3D architectural studio…</p>
                  </div>
                )}

                {webglError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#121826] p-8 text-center z-10">
                    <img
                      src="/src/assets/images/user_after_house_1798648994356.jpg"
                      alt="Architectural residence preview"
                      referrerPolicy="no-referrer"
                      className="max-h-72 rounded-xl mb-4 object-cover border border-white/15"
                    />
                    <p className="text-sm text-white/75 max-w-md">
                      Interactive 3D rendering is unavailable on this browser. Switch to the photo uploader above to preview roof finishes on your home.
                    </p>
                  </div>
                )}

                {/* Minimal Top Control Bar inside viewport (opaque rgba, zero backdrop-filter over WebGL) */}
                <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2.5 pointer-events-none z-10">
                  <div className="px-3.5 py-1.5 rounded-full bg-[#0b0f19]/88 border border-white/15 text-[12px] font-medium text-white/85 pointer-events-auto">
                    Drag to rotate <span className="mx-1.5 text-[#f59e0b]">·</span> Scroll to zoom <span className="mx-1.5 text-[#f59e0b]">·</span> Switch camera angle
                  </div>

                  {isCustomHouse && (
                    <button
                      type="button"
                      onClick={resetToDefaultHouse}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0b0f19]/92 border border-white/25 text-[12px] font-bold text-white hover:border-[#f59e0b] hover:text-[#fde68a] transition-colors pointer-events-auto cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restore Default Residence
                    </button>
                  )}
                </div>

                {/* Original Repo Floating Pill Task Bar inside bottom of viewport: Camera Views (left) + Lighting Pills (right) */}
                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2.5 z-20 pointer-events-none">
                  <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
                    {CAMERA_LABELS.map((cam) => {
                      const on = cameraPreset === cam.id && !dronePlaying;
                      return (
                        <button
                          key={cam.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            setDronePlaying(false);
                            setCameraPreset(cam.id);
                          }}
                          className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                            on
                              ? 'border-[#f59e0b] bg-[#f59e0b] text-[#0b0f19] shadow-[0_0_24px_-4px_rgba(245,158,11,0.75)]'
                              : 'border-white/20 bg-[#0b0f19]/90 text-white hover:border-[#f59e0b]/70'
                          }`}
                        >
                          <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                          {cam.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              /* 4-Angle Around-Your-House Photo Uploader & 3D Builder Mode */
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFiles(e.dataTransfer.files, null);
                }}
                className={`rounded-3xl border bg-slate-900/75 p-6 sm:p-8 backdrop-blur-xl shadow-2xl shadow-black/40 transition-colors ${
                  dragOver ? 'border-[#f59e0b]' : 'border-white/15'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    handleFiles(e.target.files, pendingAngleRef.current);
                    pendingAngleRef.current = null;
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <div className="mb-5">
                  <h3 className="text-lg font-bold text-white">
                    Upload Photos Around Your Own House (4 Sides)
                  </h3>
                  <p className="mt-1 text-sm text-white/65">
                    Add Front, Back, Left &amp; Right photos of your house — we wrap them onto a 3D house model so you can rotate it 360° and try any roof colour or material.
                  </p>
                </div>

                {/* 4-Side Angle Capture Grid */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {ANGLE_SLOTS.map((slot) => {
                    const photo = anglePhotos[slot.id];
                    return (
                      <div
                        key={slot.id}
                        onClick={() => {
                          if (!photo) {
                            pendingAngleRef.current = slot.id;
                            fileInputRef.current?.click();
                          }
                        }}
                        className={`relative rounded-2xl border-2 border-dashed aspect-[16/10] overflow-hidden flex flex-col items-center justify-center text-center transition-colors ${
                          photo
                            ? 'border-[#f59e0b]/70 bg-[#0b0f19]'
                            : 'border-white/20 bg-[#0b0f19]/80 hover:border-[#f59e0b]/70 cursor-pointer'
                        }`}
                      >
                        {photo ? (
                          <>
                            <img
                              src={photo.dataUrl}
                              alt={`${slot.label} view of house`}
                              className="w-full h-full object-cover"
                            />
                            <div
                              className="absolute inset-x-0 top-0 h-[36%] mix-blend-color pointer-events-none"
                              style={{ backgroundColor: selectedFinish.overlayTint }}
                            />
                            <span className="absolute bottom-2 left-2 px-2.5 py-1 rounded-full bg-[#0b0f19]/90 border border-[#f59e0b]/50 text-[11px] font-bold text-[#fde68a]">
                              {slot.label}
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${slot.label} photo`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnglePhotos((prev) => {
                                  const next = { ...prev };
                                  delete next[slot.id];
                                  return next;
                                });
                              }}
                              className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#0b0f19]/85 border border-white/20 text-white hover:text-[#f59e0b] flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <div className="p-3 flex flex-col items-center">
                            <div className="w-9 h-9 rounded-full bg-[#121826] border border-[#f59e0b]/40 flex items-center justify-center mb-2">
                              <Upload className="w-4 h-4 text-[#f59e0b]" />
                            </div>
                            <p className="text-sm font-bold text-white">{slot.label}</p>
                            <p className="text-[11px] text-white/50 mt-0.5">{slot.hint}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {analyzeError && (
                  <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-[#2a1414] border border-red-400/35 text-[13px] text-red-200">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
                    <span>{analyzeError}</span>
                  </div>
                )}

                <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs text-white/60">
                    {uploadedList.length} of 4 sides added · You can also drag &amp; drop up to 4 photos here at once.
                  </p>
                  <button
                    type="button"
                    disabled={uploadedList.length === 0 || analyzing}
                    onClick={handleAnalyzePhotos}
                    className="rounded-full bg-[#d97706] hover:bg-[#f59e0b] disabled:opacity-40 disabled:cursor-not-allowed px-6 py-3 text-sm font-bold text-[#0b0f19] transition-colors inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Building your 3D house…
                      </>
                    ) : (
                      'View My House in 3D'
                    )}
                  </button>
                </div>

                {analyzedProfile && (
                  <div className="mt-5 rounded-2xl bg-[#0b0f19] border border-[#f59e0b]/40 p-5 space-y-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#fde68a]">
                      <Check className="w-4 h-4 text-[#f59e0b]" />
                      Property profile calibrated &amp; applied to 3D Studio
                    </div>
                    <p className="text-[13px] leading-relaxed text-white/75">
                      {analyzedProfile.architecturalNotes}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/10 text-xs">
                      <div>
                        <p className="text-white/50">Roof Silhouette</p>
                        <p className="font-bold text-white capitalize mt-0.5">
                          {analyzedProfile.roofStyle.replace('_', ' ')} ({analyzedProfile.pitchDegrees}°)
                        </p>
                      </div>
                      <div>
                        <p className="text-white/50">Estimated Area</p>
                        <p className="font-mono-tabular font-bold text-[#fde68a] mt-0.5">
                          ~{analyzedProfile.estimatedAreaSqm} sq m
                        </p>
                      </div>
                      <div>
                        <p className="text-white/50">Exterior Cladding</p>
                        <p className="font-bold text-white capitalize mt-0.5">
                          {analyzedProfile.wallMaterial.replace(/_/g, ' ')}
                        </p>
                      </div>
                      <div>
                        <p className="text-white/50">Storeys &amp; Dormers</p>
                        <p className="font-mono-tabular font-bold text-white mt-0.5">
                          {analyzedProfile.stories} storey · {analyzedProfile.dormerCount} dormer{analyzedProfile.dormerCount === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMode('3d')}
                      className="rounded-full border border-[#f59e0b]/60 px-5 py-2.5 text-sm font-bold text-[#fde68a] hover:bg-[#f59e0b] hover:text-[#0b0f19] transition-colors cursor-pointer"
                    >
                      Open Your Custom 3D Residence
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Original Repo Pill Task Bar for Environment (Garden Estate | UK City | US Suburb) & Lighting (Day | Golden | Dusk | Night View) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {ENVIRONMENTS.map((env) => {
                  const on = selectedEnv === env.id;
                  return (
                    <button
                      key={env.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onSelectEnv(env.id)}
                      className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs sm:text-sm font-bold backdrop-blur-xl transition-all cursor-pointer whitespace-nowrap ${
                        on
                          ? 'border-[#f59e0b] bg-[#f59e0b] text-[#0b0f19] shadow-[0_0_24px_-4px_rgba(245,158,11,0.7)]'
                          : 'border-white/15 bg-slate-900/75 text-white hover:border-[#f59e0b]/60'
                      }`}
                    >
                      {envIcon(env.id)}
                      {env.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/75 p-1 backdrop-blur-xl self-start sm:self-auto">
                {[
                  { id: 'morning' as LightingPresetId, label: 'Day', icon: Sun },
                  { id: 'golden' as LightingPresetId, label: 'Golden', icon: Sunset },
                  { id: 'dusk' as LightingPresetId, label: 'Dusk', icon: Moon },
                  { id: 'night' as LightingPresetId, label: 'Night View', icon: Sparkles },
                ].map(({ id, label, icon: Icon }) => {
                  const on = lighting === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setLighting(id)}
                      className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        on
                          ? 'bg-[#f59e0b] text-[#0b0f19] shadow-[0_0_18px_-3px_rgba(245,158,11,0.65)]'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Original Repo Cinematic Drone Shot Card */}
            <div className="flex flex-col gap-4 rounded-3xl border border-white/12 bg-slate-900/75 p-5 backdrop-blur-xl md:flex-row md:items-center md:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex w-10 h-10 shrink-0 items-center justify-center rounded-xl bg-[#f59e0b]/15 text-[#f59e0b]">
                  <Clapperboard className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-base font-bold text-white">Cinematic Drone Shot</p>
                  <p className="text-sm leading-relaxed text-white/55" aria-live="polite">
                    {dronePlaying
                      ? `Flying around the residence (${droneDuration}s tour)… Drag anytime to take control.`
                      : 'Flies in from far away, circles the home, then rises above the roof.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  role="radiogroup"
                  aria-label="Drone shot length"
                  className="flex rounded-full border border-white/15 p-1"
                >
                  {DRONE_DURATIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      role="radio"
                      aria-checked={droneDuration === d}
                      disabled={dronePlaying}
                      onClick={() => setDroneDuration(d)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer ${
                        droneDuration === d
                          ? 'bg-white text-[#0b0f19]'
                          : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {d}s
                    </button>
                  ))}
                </div>

                {!dronePlaying ? (
                  <>
                    <button
                      type="button"
                      disabled={!sceneReady || mode !== '3d'}
                      onClick={() => {
                        setDronePlaying(true);
                        controllerRef.current?.startDroneTour(droneDuration, () =>
                          setDronePlaying(false)
                        );
                      }}
                      className="flex items-center gap-2 rounded-full bg-[#d97706] px-4 py-2.5 text-sm font-bold text-[#0b0f19] transition-colors hover:bg-[#f59e0b] disabled:opacity-45 cursor-pointer"
                    >
                      <Plane className="w-4 h-4" aria-hidden="true" />
                      Play Drone Shot
                    </button>
                    <button
                      type="button"
                      disabled={!sceneReady || mode !== '3d'}
                      onClick={handleSnapshot}
                      className="flex items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:border-[#f59e0b] hover:text-[#fde68a] disabled:opacity-45 cursor-pointer"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      Save Snapshot
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDronePlaying(false);
                      controllerRef.current?.setCameraPreset(cameraPreset);
                    }}
                    className="flex items-center gap-2 rounded-full border border-white/25 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:border-[#f59e0b] cursor-pointer"
                  >
                    <Square className="w-4 h-4" aria-hidden="true" />
                    Stop
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Original Repo Selected Finish Card with Pure Circular Swatch Discs */}
          <div className="flex flex-col gap-5 rounded-3xl border border-white/12 bg-slate-900/75 p-6 backdrop-blur-xl shadow-2xl shadow-black/40 lg:sticky lg:top-24">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                Selected finish
              </p>
              <p
                key={selectedFinish.id}
                className="rise-in mt-2 text-2xl font-bold leading-tight text-white"
              >
                {selectedFinish.name}
              </p>
              <p className="mt-1 text-sm text-white/55">
                {selectedFinish.family} · £{selectedFinish.pricePerSqmLow}–£{selectedFinish.pricePerSqmHigh}/m²
              </p>
            </div>

            {/* 5×2 Pure Circular 3D Roof Colour Swatches matching original GitHub repo */}
            <div role="radiogroup" aria-label="Roof colour" className="grid grid-cols-5 gap-3">
              {ROOF_FINISHES.map((finish) => {
                const on = finish.id === selectedFinish.id;
                return (
                  <button
                    key={finish.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={finish.name}
                    title={finish.name}
                    onClick={() => handleSelectColor(finish)}
                    className={`relative aspect-square rounded-full ring-offset-2 ring-offset-[#121826] transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] cursor-pointer ${
                      on ? 'ring-2 ring-[#f59e0b] scale-105' : 'ring-1 ring-white/20'
                    }`}
                    style={{
                      background:
                        finish.pattern === 'zinc'
                          ? `repeating-linear-gradient(90deg, ${finish.color} 0px, ${finish.color} 6px, ${finish.secondaryColor} 6px, ${finish.secondaryColor} 8px)`
                          : `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.45), transparent 42%), radial-gradient(circle at 70% 80%, rgba(0,0,0,0.45), transparent 60%), ${finish.color}`,
                    }}
                  >
                    {on && pulseKey > 0 && (
                      <span
                        key={pulseKey}
                        aria-hidden="true"
                        className="swatch-ripple absolute inset-0 rounded-full border-2 border-[#f59e0b]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Custom Roof Colour Picker — pick ANY shade for your roof! */}
            <label className="flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 cursor-pointer hover:border-[#f59e0b]/60 transition-colors">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                  style={{ backgroundColor: customRoofColor }}
                />
                <div>
                  <p className="text-xs font-bold text-white leading-tight">Any Custom Roof Colour</p>
                  <p className="text-[11px] font-mono-tabular text-white/50 uppercase">
                    {customRoofColor}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-[#f59e0b]">Pick</span>
              <input
                type="color"
                aria-label="Choose any custom roof colour"
                value={customRoofColor}
                onChange={(e) => handleCustomHexChange(e.target.value)}
                className="sr-only"
              />
            </label>

            <p className="text-[13px] leading-relaxed text-white/65">
              {selectedFinish.description}
            </p>

            {/* 3-stat architectural mini cards matching original repo */}
            <dl className="grid grid-cols-3 gap-2 border-t border-white/10 pt-5">
              <div className="flex flex-col gap-1.5 rounded-2xl bg-white/5 p-3">
                <Clock className="w-4 h-4 text-[#f59e0b]" aria-hidden="true" />
                <dt className="text-[11px] leading-tight text-white/50">Lifespan</dt>
                <dd
                  key={`life-${selectedFinish.id}`}
                  className="rise-in text-sm font-bold text-white font-mono-tabular"
                >
                  {shortLifespan} yrs
                </dd>
              </div>
              <div className="flex flex-col gap-1.5 rounded-2xl bg-white/5 p-3">
                <ShieldCheck className="w-4 h-4 text-[#f59e0b]" aria-hidden="true" />
                <dt className="text-[11px] leading-tight text-white/50">Rating</dt>
                <dd
                  key={`grade-${selectedFinish.id}`}
                  className="rise-in text-sm font-bold text-white"
                >
                  {shortGrade}
                </dd>
              </div>
              <div className="flex flex-col gap-1.5 rounded-2xl bg-white/5 p-3">
                <Wrench className="w-4 h-4 text-[#f59e0b]" aria-hidden="true" />
                <dt className="text-[11px] leading-tight text-white/50">Care</dt>
                <dd
                  key={`maint-${selectedFinish.id}`}
                  className="rise-in text-sm font-bold text-white"
                >
                  {shortMaint}
                </dd>
              </div>
            </dl>

            <div className="mt-auto flex flex-col gap-3 border-t border-white/10 pt-5">
              <p className="text-sm leading-relaxed text-white/60">
                Happy with this look? Book a free site visit with{' '}
                <span className="font-semibold text-white">{selectedFinish.shortName}</span> selected.
              </p>
              <button
                type="button"
                onClick={() => onBookWithFinish(selectedFinish, selectedEnv)}
                className="rounded-full bg-[#d97706] py-3.5 text-sm font-bold text-[#0b0f19] shadow-[0_0_24px_-4px_rgba(245,158,11,0.65)] transition-colors hover:bg-[#f59e0b] cursor-pointer"
              >
                Book Survey With This Finish
              </button>
            </div>
          </div>
        </div>

        {/* Clean Architectural Roof System Comparison Table */}
        <div className="mt-14 pt-10 border-t border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-5">
            <h3 className="text-xl font-bold text-white tracking-tight">
              Compare Roof Systems at a Glance
            </h3>
            <p className="text-xs text-white/55">
              All installations include breathable membrane, treated battens, scaffolding &amp; 25-year guarantee.
            </p>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-white/12 bg-slate-900/70 backdrop-blur-xl">
            <table className="w-full min-w-[640px] text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-[0.14em] text-white/55 bg-[#0b0f19]/60">
                  <th className="py-3.5 px-4 font-semibold">Roof System</th>
                  <th className="py-3.5 px-4 font-semibold">Expected Lifespan</th>
                  <th className="py-3.5 px-4 font-semibold">Weather Rating</th>
                  <th className="py-3.5 px-4 font-semibold">Typical Guide Rate</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {[
                  { id: 'welsh-penrhyn', label: 'Natural Slate (Welsh / Spanish)', life: '80–100+ yrs', rating: 'Grade A', rate: '£135–£195 / m²' },
                  { id: 'heritage-terracotta', label: 'Traditional Clay Plain Tiles', life: '65–75 yrs', rating: 'Frostproof A', rate: '£120–£158 / m²' },
                  { id: 'vmz-quartz-zinc', label: 'Standing Seam Zinc / Copper', life: '50–75 yrs', rating: 'Marine Grade A', rate: '£165–£265 / m²' },
                  { id: 'concrete-slate-grey', label: 'Interlocking Concrete Tiles', life: '50+ yrs', rating: 'Grade B+', rate: '£95–£125 / m²' },
                ].map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.04] transition-colors">
                    <td className="py-3.5 px-4 font-medium text-white">{row.label}</td>
                    <td className="py-3.5 px-4 font-mono-tabular text-white/70">{row.life}</td>
                    <td className="py-3.5 px-4 text-white/70">{row.rating}</td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[#fde68a]">{row.rate}</td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          const target = ROOF_FINISHES.find((f) => f.id === row.id);
                          if (target) {
                            handleSelectColor(target);
                            setMode('3d');
                          }
                        }}
                        className="text-xs font-bold text-[#f59e0b] hover:text-[#fde68a] transition-colors cursor-pointer"
                      >
                        View on 3D House
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
