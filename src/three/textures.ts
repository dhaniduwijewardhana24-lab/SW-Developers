import * as THREE from 'three';
import type { FinishPattern, RoofFinish } from '../data/roofData';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shiftRgb(rgb: [number, number, number], delta: number): string {
  const r = Math.max(0, Math.min(255, Math.round(rgb[0] + delta)));
  const g = Math.max(0, Math.min(255, Math.round(rgb[1] + delta)));
  const b = Math.max(0, Math.min(255, Math.round(rgb[2] + delta)));
  return `rgb(${r},${g},${b})`;
}

export interface MaterialTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, Math.min(anisotropy, 8));
  tex.needsUpdate = true;
  return tex;
}

export function createRoofTextureSet(
  finish: RoofFinish,
  anisotropy: number
): MaterialTextureSet {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const base = hexToRgb(finish.color);
  const alt = hexToRgb(finish.secondaryColor);
  const rand = seededRand(finish.name.length * 913 + base[0] * 17 + base[2]);

  const drawTileCourse = (
    pattern: FinishPattern,
    cols: number,
    rows: number
  ) => {
    const w = size / cols;
    const h = size / rows;

    ctx.fillStyle = shiftRgb(base, -26);
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(40,40,40)';
    bCtx.fillRect(0, 0, size, size);

    if (pattern === 'zinc') {
      const seamCols = 8;
      const panelW = size / seamCols;
      for (let i = 0; i < seamCols; i++) {
        const x = i * panelW;
        const grad = ctx.createLinearGradient(x, 0, x + panelW, 0);
        const jitter = (rand() - 0.5) * 14;
        grad.addColorStop(0, shiftRgb(base, jitter - 10));
        grad.addColorStop(0.15, shiftRgb(alt, jitter + 8));
        grad.addColorStop(0.5, shiftRgb(base, jitter + 2));
        grad.addColorStop(0.88, shiftRgb(alt, jitter - 6));
        grad.addColorStop(1, shiftRgb(base, jitter - 20));
        ctx.fillStyle = grad;
        ctx.fillRect(x, 0, panelW, size);

        // Standing seam batten shadow & highlight
        ctx.fillStyle = shiftRgb(base, -34);
        ctx.fillRect(x, 0, 5, size);
        ctx.fillStyle = shiftRgb(alt, 26);
        ctx.fillRect(x + 5, 0, 3, size);
        ctx.fillStyle = shiftRgb(base, -18);
        ctx.fillRect(x + 8, 0, 2, size);

        bCtx.fillStyle = 'rgb(110,110,110)';
        bCtx.fillRect(x, 0, panelW, size);
        bCtx.fillStyle = 'rgb(245,245,245)';
        bCtx.fillRect(x + 2, 0, 6, size);
        bCtx.fillStyle = 'rgb(50,50,50)';
        bCtx.fillRect(x, 0, 2, size);
      }

      // Subtle brushed metallic grain
      for (let g = 0; g < 600; g++) {
        const gx = rand() * size;
        const gy = rand() * size;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
        ctx.fillRect(gx, gy, 1, 20 + rand() * 50);
      }
      return;
    }

    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : w * 0.5;
      const y = r * h;
      for (let c = -1; c <= cols; c++) {
        const x = c * w + offset;
        const t = rand();
        const mixR = base[0] * (1 - t) + alt[0] * t;
        const mixG = base[1] * (1 - t) + alt[1] * t;
        const mixB = base[2] * (1 - t) + alt[2] * t;
        const variance = (rand() - 0.5) * (pattern === 'clay' ? 28 : 20);

        const grad = ctx.createLinearGradient(x, y, x, y + h);
        grad.addColorStop(0, shiftRgb([mixR, mixG, mixB], variance - 8));
        grad.addColorStop(0.75, shiftRgb([mixR, mixG, mixB], variance + 6));
        grad.addColorStop(1, shiftRgb([mixR, mixG, mixB], variance - 14));
        ctx.fillStyle = grad;
        ctx.fillRect(x + 1.5, y + 1, w - 3, h - 2.5);

        // Tile lap shadow line
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(x, y + h - 3, w, 3);
        // Thin vertical joint
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y, 2, h);

        // Subtle stone/clay surface texture flecks
        const grainCount = pattern === 'slate' ? 14 : 9;
        for (let i = 0; i < grainCount; i++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
          ctx.fillRect(
            x + 2 + rand() * (w - 6),
            y + 2 + rand() * (h - 6),
            pattern === 'slate' ? 10 + rand() * 14 : 4,
            1.5
          );
        }

        const bumpVal = Math.round(145 + (rand() - 0.5) * 45);
        bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
        bCtx.fillRect(x + 1.5, y + 1, w - 3, h - 3);
        bCtx.fillStyle = 'rgb(25,25,25)';
        bCtx.fillRect(x, y + h - 3, w, 3);
        bCtx.fillRect(x, y, 2, h);
      }
    }
  };

  if (finish.pattern === 'slate') {
    drawTileCourse('slate', 9, 14);
  } else if (finish.pattern === 'clay') {
    drawTileCourse('clay', 11, 16);
  } else if (finish.pattern === 'concrete') {
    drawTileCourse('concrete', 8, 12);
  } else {
    drawTileCourse('zinc', 8, 1);
  }

  return {
    map: configureTexture(colorCanvas, true, 3.2, 2.2, anisotropy),
    bumpMap: configureTexture(bumpCanvas, false, 3.2, 2.2, anisotropy),
  };
}

export function createWallTexture(
  material: 'brick' | 'stone' | 'render' | 'clapboard' | 'mixed_brick_stone',
  hex: string,
  anisotropy: number,
  repeatX = 3,
  repeatY = 2
): MaterialTextureSet {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const base = hexToRgb(hex);
  const rand = seededRand(base[0] * 31 + base[1] * 13 + material.length * 71);

  if (material === 'brick' || material === 'mixed_brick_stone') {
    ctx.fillStyle = '#CFC6B8'; // lime mortar
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(60,60,60)';
    bCtx.fillRect(0, 0, size, size);

    const rows = 20;
    const cols = 8;
    const bh = size / rows;
    const bw = size / cols;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : bw * 0.5;
      for (let c = -1; c <= cols; c++) {
        const x = c * bw + offset;
        const y = r * bh;
        const v = (rand() - 0.5) * 42;
        const warmShift = (rand() - 0.5) * 14;
        ctx.fillStyle = shiftRgb([base[0] + warmShift, base[1], base[2] - warmShift * 0.5], v);
        ctx.fillRect(x + 2.2, y + 2.2, bw - 4.4, bh - 4.4);
        bCtx.fillStyle = `rgb(${Math.round(180 + (rand() - 0.5) * 35)},180,180)`;
        bCtx.fillRect(x + 2.2, y + 2.2, bw - 4.4, bh - 4.4);
      }
    }
  } else if (material === 'stone') {
    ctx.fillStyle = '#C6B99F';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(70,70,70)';
    bCtx.fillRect(0, 0, size, size);

    const rows = 12;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rand() * 40;
      const y = r * rh;
      while (x < size) {
        const w = 52 + rand() * 76;
        const v = (rand() - 0.5) * 34;
        ctx.fillStyle = shiftRgb(base, v);
        ctx.fillRect(x + 2.5, y + 2.5, w - 5, rh - 5);
        for (let f = 0; f < 10; f++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
          ctx.fillRect(x + 4 + rand() * (w - 8), y + 4 + rand() * (rh - 8), 8, 2);
        }
        bCtx.fillStyle = `rgb(${Math.round(185 + (rand() - 0.5) * 40)},185,185)`;
        bCtx.fillRect(x + 2.5, y + 2.5, w - 5, rh - 5);
        x += w;
      }
    }
  } else if (material === 'clapboard') {
    const planks = 14;
    const ph = size / planks;
    for (let r = 0; r < planks; r++) {
      const y = r * ph;
      const grad = ctx.createLinearGradient(0, y, 0, y + ph);
      grad.addColorStop(0, shiftRgb(base, 8));
      grad.addColorStop(0.84, shiftRgb(base, -8));
      grad.addColorStop(1, shiftRgb(base, -32));
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, size, ph);

      const bGrad = bCtx.createLinearGradient(0, y, 0, y + ph);
      bGrad.addColorStop(0, 'rgb(110,110,110)');
      bGrad.addColorStop(0.92, 'rgb(225,225,225)');
      bGrad.addColorStop(1, 'rgb(40,40,40)');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(0, y, size, ph);
    }
  } else {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(130,130,130)';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 4000; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(gx, gy, 3, 3);
      bCtx.fillStyle = rand() > 0.5 ? 'rgb(155,155,155)' : 'rgb(110,110,110)';
      bCtx.fillRect(gx, gy, 2, 2);
    }
  }

  return {
    map: configureTexture(cCanvas, true, repeatX, repeatY, anisotropy),
    bumpMap: configureTexture(bCanvas, false, repeatX, repeatY, anisotropy),
  };
}

export function createGrassTexture(anisotropy: number, striped: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(404);

  if (striped) {
    const stripes = 8;
    const sw = size / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#526B3F' : '#4A6238';
      ctx.fillRect(i * sw, 0, sw, size);
    }
  } else {
    ctx.fillStyle = '#4F673D';
    ctx.fillRect(0, 0, size, size);
  }

  for (let i = 0; i < 9000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(130,156,95,0.12)' : 'rgba(35,52,26,0.14)';
    ctx.fillRect(x, y, 2, 4 + rand() * 4);
  }

  return configureTexture(canvas, true, 12, 12, anisotropy);
}

export function createGravelTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(909);

  ctx.fillStyle = '#B9AA92';
  ctx.fillRect(0, 0, size, size);

  const palette = ['#CBBFA8', '#A5957D', '#97876F', '#D2C7B4', '#867863'];
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 2.5);
  }

  return configureTexture(canvas, true, 8, 6, anisotropy);
}

export function createAsphaltTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(777);

  ctx.fillStyle = '#33363C';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6000; i++) {
    const shade = 38 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${shade},${shade},${shade + 4},0.45)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return configureTexture(canvas, true, 10, 10, anisotropy);
}
