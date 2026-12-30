import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '18mb' }));

// Allowed finish IDs kept in sync with src/data/roofData.ts
const FINISH_IDS = [
  'welsh-penrhyn',
  'spanish-galicia',
  'westmorland-green',
  'heritage-terracotta',
  'staffs-blue',
  'cotswold-buff',
  'vmz-quartz-zinc',
  'anthracite-zinc',
  'aged-copper',
  'concrete-slate-grey',
] as const;

const AnalyzeHouseSchema = z.object({
  images: z
    .array(
      z.object({
        angle: z.enum(['front', 'back', 'left', 'right']).optional(),
        mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
        data: z
          .string()
          .min(100)
          .max(4_500_000)
          .regex(/^[A-Za-z0-9+/=]+$/, 'Invalid image encoding'),
      })
    )
    .min(1)
    .max(4),
});

const InquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  postcode: z.string().trim().min(3).max(16),
  contact: z.string().trim().min(5).max(140),
  service: z.string().trim().min(2).max(120),
  finishName: z.string().trim().max(120).optional(),
  environmentName: z.string().trim().max(80).optional(),
  areaSqm: z.number().min(20).max(2000).optional(),
  estimateRange: z.string().trim().max(80).optional(),
  timescale: z.string().trim().max(80).optional(),
  source: z.enum(['quote', 'studio', 'calculator', 'modal', 'chat']).optional(),
});

interface SavedInquiry {
  reference: string;
  createdAt: string;
  name: string;
  postcode: string;
  service: string;
  finishName?: string;
  environmentName?: string;
  estimateRange?: string;
}

const recentInquiries: SavedInquiry[] = [];

const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const HOUSE_PROFILE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    roofStyle: {
      type: 'string',
      enum: ['gable', 'hip', 'mansard', 'cross_gable', 'flat_modern'],
      description: 'Primary roof silhouette visible in the house photo(s).',
    },
    pitchDegrees: {
      type: 'number',
      description: 'Approximate roof pitch in degrees between 18 and 52.',
    },
    stories: {
      type: 'integer',
      description: 'Number of residential stories between 1 and 3.',
    },
    wallMaterial: {
      type: 'string',
      enum: ['brick', 'stone', 'render', 'clapboard', 'mixed_brick_stone'],
      description: 'Dominant exterior facade cladding material.',
    },
    wallColorHex: {
      type: 'string',
      description: 'Main wall hex color e.g. #9B7456.',
    },
    accentStoneHex: {
      type: 'string',
      description: 'Secondary gable, stone, or trim masonry hex color e.g. #C7B28E.',
    },
    trimColorHex: {
      type: 'string',
      description: 'Window frames, fascia, and cornice hex color e.g. #EAE5DA.',
    },
    detectedRoofHex: {
      type: 'string',
      description: 'Current roof color visible in the photo e.g. #3C424B.',
    },
    suggestedFinishId: {
      type: 'string',
      enum: [...FINISH_IDS],
      description: 'Closest or most complementary architectural roofing finish ID.',
    },
    hasDormers: { type: 'boolean' },
    dormerCount: { type: 'integer', description: 'Between 0 and 4.' },
    hasCenterGable: { type: 'boolean' },
    hasGarageWing: { type: 'boolean' },
    chimneyCount: { type: 'integer', description: 'Between 0 and 2.' },
    windowColumns: { type: 'integer', description: 'Front facade window bays between 2 and 5.' },
    hasPorchCanopy: { type: 'boolean' },
    estimatedAreaSqm: {
      type: 'integer',
      description: 'Estimated total roof surface area in square metres between 60 and 380.',
    },
    architecturalNotes: {
      type: 'string',
      description: 'Concise 1-2 sentence British surveyor summary of roof geometry, detailing, and recommended upgrade.',
    },
  },
  required: [
    'roofStyle',
    'pitchDegrees',
    'stories',
    'wallMaterial',
    'wallColorHex',
    'accentStoneHex',
    'trimColorHex',
    'detectedRoofHex',
    'suggestedFinishId',
    'hasDormers',
    'dormerCount',
    'hasCenterGable',
    'hasGarageWing',
    'chimneyCount',
    'windowColumns',
    'hasPorchCanopy',
    'estimatedAreaSqm',
    'architecturalNotes',
  ],
};

function sanitizeHex(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

function clamp(num: unknown, min: number, max: number, fallback: number): number {
  const n = typeof num === 'number' && Number.isFinite(num) ? num : fallback;
  return Math.max(min, Math.min(max, n));
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'sw-developers-roofing' });
});

app.post('/api/analyze-house', async (req: Request, res: Response) => {
  const parsed = AnalyzeHouseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please upload between 1 and 4 clear JPG, PNG, or WebP house photos under 3MB each.',
    });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Photo analysis service is not configured yet. Please ensure GEMINI_API_KEY is set in Settings > Secrets.',
    });
    return;
  }

  try {
    const contentBlocks: Array<
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    > = [];
    for (const img of parsed.data.images) {
      if (img.angle) {
        contentBlocks.push({
          type: 'text',
          text: `Photo angle: ${img.angle.toUpperCase()} elevation of the house.`,
        });
      }
      contentBlocks.push({
        type: 'image',
        mime_type: img.mimeType,
        data: img.data,
      });
    }

    contentBlocks.push({
      type: 'text',
      text: [
        'Inspect the uploaded photograph(s) taken from around this residential house as a senior chartered roofing surveyor.',
        'Return accurate architectural measurements and material tones from all visible sides so our 3D model updates to match this property silhouette, roof pitch, wall cladding, windows, dormers, chimneys, porch, and garage wing.',
        'Pick the closest matching finish ID from the provided enum and keep architecturalNotes grounded in observable details in plain British English.',
      ].join(' '),
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: contentBlocks,
      system_instruction:
        'You are a chartered UK architectural roofing surveyor producing structured geometric profiles for a 3D property visualiser. Never invent non-visible features; infer reasonable residential proportions when only one angle is visible.',
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: HOUSE_PROFILE_JSON_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({
        error: 'Could not read architectural details from the uploaded photo. Try a clearer front-elevation image.',
      });
      return;
    }

    const raw = JSON.parse(rawText) as Record<string, unknown>;
    const allowedStyles = ['gable', 'hip', 'mansard', 'cross_gable', 'flat_modern'] as const;
    const allowedWalls = ['brick', 'stone', 'render', 'clapboard', 'mixed_brick_stone'] as const;

    const roofStyle = allowedStyles.includes(raw.roofStyle as (typeof allowedStyles)[number])
      ? (raw.roofStyle as (typeof allowedStyles)[number])
      : 'gable';
    const wallMaterial = allowedWalls.includes(raw.wallMaterial as (typeof allowedWalls)[number])
      ? (raw.wallMaterial as (typeof allowedWalls)[number])
      : 'mixed_brick_stone';
    const suggestedFinishId = FINISH_IDS.includes(raw.suggestedFinishId as (typeof FINISH_IDS)[number])
      ? (raw.suggestedFinishId as (typeof FINISH_IDS)[number])
      : 'welsh-penrhyn';

    const profile = {
      roofStyle,
      pitchDegrees: clamp(raw.pitchDegrees, 18, 52, 38),
      stories: Math.round(clamp(raw.stories, 1, 3, 2)),
      wallMaterial,
      wallColorHex: sanitizeHex(raw.wallColorHex, '#9A6C4C'),
      accentStoneHex: sanitizeHex(raw.accentStoneHex, '#C9B18A'),
      trimColorHex: sanitizeHex(raw.trimColorHex, '#EAE4D8'),
      detectedRoofHex: sanitizeHex(raw.detectedRoofHex, '#3A4049'),
      suggestedFinishId,
      hasDormers: Boolean(raw.hasDormers),
      dormerCount: Math.round(clamp(raw.dormerCount, 0, 4, 2)),
      hasCenterGable: Boolean(raw.hasCenterGable),
      hasGarageWing: Boolean(raw.hasGarageWing),
      chimneyCount: Math.round(clamp(raw.chimneyCount, 0, 2, 2)),
      windowColumns: Math.round(clamp(raw.windowColumns, 2, 5, 3)),
      hasPorchCanopy: Boolean(raw.hasPorchCanopy),
      estimatedAreaSqm: Math.round(clamp(raw.estimatedAreaSqm, 60, 380, 135)),
      architecturalNotes:
        typeof raw.architecturalNotes === 'string' && raw.architecturalNotes.trim().length > 0
          ? raw.architecturalNotes.trim().slice(0, 360)
          : 'Pitched residential profile calibrated from the uploaded elevation.',
    };

    res.json({ profile });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected analysis error';
    console.error('House analysis failed:', message);
    if (/PERMISSION_DENIED|API_KEY_INVALID/i.test(message)) {
      res.status(401).json({
        error: 'Survey image API credentials could not be verified. Please check Settings > Secrets.',
      });
      return;
    }
    if (/RESOURCE_EXHAUSTED|429/i.test(message)) {
      res.status(429).json({
        error: 'Photo analysis quota is temporarily reached. Please try again shortly.',
      });
      return;
    }
    res.status(502).json({
      error: 'Unable to analyse the uploaded photograph right now. Please try a clearer image or retry shortly.',
    });
  }
});

app.post('/api/inquiries', (req: Request, res: Response) => {
  const parsed = InquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please complete your name, a valid UK postcode, and a phone number or email address.',
    });
    return;
  }

  const refCode = `SW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const entry: SavedInquiry = {
    reference: refCode,
    createdAt: new Date().toISOString(),
    name: parsed.data.name,
    postcode: parsed.data.postcode.toUpperCase(),
    service: parsed.data.service,
    finishName: parsed.data.finishName,
    environmentName: parsed.data.environmentName,
    estimateRange: parsed.data.estimateRange,
  };

  recentInquiries.unshift(entry);
  if (recentInquiries.length > 200) {
    recentInquiries.pop();
  }

  res.status(201).json({
    reference: entry.reference,
    createdAt: entry.createdAt,
    message: 'Your survey request has been logged with our Weybridge survey desk.',
  });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    const indexPath = path.resolve(distPath, 'index.html');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SW Developers server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
