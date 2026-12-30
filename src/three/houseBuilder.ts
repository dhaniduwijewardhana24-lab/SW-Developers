import * as THREE from 'three';
import type { HouseProfile, RoofFinish } from '../data/roofData';
import { createRoofTextureSet, createWallTexture } from './textures';

export interface AnimatedMiniPerson {
  mesh: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  topMat?: THREE.MeshStandardMaterial;
  bottomMat?: THREE.MeshStandardMaterial;
  baseX: number;
  baseZ: number;
  phase: number;
}

export interface HouseCouple {
  girl: AnimatedMiniPerson;
  boy: AnimatedMiniPerson;
  phase: 'approach' | 'open_in' | 'enter' | 'inside' | 'open_out' | 'exit' | 'pause';
  timer: number;
  progress: number;
  outfitIndex: number;
}

export interface BuiltHouse {
  group: THREE.Group;
  roofMaterials: THREE.MeshStandardMaterial[];
  ridgeMaterial: THREE.MeshStandardMaterial;
  windowMaterials: THREE.MeshStandardMaterial[];
  sconceMaterials: THREE.MeshStandardMaterial[];
  interiorGlowMats: THREE.MeshStandardMaterial[];
  indoorPeople: AnimatedMiniPerson[];
  doorPivot: THREE.Group | null;
  couple: HouseCouple | null;
  dispose: () => void;
}

function createGablePrism(
  width: number,
  height: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildWindowUnit(
  width: number,
  height: number,
  frameMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshStandardMaterial,
  sillMat: THREE.MeshStandardMaterial,
  options?: {
    shutters?: boolean;
    flowerBox?: boolean;
    cols?: number;
    rows?: number;
    surround?: boolean;
  }
): THREE.Group {
  const g = new THREE.Group();
  const cols = options?.cols ?? 2;
  const rows = options?.rows ?? 3;

  // Glass backing
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.1, height - 0.1, 0.06),
    glassMat
  );
  glass.position.z = 0.02;
  g.add(glass);

  // Outer black frame
  const ft = 0.085;
  const fd = 0.14;
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, ft, fd), frameMat);
  top.position.set(0, height / 2 - ft / 2, 0.045);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(width, ft, fd), frameMat);
  bot.position.set(0, -height / 2 + ft / 2, 0.045);
  const left = new THREE.Mesh(new THREE.BoxGeometry(ft, height, fd), frameMat);
  left.position.set(-width / 2 + ft / 2, 0, 0.045);
  const right = new THREE.Mesh(new THREE.BoxGeometry(ft, height, fd), frameMat);
  right.position.set(width / 2 - ft / 2, 0, 0.045);
  g.add(top, bot, left, right);

  // Grid mullions
  for (let c = 1; c < cols; c++) {
    const x = -width / 2 + (width / cols) * c;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.042, height - ft * 2, 0.1), frameMat);
    bar.position.set(x, 0, 0.048);
    g.add(bar);
  }
  for (let r = 1; r < rows; r++) {
    const y = -height / 2 + (height / rows) * r;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width - ft * 2, 0.036, 0.095), frameMat);
    bar.position.set(0, y, 0.048);
    g.add(bar);
  }

  // Sill & optional crisp stone surround
  const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.1, 0.2), sillMat);
  sill.position.set(0, -height / 2 - 0.05, 0.075);
  sill.castShadow = true;
  g.add(sill);

  if (options?.surround) {
    const sTop = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.12, 0.12), sillMat);
    sTop.position.set(0, height / 2 + 0.06, 0.03);
    g.add(sTop);
  }

  // Louvered dark shutters
  if (options?.shutters) {
    const sw = width * 0.42;
    for (const side of [-1, 1]) {
      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(sw, height + 0.04, 0.07),
        frameMat
      );
      shutter.position.set(side * (width / 2 + sw / 2 + 0.045), 0, 0.045);
      shutter.castShadow = true;
      g.add(shutter);
    }
  }

  // Window flower box with subtle red/green botanicals
  if (options?.flowerBox) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.28, 0.34), frameMat);
    box.position.set(0, -height / 2 - 0.2, 0.18);
    box.castShadow = true;
    g.add(box);

    const leafMat = new THREE.MeshStandardMaterial({ color: '#3C5B33', roughness: 0.9 });
    const bloomMat = new THREE.MeshStandardMaterial({ color: '#B6493E', roughness: 0.85 });
    for (let i = -2; i <= 2; i++) {
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), leafMat);
      leaf.position.set(i * 0.19, -height / 2 - 0.04, 0.2);
      g.add(leaf);
      if (i % 2 === 0 || i === 1) {
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 7), bloomMat);
        bloom.position.set(i * 0.18 + 0.04, -height / 2 + 0.06, 0.24);
        g.add(bloom);
      }
    }
  }

  return g;
}

function buildDormer(
  width: number,
  height: number,
  depth: number,
  sidingMat: THREE.MeshStandardMaterial,
  roofMat: THREE.MeshStandardMaterial,
  ridgeMat: THREE.MeshStandardMaterial,
  frameMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshStandardMaterial,
  whiteTrimMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), sidingMat);
  body.position.set(0, height / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Corner white trim boards
  for (const side of [-1, 1]) {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.12, height, 0.12), whiteTrimMat);
    corner.position.set(side * (width / 2 - 0.03), height / 2, depth / 2 - 0.03);
    g.add(corner);
  }

  const dRoofH = width * 0.46;
  const gable = new THREE.Mesh(createGablePrism(width, dRoofH, 0.18), sidingMat);
  gable.position.set(0, height, depth / 2 - 0.09);
  g.add(gable);

  const halfW = width / 2 + 0.2;
  const slopeLen = Math.hypot(halfW, dRoofH);
  const angle = Math.atan2(dRoofH, halfW);

  const leftRoof = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.12, depth + 0.44), roofMat);
  leftRoof.position.set(-halfW / 2, height + dRoofH / 2 + 0.03, 0.08);
  leftRoof.rotation.z = angle;
  leftRoof.castShadow = true;
  leftRoof.receiveShadow = true;

  const rightRoof = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.12, depth + 0.44), roofMat);
  rightRoof.position.set(halfW / 2, height + dRoofH / 2 + 0.03, 0.08);
  rightRoof.rotation.z = -angle;
  rightRoof.castShadow = true;
  rightRoof.receiveShadow = true;

  // Black gable fascia boards framing dormer face
  for (const side of [-1, 1]) {
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.05, 0.18, 0.14), frameMat);
    fascia.position.set(side * (halfW / 2), height + dRoofH / 2 + 0.02, depth / 2 + 0.24);
    fascia.rotation.z = -side * angle;
    g.add(fascia);
  }

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, depth + 0.46), ridgeMat);
  ridge.position.set(0, height + dRoofH + 0.06, 0.08);

  g.add(leftRoof, rightRoof, ridge);

  const win = buildWindowUnit(width * 0.52, height * 0.68, frameMat, glassMat, whiteTrimMat, {
    cols: 2,
    rows: 2,
    surround: true,
  });
  win.position.set(0, height * 0.48, depth / 2 + 0.01);
  g.add(win);

  return g;
}

function buildCoachLantern(
  frameMat: THREE.MeshStandardMaterial,
  glowMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), frameMat);
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.12), glowMat);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 4), frameMat);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 0.23;
  g.add(body, core, cap);
  return g;
}

function createFurnishedWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Cozy warm interior backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#594A3B');
    grad.addColorStop(0.68, '#856B50');
    grad.addColorStop(1, '#3D2E22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Side draped curtains
    ctx.fillStyle = '#312E2D';
    ctx.fillRect(0, 0, 34, 256);
    ctx.fillRect(222, 0, 34, 256);

    // Framed painting on back wall
    ctx.fillStyle = '#C9B79C';
    ctx.fillRect(88, 54, 80, 56);
    ctx.fillStyle = '#6D5D4E';
    ctx.fillRect(96, 62, 64, 40);

    // Glowing table lamp halo
    const lamp = ctx.createRadialGradient(178, 128, 6, 178, 128, 66);
    lamp.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
    lamp.addColorStop(1, 'rgba(255, 190, 95, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(100, 50, 156, 156);
    ctx.fillStyle = '#FFF0CC';
    ctx.fillRect(164, 114, 28, 24);
    ctx.fillStyle = '#2B221B';
    ctx.fillRect(175, 138, 6, 36);

    // Sofa silhouette & warm wood table
    ctx.fillStyle = '#4A433D';
    ctx.fillRect(46, 166, 118, 42);
    ctx.fillRect(46, 152, 22, 56);
    ctx.fillStyle = '#2C221B';
    ctx.fillRect(146, 174, 62, 56);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMiniPerson(
  topColor: string,
  bottomColor: string,
  skinColor = '#EAC0A2',
  scale = 1,
  options?: { isGirl?: boolean; hairColor?: string }
): AnimatedMiniPerson {
  const g = new THREE.Group();
  const isGirl = options?.isGirl ?? false;
  const topMat = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.78 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.84 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.76 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: options?.hairColor ?? (isGirl ? '#3A2318' : '#261F1B'),
    roughness: 0.88,
  });

  const leftLeg = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.62, 0.14),
    isGirl ? skinMat : bottomMat
  );
  leftLeg.position.set(-0.09, 0.31, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.62, 0.14),
    isGirl ? skinMat : bottomMat
  );
  rightLeg.position.set(0.09, 0.31, 0);
  rightLeg.castShadow = true;

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(isGirl ? 0.36 : 0.42, 0.56, 0.23),
    topMat
  );
  torso.position.y = 0.92;
  torso.castShadow = true;

  if (isGirl) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 0.38, 10), bottomMat);
    skirt.position.y = 0.62;
    skirt.castShadow = true;
    g.add(skirt);
  }

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), topMat);
  leftArm.position.set(-0.26, 0.92, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), topMat);
  rightArm.position.set(0.26, 0.92, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), skinMat);
  head.position.y = 1.41;
  head.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.y = 1.43;

  if (isGirl) {
    for (const sx of [-0.18, 0.18]) {
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), hairMat);
      tail.position.set(sx, 1.38, -0.05);
      tail.scale.set(0.85, 1.35, 0.85);
      g.add(tail);
    }
  }

  g.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, hair);
  g.scale.setScalar(scale);

  return {
    mesh: g,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    topMat,
    bottomMat,
    baseX: 0,
    baseZ: 0,
    phase: 0,
  };
}

export function buildArchitecturalHouse(
  profile: HouseProfile,
  finish: RoofFinish,
  anisotropy: number
): BuiltHouse {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const wallTexType =
    profile.wallMaterial === 'mixed_brick_stone' ? 'render' : profile.wallMaterial;
  const stuccoTex = createWallTexture(wallTexType, profile.wallColorHex, anisotropy, 2.5, 2);
  const clapboardTex = createWallTexture('clapboard', profile.wallColorHex, anisotropy, 3, 2.4);
  const ledgestoneTex = createWallTexture('stone', profile.accentStoneHex, anisotropy, 3.2, 1.8);
  const roofTex = createRoofTextureSet(finish, anisotropy);

  disposables.push(
    stuccoTex.map,
    stuccoTex.bumpMap,
    clapboardTex.map,
    clapboardTex.bumpMap,
    ledgestoneTex.map,
    ledgestoneTex.bumpMap,
    roofTex.map,
    roofTex.bumpMap
  );

  const stuccoMat = new THREE.MeshStandardMaterial({
    map: stuccoTex.map,
    bumpMap: stuccoTex.bumpMap,
    bumpScale: 0.028,
    roughness: 0.88,
    metalness: 0.01,
  });

  const clapboardMat = new THREE.MeshStandardMaterial({
    map: clapboardTex.map,
    bumpMap: clapboardTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.02,
  });

  const ledgestoneMat = new THREE.MeshStandardMaterial({
    map: ledgestoneTex.map,
    bumpMap: ledgestoneTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.9,
    metalness: 0.02,
  });

  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: '#F2F0EA',
    roughness: 0.52,
    metalness: 0.04,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: profile.trimColorHex,
    roughness: 0.42,
    metalness: 0.14,
  });

  const doorWoodMat = new THREE.MeshStandardMaterial({
    color: '#7B4E2D',
    roughness: 0.48,
    metalness: 0.05,
  });

  const garageDoorMat = new THREE.MeshStandardMaterial({
    color: '#262A30',
    roughness: 0.44,
    metalness: 0.18,
  });

  const leadMat = new THREE.MeshStandardMaterial({
    color: '#464C55',
    roughness: 0.36,
    metalness: 0.72,
  });

  const interiorTex = createFurnishedWindowTexture();
  disposables.push(interiorTex);

  const glassMat = new THREE.MeshStandardMaterial({
    map: interiorTex,
    color: '#DDE5EE',
    roughness: 0.12,
    metalness: 0.45,
    emissiveMap: interiorTex,
    emissive: new THREE.Color('#FFD99E'),
    emissiveIntensity: 0.28,
  });

  // Clear architectural glazing for the tall double-height 3D furnished room window
  const clearRoomGlassMat = new THREE.MeshStandardMaterial({
    color: '#DCE7F0',
    roughness: 0.06,
    metalness: 0.35,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  const interiorWallGlowMat = new THREE.MeshStandardMaterial({
    color: '#EDE3D2',
    roughness: 0.9,
    emissive: new THREE.Color('#FFCD85'),
    emissiveIntensity: 0.45,
  });

  const interiorLampMat = new THREE.MeshStandardMaterial({
    color: '#FFF4D4',
    emissive: new THREE.Color('#FFCE73'),
    emissiveIntensity: 1.25,
  });

  const sconceMat = new THREE.MeshStandardMaterial({
    color: '#FFE5B4',
    roughness: 0.25,
    metalness: 0.1,
    emissive: new THREE.Color('#FFBE6B'),
    emissiveIntensity: 0.2,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex.map,
    bumpMap: roofTex.bumpMap,
    bumpScale: finish.pattern === 'zinc' ? 0.085 : 0.065,
    roughness: finish.roughness,
    metalness: finish.metalness,
  });

  const ridgeMat = new THREE.MeshStandardMaterial({
    color: finish.ridgeColor,
    roughness: Math.min(1, finish.roughness + 0.08),
    metalness: finish.metalness,
  });

  disposables.push(
    stuccoMat,
    clapboardMat,
    ledgestoneMat,
    whiteTrimMat,
    darkTrimMat,
    doorWoodMat,
    garageDoorMat,
    leadMat,
    glassMat,
    clearRoomGlassMat,
    interiorWallGlowMat,
    interiorLampMat,
    sconceMat,
    roofMat,
    ridgeMat
  );

  let doorPivot: THREE.Group | null = null;
  const indoorPeople: AnimatedMiniPerson[] = [];
  let couple: HouseCouple | null = null;

  // --- CUSTOM PHOTO-MAPPED 3D HOUSE (when user uploads around-the-house photos!) ---
  const customPhotos = profile.customPhotos;
  const hasCustomPhotos =
    customPhotos &&
    Boolean(customPhotos.front || customPhotos.back || customPhotos.left || customPhotos.right);

  if (hasCustomPhotos && customPhotos) {
    const loader = new THREE.TextureLoader();
    const makePhotoMat = (url?: string): THREE.MeshStandardMaterial => {
      if (!url) return stuccoMat;
      const tex = loader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = anisotropy;
      disposables.push(tex);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.78,
        metalness: 0.02,
      });
      disposables.push(mat);
      return mat;
    };

    const frontMat = makePhotoMat(customPhotos.front || customPhotos.back || customPhotos.left || customPhotos.right);
    const backMat = makePhotoMat(customPhotos.back || customPhotos.front);
    const leftMat = makePhotoMat(customPhotos.left || customPhotos.front);
    const rightMat = makePhotoMat(customPhotos.right || customPhotos.front);

    const cw = 11.4;
    const cd = 9.0;
    const cWallH = Math.max(4.4, Math.min(8.2, profile.stories * 2.85));
    const cPitch = THREE.MathUtils.degToRad(Math.max(20, Math.min(48, profile.pitchDegrees)));
    const cRoofH = profile.roofStyle === 'flat_modern' ? 0.45 : (cd / 2 + 0.55) * Math.tan(cPitch);

    // Subtle foundation plinth framing the user's uploaded home
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(cw + 0.28, 0.36, cd + 0.28),
      ledgestoneMat
    );
    plinth.position.set(0, 0.18, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    // 4-sided photo-mapped house volume: [+X right, -X left, +Y top, -Y bottom, +Z front, -Z back]
    const photoWalls = new THREE.Mesh(
      new THREE.BoxGeometry(cw, cWallH, cd),
      [rightMat, leftMat, darkTrimMat, darkTrimMat, frontMat, backMat]
    );
    photoWalls.position.set(0, 0.36 + cWallH / 2, 0);
    photoWalls.castShadow = true;
    photoWalls.receiveShadow = true;
    group.add(photoWalls);

    // Crisp corner trim posts tying the 4 real photos together seamlessly
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, cWallH + 0.04, 0.16), whiteTrimMat);
        post.position.set(sx * (cw / 2), 0.36 + cWallH / 2, sz * (cd / 2));
        group.add(post);
      }
    }

    const rBaseY = 0.36 + cWallH;
    if (profile.roofStyle === 'flat_modern') {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.6, 0.55, cd + 0.6), stuccoMat);
      parapet.position.set(0, rBaseY + 0.25, 0);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.3, 0.18, cd + 0.3), roofMat);
      cap.position.set(0, rBaseY + 0.5, 0);
      const coping = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.72, 0.12, cd + 0.72), ridgeMat);
      coping.position.set(0, rBaseY + 0.62, 0);
      group.add(parapet, cap, coping);
    } else {
      const hw = cw / 2 + 0.65;
      const hd = cd / 2 + 0.65;
      const ridgeHalf = profile.roofStyle === 'gable' ? hw : hw * 0.55;

      const verts = new Float32Array([
        -hw, 0, hd,   hw, 0, hd,   ridgeHalf, cRoofH, 0,
        -hw, 0, hd,   ridgeHalf, cRoofH, 0,   -ridgeHalf, cRoofH, 0,
        hw, 0, -hd,   -hw, 0, -hd,   -ridgeHalf, cRoofH, 0,
        hw, 0, -hd,   -ridgeHalf, cRoofH, 0,   ridgeHalf, cRoofH, 0,
        -hw, 0, -hd,  -hw, 0, hd,   -ridgeHalf, cRoofH, 0,
        hw, 0, hd,    hw, 0, -hd,   ridgeHalf, cRoofH, 0,
      ]);
      const uvs = new Float32Array([
        0, 0, 1, 0, 0.78, 1,
        0, 0, 0.78, 1, 0.22, 1,
        0, 0, 1, 0, 0.78, 1,
        0, 0, 0.78, 1, 0.22, 1,
        0, 0, 1, 0, 0.5, 1,
        0, 0, 1, 0, 0.5, 1,
      ]);
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      rGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      rGeo.computeVertexNormals();
      disposables.push(rGeo);

      const customRoof = new THREE.Mesh(rGeo, roofMat);
      customRoof.position.set(0, rBaseY, 0);
      customRoof.castShadow = true;
      customRoof.receiveShadow = true;
      group.add(customRoof);

      const ridgeBar = new THREE.Mesh(
        new THREE.BoxGeometry(ridgeHalf * 2 + 0.2, 0.22, 0.26),
        ridgeMat
      );
      ridgeBar.position.set(0, rBaseY + cRoofH + 0.04, 0);
      group.add(ridgeBar);

      if (profile.roofStyle === 'hip' || profile.roofStyle === 'cross_gable' || profile.roofStyle === 'mansard') {
        const corners: Array<[number, number, number]> = [
          [-hw, hd, -ridgeHalf],
          [hw, hd, ridgeHalf],
          [-hw, -hd, -ridgeHalf],
          [hw, -hd, ridgeHalf],
        ];
        for (const [cx, cz, rx] of corners) {
          const start = new THREE.Vector3(cx, rBaseY, cz);
          const end = new THREE.Vector3(rx, rBaseY + cRoofH + 0.04, 0);
          const dir = new THREE.Vector3().subVectors(end, start);
          const hipCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, dir.length()), ridgeMat);
          hipCap.position.copy(start).add(end).multiplyScalar(0.5);
          hipCap.lookAt(end);
          group.add(hipCap);
        }
      }

      // Eave gutters front & back
      for (const gz of [-hd + 0.06, hd - 0.06]) {
        const gutter = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.16, 0.2), darkTrimMat);
        gutter.position.set(0, rBaseY - 0.06, gz);
        group.add(gutter);
      }
    }

    if (profile.chimneyCount >= 1) {
      const chimH = cRoofH + 1.6;
      const chim = new THREE.Mesh(new THREE.BoxGeometry(1.05, chimH, 1.05), ledgestoneMat);
      chim.position.set(-cw * 0.3, rBaseY + chimH / 2 - 0.4, -cd * 0.15);
      chim.castShadow = true;
      group.add(chim);
    }

    return {
      group,
      roofMaterials: [roofMat],
      ridgeMaterial: ridgeMat,
      windowMaterials: [glassMat],
      sconceMaterials: [sconceMat],
      interiorGlowMats: [interiorWallGlowMat, interiorLampMat],
      indoorPeople: [],
      doorPivot: null,
      couple: null,
      dispose: () => {
        for (const item of disposables) {
          item.dispose();
        }
        group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
          }
        });
      },
    };
  }

  // Dimensions calibrated directly to the user's transitional residence photo:
  // Total footprint ~18.6m wide, centered near x=0 so garage sits right and tall gable sits left.
  const pitchRad = THREE.MathUtils.degToRad(Math.max(22, Math.min(50, profile.pitchDegrees)));
  const storyH = 2.95;
  const wallH = profile.stories * storyH;
  const centerW = 8.4;
  const centerD = 8.2;
  const centerX = -0.3;

  // --- 1. CENTRAL MAIN TWO-STOREY VOLUME (CLAPBOARD + LEDGESTONE BASE) ---
  const mainPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(centerW + 0.12, 0.72, centerD + 0.12),
    ledgestoneMat
  );
  mainPlinth.position.set(centerX, 0.36, 0);
  mainPlinth.castShadow = true;
  mainPlinth.receiveShadow = true;
  group.add(mainPlinth);

  const mainBody = new THREE.Mesh(
    new THREE.BoxGeometry(centerW, wallH - 0.5, centerD),
    clapboardMat
  );
  mainBody.position.set(centerX, 0.72 + (wallH - 0.5) / 2, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // Grey ledgestone veneer wrapping the lower entry bay & left accent column
  const entryStone = new THREE.Mesh(
    new THREE.BoxGeometry(centerW * 0.58, storyH + 0.15, 0.18),
    ledgestoneMat
  );
  entryStone.position.set(centerX - 1.55, (storyH + 0.15) / 2, centerD / 2 + 0.03);
  entryStone.receiveShadow = true;
  group.add(entryStone);

  const upperStoneTower = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, wallH * 0.92, 0.2),
    ledgestoneMat
  );
  upperStoneTower.position.set(centerX - 2.9, wallH * 0.46, centerD / 2 + 0.03);
  group.add(upperStoneTower);

  // --- Main Roof ---
  const roofBaseY = 0.22 + wallH;
  const mainRoofH =
    profile.roofStyle === 'flat_modern'
      ? 0.48
      : (centerD / 2 + 0.45) * Math.tan(pitchRad);

  if (profile.roofStyle === 'flat_modern') {
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(centerW + 0.4, 0.6, centerD + 0.4),
      stuccoMat
    );
    parapet.position.set(centerX, roofBaseY + 0.3, 0);
    parapet.castShadow = true;
    const flatCap = new THREE.Mesh(
      new THREE.BoxGeometry(centerW + 0.1, 0.18, centerD + 0.1),
      roofMat
    );
    flatCap.position.set(centerX, roofBaseY + 0.55, 0);
    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(centerW + 0.55, 0.12, centerD + 0.55),
      ridgeMat
    );
    coping.position.set(centerX, roofBaseY + 0.66, 0);
    group.add(parapet, flatCap, coping);
  } else {
    // Hip / cross-gable steep main roof matching the reference photo's crisp silhouette
    const hw = centerW / 2 + 0.65;
    const hd = centerD / 2 + 0.55;
    const ridgeHalf = profile.roofStyle === 'gable' ? hw : hw * 0.58;

    const verts = new Float32Array([
      -hw, 0, hd,   hw, 0, hd,   ridgeHalf, mainRoofH, 0,
      -hw, 0, hd,   ridgeHalf, mainRoofH, 0,   -ridgeHalf, mainRoofH, 0,
      hw, 0, -hd,   -hw, 0, -hd,   -ridgeHalf, mainRoofH, 0,
      hw, 0, -hd,   -ridgeHalf, mainRoofH, 0,   ridgeHalf, mainRoofH, 0,
      -hw, 0, -hd,  -hw, 0, hd,   -ridgeHalf, mainRoofH, 0,
      hw, 0, hd,    hw, 0, -hd,   ridgeHalf, mainRoofH, 0,
    ]);
    const uvs = new Float32Array([
      0, 0, 1, 0, 0.78, 1,
      0, 0, 0.78, 1, 0.22, 1,
      0, 0, 1, 0, 0.78, 1,
      0, 0, 0.78, 1, 0.22, 1,
      0, 0, 1, 0, 0.5, 1,
      0, 0, 1, 0, 0.5, 1,
    ]);
    const mainRoofGeo = new THREE.BufferGeometry();
    mainRoofGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    mainRoofGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    mainRoofGeo.computeVertexNormals();
    disposables.push(mainRoofGeo);

    const mainRoof = new THREE.Mesh(mainRoofGeo, roofMat);
    mainRoof.position.set(centerX, roofBaseY, 0);
    mainRoof.castShadow = true;
    mainRoof.receiveShadow = true;
    group.add(mainRoof);

    const ridgeBar = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeHalf * 2 + 0.16, 0.2, 0.24),
      ridgeMat
    );
    ridgeBar.position.set(centerX, roofBaseY + mainRoofH + 0.03, 0);
    group.add(ridgeBar);

    // Crisp hip ridge caps
    const corners: Array<[number, number, number]> = [
      [-hw, hd, -ridgeHalf],
      [hw, hd, ridgeHalf],
      [-hw, -hd, -ridgeHalf],
      [hw, -hd, ridgeHalf],
    ];
    for (const [cx, cz, rx] of corners) {
      const start = new THREE.Vector3(centerX + cx, roofBaseY, cz);
      const end = new THREE.Vector3(centerX + rx, roofBaseY + mainRoofH + 0.03, 0);
      const dir = new THREE.Vector3().subVectors(end, start);
      const hipCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.13, dir.length()),
        ridgeMat
      );
      hipCap.position.copy(start).add(end).multiplyScalar(0.5);
      hipCap.lookAt(end);
      group.add(hipCap);
    }

    // Black gutters & downpipe
    const frontGutter = new THREE.Mesh(
      new THREE.BoxGeometry(centerW + 1.1, 0.16, 0.2),
      darkTrimMat
    );
    frontGutter.position.set(centerX, roofBaseY - 0.08, centerD / 2 + 0.45);
    const backGutter = frontGutter.clone();
    backGutter.position.z = -(centerD / 2 + 0.45);
    group.add(frontGutter, backGutter);
  }

  // Rear windows for complete 360 walkaround realism
  for (const rx of [-2.4, 0, 2.4]) {
    const rw1 = buildWindowUnit(1.35, 1.45, darkTrimMat, glassMat, whiteTrimMat, { cols: 2, rows: 2, surround: true });
    rw1.rotation.y = Math.PI;
    rw1.position.set(centerX + rx, 1.85, -centerD / 2 - 0.01);
    group.add(rw1);
    if (profile.stories >= 2) {
      const rw2 = buildWindowUnit(1.25, 1.35, darkTrimMat, glassMat, whiteTrimMat, { cols: 2, rows: 2, surround: true });
      rw2.rotation.y = Math.PI;
      rw2.position.set(centerX + rx, 1.85 + storyH, -centerD / 2 - 0.01);
      group.add(rw2);
    }
  }

  // Central front 2nd floor shuttered windows
  if (profile.stories >= 2) {
    const wLeft = buildWindowUnit(1.22, 1.32, darkTrimMat, glassMat, whiteTrimMat, {
      shutters: true,
      cols: 2,
      rows: 2,
      surround: true,
    });
    wLeft.position.set(centerX - 0.45, storyH + 1.42, centerD / 2 + 0.02);

    const wRight = buildWindowUnit(1.22, 1.32, darkTrimMat, glassMat, whiteTrimMat, {
      shutters: true,
      cols: 2,
      rows: 2,
      surround: true,
    });
    wRight.position.set(centerX + 2.45, storyH + 1.42, centerD / 2 + 0.02);

    // Small square stair window on grey ledgestone
    const wStair = buildWindowUnit(1.02, 0.92, darkTrimMat, glassMat, darkTrimMat, {
      cols: 2,
      rows: 2,
    });
    wStair.position.set(centerX - 2.95, storyH + 1.3, centerD / 2 + 0.11);

    group.add(wLeft, wRight, wStair);
  }

  // Ground floor side window next to porch
  const gfWin = buildWindowUnit(1.22, 1.32, darkTrimMat, glassMat, whiteTrimMat, {
    shutters: true,
    cols: 2,
    rows: 2,
    surround: true,
  });
  gfWin.position.set(centerX + 2.45, 1.85, centerD / 2 + 0.02);
  group.add(gfWin);

  // Twin crisp white-sided gabled dormers on the steep main roof
  if (profile.hasDormers && profile.roofStyle !== 'flat_modern' && profile.dormerCount > 0) {
    const positions =
      profile.dormerCount === 1
        ? [centerX + 0.8]
        : profile.dormerCount === 2
        ? [centerX - 0.65, centerX + 2.15]
        : [centerX - 2.2, centerX + 0.2, centerX + 2.5];
    for (const dx of positions.slice(0, profile.dormerCount)) {
      const dormer = buildDormer(
        1.78,
        1.76,
        2.15,
        clapboardMat,
        roofMat,
        ridgeMat,
        darkTrimMat,
        glassMat,
        whiteTrimMat
      );
      dormer.position.set(dx, roofBaseY + 0.56, centerD / 2 - 1.15);
      group.add(dormer);
    }
  }

  // --- 2. FRONT COVERED PORCH + GABLE + WARM WOOD DOOR + CHAIRS ---
  if (profile.hasPorchCanopy) {
    const porchW = 5.4;
    const porchD = 2.05;
    const porchX = centerX - 1.1;
    const porchZ = centerD / 2 + porchD / 2;

    // Porch concrete deck & steps
    const deck = new THREE.Mesh(new THREE.BoxGeometry(porchW, 0.36, porchD), whiteTrimMat);
    deck.position.set(porchX, 0.18, porchZ);
    deck.receiveShadow = true;
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.62), whiteTrimMat);
    step.position.set(porchX - 0.8, 0.09, porchZ + porchD / 2 + 0.26);
    step.receiveShadow = true;
    group.add(deck, step);

    // Three square white columns with stone pedestal bases
    for (const colOffset of [-2.45, -0.15, 2.35]) {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.05, 0.46), ledgestoneMat);
      ped.position.set(porchX + colOffset, 0.36 + 0.525, porchZ + porchD / 2 - 0.25);
      ped.castShadow = true;
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.65, 0.28), whiteTrimMat);
      shaft.position.set(porchX + colOffset, 0.36 + 1.05 + 0.825, porchZ + porchD / 2 - 0.25);
      shaft.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), whiteTrimMat);
      cap.position.set(porchX + colOffset, 0.36 + 2.7, porchZ + porchD / 2 - 0.25);
      group.add(ped, shaft, cap);
    }

    // Porch header beam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(porchW, 0.24, 0.34), whiteTrimMat);
    beam.position.set(porchX, 3.12, porchZ + porchD / 2 - 0.25);
    group.add(beam);

    // Main lean-to porch roof
    const pSlope = new THREE.Mesh(
      new THREE.BoxGeometry(porchW + 0.3, 0.16, porchD + 0.55),
      roofMat
    );
    pSlope.position.set(porchX, 3.55, porchZ + 0.05);
    pSlope.rotation.x = 0.28;
    pSlope.castShadow = true;
    pSlope.receiveShadow = true;
    group.add(pSlope);

    // Entry gable centered over front door
    const egW = 2.75;
    const egH = 1.02;
    const egX = porchX - 1.0;
    const egFace = new THREE.Mesh(createGablePrism(egW, egH, 0.14), clapboardMat);
    egFace.position.set(egX, 3.22, porchZ + porchD / 2 - 0.14);
    group.add(egFace);

    const egHalf = egW / 2 + 0.18;
    const egSlope = Math.hypot(egHalf, egH);
    const egAngle = Math.atan2(egH, egHalf);
    for (const side of [-1, 1]) {
      const er = new THREE.Mesh(new THREE.BoxGeometry(egSlope, 0.12, porchD + 0.45), roofMat);
      er.position.set(egX + side * (egHalf / 2), 3.22 + egH / 2 + 0.05, porchZ + 0.02);
      er.rotation.z = -side * egAngle;
      er.castShadow = true;
      const ef = new THREE.Mesh(new THREE.BoxGeometry(egSlope + 0.06, 0.16, 0.14), darkTrimMat);
      ef.position.set(egX + side * (egHalf / 2), 3.22 + egH / 2 + 0.04, porchZ + porchD / 2 + 0.12);
      ef.rotation.z = -side * egAngle;
      group.add(er, ef);
    }

    // Warm lit interior foyer directly behind the hinged oak front door (in front of entryStone face z=4.22)
    const foyerBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 2.28, 0.04),
      interiorWallGlowMat
    );
    foyerBack.position.set(egX, 1.5, centerD / 2 + 0.14);
    const foyerPendant = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), interiorLampMat);
    foyerPendant.position.set(egX, 2.42, centerD / 2 + 0.21);
    group.add(foyerBack, foyerPendant);

    // Open dark trim frame surrounding doorway (left, right, top) so glowing foyer shines when door opens
    const dsTop = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.14, 0.18), darkTrimMat);
    dsTop.position.set(egX, 2.71, centerD / 2 + 0.16);
    const dsLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.44, 0.18), darkTrimMat);
    dsLeft.position.set(egX - 1.0, 1.56, centerD / 2 + 0.16);
    const dsRight = dsLeft.clone();
    dsRight.position.x = egX + 1.0;

    // Warm oak craftsman front door on LEFT hinge pivot (swings outward onto porch cleanly!)
    doorPivot = new THREE.Group();
    doorPivot.position.set(egX - 0.56, 1.48, centerD / 2 + 0.24);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.26, 0.1), doorWoodMat);
    door.position.set(0.56, 0, 0);
    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#D4A853', metalness: 0.85, roughness: 0.25 })
    );
    handle.position.set(0.98, -0.05, 0.08);
    doorPivot.add(door, handle);

    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.1, 0.14), glassMat);
    leftSide.position.set(egX - 0.78, 1.52, centerD / 2 + 0.18);
    const rightSide = leftSide.clone();
    rightSide.position.x = egX + 0.78;
    group.add(dsTop, dsLeft, dsRight, doorPivot, leftSide, rightSide);

    // Girl & Boy couple walking into the house, changing outfits inside & exiting!
    const girl = buildMiniPerson('#E85D75', '#C23B5A', '#F0C5A8', 0.9, {
      isGirl: true,
      hairColor: '#3A2318',
    });
    const boy = buildMiniPerson('#2C5282', '#232830', '#E0B292', 0.95, {
      isGirl: false,
      hairColor: '#231B16',
    });
    girl.mesh.position.set(egX - 0.28, 0.02, 11.2);
    boy.mesh.position.set(egX + 0.34, 0.02, 11.4);
    group.add(girl.mesh, boy.mesh);
    couple = {
      girl,
      boy,
      phase: 'approach',
      timer: 0,
      progress: 0,
      outfitIndex: 0,
    };

    // Side dark window inside porch
    const porchWin = buildWindowUnit(0.65, 1.15, darkTrimMat, glassMat, darkTrimMat, { cols: 1, rows: 2 });
    porchWin.position.set(porchX + 1.15, 1.72, centerD / 2 + 0.12);
    group.add(porchWin);

    // Two modern patio chairs on porch
    for (const cx of [porchX + 0.65, porchX + 1.85]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.52), darkTrimMat);
      seat.position.set(cx, 0.74, porchZ - 0.15);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.08), darkTrimMat);
      back.position.set(cx, 1.02, porchZ - 0.38);
      group.add(seat, back);
    }

    // Hanging porch pendant lantern
    const lantern = buildCoachLantern(darkTrimMat, sconceMat);
    lantern.position.set(egX, 2.86, porchZ + 0.1);
    group.add(lantern);
  }

  // --- 3. LEFT PROJECTING WARM STUCCO GABLE WING (TALL DOUBLE-HEIGHT WINDOW) ---
  if (profile.hasCenterGable) {
    const lw = 5.1;
    const ld = 9.0;
    const lh = wallH - 0.1;
    const lx = centerX - centerW / 2 - lw / 2 + 0.25;
    const lz = 0.75;

    // Left projecting stucco gable built with a TRUE 3D recessed two-storey furnished interior room!
    const winBayW = 2.02;
    const roomDepth = 1.95;
    const frontZ = lz + ld / 2;
    const innerBackZ = frontZ - roomDepth;
    const pierW = (lw - winBayW) / 2;
    const lBodyTopY = 0.72 + (lh - 0.5);

    const lPlinth = new THREE.Mesh(new THREE.BoxGeometry(lw + 0.14, 0.72, ld + 0.14), ledgestoneMat);
    lPlinth.position.set(lx, 0.36, lz);
    lPlinth.castShadow = true;
    lPlinth.receiveShadow = true;

    // Rear solid body behind the furnished room bay
    const rearDepth = ld - roomDepth;
    const lBodyRear = new THREE.Mesh(new THREE.BoxGeometry(lw, lh - 0.5, rearDepth), stuccoMat);
    lBodyRear.position.set(lx, 0.72 + (lh - 0.5) / 2, lz - roomDepth / 2);
    lBodyRear.castShadow = true;
    lBodyRear.receiveShadow = true;

    // Front left & right stucco piers framing the open 3D room window bay
    const leftPier = new THREE.Mesh(new THREE.BoxGeometry(pierW, lh - 0.5, roomDepth), stuccoMat);
    leftPier.position.set(lx - lw / 2 + pierW / 2, 0.72 + (lh - 0.5) / 2, frontZ - roomDepth / 2);
    leftPier.castShadow = true;
    leftPier.receiveShadow = true;
    const rightPier = leftPier.clone();
    rightPier.position.x = lx + lw / 2 - pierW / 2;

    // Header above upper pane & low sill wall below lower pane
    const headerH = Math.max(0.4, lBodyTopY - 4.92);
    const lHeader = new THREE.Mesh(new THREE.BoxGeometry(winBayW + 0.04, headerH, roomDepth), stuccoMat);
    lHeader.position.set(lx, lBodyTopY - headerH / 2, frontZ - roomDepth / 2);
    const lApron = new THREE.Mesh(new THREE.BoxGeometry(winBayW + 0.04, 0.28, roomDepth), stuccoMat);
    lApron.position.set(lx, 0.86, frontZ - roomDepth / 2);

    const lRoofH = (lw / 2 + 0.2) * Math.tan(pitchRad * 1.08);
    const lGable = new THREE.Mesh(createGablePrism(lw, lRoofH, ld), stuccoMat);
    lGable.position.set(lx, 0.22 + lh, lz);
    lGable.castShadow = true;
    lGable.receiveShadow = true;
    group.add(lPlinth, lBodyRear, leftPier, rightPier, lHeader, lApron, lGable);

    // --- FURNISHED GROUND FLOOR LIVING ROOM (visible clearly through lower tall pane) ---
    const oakFloorMat = new THREE.MeshStandardMaterial({ color: '#6E4F37', roughness: 0.7 });
    const sofaMat = new THREE.MeshStandardMaterial({ color: '#39404A', roughness: 0.88 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: '#D4A853', roughness: 0.82 });
    const tableMat = new THREE.MeshStandardMaterial({ color: '#3F2D21', roughness: 0.55 });
    const rugMat = new THREE.MeshStandardMaterial({ color: '#C7BDAE', roughness: 0.94 });

    const roomBack = new THREE.Mesh(
      new THREE.BoxGeometry(winBayW + 0.1, 4.1, 0.06),
      interiorWallGlowMat
    );
    roomBack.position.set(lx, 2.95, innerBackZ + 0.04);

    // Living room floor, rug, plush sofa, gold throw pillows, coffee table & glowing floor lamp
    const gfFloor = new THREE.Mesh(new THREE.BoxGeometry(winBayW + 0.08, 0.08, roomDepth), oakFloorMat);
    gfFloor.position.set(lx, 0.98, frontZ - roomDepth / 2);
    const rug = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.02, 1.1), rugMat);
    rug.position.set(lx, 1.03, frontZ - 0.82);

    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.3, 0.52), sofaMat);
    sofaBase.position.set(lx - 0.25, 1.18, innerBackZ + 0.38);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.44, 0.14), sofaMat);
    sofaBack.position.set(lx - 0.25, 1.4, innerBackZ + 0.18);
    const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.1), cushionMat);
    pillow1.position.set(lx - 0.62, 1.38, innerBackZ + 0.3);
    const pillow2 = pillow1.clone();
    pillow2.position.x = lx + 0.12;

    const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.38), tableMat);
    coffeeTable.position.set(lx - 0.18, 1.14, frontZ - 0.72);
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.15, 6), darkTrimMat);
    lampPole.position.set(lx + 0.68, 1.56, innerBackZ + 0.35);
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.22, 10), interiorLampMat);
    lampShade.position.set(lx + 0.68, 2.15, innerBackZ + 0.35);

    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.04), darkTrimMat);
    artFrame.position.set(lx - 0.1, 2.08, innerBackZ + 0.08);
    const artCanvas = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.42, 0.05),
      new THREE.MeshStandardMaterial({ color: '#9C8265', roughness: 0.75 })
    );
    artCanvas.position.set(lx - 0.1, 2.08, innerBackZ + 0.09);

    group.add(
      roomBack,
      gfFloor,
      rug,
      sofaBase,
      sofaBack,
      pillow1,
      pillow2,
      coffeeTable,
      lampPole,
      lampShade,
      artFrame,
      artCanvas
    );

    // Animated resident visible inside the ground floor living room!
    const livingResident = buildMiniPerson('#D97706', '#262C36', '#EAC0A2', 0.74, {
      isGirl: true,
      hairColor: '#3B2316',
    });
    livingResident.baseX = lx + 0.32;
    livingResident.baseZ = frontZ - 1.07;
    livingResident.phase = 0;
    livingResident.mesh.position.set(livingResident.baseX, 1.02, livingResident.baseZ);
    group.add(livingResident.mesh);
    indoorPeople.push(livingResident);

    // --- FURNISHED UPPER FLOOR BEDROOM (visible clearly through upper tall pane) ---
    const ufFloor = new THREE.Mesh(new THREE.BoxGeometry(winBayW + 0.08, 0.16, roomDepth), oakFloorMat);
    ufFloor.position.set(lx, 3.12, frontZ - roomDepth / 2);

    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.28, 1.05), tableMat);
    bedFrame.position.set(lx - 0.28, 3.34, innerBackZ + 0.65);
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.2, 0.98),
      new THREE.MeshStandardMaterial({ color: '#F0ECE4', roughness: 0.85 })
    );
    mattress.position.set(lx - 0.28, 3.52, innerBackZ + 0.65);
    const throwBlanket = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.22, 0.42), cushionMat);
    throwBlanket.position.set(lx - 0.28, 3.52, innerBackZ + 0.92);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.65, 0.08), sofaMat);
    headboard.position.set(lx - 0.28, 3.6, innerBackZ + 0.14);

    const nightStand = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.34), tableMat);
    nightStand.position.set(lx + 0.52, 3.37, innerBackZ + 0.32);
    const bedLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), interiorLampMat);
    bedLamp.position.set(lx + 0.52, 3.65, innerBackZ + 0.32);
    const ceilLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), interiorLampMat);
    ceilLamp.position.set(lx, 4.65, frontZ - 0.72);

    group.add(ufFloor, bedFrame, mattress, throwBlanket, headboard, nightStand, bedLamp, ceilLamp);

    // Animated resident standing/moving gently inside the upstairs bedroom!
    const bedroomResident = buildMiniPerson('#4A7C9E', '#232830', '#DEC0A8', 0.72, {
      isGirl: false,
      hairColor: '#2A221E',
    });
    bedroomResident.baseX = lx + 0.45;
    bedroomResident.baseZ = frontZ - 0.85;
    bedroomResident.phase = 2.1;
    bedroomResident.mesh.position.set(bedroomResident.baseX, 3.2, bedroomResident.baseZ);
    group.add(bedroomResident.mesh);
    indoorPeople.push(bedroomResident);

    // Steep gable roof planes + crisp black fascia rake boards
    const lHalf = lw / 2 + 0.48;
    const lSlopeLen = Math.hypot(lHalf, lRoofH);
    const lAngle = Math.atan2(lRoofH, lHalf);
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(lSlopeLen, 0.18, ld + 0.7), roofMat);
      slope.position.set(lx + side * (lHalf / 2), 0.22 + lh + lRoofH / 2 + 0.04, lz);
      slope.rotation.z = -side * lAngle;
      slope.castShadow = true;
      slope.receiveShadow = true;

      const fascia = new THREE.Mesh(new THREE.BoxGeometry(lSlopeLen + 0.08, 0.26, 0.18), darkTrimMat);
      fascia.position.set(lx + side * (lHalf / 2), 0.22 + lh + lRoofH / 2 + 0.02, frontZ + 0.3);
      fascia.rotation.z = -side * lAngle;
      group.add(slope, fascia);
    }

    const lRidge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, ld + 0.75), ridgeMat);
    lRidge.position.set(lx, 0.22 + lh + lRoofH + 0.08, lz);
    group.add(lRidge);

    // Lead eyebrow hood over tall double-height window bay
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 0.52), leadMat);
    hood.position.set(lx, 0.72 + lh - 0.55, frontZ + 0.2);
    hood.rotation.x = 0.28;
    hood.castShadow = true;
    group.add(hood);

    // Crisp outer surround bars (hollow center so you see right into the furnished 3D rooms!)
    const tfTop = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 0.14), whiteTrimMat);
    tfTop.position.set(lx, 5.04, frontZ + 0.02);
    const tfBot = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 0.14), whiteTrimMat);
    tfBot.position.set(lx, 0.92, frontZ + 0.02);
    const tfLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.24, 0.14), whiteTrimMat);
    tfLeft.position.set(lx - 1.07, 2.98, frontZ + 0.02);
    const tfRight = tfLeft.clone();
    tfRight.position.x = lx + 1.07;
    group.add(tfTop, tfBot, tfLeft, tfRight);

    const upperPane = buildWindowUnit(1.98, 1.68, darkTrimMat, clearRoomGlassMat, darkTrimMat, { cols: 3, rows: 2 });
    upperPane.position.set(lx, 4.08, frontZ + 0.02);
    const spandrel = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.58, 0.18), darkTrimMat);
    spandrel.position.set(lx, 2.95, frontZ + 0.04);
    const lowerPane = buildWindowUnit(1.98, 1.68, darkTrimMat, clearRoomGlassMat, darkTrimMat, { cols: 3, rows: 2 });
    lowerPane.position.set(lx, 1.82, frontZ + 0.02);
    group.add(upperPane, spandrel, lowerPane);

    // Attic shuttered window with flower box
    const atticWin = buildWindowUnit(0.92, 1.05, darkTrimMat, glassMat, darkTrimMat, {
      shutters: true,
      flowerBox: true,
      cols: 2,
      rows: 2,
    });
    atticWin.position.set(lx, 0.22 + lh + lRoofH * 0.44, lz + ld / 2 + 0.02);
    group.add(atticWin);

    // Side window on left exterior wall
    const leftSideWin = buildWindowUnit(1.35, 1.45, darkTrimMat, glassMat, whiteTrimMat, {
      cols: 2,
      rows: 2,
      surround: true,
    });
    leftSideWin.rotation.y = -Math.PI / 2;
    leftSideWin.position.set(lx - lw / 2 - 0.01, 2.0, lz + 0.5);
    group.add(leftSideWin);
  }

  // --- 4. TALL STONE CHIMNEY BEHIND LEFT GABLE ---
  if (profile.chimneyCount >= 1) {
    const chimH = wallH + mainRoofH + 1.5;
    const chim = new THREE.Mesh(new THREE.BoxGeometry(1.18, chimH, 1.18), ledgestoneMat);
    chim.position.set(centerX - centerW / 2 - 0.15, chimH / 2, -0.75);
    chim.castShadow = true;
    chim.receiveShadow = true;

    const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 1.36), whiteTrimMat);
    chimCap.position.set(centerX - centerW / 2 - 0.15, chimH + 0.09, -0.75);
    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.52, 10), darkTrimMat);
    flue.position.set(centerX - centerW / 2 - 0.15, chimH + 0.38, -0.75);
    group.add(chim, chimCap, flue);

    if (profile.chimneyCount >= 2) {
      const chim2 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.6, 1.02), ledgestoneMat);
      chim2.position.set(centerX + centerW / 2 - 1.1, roofBaseY + mainRoofH * 0.55, -1.2);
      chim2.castShadow = true;
      group.add(chim2);
    }
  }

  // --- 5. RIGHT PROJECTING STUCCO DOUBLE GARAGE WING ---
  if (profile.hasGarageWing) {
    const gw = 6.2;
    const gd = 7.6;
    const gh = 3.55;
    const gx = centerX + centerW / 2 + gw / 2 - 0.22;
    const gz = 1.25;

    const gPlinth = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.14, 0.72, gd + 0.14), ledgestoneMat);
    gPlinth.position.set(gx, 0.36, gz);
    gPlinth.castShadow = true;
    gPlinth.receiveShadow = true;

    const gBody = new THREE.Mesh(new THREE.BoxGeometry(gw, gh - 0.5, gd), stuccoMat);
    gBody.position.set(gx, 0.72 + (gh - 0.5) / 2, gz);
    gBody.castShadow = true;
    gBody.receiveShadow = true;

    const gRoofH = (gw / 2 + 0.18) * Math.tan(pitchRad * 0.94);
    const gGable = new THREE.Mesh(createGablePrism(gw, gRoofH, gd), stuccoMat);
    gGable.position.set(gx, 0.22 + gh, gz);
    gGable.castShadow = true;
    gGable.receiveShadow = true;
    group.add(gPlinth, gBody, gGable);

    const gHalf = gw / 2 + 0.45;
    const gSlopeLen = Math.hypot(gHalf, gRoofH);
    const gAngle = Math.atan2(gRoofH, gHalf);
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(gSlopeLen, 0.18, gd + 0.7), roofMat);
      slope.position.set(gx + side * (gHalf / 2), 0.22 + gh + gRoofH / 2 + 0.04, gz);
      slope.rotation.z = -side * gAngle;
      slope.castShadow = true;
      slope.receiveShadow = true;

      const fascia = new THREE.Mesh(new THREE.BoxGeometry(gSlopeLen + 0.08, 0.24, 0.18), darkTrimMat);
      fascia.position.set(gx + side * (gHalf / 2), 0.22 + gh + gRoofH / 2 + 0.02, gz + gd / 2 + 0.3);
      fascia.rotation.z = -side * gAngle;
      group.add(slope, fascia);
    }

    const gRidge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, gd + 0.74), ridgeMat);
    gRidge.position.set(gx, 0.22 + gh + gRoofH + 0.06, gz);
    group.add(gRidge);

    // Wide dark paneled double garage door with crisp trim & top lites
    const gDoorSurround = new THREE.Mesh(new THREE.BoxGeometry(4.86, 2.52, 0.12), whiteTrimMat);
    gDoorSurround.position.set(gx, 1.38, gz + gd / 2 + 0.01);
    const gDoor = new THREE.Mesh(new THREE.BoxGeometry(4.56, 2.34, 0.14), garageDoorMat);
    gDoor.position.set(gx, 1.28, gz + gd / 2 + 0.03);
    group.add(gDoorSurround, gDoor);

    // Horizontal recessed panel ribs & top glazing row on garage door
    for (let p = 0; p < 3; p++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(4.36, 0.05, 0.05), darkTrimMat);
      rib.position.set(gx, 0.56 + p * 0.56, gz + gd / 2 + 0.1);
      group.add(rib);
    }
    for (let w = -2; w <= 2; w++) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.06), glassMat);
      pane.position.set(gx + w * 0.84, 2.15, gz + gd / 2 + 0.1);
      group.add(pane);
    }

    // Two black coach lanterns flanking garage door
    for (const side of [-2.68, 2.68]) {
      const lamp = buildCoachLantern(darkTrimMat, sconceMat);
      lamp.position.set(gx + side, 1.82, gz + gd / 2 + 0.18);
      group.add(lamp);
    }

    // Shuttered attic window above garage with matching planter box
    const gAttic = buildWindowUnit(0.92, 1.02, darkTrimMat, glassMat, darkTrimMat, {
      shutters: true,
      flowerBox: true,
      cols: 2,
      rows: 2,
    });
    gAttic.position.set(gx, 0.22 + gh + gRoofH * 0.44, gz + gd / 2 + 0.02);
    group.add(gAttic);
  }

  return {
    group,
    roofMaterials: [roofMat],
    ridgeMaterial: ridgeMat,
    windowMaterials: [glassMat],
    sconceMaterials: [sconceMat],
    interiorGlowMats: [interiorWallGlowMat, interiorLampMat],
    indoorPeople,
    doorPivot,
    couple,
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    },
  };
}
