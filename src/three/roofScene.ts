import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  CameraPresetId,
  EnvironmentId,
  HouseProfile,
  LightingPresetId,
  RoofFinish,
} from '../data/roofData';
import { buildArchitecturalHouse, type BuiltHouse } from './houseBuilder';
import { buildEnvironment, type BuiltEnvironment } from './environments';
import { createRoofTextureSet } from './textures';
import { dronePose } from './dronePath';
import { stepTagGame } from './yardSim';

export interface SceneController {
  setFinish: (finish: RoofFinish) => void;
  setEnvironment: (envId: EnvironmentId) => void;
  setLighting: (preset: LightingPresetId) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  startDroneTour: (durationSeconds: number, onFinish?: () => void) => void;
  captureSnapshot: () => string;
  setHouseProfile: (profile: HouseProfile) => void;
  dispose: () => void;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  front: {
    pos: new THREE.Vector3(2.8, 6.2, 24.5),
    target: new THREE.Vector3(0.4, 3.8, 0.4),
  },
  aerial: {
    pos: new THREE.Vector3(14.5, 19.5, 22.0),
    target: new THREE.Vector3(0.2, 2.8, 1.2),
  },
  walkaround: {
    pos: new THREE.Vector3(-19.5, 7.6, 17.5),
    target: new THREE.Vector3(0.4, 3.8, 0.4),
  },
};

const LIGHTING_PRESETS: Record<
  LightingPresetId,
  {
    bg: string;
    fogNear: number;
    fogFar: number;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    exposure: number;
    windowEmissive: number;
    streetGlow: number;
  }
> = {
  morning: {
    bg: '#DCE4EC',
    fogNear: 52,
    fogFar: 138,
    sunColor: '#FFF5E4',
    sunIntensity: 2.35,
    sunPos: [24, 34, 28],
    hemiSky: '#C7D8EB',
    hemiGround: '#6C695B',
    hemiIntensity: 1.05,
    exposure: 1.04,
    windowEmissive: 0.0,
    streetGlow: 0.15,
  },
  golden: {
    bg: '#DFC9B4',
    fogNear: 46,
    fogFar: 130,
    sunColor: '#FFC98B',
    sunIntensity: 2.45,
    sunPos: [-32, 16, 22],
    hemiSky: '#E6C29F',
    hemiGround: '#5B4E3F',
    hemiIntensity: 0.9,
    exposure: 1.06,
    windowEmissive: 0.42,
    streetGlow: 0.7,
  },
  dusk: {
    bg: '#242F42',
    fogNear: 38,
    fogFar: 120,
    sunColor: '#8AA4CF',
    sunIntensity: 0.95,
    sunPos: [-18, 22, -20],
    hemiSky: '#3E5272',
    hemiGround: '#24262B',
    hemiIntensity: 0.72,
    exposure: 1.12,
    windowEmissive: 1.05,
    streetGlow: 1.65,
  },
  night: {
    bg: '#080D1B',
    fogNear: 34,
    fogFar: 112,
    sunColor: '#90B4ED',
    sunIntensity: 0.58,
    sunPos: [-16, 28, -22],
    hemiSky: '#1F3154',
    hemiGround: '#11151E',
    hemiIntensity: 0.48,
    exposure: 1.18,
    windowEmissive: 1.75,
    streetGlow: 2.85,
  },
};

const COUPLE_OUTFITS: Array<{
  girlTop: string;
  girlBottom: string;
  boyTop: string;
  boyBottom: string;
}> = [
  { girlTop: '#E85D75', girlBottom: '#C23B5A', boyTop: '#2C5282', boyBottom: '#232830' },
  { girlTop: '#10B981', girlBottom: '#047857', boyTop: '#374151', boyBottom: '#1F2937' },
  { girlTop: '#F59E0B', girlBottom: '#B45309', boyTop: '#7C2D12', boyBottom: '#292524' },
  { girlTop: '#38BDF8', girlBottom: '#0369A1', boyTop: '#475569', boyBottom: '#0F172A' },
];

function lerpAngle(current: number, target: number, t: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

function mainWalkwayY(z: number): number {
  if (z < 6.15) return 0.36;
  if (z < 6.72) return 0.18;
  return 0.02;
}

function applyMiniStride(
  p: { leftLeg: THREE.Mesh; rightLeg: THREE.Mesh; leftArm: THREE.Mesh; rightArm: THREE.Mesh },
  phase: number,
  amp = 0.45
) {
  const s = Math.sin(phase) * amp;
  p.leftLeg.rotation.x = s;
  p.rightLeg.rotation.x = -s;
  p.leftArm.rotation.x = -s * 0.85;
  p.rightArm.rotation.x = s * 0.85;
}

function resetMiniPose(p: {
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
}) {
  p.leftLeg.rotation.x *= 0.82;
  p.rightLeg.rotation.x *= 0.82;
  p.leftArm.rotation.x *= 0.82;
  p.rightArm.rotation.x *= 0.82;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createRoofStudioScene(
  container: HTMLElement,
  initialProfile: HouseProfile,
  initialFinish: RoofFinish,
  initialEnv: EnvironmentId,
  initialLighting: LightingPresetId,
  onWebGLContextLost?: () => void
): SceneController {
  const isSoftwareGl = detectSoftwareGl();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LIGHTING_PRESETS[initialLighting].exposure;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const initialL = LIGHTING_PRESETS[initialLighting];
  scene.background = new THREE.Color(initialL.bg);
  scene.fog = new THREE.Fog(initialL.bg, initialL.fogNear, initialL.fogFar);

  // Zero-dependency studio environment reflection map
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    39,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.2,
    240
  );
  camera.position.copy(CAMERA_PRESETS.front.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.065;
  controls.target.copy(CAMERA_PRESETS.front.target);
  controls.minDistance = 8.5;
  controls.maxDistance = 54;
  controls.maxPolarAngle = Math.PI * 0.475;
  controls.minPolarAngle = 0.16;
  controls.update();

  // Balanced 3-point warm/cool outdoor architectural lighting rig
  const hemiLight = new THREE.HemisphereLight(
    initialL.hemiSky,
    initialL.hemiGround,
    initialL.hemiIntensity
  );
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(initialL.sunColor, initialL.sunIntensity);
  sunLight.position.set(...initialL.sunPos);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 110;
  sunLight.shadow.camera.left = -36;
  sunLight.shadow.camera.right = 36;
  sunLight.shadow.camera.top = 30;
  sunLight.shadow.camera.bottom = -28;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight('#B8D0EC', 0.45);
  rimLight.position.set(-22, 16, -24);
  scene.add(rimLight);

  // Build hero house & initial environment
  let currentProfile = initialProfile;
  let currentFinish = initialFinish;
  let currentLighting = initialLighting;
  let activePreset: CameraPresetId = 'front';
  let walkaroundActive = false;
  let walkaroundAngle = 0;
  let droneActive = false;
  let droneElapsed = 0;
  let droneDuration = 20;
  let onDroneFinish: (() => void) | undefined;

  let house: BuiltHouse = buildArchitecturalHouse(currentProfile, currentFinish, anisotropy);
  scene.add(house.group);

  let env: BuiltEnvironment = buildEnvironment(initialEnv, anisotropy);
  scene.add(env.group);

  const applyLightingToScene = (presetId: LightingPresetId) => {
    currentLighting = presetId;
    const p = LIGHTING_PRESETS[presetId];
    scene.background = new THREE.Color(p.bg);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.set(p.bg);
      scene.fog.near = p.fogNear;
      scene.fog.far = p.fogFar;
    }
    sunLight.color.set(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    sunLight.position.set(...p.sunPos);
    hemiLight.color.set(p.hemiSky);
    hemiLight.groundColor.set(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;
    renderer.toneMappingExposure = p.exposure;

    for (const m of house.windowMaterials) m.emissiveIntensity = p.windowEmissive;
    for (const m of house.sconceMaterials) m.emissiveIntensity = Math.max(0.2, p.streetGlow);
    if (house.interiorGlowMats[0]) {
      house.interiorGlowMats[0].emissiveIntensity =
        presetId === 'night' ? 1.35 : presetId === 'dusk' ? 0.95 : presetId === 'golden' ? 0.58 : 0.3;
    }
    if (house.interiorGlowMats[1]) {
      house.interiorGlowMats[1].emissiveIntensity =
        presetId === 'night' ? 3.0 : presetId === 'dusk' ? 2.2 : presetId === 'golden' ? 1.4 : 0.85;
    }
    for (const m of env.streetLightGlows) m.emissiveIntensity = p.streetGlow;
    for (const m of env.neighbourWindowMats) m.emissiveIntensity = p.windowEmissive * 0.95;

    const beamOpacity =
      presetId === 'night' ? 0.28 : presetId === 'dusk' ? 0.14 : presetId === 'golden' ? 0.04 : 0;
    const haloOpacity =
      presetId === 'night' ? 0.52 : presetId === 'dusk' ? 0.26 : presetId === 'golden' ? 0.08 : 0;
    const pointIntensity =
      presetId === 'night' ? 28 : presetId === 'dusk' ? 12 : presetId === 'golden' ? 2 : 0;

    for (const bm of env.headlightBeams) bm.opacity = beamOpacity;
    for (const hm of env.taillightHalos) hm.opacity = haloOpacity;
    for (const pl of env.nightPointLights) pl.intensity = pointIntensity;

    for (const c of env.cars) {
      for (const lm of c.lights) {
        lm.emissiveIntensity =
          presetId === 'night' ? 3.5 : presetId === 'dusk' ? 2.1 : presetId === 'golden' ? 0.95 : 0.4;
      }
    }
  };
  applyLightingToScene(initialLighting);

  // Camera transition targets (canceled cleanly whenever user drags)
  let transitionTargetPos: THREE.Vector3 | null = null;
  let transitionTargetLook: THREE.Vector3 | null = null;

  const onControlsStart = () => {
    transitionTargetPos = null;
    transitionTargetLook = null;
    walkaroundActive = false;
    if (droneActive) {
      droneActive = false;
      onDroneFinish?.();
    }
  };
  controls.addEventListener('start', onControlsStart);

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    onWebGLContextLost?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  const handleResize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let signalClock = 0;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function tick() {
    if (disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    signalClock += dt;

    // Traffic signal state cycle (14s full cycle: 6s EW green, 1.5s amber, 5s NS green, 1.5s amber)
    const cycle = signalClock % 14;
    const ewState: 'green' | 'amber' | 'red' =
      cycle < 6 ? 'green' : cycle < 7.5 ? 'amber' : 'red';
    const nsState: 'green' | 'amber' | 'red' =
      cycle < 7.5 ? 'red' : cycle < 12.5 ? 'green' : 'amber';

    for (const sig of env.signals) {
      const st = sig.axis === 'x' ? ewState : nsState;
      sig.redMat.emissiveIntensity = st === 'red' ? 2.1 : 0.1;
      sig.amberMat.emissiveIntensity = st === 'amber' ? 2.0 : 0.08;
      sig.greenMat.emissiveIntensity = st === 'green' ? 2.1 : 0.1;
      sig.walkMat.emissiveIntensity = st === 'red' ? 1.2 : 0.12;
    }

    // Animate vehicles obeying traffic signals
    for (const car of env.cars) {
      const sigState = car.axis === 'x' ? ewState : nsState;
      let shouldStop = false;
      if (env.signals.length > 0 && car.stopLine < 500) {
        const distToLine = (car.stopLine - car.coord) * car.direction;
        if (sigState !== 'green' && distToLine > 0 && distToLine < 5.0) {
          shouldStop = true;
        }
      }
      const targetSpeed = shouldStop ? 0 : car.maxSpeed;
      car.speed = THREE.MathUtils.damp(car.speed, targetSpeed, 4.5, dt);
      car.coord += car.direction * car.speed * dt;

      if (car.direction === 1 && car.coord > car.maxBound) car.coord = car.minBound;
      if (car.direction === -1 && car.coord < car.minBound) car.coord = car.maxBound;

      if (car.axis === 'x') {
        car.mesh.position.x = car.coord;
      } else {
        car.mesh.position.z = car.coord;
      }
      for (const w of car.wheels) {
        w.rotation.z -= (car.speed * dt) / 0.36;
      }
    }

    // Animate pedestrians, joggers, and kids playing basketball
    for (const p of env.people) {
      p.phase += dt * (p.mode === 'jog' ? 9.5 : 5.6);
      if (p.mode === 'play_ball') {
        const hop = Math.max(0, Math.sin(p.phase * 0.7)) * 0.18;
        p.mesh.position.y = 0.05 + hop;
        p.leftArm.rotation.x = -0.6 + Math.sin(p.phase * 0.9) * 0.35;
        p.rightArm.rotation.x = -0.85 - Math.sin(p.phase * 0.9) * 0.4;
      } else if (p.axis === 'z') {
        const atCurb = p.mesh.position.z <= 14.7 || p.mesh.position.z >= 29.0;
        const canCross = ewState === 'red' || !atCurb;
        if (canCross) {
          const swing = Math.sin(p.phase) * 0.42;
          p.leftLeg.rotation.x = swing;
          p.rightLeg.rotation.x = -swing;
          p.leftArm.rotation.x = -swing * 0.8;
          if (p.phone) {
            p.rightArm.rotation.x = -1.25 + Math.sin(p.phase) * 0.05;
            p.mesh.rotation.x = 0.06;
          } else {
            p.rightArm.rotation.x = swing * 0.8;
            p.mesh.rotation.x = 0;
          }
          const nextZ = p.mesh.position.z + p.direction * p.speed * dt;
          if (nextZ >= 29.4) {
            p.direction = -1;
          } else if (nextZ <= 14.3) {
            p.direction = 1;
          }
          p.mesh.position.z = Math.max(14.3, Math.min(29.4, nextZ));
          p.mesh.rotation.y = p.direction === 1 ? 0 : Math.PI;
        } else {
          p.leftLeg.rotation.x *= 0.8;
          p.rightLeg.rotation.x *= 0.8;
          p.leftArm.rotation.x *= 0.8;
          if (p.phone) {
            p.rightArm.rotation.x = -1.28;
            p.mesh.rotation.x = 0.06;
          } else {
            p.rightArm.rotation.x *= 0.8;
            p.mesh.rotation.x = 0;
          }
        }
      } else {
        const swing = Math.sin(p.phase) * (p.mode === 'jog' ? 0.65 : 0.42);
        p.leftLeg.rotation.x = swing;
        p.rightLeg.rotation.x = -swing;
        p.leftArm.rotation.x = -swing * 0.8;
        if (p.phone) {
          p.rightArm.rotation.x = -1.25 + Math.sin(p.phase) * 0.05;
          p.mesh.rotation.x = 0.06;
        } else {
          p.rightArm.rotation.x = swing * 0.8;
          p.mesh.rotation.x = 0;
        }

        const nextCoord = p.mesh.position.x + p.direction * p.speed * dt;
        if (nextCoord > p.range) {
          p.direction = -1;
        } else if (nextCoord < -p.range) {
          p.direction = 1;
        }
        p.mesh.position.x = Math.max(-p.range, Math.min(p.range, nextCoord));
        p.mesh.rotation.y = p.direction === 1 ? Math.PI / 2 : -Math.PI / 2;
      }
    }

    if (env.basketball) {
      env.basketball.phase += dt * 4.2;
      const arc = Math.abs(Math.sin(env.basketball.phase));
      env.basketball.mesh.position.y = 0.16 + arc * 1.15;
      env.basketball.mesh.position.x =
        env.basketball.basePos.x + Math.sin(env.basketball.phase * 0.5) * 0.65;
    }

    // Animate garden birds in estate setting
    for (const b of env.birds) {
      b.angle += b.speed * dt;
      b.mesh.position.set(
        Math.cos(b.angle) * b.radius,
        b.height + Math.sin(b.angle * 3) * 0.6,
        Math.sin(b.angle) * b.radius
      );
      b.mesh.rotation.y = -b.angle;
      const flap = Math.sin(signalClock * 7 + b.angle) * 0.35;
      b.mesh.children[0].rotation.z = flap;
      b.mesh.children[1].rotation.z = -flap;
    }

    // Pulse UK zebra crossing Belisha beacons gently
    if (env.belishaMats.length > 0) {
      const pulse = Math.sin(signalClock * 5.2) > 0 ? 1.9 : 0.28;
      const baseMul = currentLighting === 'night' ? 1.45 : currentLighting === 'dusk' ? 1.2 : 0.9;
      for (const bm of env.belishaMats) {
        bm.emissiveIntensity = pulse * baseMul;
      }
    }

    // Animate girls playing tag (allan sellam): chaser reaches arms out to catch, tagged girl jumps excitedly
    if (env.tagGame && env.tagKids.length > 0) {
      stepTagGame(env.tagGame, dt);
      const itIdx = env.tagGame.it;
      const isFrozen = env.tagGame.freeze > 0;
      env.tagGame.runners.forEach((runner, idx) => {
        const kid = env.tagKids[idx];
        if (!kid) return;
        const isIt = idx === itIdx;
        const speed = Math.hypot(runner.vx, runner.vz);
        const hop = isIt && isFrozen
          ? Math.abs(Math.sin(signalClock * 14)) * 0.24
          : speed > 0.2
            ? Math.abs(Math.sin(signalClock * 11 + idx * 1.4)) * 0.15
            : 0;
        kid.mesh.position.set(runner.x, 0.02 + hop, runner.z);
        if (speed > 0.15) {
          kid.mesh.rotation.y = Math.atan2(runner.vx, runner.vz);
          const runSwing = Math.sin(signalClock * 11 + idx * 1.4) * Math.min(0.85, speed * 0.3);
          kid.leftLeg.rotation.x = runSwing;
          kid.rightLeg.rotation.x = -runSwing;
          if (isIt) {
            // Forward lean + both arms outstretched trying to catch/tag!
            kid.mesh.rotation.x = 0.12;
            const reach = Math.sin(signalClock * 9) * 0.18;
            kid.leftArm.rotation.x = -1.35 + reach;
            kid.rightArm.rotation.x = -1.35 - reach;
          } else {
            kid.mesh.rotation.x = 0.04;
            kid.leftArm.rotation.x = -runSwing * 0.95;
            kid.rightArm.rotation.x = runSwing * 0.95;
          }
        } else if (isIt && isFrozen) {
          // Newly tagged girl jumps and throws both hands up playfully!
          kid.mesh.rotation.x = 0;
          kid.leftLeg.rotation.x *= 0.85;
          kid.rightLeg.rotation.x *= 0.85;
          kid.leftArm.rotation.x = -2.45;
          kid.rightArm.rotation.x = -2.45;
        } else {
          kid.mesh.rotation.x = 0;
          kid.leftLeg.rotation.x *= 0.85;
          kid.rightLeg.rotation.x *= 0.85;
          kid.leftArm.rotation.x *= 0.85;
          kid.rightArm.rotation.x *= 0.85;
        }
      });
    }

    // Animate residents moving gently inside the furnished 3D living room & upstairs bedroom
    for (const p of house.indoorPeople) {
      const sway = Math.sin(signalClock * 0.72 + p.phase);
      const step = Math.cos(signalClock * 0.72 + p.phase);
      p.mesh.position.x = p.baseX + sway * 0.24;
      p.mesh.rotation.y = step > 0 ? 0.48 : -0.48;
      p.leftArm.rotation.x = -0.25 + Math.sin(signalClock * 1.4 + p.phase) * 0.16;
      p.rightArm.rotation.x = -0.18 - Math.sin(signalClock * 1.4 + p.phase) * 0.18;
      p.leftLeg.rotation.x = Math.sin(signalClock * 1.8 + p.phase) * 0.12;
      p.rightLeg.rotation.x = -Math.sin(signalClock * 1.8 + p.phase) * 0.12;
    }

    // Animate Girl & Boy couple walking into main house front door, CHANGING OUTFITS, and exiting!
    if (house.doorPivot && house.couple) {
      const c = house.couple;
      const doorX = house.doorPivot.position.x + 0.56;
      const doorZ = house.doorPivot.position.z;
      const openAngle = -1.42; // swings outward cleanly onto porch without clipping solid wall
      const gX = doorX - 0.26;
      const bX = doorX + 0.26;
      const frontWaitZ = 5.42;
      const insideZ = doorZ - 0.05;
      const curbZ = 11.4;

      if (c.phase === 'approach') {
        house.doorPivot.rotation.y = THREE.MathUtils.damp(house.doorPivot.rotation.y, 0, 5, dt);
        c.girl.mesh.visible = true;
        c.boy.mesh.visible = true;
        const nextZ = c.girl.mesh.position.z - dt * 1.45;
        const curZ = Math.max(frontWaitZ, nextZ);
        c.girl.mesh.position.set(gX, mainWalkwayY(curZ), curZ);
        c.boy.mesh.position.set(bX, mainWalkwayY(curZ + 0.18), curZ + 0.18);
        c.girl.mesh.rotation.y = Math.PI;
        c.boy.mesh.rotation.y = Math.PI;
        applyMiniStride(c.girl, signalClock * 7.2, 0.44);
        applyMiniStride(c.boy, signalClock * 7.2 + 0.6, 0.44);
        if (curZ <= frontWaitZ + 0.02) {
          c.phase = 'open_in';
          c.progress = 0;
        }
      } else if (c.phase === 'open_in') {
        c.progress = Math.min(1, c.progress + dt * 1.35);
        house.doorPivot.rotation.y = openAngle * c.progress;
        resetMiniPose(c.girl);
        resetMiniPose(c.boy);
        if (c.progress >= 1) c.phase = 'enter';
      } else if (c.phase === 'enter') {
        const nextZ = c.girl.mesh.position.z - dt * 1.25;
        const curZ = Math.max(insideZ, nextZ);
        c.girl.mesh.position.set(gX, 0.36, curZ);
        c.boy.mesh.position.set(bX, 0.36, Math.max(insideZ, curZ + 0.18));
        c.girl.mesh.rotation.y = Math.PI;
        c.boy.mesh.rotation.y = Math.PI;
        applyMiniStride(c.girl, signalClock * 6.5, 0.38);
        applyMiniStride(c.boy, signalClock * 6.5 + 0.5, 0.38);
        if (curZ <= insideZ + 0.06) {
          c.girl.mesh.visible = false;
          c.boy.mesh.visible = false;
          c.phase = 'inside';
          c.timer = 0;
          c.progress = 1;
        }
      } else if (c.phase === 'inside') {
        c.timer += dt;
        if (c.timer < 0.9) {
          c.progress = Math.max(0, 1 - c.timer / 0.75);
          house.doorPivot.rotation.y = openAngle * c.progress;
        } else {
          house.doorPivot.rotation.y = 0;
        }
        if (c.timer >= 3.2) {
          // Swap into brand-new stylish outfits inside the house!
          c.outfitIndex = (c.outfitIndex + 1) % COUPLE_OUTFITS.length;
          const nextOutfit = COUPLE_OUTFITS[c.outfitIndex];
          c.girl.topMat?.color.set(nextOutfit.girlTop);
          c.girl.bottomMat?.color.set(nextOutfit.girlBottom);
          c.boy.topMat?.color.set(nextOutfit.boyTop);
          c.boy.bottomMat?.color.set(nextOutfit.boyBottom);
          c.phase = 'open_out';
          c.progress = 0;
        }
      } else if (c.phase === 'open_out') {
        c.progress = Math.min(1, c.progress + dt * 1.35);
        house.doorPivot.rotation.y = openAngle * c.progress;
        if (c.progress >= 1) {
          c.girl.mesh.visible = true;
          c.boy.mesh.visible = true;
          c.girl.mesh.position.set(gX, 0.36, insideZ + 0.15);
          c.boy.mesh.position.set(bX, 0.36, insideZ + 0.02);
          c.girl.mesh.rotation.y = 0;
          c.boy.mesh.rotation.y = 0;
          c.phase = 'exit';
        }
      } else if (c.phase === 'exit') {
        const nextZ = c.girl.mesh.position.z + dt * 1.45;
        const curZ = Math.min(curbZ, nextZ);
        c.girl.mesh.position.set(gX, mainWalkwayY(curZ), curZ);
        c.boy.mesh.position.set(bX, mainWalkwayY(Math.max(insideZ, curZ - 0.18)), Math.max(insideZ, curZ - 0.18));
        c.girl.mesh.rotation.y = 0;
        c.boy.mesh.rotation.y = 0;
        applyMiniStride(c.girl, signalClock * 7.2, 0.44);
        applyMiniStride(c.boy, signalClock * 7.2 + 0.6, 0.44);
        if (curZ > 6.2) {
          house.doorPivot.rotation.y = THREE.MathUtils.damp(house.doorPivot.rotation.y, 0, 4.5, dt);
        }
        if (curZ >= curbZ - 0.02) {
          c.phase = 'pause';
          c.timer = 0;
        }
      } else {
        house.doorPivot.rotation.y = THREE.MathUtils.damp(house.doorPivot.rotation.y, 0, 5, dt);
        c.timer += dt;
        resetMiniPose(c.girl);
        resetMiniPose(c.boy);
        // Friendly playful wave showing off the new outfits!
        c.girl.rightArm.rotation.x = -2.2 + Math.sin(signalClock * 10) * 0.28;
        c.boy.leftArm.rotation.x = -2.1 + Math.sin(signalClock * 9) * 0.24;
        if (c.timer >= 2.1) {
          c.phase = 'approach';
        }
      }
    }

    // Animate visitors entering and exiting neighbouring houses
    for (const v of env.houseVisitors) {
      const farZ = v.doorZ + v.dirZ * v.walkDist;
      const waitZ = v.doorZ + v.dirZ * 1.1;
      const inZ = v.doorZ + v.dirZ * 0.15;
      const openRot = -1.38;

      if (v.phase === 'to_house') {
        v.doorPivot.rotation.y = THREE.MathUtils.damp(v.doorPivot.rotation.y, 0, 5, dt);
        v.person.mesh.visible = true;
        const z = v.person.mesh.position.z - v.dirZ * v.speed * dt;
        const clamped = v.dirZ === 1 ? Math.max(waitZ, z) : Math.min(waitZ, z);
        v.person.mesh.position.set(v.doorX, 0.03, clamped);
        v.person.mesh.rotation.y = v.dirZ === 1 ? Math.PI : 0;
        applyMiniStride(v.person, signalClock * 6.5, 0.42);
        if (Math.abs(clamped - waitZ) < 0.04) {
          v.phase = 'open_in';
          v.progress = 0;
        }
      } else if (v.phase === 'open_in') {
        v.progress = Math.min(1, v.progress + dt * 1.5);
        v.doorPivot.rotation.y = openRot * v.progress;
        resetMiniPose(v.person);
        if (v.progress >= 1) v.phase = 'enter';
      } else if (v.phase === 'enter') {
        const z = v.person.mesh.position.z - v.dirZ * 1.2 * dt;
        const clamped = v.dirZ === 1 ? Math.max(inZ, z) : Math.min(inZ, z);
        v.person.mesh.position.set(v.doorX, 0.03, clamped);
        applyMiniStride(v.person, signalClock * 6.0, 0.36);
        if (Math.abs(clamped - inZ) < 0.06) {
          v.person.mesh.visible = false;
          v.phase = 'inside';
          v.timer = 0;
        }
      } else if (v.phase === 'inside') {
        v.timer += dt;
        v.doorPivot.rotation.y = THREE.MathUtils.damp(v.doorPivot.rotation.y, 0, 4.5, dt);
        if (v.timer >= 3.2) {
          v.phase = 'open_out';
          v.progress = 0;
        }
      } else if (v.phase === 'open_out') {
        v.progress = Math.min(1, v.progress + dt * 1.5);
        v.doorPivot.rotation.y = openRot * v.progress;
        if (v.progress >= 1) {
          v.person.mesh.visible = true;
          v.person.mesh.position.set(v.doorX, 0.03, inZ);
          v.person.mesh.rotation.y = v.dirZ === 1 ? 0 : Math.PI;
          v.phase = 'exit';
        }
      } else if (v.phase === 'exit') {
        const z = v.person.mesh.position.z + v.dirZ * v.speed * dt;
        const clamped = v.dirZ === 1 ? Math.min(farZ, z) : Math.max(farZ, z);
        v.person.mesh.position.set(v.doorX, 0.03, clamped);
        v.person.mesh.rotation.y = v.dirZ === 1 ? 0 : Math.PI;
        applyMiniStride(v.person, signalClock * 6.5, 0.42);
        if (Math.abs(clamped - v.doorZ) > 1.8) {
          v.doorPivot.rotation.y = THREE.MathUtils.damp(v.doorPivot.rotation.y, 0, 4.5, dt);
        }
        if (Math.abs(clamped - farZ) < 0.05) {
          v.phase = 'away';
          v.timer = 0;
        }
      } else {
        v.doorPivot.rotation.y = THREE.MathUtils.damp(v.doorPivot.rotation.y, 0, 5, dt);
        resetMiniPose(v.person);
        v.timer += dt;
        if (v.timer >= 2.0) {
          v.phase = 'to_house';
        }
      }
    }

    // Animate couples opening neighbouring garages, boarding cars & driving out onto the road!
    for (const g of env.garageDepartures) {
      const doorBaseY =
        g.garageDoor.geometry instanceof THREE.BoxGeometry
          ? g.garageDoor.geometry.parameters.height / 2
          : 1.15;
      const apronZ = g.garageZ + g.dirZ * 4.4;
      const carOutZ = g.roadZ;
      const targetRoadRot = g.roadDirX === 1 ? 0 : Math.PI;
      const garageExitRot = g.dirZ === 1 ? -Math.PI / 2 : Math.PI / 2;

      const setGarageOpen = (amount: number) => {
        const clamped = Math.max(0, Math.min(1, amount));
        g.garageDoor.scale.y = 1 - clamped * 0.88;
        g.garageDoor.position.y = doorBaseY + clamped * doorBaseY * 0.92;
      };

      const setCarLights = (on: boolean) => {
        const hl = on ? (currentLighting === 'night' ? 3.8 : 2.1) : 0.25;
        if (g.lights[0]) g.lights[0].emissiveIntensity = hl;
        if (g.lights[1]) g.lights[1].emissiveIntensity = on ? 1.5 : 0.35;
      };

      if (g.phase === 'walk_to_garage') {
        setGarageOpen(0);
        setCarLights(false);
        g.girl.mesh.visible = true;
        g.boy.mesh.visible = true;
        const targetGX = g.garageX - 0.35;
        const targetBX = g.garageX + 0.35;
        const dx = targetGX - g.girl.mesh.position.x;
        const dz = apronZ - g.girl.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.14) {
          const step = Math.min(dist, dt * 1.6);
          const nx = dx / dist;
          const nz = dz / dist;
          g.girl.mesh.position.x += nx * step;
          g.girl.mesh.position.z += nz * step;
          g.boy.mesh.position.set(g.girl.mesh.position.x + 0.7, 0.03, g.girl.mesh.position.z + 0.12);
          const face = Math.atan2(nx, nz);
          g.girl.mesh.rotation.y = face;
          g.boy.mesh.rotation.y = face;
          applyMiniStride(g.girl, signalClock * 7.2, 0.44);
          applyMiniStride(g.boy, signalClock * 7.2 + 0.6, 0.44);
        } else {
          g.girl.mesh.position.set(targetGX, 0.03, apronZ);
          g.boy.mesh.position.set(targetBX, 0.03, apronZ);
          g.girl.mesh.rotation.y = g.dirZ === 1 ? Math.PI : 0;
          g.boy.mesh.rotation.y = g.dirZ === 1 ? Math.PI : 0;
          g.phase = 'open_garage';
          g.progress = 0;
        }
      } else if (g.phase === 'open_garage') {
        g.girl.mesh.visible = true;
        g.boy.mesh.visible = true;
        g.progress = Math.min(1, g.progress + dt * 0.8);
        setGarageOpen(g.progress);
        resetMiniPose(g.girl);
        resetMiniPose(g.boy);
        // Girl playfully raises hand tapping the garage remote!
        g.girl.rightArm.rotation.x = -1.2;
        if (g.progress >= 1) {
          g.phase = 'walk_to_car';
          g.timer = 0;
        }
      } else if (g.phase === 'walk_to_car') {
        setGarageOpen(1);
        g.girl.mesh.visible = true;
        g.boy.mesh.visible = true;
        const targetZ = g.garageZ + g.dirZ * 0.25;
        const dz = targetZ - g.girl.mesh.position.z;
        if (Math.abs(dz) > 0.16) {
          const zStep = Math.sign(dz) * Math.min(Math.abs(dz), dt * 1.35);
          g.girl.mesh.position.x = THREE.MathUtils.damp(g.girl.mesh.position.x, g.garageX - 1.05, 5, dt);
          g.boy.mesh.position.x = THREE.MathUtils.damp(g.boy.mesh.position.x, g.garageX + 1.05, 5, dt);
          g.girl.mesh.position.z += zStep;
          g.boy.mesh.position.z += zStep;
          g.girl.mesh.rotation.y = g.dirZ === 1 ? Math.PI : 0;
          g.boy.mesh.rotation.y = g.dirZ === 1 ? Math.PI : 0;
          applyMiniStride(g.girl, signalClock * 6.5, 0.4);
          applyMiniStride(g.boy, signalClock * 6.5 + 0.5, 0.4);
        } else {
          // Couple boards the car!
          g.timer += dt;
          resetMiniPose(g.girl);
          resetMiniPose(g.boy);
          if (g.timer >= 0.35) {
            g.girl.mesh.visible = false;
            g.boy.mesh.visible = false;
            setCarLights(true);
            g.carSpeed = 0;
            g.phase = 'drive_out';
          }
        }
      } else if (g.phase === 'drive_out') {
        setGarageOpen(1);
        setCarLights(true);
        g.carSpeed = THREE.MathUtils.damp(g.carSpeed, 4.8, 3.0, dt);
        g.carZ += g.dirZ * g.carSpeed * dt;
        g.car.position.set(g.garageX, 0.03, g.carZ);
        g.car.rotation.y = garageExitRot;
        for (const w of g.wheels) w.rotation.z -= (g.carSpeed * dt) / 0.36;
        if (Math.abs(g.carZ - carOutZ) <= 0.35) {
          g.carZ = carOutZ;
          g.carX = g.garageX;
          g.phase = 'turn_to_road';
          g.progress = 0;
        }
      } else if (g.phase === 'turn_to_road') {
        setGarageOpen(THREE.MathUtils.damp(1 - (g.garageDoor.scale.y - 0.12) / 0.88, 0, 2, dt));
        g.progress = Math.min(1, g.progress + dt * 1.45);
        g.car.rotation.y = lerpAngle(g.car.rotation.y, targetRoadRot, dt * 4.5);
        g.carX += g.roadDirX * 5.2 * dt;
        g.car.position.set(g.carX, 0.03, g.carZ);
        for (const w of g.wheels) w.rotation.z -= (5.2 * dt) / 0.36;
        if (g.progress >= 1) {
          g.car.rotation.y = targetRoadRot;
          g.phase = 'cruise';
        }
      } else if (g.phase === 'cruise') {
        g.garageDoor.scale.y = THREE.MathUtils.damp(g.garageDoor.scale.y, 1, 3.2, dt);
        g.garageDoor.position.y = THREE.MathUtils.damp(g.garageDoor.position.y, doorBaseY, 3.2, dt);
        g.carSpeed = THREE.MathUtils.damp(g.carSpeed, 8.2, 2.5, dt);
        g.carX += g.roadDirX * g.carSpeed * dt;
        g.car.position.set(g.carX, 0.03, g.carZ);
        for (const w of g.wheels) w.rotation.z -= (g.carSpeed * dt) / 0.36;
        if (g.carX > g.roadMaxX || g.carX < g.roadMinX) {
          // Wrap behind fog & approach back home to park inside the garage!
          g.carX = g.roadDirX === 1 ? g.roadMinX + 1 : g.roadMaxX - 1;
          g.phase = 'return_turn';
        }
      } else if (g.phase === 'return_turn') {
        g.carSpeed = THREE.MathUtils.damp(g.carSpeed, 6.4, 2.5, dt);
        const distToDrive = (g.garageX - g.carX) * g.roadDirX;
        if (distToDrive > 0.6) {
          g.carX += g.roadDirX * g.carSpeed * dt;
          g.car.position.set(g.carX, 0.03, g.carZ);
          if (distToDrive < 9.0) {
            // Roll garage door back open as the car pulls up!
            setGarageOpen(1 - distToDrive / 9.0);
          }
          for (const w of g.wheels) w.rotation.z -= (g.carSpeed * dt) / 0.36;
        } else {
          setGarageOpen(1);
          g.carX = g.garageX;
          g.phase = 'drive_in';
        }
      } else if (g.phase === 'drive_in') {
        setGarageOpen(1);
        g.car.rotation.y = lerpAngle(g.car.rotation.y, g.dirZ === 1 ? Math.PI / 2 : -Math.PI / 2, dt * 5.0);
        const dz = g.garageZ - g.carZ;
        if (Math.abs(dz) > 0.2) {
          const step = Math.sign(dz) * Math.min(Math.abs(dz), dt * 4.4);
          g.carZ += step;
          g.car.position.set(g.garageX, 0.03, g.carZ);
          for (const w of g.wheels) w.rotation.z -= (4.4 * dt) / 0.36;
        } else {
          g.carZ = g.garageZ;
          g.car.position.set(g.garageX, 0.03, g.garageZ);
          g.car.rotation.y = garageExitRot;
          setCarLights(false);
          // Couple steps out of the parked car!
          g.girl.mesh.position.set(g.garageX - 1.05, 0.03, g.garageZ + g.dirZ * 0.25);
          g.boy.mesh.position.set(g.garageX + 1.05, 0.03, g.garageZ + g.dirZ * 0.25);
          g.girl.mesh.visible = true;
          g.boy.mesh.visible = true;
          g.phase = 'exit_car';
        }
      } else if (g.phase === 'exit_car') {
        const dz = apronZ - g.girl.mesh.position.z;
        if (Math.abs(dz) > 0.16) {
          const step = Math.sign(dz) * Math.min(Math.abs(dz), dt * 1.45);
          g.girl.mesh.position.x = THREE.MathUtils.damp(g.girl.mesh.position.x, g.garageX - 0.35, 4, dt);
          g.boy.mesh.position.x = THREE.MathUtils.damp(g.boy.mesh.position.x, g.garageX + 0.35, 4, dt);
          g.girl.mesh.position.z += step;
          g.boy.mesh.position.z += step;
          g.girl.mesh.rotation.y = g.dirZ === 1 ? 0 : Math.PI;
          g.boy.mesh.rotation.y = g.dirZ === 1 ? 0 : Math.PI;
          applyMiniStride(g.girl, signalClock * 6.8, 0.42);
          applyMiniStride(g.boy, signalClock * 6.8 + 0.5, 0.42);
        } else {
          g.phase = 'close_garage';
          g.progress = 1;
        }
      } else if (g.phase === 'close_garage') {
        g.progress = Math.max(0, g.progress - dt * 0.85);
        setGarageOpen(g.progress);
        resetMiniPose(g.girl);
        resetMiniPose(g.boy);
        if (g.progress <= 0) {
          g.phase = 'walk_home';
        }
      } else if (g.phase === 'walk_home') {
        const targetX = g.houseDoorX;
        const targetZ = g.houseDoorZ + g.dirZ * 0.9;
        const dx = targetX - g.girl.mesh.position.x;
        const dz = targetZ - g.girl.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.18) {
          const step = Math.min(dist, dt * 1.6);
          const nx = dx / dist;
          const nz = dz / dist;
          g.girl.mesh.position.x += nx * step;
          g.girl.mesh.position.z += nz * step;
          g.boy.mesh.position.set(g.girl.mesh.position.x + 0.55, 0.03, g.girl.mesh.position.z + 0.1);
          const face = Math.atan2(nx, nz);
          g.girl.mesh.rotation.y = face;
          g.boy.mesh.rotation.y = face;
          applyMiniStride(g.girl, signalClock * 7.2, 0.44);
          applyMiniStride(g.boy, signalClock * 7.2 + 0.5, 0.44);
        } else {
          g.girl.mesh.visible = false;
          g.boy.mesh.visible = false;
          g.phase = 'idle';
          g.timer = 0;
        }
      } else {
        g.timer += dt;
        if (g.timer >= 1.8) {
          g.phase = 'walk_to_garage';
        }
      }
    }

    // Smooth camera preset glide, cinematic drone flythrough, or counter-clockwise (wamarthawa) 360° walkaround
    if (droneActive) {
      droneElapsed += dt;
      const u = Math.min(1, droneElapsed / droneDuration);
      const pose = dronePose(u);
      camera.position.set(pose.x, pose.y, pose.z);
      controls.target.set(pose.tx, pose.ty, pose.tz);
      if (u >= 1) {
        droneActive = false;
        onDroneFinish?.();
      }
    } else if (walkaroundActive) {
      walkaroundAngle -= dt * 0.18;
      const r = 24.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, Math.sin(walkaroundAngle) * r, 3.0, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, Math.cos(walkaroundAngle) * r, 3.0, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 7.6, 3.0, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, 0.4, 3.0, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, 3.8, 3.0, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, 0.4, 3.0, dt);
    } else if (transitionTargetPos && transitionTargetLook) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, transitionTargetPos.x, 5.0, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, transitionTargetPos.y, 5.0, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, transitionTargetPos.z, 5.0, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, transitionTargetLook.x, 5.0, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, transitionTargetLook.y, 5.0, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, transitionTargetLook.z, 5.0, dt);
      if (camera.position.distanceTo(transitionTargetPos) < 0.08) {
        transitionTargetPos = null;
        transitionTargetLook = null;
      }
    }

    controls.update();
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    setFinish(finish: RoofFinish) {
      currentFinish = finish;
      const texSet = createRoofTextureSet(finish, anisotropy);
      for (const mat of house.roofMaterials) {
        if (mat.map) mat.map.dispose();
        if (mat.bumpMap) mat.bumpMap.dispose();
        mat.map = texSet.map;
        mat.bumpMap = texSet.bumpMap;
        mat.bumpScale = finish.pattern === 'zinc' ? 0.085 : 0.065;
        mat.roughness = finish.roughness;
        mat.metalness = finish.metalness;
        mat.needsUpdate = true;
      }
      house.ridgeMaterial.color.set(finish.ridgeColor);
      house.ridgeMaterial.roughness = Math.min(1, finish.roughness + 0.08);
      house.ridgeMaterial.metalness = finish.metalness;
    },
    setEnvironment(envId: EnvironmentId) {
      scene.remove(env.group);
      env.dispose();
      env = buildEnvironment(envId, anisotropy);
      scene.add(env.group);
      applyLightingToScene(currentLighting);
    },
    setLighting(preset: LightingPresetId) {
      applyLightingToScene(preset);
    },
    setCameraPreset(preset: CameraPresetId) {
      activePreset = preset;
      droneActive = false;
      if (preset === 'walkaround') {
        walkaroundActive = true;
        walkaroundAngle = Math.atan2(camera.position.x, camera.position.z);
        transitionTargetPos = null;
        transitionTargetLook = null;
      } else {
        walkaroundActive = false;
        transitionTargetPos = CAMERA_PRESETS[activePreset].pos.clone();
        transitionTargetLook = CAMERA_PRESETS[activePreset].target.clone();
      }
    },
    startDroneTour(durationSeconds: number, onFinish?: () => void) {
      walkaroundActive = false;
      transitionTargetPos = null;
      transitionTargetLook = null;
      droneActive = true;
      droneElapsed = 0;
      droneDuration = Math.max(8, durationSeconds);
      onDroneFinish = onFinish;
    },
    captureSnapshot() {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },
    setHouseProfile(profile: HouseProfile) {
      currentProfile = profile;
      scene.remove(house.group);
      house.dispose();
      house = buildArchitecturalHouse(currentProfile, currentFinish, anisotropy);
      scene.add(house.group);
      applyLightingToScene(currentLighting);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      house.dispose();
      env.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
