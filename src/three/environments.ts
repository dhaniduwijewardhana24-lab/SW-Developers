import * as THREE from 'three';
import type { EnvironmentId } from '../data/roofData';
import {
  createAsphaltTexture,
  createGrassTexture,
  createWallTexture,
} from './textures';
import { createTagGame, type TagGame } from './yardSim';

export interface AnimatedCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  direction: 1 | -1;
  lanePos: number;
  coord: number;
  speed: number;
  maxSpeed: number;
  minBound: number;
  maxBound: number;
  stopLine: number;
  wheels: THREE.Mesh[];
  lights: THREE.MeshStandardMaterial[];
}

export interface AnimatedPerson {
  mesh: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  axis: 'x' | 'z';
  direction: 1 | -1;
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
  range: number;
  mode: 'walk' | 'play_ball' | 'jog';
  phone?: boolean;
}

export interface TrafficSignal {
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
  walkMat: THREE.MeshStandardMaterial;
  axis: 'x' | 'z';
}

export interface HouseVisitor {
  person: Omit<AnimatedPerson, 'axis' | 'direction' | 'baseX' | 'baseZ' | 'phase' | 'speed' | 'range' | 'mode'>;
  doorPivot: THREE.Group;
  doorX: number;
  doorZ: number;
  dirZ: 1 | -1; // +1 faces +Z outward (north side houses), -1 faces -Z outward (south side houses)
  walkDist: number;
  phase: 'to_house' | 'open_in' | 'enter' | 'inside' | 'open_out' | 'exit' | 'away';
  timer: number;
  progress: number;
  speed: number;
}

export interface GarageDeparture {
  garageDoor: THREE.Mesh;
  car: THREE.Group;
  wheels: THREE.Mesh[];
  lights: THREE.MeshStandardMaterial[];
  girl: Omit<AnimatedPerson, 'axis' | 'direction' | 'baseX' | 'baseZ' | 'phase' | 'speed' | 'range' | 'mode'>;
  boy: Omit<AnimatedPerson, 'axis' | 'direction' | 'baseX' | 'baseZ' | 'phase' | 'speed' | 'range' | 'mode'>;
  garageX: number;
  garageZ: number;
  houseDoorX: number;
  houseDoorZ: number;
  dirZ: 1 | -1; // +1 drives toward +Z to reach road, -1 drives toward -Z
  roadZ: number;
  roadDirX: 1 | -1;
  roadMinX: number;
  roadMaxX: number;
  carX: number;
  carZ: number;
  carSpeed: number;
  phase:
    | 'walk_to_garage'
    | 'open_garage'
    | 'walk_to_car'
    | 'drive_out'
    | 'turn_to_road'
    | 'cruise'
    | 'return_turn'
    | 'drive_in'
    | 'exit_car'
    | 'close_garage'
    | 'walk_home'
    | 'idle';
  timer: number;
  progress: number;
}

export interface BuiltEnvironment {
  group: THREE.Group;
  streetLightGlows: THREE.MeshStandardMaterial[];
  neighbourWindowMats: THREE.MeshStandardMaterial[];
  headlightBeams: THREE.MeshBasicMaterial[];
  taillightHalos: THREE.MeshBasicMaterial[];
  belishaMats: THREE.MeshStandardMaterial[];
  nightPointLights: THREE.PointLight[];
  cars: AnimatedCar[];
  people: AnimatedPerson[];
  houseVisitors: HouseVisitor[];
  garageDepartures: GarageDeparture[];
  signals: TrafficSignal[];
  birds: Array<{ mesh: THREE.Group; angle: number; radius: number; height: number; speed: number }>;
  basketball?: { mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number };
  tagGame?: TagGame;
  tagKids: Array<Omit<AnimatedPerson, 'axis' | 'direction' | 'baseX' | 'baseZ' | 'phase' | 'speed' | 'range' | 'mode'>>;
  dispose: () => void;
}

function buildTree(
  scale: number,
  pine: boolean,
  leafColor: string
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4E3B2C', roughness: 0.94 });
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.88 });

  if (pine) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 7.2 * scale, 8),
      trunkMat
    );
    trunk.position.y = 3.6 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    for (let i = 0; i < 4; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry((2.4 - i * 0.42) * scale, (3.2 - i * 0.35) * scale, 8),
        leafMat
      );
      cone.position.y = (5.0 + i * 1.65) * scale;
      cone.castShadow = true;
      g.add(cone);
    }
  } else {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2 * scale, 0.34 * scale, 4.2 * scale, 8),
      trunkMat
    );
    trunk.position.y = 2.1 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    const offsets: Array<[number, number, number, number]> = [
      [0, 5.2, 0, 2.25],
      [-1.35, 4.65, 0.8, 1.55],
      [1.4, 4.8, -0.6, 1.6],
      [0.4, 6.2, 0.7, 1.45],
      [-0.7, 5.8, -0.8, 1.4],
    ];
    for (const [x, y, z, r] of offsets) {
      const canopy = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r * scale, 1),
        leafMat
      );
      canopy.position.set(x * scale, y * scale, z * scale);
      canopy.castShadow = true;
      canopy.receiveShadow = true;
      g.add(canopy);
    }
  }
  return g;
}

function buildPerson(
  shirtColor: string,
  pantsColor: string,
  skinColor = '#E2B89B',
  scale = 1,
  options?: { isGirl?: boolean; hairColor?: string; phone?: boolean }
): Omit<AnimatedPerson, 'axis' | 'direction' | 'baseX' | 'baseZ' | 'phase' | 'speed' | 'range' | 'mode'> {
  const g = new THREE.Group();
  const isGirl = options?.isGirl ?? false;
  const hairHex = options?.hairColor ?? (isGirl ? '#3A2318' : '#2F2620');

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: isGirl ? '#F4D5C6' : pantsColor, roughness: 0.88 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.76 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: isGirl ? '#FFFFFF' : '#262930', roughness: 0.7 });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), isGirl ? skinMat : pantsMat);
  leftLeg.position.set(-0.09, 0.34, 0);
  leftLeg.castShadow = true;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.22), shoeMat);
  leftShoe.position.set(0, -0.3, 0.04);
  leftLeg.add(leftShoe);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), isGirl ? skinMat : pantsMat);
  rightLeg.position.set(0.09, 0.34, 0);
  rightLeg.castShadow = true;
  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.22), shoeMat);
  rightShoe.position.set(0, -0.3, 0.04);
  rightLeg.add(rightShoe);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(isGirl ? 0.36 : 0.42, 0.56, 0.23), shirtMat);
  torso.position.y = 0.96;
  torso.castShadow = true;

  if (isGirl) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 0.36, 10), skirtMat);
    skirt.position.y = 0.64;
    skirt.castShadow = true;
    g.add(skirt);
  }

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), shirtMat);
  leftArm.position.set(-0.26, 0.95, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), shirtMat);
  rightArm.position.set(0.26, 0.95, 0);

  if (options?.phone) {
    // Sleek handheld smartphone with glowing screen angled toward the walker's face
    const phoneBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.16, 0.02),
      new THREE.MeshStandardMaterial({ color: '#14171D', roughness: 0.25, metalness: 0.8 })
    );
    phoneBody.position.set(0, -0.27, 0.07);
    phoneBody.rotation.x = -0.35;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.07, 0.135),
      new THREE.MeshStandardMaterial({
        color: '#E6F4FF',
        emissive: new THREE.Color('#7CC8FF'),
        emissiveIntensity: 1.65,
      })
    );
    screen.position.z = 0.012;
    phoneBody.add(screen);
    rightArm.add(phoneBody);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 12), skinMat);
  head.position.y = 1.45;
  head.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.185, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.y = 1.47;

  if (isGirl) {
    // Twin playful pigtails + bow ribbons
    const ribbonMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
    for (const sx of [-0.19, 0.19]) {
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), hairMat);
      tail.position.set(sx, 1.44, -0.05);
      tail.scale.set(0.9, 1.35, 0.9);
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.06), ribbonMat);
      bow.position.set(sx * 0.85, 1.52, -0.04);
      g.add(tail, bow);
    }
  }

  g.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, hair);
  g.scale.setScalar(scale);

  return { mesh: g, leftLeg, rightLeg, leftArm, rightArm, phone: options?.phone };
}

function buildVehicle(
  bodyColor: string,
  kind: 'sedan' | 'suv' | 'taxi' | 'van' | 'bus',
  headlightBeams: THREE.MeshBasicMaterial[],
  taillightHalos: THREE.MeshBasicMaterial[],
  busWindowMats?: THREE.MeshStandardMaterial[]
): { mesh: THREE.Group; wheels: THREE.Mesh[]; lights: THREE.MeshStandardMaterial[] } {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: kind === 'bus' ? 0.3 : 0.24,
    metalness: kind === 'bus' ? 0.25 : 0.62,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1E2936',
    roughness: 0.1,
    metalness: 0.82,
    emissive: new THREE.Color('#FFD996'),
    emissiveIntensity: 0,
  });
  if (kind === 'bus' && busWindowMats) {
    busWindowMats.push(glassMat);
  }
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1A1C20', roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#BFC4CC', roughness: 0.3, metalness: 0.85 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#FFF8E0',
    emissive: new THREE.Color('#FFE8A6'),
    emissiveIntensity: 0.4,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#E62626',
    emissive: new THREE.Color('#FF2A2A'),
    emissiveIntensity: 0.55,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#FFE9B5',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  headlightBeams.push(beamMat);

  const haloMat = new THREE.MeshBasicMaterial({
    color: '#FF2D2D',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  taillightHalos.push(haloMat);

  const length = kind === 'bus' ? 8.8 : kind === 'van' ? 4.9 : kind === 'suv' ? 4.65 : 4.35;
  const width = kind === 'bus' ? 2.38 : kind === 'van' ? 2.02 : 1.88;
  const chassisH = kind === 'bus' ? 3.55 : kind === 'van' ? 1.5 : kind === 'suv' ? 0.82 : 0.62;
  const cabinH = kind === 'bus' ? 0 : kind === 'van' ? 0.65 : kind === 'suv' ? 0.72 : 0.58;

  if (kind === 'bus') {
    // Classic Red London Double-Decker Bus
    const body = new THREE.Mesh(new THREE.BoxGeometry(length, chassisH, width), bodyMat);
    body.position.y = 0.42 + chassisH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(length + 0.04, 0.14, width + 0.04),
      new THREE.MeshStandardMaterial({ color: '#F5EFE6', roughness: 0.45 })
    );
    stripe.position.y = 2.16;
    g.add(stripe);

    // Lower & upper deck windows
    for (const wy of [1.48, 3.05]) {
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(length * 0.88, 0.92, width + 0.05), glassMat);
      sideWin.position.set(0, wy, 0);
      g.add(sideWin);
    }
    const frontUpperWin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.88, width * 0.84), glassMat);
    frontUpperWin.position.set(length / 2 + 0.01, 3.05, 0);
    const frontLowerWin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, width * 0.84), glassMat);
    frontLowerWin.position.set(length / 2 + 0.01, 1.48, 0);
    const destBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.34, width * 0.62),
      new THREE.MeshStandardMaterial({
        color: '#FFD966',
        emissive: new THREE.Color('#FFC32B'),
        emissiveIntensity: 0.85,
      })
    );
    destBand.position.set(length / 2 + 0.02, 2.28, 0);
    g.add(frontUpperWin, frontLowerWin, destBand);
  } else {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(length, chassisH, width), bodyMat);
    chassis.position.y = 0.38 + chassisH / 2;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    g.add(chassis);

    if (kind !== 'van') {
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(length * 0.54, cabinH, width * 0.88),
        bodyMat
      );
      cabin.position.set(kind === 'suv' ? -0.3 : -0.15, 0.38 + chassisH + cabinH / 2 - 0.04, 0);
      cabin.castShadow = true;
      const winBand = new THREE.Mesh(
        new THREE.BoxGeometry(length * 0.51, cabinH * 0.72, width * 0.9),
        glassMat
      );
      winBand.position.copy(cabin.position);
      g.add(cabin, winBand);
    } else {
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, width * 0.88), glassMat);
      windshield.position.set(length / 2 - 0.06, 1.48, 0);
      g.add(windshield);
    }

    if (kind === 'taxi') {
      // Classic London Black Cab amber TAXI light
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.16, 0.68),
        new THREE.MeshStandardMaterial({
          color: '#FFB703',
          emissive: new THREE.Color('#FFA500'),
          emissiveIntensity: 0.95,
        })
      );
      sign.position.set(0.35, 0.38 + chassisH + cabinH + 0.05, 0);
      g.add(sign);
    }
  }

  // Headlights, soft volumetric headlight beam cones & taillight halos for Night View
  for (const zOff of [-width * 0.34, width * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.17, 0.34), headlightMat);
    hl.position.set(length / 2 + 0.02, 0.74, zOff);

    const beamGeo = new THREE.ConeGeometry(1.15, 6.2, 10, 1, true);
    beamGeo.rotateZ(Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(length / 2 + 3.15, 0.52, zOff);
    beam.rotation.z = -0.06;

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.36), taillightMat);
    tl.position.set(-length / 2 - 0.02, 0.76, zOff);

    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.55), haloMat);
    halo.position.set(-length / 2 - 0.08, 0.76, zOff);
    halo.rotation.y = Math.PI / 2;

    g.add(hl, beam, tl, halo);
  }

  const wheels: THREE.Mesh[] = [];
  const wheelXs = kind === 'bus' ? [-length * 0.33, length * 0.32] : [-length * 0.32, length * 0.32];
  const wheelZ = width / 2 + 0.02;
  const wheelRadius = kind === 'bus' ? 0.44 : 0.36;
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.25, 14);
  wheelGeo.rotateX(Math.PI / 2);
  for (const x of wheelXs) {
    for (const z of [-wheelZ, wheelZ]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(x, wheelRadius, z);
      wheel.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.54, wheelRadius * 0.54, 0.27, 8), rimMat);
      rim.rotation.x = Math.PI / 2;
      wheel.add(rim);
      g.add(wheel);
      wheels.push(wheel);
    }
  }

  return { mesh: g, wheels, lights: [headlightMat, taillightMat] };
}

function buildAmericanHouse(
  sidingHex: string,
  roofHex: string,
  width: number,
  depth: number,
  stories: number,
  anisotropy: number,
  neighbourWindowMats: THREE.MeshStandardMaterial[],
  options?: { withGarage?: boolean; doorColor?: string }
): {
  group: THREE.Group;
  doorPivot: THREE.Group;
  doorLocalX: number;
  garageDoor?: THREE.Mesh;
  garageLocalX?: number;
} {
  const g = new THREE.Group();
  const withGarage = options?.withGarage ?? false;
  const sidingTex = createWallTexture('clapboard', sidingHex, anisotropy, 2.2, 2);
  const sidingMat = new THREE.MeshStandardMaterial({
    map: sidingTex.map,
    bumpMap: sidingTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.84,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.72, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#F0ECE4', roughness: 0.56 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#23303E',
    roughness: 0.14,
    metalness: 0.7,
    emissive: new THREE.Color('#FFD28A'),
    emissiveIntensity: 0,
  });
  const foyerMat = new THREE.MeshStandardMaterial({
    color: '#EDE0C8',
    roughness: 0.9,
    emissive: new THREE.Color('#FFCA78'),
    emissiveIntensity: 0.65,
  });
  const garageIntMat = new THREE.MeshStandardMaterial({
    color: '#2A2D34',
    roughness: 0.92,
    emissive: new THREE.Color('#FFD08A'),
    emissiveIntensity: 0.28,
  });
  neighbourWindowMats.push(glassMat, foyerMat, garageIntMat);

  const wallH = stories * 2.85;
  const doorLocalX = withGarage ? -width * 0.22 : 0;
  const garageLocalX = width * 0.23;

  if (withGarage) {
    // Build hollow recessed garage bay on the right half so cars truly park INSIDE & drive out!
    const gBayW = 3.2;
    const gBayH = 2.38;
    const gBayD = 5.2;
    const upperH = wallH - gBayH;

    // Upper floor solid volume spanning full width
    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(width, upperH, depth), sidingMat);
    upperBody.position.y = gBayH + upperH / 2;
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    g.add(upperBody);

    // Ground floor left house volume (to the left of the garage opening)
    const leftEdge = garageLocalX - gBayW / 2;
    const leftW = leftEdge - -width / 2;
    const leftBody = new THREE.Mesh(new THREE.BoxGeometry(leftW, gBayH, depth), sidingMat);
    leftBody.position.set(-width / 2 + leftW / 2, gBayH / 2, 0);
    leftBody.castShadow = true;
    leftBody.receiveShadow = true;
    g.add(leftBody);

    // Ground floor right pier beside garage opening
    const rightStart = garageLocalX + gBayW / 2;
    const rightW = width / 2 - rightStart;
    if (rightW > 0.1) {
      const rightPier = new THREE.Mesh(new THREE.BoxGeometry(rightW, gBayH, depth), sidingMat);
      rightPier.position.set(rightStart + rightW / 2, gBayH / 2, 0);
      rightPier.castShadow = true;
      rightPier.receiveShadow = true;
      g.add(rightPier);
    }

    // Ground floor rear wall behind garage bay
    const rearD = Math.max(0.4, depth - gBayD);
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(gBayW + 0.1, gBayH, rearD), sidingMat);
    rearWall.position.set(garageLocalX, gBayH / 2, -depth / 2 + rearD / 2);
    g.add(rearWall);

    // Warm lit garage interior liner so opening reveals a realistic garage interior
    const bayBack = new THREE.Mesh(new THREE.BoxGeometry(gBayW, gBayH, 0.08), garageIntMat);
    bayBack.position.set(garageLocalX, gBayH / 2, depth / 2 - gBayD + 0.06);
    const bayCeil = new THREE.Mesh(new THREE.BoxGeometry(gBayW, 0.08, gBayD), garageIntMat);
    bayCeil.position.set(garageLocalX, gBayH - 0.04, depth / 2 - gBayD / 2);
    g.add(bayBack, bayCeil);

    // Garage trim surround
    const gtTop = new THREE.Mesh(new THREE.BoxGeometry(gBayW + 0.28, 0.16, 0.2), trimMat);
    gtTop.position.set(garageLocalX, gBayH + 0.04, depth / 2 + 0.05);
    const gtLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, gBayH + 0.1, 0.2), trimMat);
    gtLeft.position.set(garageLocalX - gBayW / 2 - 0.07, gBayH / 2, depth / 2 + 0.05);
    const gtRight = gtLeft.clone();
    gtRight.position.x = garageLocalX + gBayW / 2 + 0.07;
    g.add(gtTop, gtLeft, gtRight);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, wallH, depth), sidingMat);
    body.position.y = wallH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
  }

  // Rolling sectional garage door (animated vertically in roofScene.ts!)
  let garageDoor: THREE.Mesh | undefined;
  if (withGarage) {
    const gDoorMat = new THREE.MeshStandardMaterial({ color: '#EAE6DE', roughness: 0.48, metalness: 0.1 });
    garageDoor = new THREE.Mesh(new THREE.BoxGeometry(3.16, 2.3, 0.1), gDoorMat);
    garageDoor.position.set(garageLocalX, 1.15, depth / 2 + 0.04);
    garageDoor.castShadow = true;
    // Horizontal embossed sectional ribs
    const ribMat = new THREE.MeshStandardMaterial({ color: '#C4BFB5', roughness: 0.6 });
    for (const ry of [-0.65, -0.1, 0.45]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.05, 0.12), ribMat);
      rib.position.y = ry;
      garageDoor.add(rib);
    }
    g.add(garageDoor);
  }

  // Gable roof
  const roofH = Math.min(3.4, depth * 0.42);
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 - 0.35, 0);
  shape.lineTo(width / 2 + 0.35, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: depth + 0.7, bevelEnabled: false });
  roofGeo.translate(0, 0, -(depth + 0.7) / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.rotation.y = Math.PI / 2;
  roof.scale.set(depth / (width + 0.7), 1, (width + 0.7) / (depth + 0.7));
  roof.position.y = wallH;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Front porch & columns (sized around the front door side when garage is present)
  const porchW = withGarage ? width * 0.46 : width * 0.76;
  const porchCenterX = withGarage ? doorLocalX : 0;
  const porch = new THREE.Mesh(new THREE.BoxGeometry(porchW, 0.25, 1.8), trimMat);
  porch.position.set(porchCenterX, 0.125, depth / 2 + 0.9);
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.2, 0.14, 1.95), roofMat);
  porchRoof.position.set(porchCenterX, 2.7, depth / 2 + 0.9);
  porchRoof.rotation.x = 0.2;
  const colOffsets = withGarage ? [-porchW * 0.4, porchW * 0.4] : [-width * 0.3, 0, width * 0.3];
  for (const cx of colOffsets) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.55, 0.18), trimMat);
    col.position.set(porchCenterX + cx, 1.4, depth / 2 + 1.65);
    g.add(col);
  }
  g.add(porch, porchRoof);

  // Warm glowing interior foyer behind the hinged front door
  const foyer = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.08, 0.04), foyerMat);
  foyer.position.set(doorLocalX, 1.16, depth / 2 + 0.03);
  g.add(foyer);

  // Hinged front door (swings outward cleanly when visitor arrives!)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(doorLocalX - 0.52, 1.16, depth / 2 + 0.1);
  const doorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.04, 2.1, 0.09),
    new THREE.MeshStandardMaterial({ color: options?.doorColor ?? '#4E3424', roughness: 0.55 })
  );
  doorMesh.position.set(0.52, 0, 0);
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#D4A853', metalness: 0.85, roughness: 0.25 })
  );
  knob.position.set(0.9, -0.05, 0.07);
  doorPivot.add(doorMesh, knob);
  g.add(doorPivot);

  // Windows (skip ground floor right window when garage occupies it)
  for (const wx of [-width * 0.28, width * 0.28]) {
    for (let s = 0; s < stories; s++) {
      if (withGarage && s === 0 && wx > 0) continue;
      if (withGarage && s === 0 && wx < 0) continue; // front door occupies left ground bay
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.28, 0.1), glassMat);
      win.position.set(wx, 1.55 + s * 2.85, depth / 2 + 0.03);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.44, 0.06), trimMat);
      frame.position.set(wx, 1.55 + s * 2.85, depth / 2 + 0.01);
      g.add(frame, win);
    }
  }

  return { group: g, doorPivot, doorLocalX, garageDoor, garageLocalX: withGarage ? garageLocalX : undefined };
}

function buildCityBuilding(
  width: number,
  height: number,
  depth: number,
  wallHex: string,
  anisotropy: number,
  neighbourWindowMats: THREE.MeshStandardMaterial[],
  brick = true,
  options?: { withDoorway?: boolean; withMewsGarage?: boolean; doorColor?: string }
): {
  group: THREE.Group;
  doorPivot?: THREE.Group;
  doorLocalX?: number;
  garageDoor?: THREE.Mesh;
  garageLocalX?: number;
} {
  const g = new THREE.Group();
  const withDoor = options?.withDoorway ?? false;
  const withGarage = options?.withMewsGarage ?? false;

  const tex = createWallTexture(brick ? 'brick' : 'stone', wallHex, anisotropy, 2.5, 4);
  const mat = new THREE.MeshStandardMaterial({
    map: tex.map,
    bumpMap: tex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.86,
  });
  const corniceMat = new THREE.MeshStandardMaterial({ color: '#D4CFC5', roughness: 0.72 });
  const winMat = new THREE.MeshStandardMaterial({
    color: '#1F2A38',
    roughness: 0.12,
    metalness: 0.78,
    emissive: new THREE.Color('#FFD28A'),
    emissiveIntensity: 0,
  });
  const foyerMat = new THREE.MeshStandardMaterial({
    color: '#F0E3CC',
    roughness: 0.88,
    emissive: new THREE.Color('#FFCD80'),
    emissiveIntensity: 0.72,
  });
  const garageIntMat = new THREE.MeshStandardMaterial({
    color: '#2A2D34',
    roughness: 0.92,
    emissive: new THREE.Color('#FFD08A'),
    emissiveIntensity: 0.25,
  });
  neighbourWindowMats.push(winMat, foyerMat, garageIntMat);

  const doorLocalX = withGarage ? -width * 0.24 : 0;
  const garageLocalX = width * 0.2;

  if (withGarage) {
    // Hollow recessed London mews garage on ground floor so cars truly emerge!
    const gBayW = 3.2;
    const gBayH = 2.65;
    const gBayD = 5.4;

    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(width, height - gBayH, depth), mat);
    upperBody.position.y = gBayH + (height - gBayH) / 2;
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    g.add(upperBody);

    const leftW = garageLocalX - gBayW / 2 - -width / 2;
    const leftBody = new THREE.Mesh(new THREE.BoxGeometry(leftW, gBayH, depth), mat);
    leftBody.position.set(-width / 2 + leftW / 2, gBayH / 2, 0);
    g.add(leftBody);

    const rightW = width / 2 - (garageLocalX + gBayW / 2);
    if (rightW > 0.1) {
      const rightPier = new THREE.Mesh(new THREE.BoxGeometry(rightW, gBayH, depth), mat);
      rightPier.position.set(garageLocalX + gBayW / 2 + rightW / 2, gBayH / 2, 0);
      g.add(rightPier);
    }

    const rearD = Math.max(0.5, depth - gBayD);
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(gBayW + 0.1, gBayH, rearD), mat);
    rearWall.position.set(garageLocalX, gBayH / 2, -depth / 2 + rearD / 2);
    const bayBack = new THREE.Mesh(new THREE.BoxGeometry(gBayW, gBayH, 0.08), garageIntMat);
    bayBack.position.set(garageLocalX, gBayH / 2, depth / 2 - gBayD + 0.06);
    g.add(rearWall, bayBack);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
  }

  let garageDoor: THREE.Mesh | undefined;
  if (withGarage) {
    const gDoorMat = new THREE.MeshStandardMaterial({ color: '#262B33', roughness: 0.44, metalness: 0.25 });
    garageDoor = new THREE.Mesh(new THREE.BoxGeometry(3.16, 2.38, 0.1), gDoorMat);
    garageDoor.position.set(garageLocalX, 1.19, depth / 2 + 0.04);
    garageDoor.castShadow = true;
    const ribMat = new THREE.MeshStandardMaterial({ color: '#3E4550', roughness: 0.55 });
    for (const ry of [-0.65, -0.1, 0.45]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.05, 0.12), ribMat);
      rib.position.y = ry;
      garageDoor.add(rib);
    }
    g.add(garageDoor);
  }

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.5, depth + 0.5), corniceMat);
  cornice.position.y = height + 0.18;
  g.add(cornice);

  // Storefront awning on ground level
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.9, 0.18, 1.4),
    new THREE.MeshStandardMaterial({ color: '#24342F', roughness: 0.8 })
  );
  awning.position.set(0, 3.2, depth / 2 + 0.6);
  awning.rotation.x = 0.25;
  g.add(awning);

  let doorPivot: THREE.Group | undefined;
  if (withDoor) {
    const foyer = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.04), foyerMat);
    foyer.position.set(doorLocalX, 1.2, depth / 2 + 0.03);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.16), corniceMat);
    frame.position.set(doorLocalX, 2.36, depth / 2 + 0.06);
    doorPivot = new THREE.Group();
    doorPivot.position.set(doorLocalX - 0.55, 1.2, depth / 2 + 0.1);
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.2, 0.09),
      new THREE.MeshStandardMaterial({ color: options?.doorColor ?? '#1E2D3B', roughness: 0.45 })
    );
    doorMesh.position.set(0.55, 0, 0);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#D4A853', metalness: 0.85, roughness: 0.25 })
    );
    knob.position.set(0.95, -0.05, 0.07);
    doorPivot.add(doorMesh, knob);
    g.add(foyer, frame, doorPivot);
  }

  const cols = Math.max(2, Math.floor(width / 2.6));
  const rows = Math.max(2, Math.floor((height - 4) / 3.0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = -width / 2 + ((c + 0.5) / cols) * width;
      const wy = 4.9 + r * 3.0;
      if (wy < height - 1.2) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.65, 0.08), winMat);
        win.position.set(wx, wy, depth / 2 + 0.03);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.2), corniceMat);
        sill.position.set(wx, wy - 0.88, depth / 2 + 0.08);
        g.add(win, sill);
      }
    }
  }

  return { group: g, doorPivot, doorLocalX: withDoor ? doorLocalX : undefined, garageDoor, garageLocalX: withGarage ? garageLocalX : undefined };
}

function buildStreetLamp(
  streetLightGlows: THREE.MeshStandardMaterial[]
): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#20242A', roughness: 0.42, metalness: 0.72 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#FFF4DC',
    emissive: new THREE.Color('#FFCD80'),
    emissiveIntensity: 0.2,
  });
  streetLightGlows.push(glowMat);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.9, 8), poleMat);
  post.position.y = 2.45;
  post.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.1), poleMat);
  arm.position.set(0.5, 4.82, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.3), poleMat);
  head.position.set(1.0, 4.78, 0);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.22), glowMat);
  bulb.position.set(1.0, 4.68, 0);
  g.add(post, arm, head, bulb);
  return g;
}

function buildTrafficLight(
  axis: 'x' | 'z',
  signals: TrafficSignal[]
): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#282C33', roughness: 0.46, metalness: 0.7 });
  const boxMat = new THREE.MeshStandardMaterial({ color: '#1B1E22', roughness: 0.55 });

  const redMat = new THREE.MeshStandardMaterial({ color: '#FF2A2A', emissive: new THREE.Color('#FF1E1E'), emissiveIntensity: 0.15 });
  const amberMat = new THREE.MeshStandardMaterial({ color: '#FFB703', emissive: new THREE.Color('#FFA500'), emissiveIntensity: 0.1 });
  const greenMat = new THREE.MeshStandardMaterial({ color: '#2CE862', emissive: new THREE.Color('#19D651'), emissiveIntensity: 0.9 });
  const walkMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: new THREE.Color('#DCEBFF'), emissiveIntensity: 0.5 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8), poleMat);
  pole.position.y = 2.7;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.14), poleMat);
  arm.position.set(2.1, 5.2, 0);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.32, 0.42), boxMat);
  housing.position.set(3.2, 4.7, 0);
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), redMat);
  red.position.set(3.2, 5.1, 0.18);
  const amber = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), amberMat);
  amber.position.set(3.2, 4.7, 0.18);
  const green = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), greenMat);
  green.position.set(3.2, 4.3, 0.18);

  const walkBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.25), boxMat);
  walkBox.position.set(0.22, 2.35, 0.12);
  const walkIcon = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.04), walkMat);
  walkIcon.position.set(0.22, 2.35, 0.25);

  g.add(pole, arm, housing, red, amber, green, walkBox, walkIcon);
  signals.push({ redMat, amberMat, greenMat, walkMat, axis });
  return g;
}

function buildUKPhoneBox(streetLightGlows: THREE.MeshStandardMaterial[]): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: '#B81D24', roughness: 0.34, metalness: 0.28 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#FFF2CF',
    emissive: new THREE.Color('#FFD27A'),
    emissiveIntensity: 0.3,
  });
  streetLightGlows.push(glowMat);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.35, 0.95), redMat);
  body.position.y = 1.18;
  body.castShadow = true;
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.28, 12), redMat);
  dome.position.y = 2.48;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.45, 0.72), glowMat);
  glass.position.y = 1.38;
  const glassSide = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.45, 0.98), glowMat);
  glassSide.position.y = 1.38;
  g.add(body, dome, glass, glassSide);
  return g;
}

function buildBelishaBeacon(belishaMats: THREE.MeshStandardMaterial[]): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#EFECE6', roughness: 0.6 });
  const blackMat = new THREE.MeshStandardMaterial({ color: '#1B1E24', roughness: 0.55 });
  const globeMat = new THREE.MeshStandardMaterial({
    color: '#FFAA00',
    emissive: new THREE.Color('#FF9E00'),
    emissiveIntensity: 1.0,
  });
  belishaMats.push(globeMat);

  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8),
      i % 2 === 0 ? blackMat : whiteMat
    );
    seg.position.y = 0.21 + i * 0.42;
    seg.castShadow = true;
    g.add(seg);
  }
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), globeMat);
  globe.position.y = 2.7;
  g.add(globe);
  return g;
}

function buildVictorianLamp(streetLightGlows: THREE.MeshStandardMaterial[]): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: '#181C22', roughness: 0.42, metalness: 0.78 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#FFF6DE',
    emissive: new THREE.Color('#FFCA70'),
    emissiveIntensity: 0.25,
  });
  streetLightGlows.push(glowMat);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.8, 8), ironMat);
  base.position.y = 0.4;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 4.1, 8), ironMat);
  post.position.y = 2.65;
  post.castShadow = true;
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.56, 6), glowMat);
  lantern.position.y = 4.92;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.3, 6), ironMat);
  cap.position.y = 5.34;
  g.add(base, post, lantern, cap);
  return g;
}

export function buildEnvironment(
  envId: EnvironmentId,
  anisotropy: number
): BuiltEnvironment {
  const group = new THREE.Group();
  const streetLightGlows: THREE.MeshStandardMaterial[] = [];
  const neighbourWindowMats: THREE.MeshStandardMaterial[] = [];
  const headlightBeams: THREE.MeshBasicMaterial[] = [];
  const taillightHalos: THREE.MeshBasicMaterial[] = [];
  const belishaMats: THREE.MeshStandardMaterial[] = [];
  const nightPointLights: THREE.PointLight[] = [];
  const cars: AnimatedCar[] = [];
  const people: AnimatedPerson[] = [];
  const houseVisitors: HouseVisitor[] = [];
  const garageDepartures: GarageDeparture[] = [];
  const signals: TrafficSignal[] = [];
  const birds: Array<{ mesh: THREE.Group; angle: number; radius: number; height: number; speed: number }> = [];
  const tagKids: Array<Omit<AnimatedPerson, 'axis' | 'direction' | 'baseX' | 'baseZ' | 'phase' | 'speed' | 'range' | 'mode'>> = [];
  let basketball: BuiltEnvironment['basketball'];
  let tagGame: TagGame | undefined;

  // Helper to attach an animated resident/visitor walking up to a neighbouring front door
  const registerVisitor = (
    doorPivot: THREE.Group | undefined,
    doorX: number,
    doorZ: number,
    dirZ: 1 | -1,
    walkDist: number,
    shirt: string,
    pants: string,
    isGirl: boolean,
    skin: string,
    hair: string,
    initialPhase: HouseVisitor['phase'],
    initialTimer: number
  ) => {
    if (!doorPivot) return;
    const person = buildPerson(shirt, pants, skin, isGirl ? 0.92 : 0.96, { isGirl, hairColor: hair });
    person.mesh.position.set(doorX, 0.03, doorZ + dirZ * (walkDist * 0.6));
    group.add(person.mesh);
    houseVisitors.push({
      person,
      doorPivot,
      doorX,
      doorZ,
      dirZ,
      walkDist,
      phase: initialPhase,
      timer: initialTimer,
      progress: 0,
      speed: 1.35,
    });
  };

  // Helper to attach a garage car + girl/boy couple opening the garage door, boarding & driving out!
  const registerGarageDeparture = (
    garageDoor: THREE.Mesh | undefined,
    garageX: number,
    garageZ: number,
    houseDoorX: number,
    houseDoorZ: number,
    dirZ: 1 | -1,
    roadZ: number,
    roadDirX: 1 | -1,
    carColor: string,
    carKind: 'sedan' | 'suv',
    girlColors: [string, string],
    boyColors: [string, string],
    initialPhase: GarageDeparture['phase'],
    initialTimer: number
  ) => {
    if (!garageDoor) return;
    const v = buildVehicle(carColor, carKind, headlightBeams, taillightHalos);
    v.mesh.position.set(garageX, 0.03, garageZ);
    v.mesh.rotation.y = dirZ === 1 ? -Math.PI / 2 : Math.PI / 2;
    group.add(v.mesh);

    const girl = buildPerson(girlColors[0], girlColors[1], '#F0C5A8', 0.92, { isGirl: true, hairColor: '#3A2318' });
    const boy = buildPerson(boyColors[0], boyColors[1], '#E0B292', 0.96, { isGirl: false, hairColor: '#231B16' });
    girl.mesh.position.set(houseDoorX - 0.25, 0.03, houseDoorZ + dirZ * 0.8);
    boy.mesh.position.set(houseDoorX + 0.28, 0.03, houseDoorZ + dirZ * 0.8);
    girl.mesh.visible = false;
    boy.mesh.visible = false;
    group.add(girl.mesh, boy.mesh);

    garageDepartures.push({
      garageDoor,
      car: v.mesh,
      wheels: v.wheels,
      lights: v.lights,
      girl,
      boy,
      garageX,
      garageZ,
      houseDoorX,
      houseDoorZ,
      dirZ,
      roadZ,
      roadDirX,
      roadMinX: -48,
      roadMaxX: 52,
      carX: garageX,
      carZ: garageZ,
      carSpeed: 0,
      phase: initialPhase,
      timer: initialTimer,
      progress: 0,
    });
  };

  const grassTex = createGrassTexture(anisotropy, envId === 'estate');
  const asphaltTex = createAsphaltTexture(anisotropy);
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#D3CFC6', roughness: 0.9 });
  const curbMat = new THREE.MeshStandardMaterial({ color: '#B8B4AC', roughness: 0.88 });
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 });
  const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 });

  // Ground extending smoothly to fog horizon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  group.add(ground);

  // Common straight concrete front walkway & driveway right up to the user's house!
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 12.5), concreteMat);
  walkway.position.set(-1.9, 0.02, 11.4);
  walkway.receiveShadow = true;
  group.add(walkway);

  const driveway = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.07, 13.5), concreteMat);
  driveway.position.set(6.75, 0.025, 11.35);
  driveway.receiveShadow = true;
  group.add(driveway);

  // Neat clipped boxwood hedges & perennial planting beds directly matching the reference photo
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#39552D', roughness: 0.92 });
  const mulchMat = new THREE.MeshStandardMaterial({ color: '#4E3C2D', roughness: 0.96 });
  const flowerMats = [
    new THREE.MeshStandardMaterial({ color: '#E9EDE4', roughness: 0.82 }), // hydrangeas
    new THREE.MeshStandardMaterial({ color: '#9D88B8', roughness: 0.84 }), // lavender
    new THREE.MeshStandardMaterial({ color: '#D6A1B0', roughness: 0.84 }), // soft pink perennials
  ];

  const leftBed = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.06, 2.2), mulchMat);
  leftBed.position.set(-6.4, 0.02, 6.2);
  const rightBed = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 1.8), mulchMat);
  rightBed.position.set(1.6, 0.02, 6.4);
  group.add(leftBed, rightBed);

  for (let i = 0; i < 6; i++) {
    const bush = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.72), hedgeMat);
    bush.position.set(-9.6 + i * 1.15, 0.31, 6.55);
    bush.castShadow = true;
    bush.receiveShadow = true;
    group.add(bush);
  }
  for (let i = 0; i < 3; i++) {
    const bush = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.58, 0.72), hedgeMat);
    bush.position.set(0.55 + i * 1.05, 0.29, 6.75);
    bush.castShadow = true;
    group.add(bush);
  }
  for (let i = 0; i < 8; i++) {
    const bloom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32 + (i % 2) * 0.08, 0),
      flowerMats[i % flowerMats.length]
    );
    bloom.position.set(-9.2 + i * 0.92, 0.42, 5.55);
    group.add(bloom);
  }

  // Front hedge edging framing the lawn
  for (const hx of [-7.5, -5.2, -3.5, 0.8, 2.3]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.46, 0.65), hedgeMat);
    edge.position.set(hx, 0.23, 12.6);
    edge.castShadow = true;
    group.add(edge);
  }

  if (envId === 'estate') {
    // --- ENVIRONMENT 1: REFERENCE PHOTO SETTING (LUSH ESTATE & TREES) ---
    const oakPositions: Array<[number, number, number, boolean, string]> = [
      [-14.5, 2.0, 1.45, false, '#466136'],
      [-16.2, -6.5, 1.35, false, '#3F5830'],
      [-10.5, -14.0, 1.4, false, '#4D693A'],
      [15.8, 1.2, 1.25, true, '#344B30'],
      [18.2, -4.5, 1.35, true, '#2F462C'],
      [13.4, -10.0, 1.15, true, '#3B5436'],
      [3.5, -16.5, 1.5, false, '#445E34'],
      [-28.5, 10.5, 1.2, false, '#4D6639'],
      [29.0, 11.2, 1.15, false, '#3E5730'],
    ];
    for (const [x, z, s, isPine, color] of oakPositions) {
      const tree = buildTree(s, isPine, color);
      tree.position.set(x, 0, z);
      group.add(tree);
    }

    // Subtle wooden privacy fences tucked beside left and right garden wings
    const fenceMat = new THREE.MeshStandardMaterial({ color: '#7D6A56', roughness: 0.9 });
    const leftFence = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.9, 0.12), fenceMat);
    leftFence.position.set(-12.2, 0.95, 2.2);
    const rightFence = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.9, 0.12), fenceMat);
    rightFence.position.set(12.2, 0.95, 2.2);
    group.add(leftFence, rightFence);

    // Subtle quiet country lane along front edge
    const lane = new THREE.Mesh(new THREE.BoxGeometry(120, 0.04, 6.2), asphaltMat);
    lane.position.set(0, 0.005, 18.8);
    lane.receiveShadow = true;
    group.add(lane);

    // Left & right neighbouring estate homes with LIVE garages, driveways, couples & visitors!
    const leftEdgeHome = buildAmericanHouse('#8A857B', '#4A4E54', 9.0, 7.2, 2, anisotropy, neighbourWindowMats, {
      withGarage: true,
      doorColor: '#2E4052',
    });
    leftEdgeHome.group.position.set(-21.5, 0, 2.8);
    const leftDrive = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.05, 12.2), concreteMat);
    leftDrive.position.set(-21.5 + (leftEdgeHome.garageLocalX ?? 2.0), 0.015, 11.4);
    group.add(leftEdgeHome.group, leftDrive);
    registerVisitor(
      leftEdgeHome.doorPivot,
      -21.5 + leftEdgeHome.doorLocalX,
      2.8 + 3.6,
      1,
      8.2,
      '#4E9A74',
      '#24362E',
      true,
      '#E8BDA0',
      '#3B2316',
      'to_house',
      0
    );
    registerGarageDeparture(
      leftEdgeHome.garageDoor,
      -21.5 + (leftEdgeHome.garageLocalX ?? 2.0),
      2.8 + 1.0,
      -21.5 + leftEdgeHome.doorLocalX,
      2.8 + 3.6,
      1,
      17.4,
      1,
      '#283B52',
      'suv',
      ['#E85D75', '#9A2A46'],
      ['#3A506B', '#1C2541'],
      'walk_to_garage',
      0
    );

    const rightEdgeHome = buildAmericanHouse('#C7BFA9', '#524B42', 9.0, 7.2, 2, anisotropy, neighbourWindowMats, {
      withGarage: true,
      doorColor: '#5B342B',
    });
    rightEdgeHome.group.position.set(22.0, 0, 2.8);
    const rightDrive = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.05, 12.2), concreteMat);
    rightDrive.position.set(22.0 + (rightEdgeHome.garageLocalX ?? 2.0), 0.015, 11.4);
    group.add(rightEdgeHome.group, rightDrive);
    registerVisitor(
      rightEdgeHome.doorPivot,
      22.0 + rightEdgeHome.doorLocalX,
      2.8 + 3.6,
      1,
      8.2,
      '#D98254',
      '#2C2623',
      false,
      '#DFB291',
      '#241C18',
      'open_out',
      0.5
    );
    registerGarageDeparture(
      rightEdgeHome.garageDoor,
      22.0 + (rightEdgeHome.garageLocalX ?? 2.0),
      2.8 + 1.0,
      22.0 + rightEdgeHome.doorLocalX,
      2.8 + 3.6,
      1,
      20.2,
      -1,
      '#8C2D2D',
      'sedan',
      ['#5BA4CF', '#275982'],
      ['#3B5249', '#222831'],
      'open_garage',
      0.3
    );

    // Resident and two stylish girls strolling gently along the front lane & path
    const estateWalkers: Array<{
      top: string;
      bottom: string;
      skin: string;
      x: number;
      z: number;
      dir: 1 | -1;
      spd: number;
      range: number;
      isGirl: boolean;
      hair: string;
      phase: number;
      phone?: boolean;
    }> = [
      { top: '#3D5A6C', bottom: '#2B3038', skin: '#E2B89B', x: -6, z: 15.2, dir: 1, spd: 1.02, range: 16, isGirl: false, hair: '#2F2620', phase: 0, phone: true },
      { top: '#E8708A', bottom: '#8E3048', skin: '#F0C5A8', x: 5, z: 15.6, dir: -1, spd: 1.15, range: 18, isGirl: true, hair: '#3B2316', phase: 1.2, phone: true },
      { top: '#5FA8D3', bottom: '#2C5E8A', skin: '#E3B696', x: -12, z: 16.2, dir: 1, spd: 1.24, range: 20, isGirl: true, hair: '#5A3820', phase: 2.6 },
    ];
    for (const w of estateWalkers) {
      const p = buildPerson(w.top, w.bottom, w.skin, 0.96, { isGirl: w.isGirl, hairColor: w.hair, phone: w.phone });
      p.mesh.position.set(w.x, 0, w.z);
      group.add(p.mesh);
      people.push({
        ...p,
        axis: 'x',
        direction: w.dir,
        baseX: 0,
        baseZ: w.z,
        phase: w.phase,
        speed: w.spd,
        range: w.range,
        mode: 'walk',
      });
    }

    // 4 playful girls playing tag on the open front left lawn (clearly visible from Front Garden View)
    tagGame = createTagGame(4, { minX: -10.2, maxX: -3.4, minZ: 7.5, maxZ: 12.1 }, Math.random);
    const girlOutfits: Array<[string, string, string, string]> = [
      ['#E85D75', '#C23B5A', '#F0C5A8', '#3A2318'], // Rose pink dress
      ['#45A5D5', '#2A6F9E', '#E2B493', '#231915'], // Sky blue dress
      ['#F2B705', '#D98E04', '#F3CDB0', '#5A3820'], // Sunflower gold dress
      ['#4CB98F', '#2F8564', '#D9A685', '#2B1D16'], // Mint green dress
    ];
    tagGame.runners.forEach((runner, idx) => {
      const [top, skirt, skin, hair] = girlOutfits[idx % girlOutfits.length];
      const k = buildPerson(top, skirt, skin, 0.78, { isGirl: true, hairColor: hair });
      k.mesh.position.set(runner.x, 0.02, runner.z);
      group.add(k.mesh);
      tagKids.push(k);
    });

    // Gentle birds circling high in the morning sky
    for (let i = 0; i < 4; i++) {
      const bGroup = new THREE.Group();
      const wingMat = new THREE.MeshBasicMaterial({ color: '#262A30', side: THREE.DoubleSide });
      const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.16), wingMat);
      lw.position.x = -0.22;
      const rw = lw.clone();
      rw.position.x = 0.22;
      bGroup.add(lw, rw);
      group.add(bGroup);
      birds.push({
        mesh: bGroup,
        angle: i * 1.5,
        radius: 16 + i * 3.5,
        height: 15 + (i % 2) * 3.2,
        speed: 0.25 + i * 0.04,
      });
    }
  } else if (envId === 'city') {
    // --- ENVIRONMENT 2: AUTHENTIC UK CITY STREETSCAPE (LEFT-HAND TRAFFIC) ---
    const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(140, 0.05, 12.2), asphaltMat);
    mainRoad.position.set(0, 0.01, 21.8);
    mainRoad.receiveShadow = true;
    group.add(mainRoad);

    const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.055, 110), asphaltMat);
    crossRoad.position.set(20.5, 0.012, 16);
    crossRoad.receiveShadow = true;
    group.add(crossRoad);

    // British Yorkstone pavements & curbs
    const northSidewalk = new THREE.Mesh(new THREE.BoxGeometry(140, 0.16, 3.0), curbMat);
    northSidewalk.position.set(0, 0.06, 14.3);
    northSidewalk.receiveShadow = true;
    const southSidewalk = new THREE.Mesh(new THREE.BoxGeometry(140, 0.16, 3.4), curbMat);
    southSidewalk.position.set(0, 0.06, 29.6);
    southSidewalk.receiveShadow = true;
    group.add(northSidewalk, southSidewalk);

    // UK white dashed centerlines + classic double yellow curb lines along road edges
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: '#E8B730' });
    const whiteLineMat = new THREE.MeshBasicMaterial({ color: '#EFECE6' });

    for (let x = -56; x <= 60; x += 6.2) {
      if (x > 11 && x < 30) continue;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 0.18), whiteLineMat);
      dash.position.set(x, 0.045, 21.8);
      group.add(dash);
    }
    // UK double yellow curb lines (no waiting at any time)
    for (const edgeZ of [16.3, 16.56, 27.04, 27.3]) {
      for (const [segX, len] of [[-24, 70], [48, 38]] as Array<[number, number]>) {
        const yLine = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.12), yellowLineMat);
        yLine.position.set(segX, 0.045, edgeZ);
        group.add(yLine);
      }
    }

    // Crisp UK zebra crossings with glowing amber Belisha beacons
    for (let i = -4; i <= 4; i++) {
      const stripeW = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 0.6), whiteLineMat);
      stripeW.position.set(13.8, 0.046, 21.8 + i * 1.25);
      const stripeE = stripeW.clone();
      stripeE.position.x = 27.2;
      group.add(stripeW, stripeE);

      const stripeN = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 2.6), whiteLineMat);
      stripeN.position.set(20.5 + i * 1.15, 0.046, 15.0);
      group.add(stripeN);
    }
    for (const [bx, bz] of [[13.8, 15.2], [13.8, 28.4], [27.2, 15.2], [27.2, 28.4]] as Array<[number, number]>) {
      const beacon = buildBelishaBeacon(belishaMats);
      beacon.position.set(bx, 0.12, bz);
      group.add(beacon);
    }

    // London Victorian brick & Georgian Portland stone terraced townhouses with LIVE doors & mews garages!
    const lb0 = buildCityBuilding(9.5, 13.5, 9.5, '#7C3E34', anisotropy, neighbourWindowMats, true, {
      withDoorway: true,
      withMewsGarage: true,
      doorColor: '#1E2D3B',
    });
    lb0.group.position.set(-16.5, 0, -0.5);
    const lb1 = buildCityBuilding(8.2, 16.0, 9.5, '#CFC6B8', anisotropy, neighbourWindowMats, false, {
      withDoorway: true,
      doorColor: '#6E2228',
    });
    lb1.group.position.set(-25.8, 0, -0.5);
    const lb2 = buildCityBuilding(11.0, 12.5, 9.5, '#664B41', anisotropy, neighbourWindowMats, true);
    lb2.group.position.set(-35.8, 0, -0.5);
    group.add(lb0.group, lb1.group, lb2.group);

    // Concrete apron driveways for London mews garages
    const lb0Drive = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 11.4), concreteMat);
    lb0Drive.position.set(-16.5 + (lb0.garageLocalX ?? 1.9), 0.02, 9.9);
    group.add(lb0Drive);
    registerVisitor(lb0.doorPivot, -16.5 + (lb0.doorLocalX ?? -2.2), 4.25, 1, 9.5, '#D96B98', '#7C3253', true, '#F0C5A8', '#3A2318', 'to_house', 0);
    registerVisitor(lb1.doorPivot, -25.8 + (lb1.doorLocalX ?? 0), 4.25, 1, 9.5, '#3A5A78', '#22262E', false, '#DFB08F', '#231915', 'inside', 1.2);
    registerGarageDeparture(
      lb0.garageDoor,
      -16.5 + (lb0.garageLocalX ?? 1.9),
      1.3,
      -16.5 + (lb0.doorLocalX ?? -2.2),
      4.25,
      1,
      19.2,
      1,
      '#1C2541',
      'suv',
      ['#F2B705', '#9E7324'],
      ['#2E3A48', '#1A1E24'],
      'walk_to_garage',
      0.5
    );

    const rightCorner = buildCityBuilding(10.5, 15.2, 9.5, '#6F483C', anisotropy, neighbourWindowMats, true, {
      withDoorway: true,
      withMewsGarage: true,
      doorColor: '#243C32',
    });
    rightCorner.group.position.set(34.0, 0, -0.5);
    const farRight = buildCityBuilding(12.0, 18.2, 9.5, '#C4BCAE', anisotropy, neighbourWindowMats, false);
    farRight.group.position.set(46.0, 0, -0.5);
    group.add(rightCorner.group, farRight.group);

    const rcDrive = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 11.4), concreteMat);
    rcDrive.position.set(34.0 + (rightCorner.garageLocalX ?? 2.1), 0.02, 9.9);
    group.add(rcDrive);
    registerVisitor(rightCorner.doorPivot, 34.0 + (rightCorner.doorLocalX ?? -2.5), 4.25, 1, 9.5, '#52B788', '#2D6A4F', true, '#E2B493', '#2E1B12', 'exit', 0);
    registerGarageDeparture(
      rightCorner.garageDoor,
      34.0 + (rightCorner.garageLocalX ?? 2.1),
      1.3,
      34.0 + (rightCorner.doorLocalX ?? -2.5),
      4.25,
      1,
      19.2,
      1,
      '#7D2929',
      'sedan',
      ['#E85D75', '#8D2842'],
      ['#4A5D7A', '#1E2228'],
      'open_garage',
      0.2
    );

    // Opposite side of the London high street
    const oppBuildings: Array<[number, number, number, string, boolean, boolean]> = [
      [-28, 12.5, 16.5, '#744238', true, false],
      [-15, 11.0, 13.5, '#C9C0B0', false, true],
      [-2, 12.0, 15.5, '#59423B', true, false],
      [10, 9.5, 12.5, '#8A5643', true, false],
      [35, 11.5, 15.0, '#BAB1A4', false, false],
    ];
    for (const [bx, bw, bh, col, isBrick, hasOppGarage] of oppBuildings) {
      const b = buildCityBuilding(bw, bh, 9.0, col, anisotropy, neighbourWindowMats, isBrick, {
        withDoorway: hasOppGarage || bx === -2,
        withMewsGarage: hasOppGarage,
        doorColor: '#3B2820',
      });
      b.group.position.set(bx, 0, 38.0);
      b.group.rotation.y = Math.PI;
      group.add(b.group);
      if (bx === -2) {
        registerVisitor(b.doorPivot, bx - (b.doorLocalX ?? 0), 33.5, -1, 4.1, '#5BA4CF', '#275982', true, '#F3CDB0', '#4A2E1B', 'to_house', 0);
      }
      if (hasOppGarage) {
        const oppGX = bx - (b.garageLocalX ?? 2.2);
        const oppDX = bx - (b.doorLocalX ?? -2.6);
        const oDrive = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 9.2), concreteMat);
        oDrive.position.set(oppGX, 0.02, 29.2);
        group.add(oDrive);
        registerGarageDeparture(
          b.garageDoor,
          oppGX,
          36.2,
          oppDX,
          33.5,
          -1,
          24.4,
          -1,
          '#2D4B44',
          'suv',
          ['#9B72CF', '#533A7B'],
          ['#39404A', '#1E2228'],
          'drive_out',
          0
        );
      }
    }

    // Working UK Traffic Lights at the junction
    const tlWest = buildTrafficLight('x', signals);
    tlWest.position.set(14.0, 0, 15.5);
    const tlEast = buildTrafficLight('x', signals);
    tlEast.position.set(27.0, 0, 28.0);
    tlEast.rotation.y = Math.PI;
    const tlNorth = buildTrafficLight('z', signals);
    tlNorth.position.set(26.8, 0, 15.5);
    tlNorth.rotation.y = -Math.PI / 2;
    group.add(tlWest, tlEast, tlNorth);

    // Classic Black Cast-Iron Victorian Streetlamps + Night View warm amber pools
    for (const lx of [-24, -10, 4, 32, 46]) {
      const l = buildVictorianLamp(streetLightGlows);
      l.position.set(lx, 0, 13.6);
      group.add(l);
    }
    for (const [px, pz] of [[-10, 17.5], [4, 17.5], [20.5, 21.8]] as Array<[number, number]>) {
      const pLight = new THREE.PointLight('#FFC97A', 0, 22, 1.5);
      pLight.position.set(px, 5.2, pz);
      group.add(pLight);
      nightPointLights.push(pLight);
    }

    // Iconic Red British K6 Telephone Box & Royal Mail Red Pillar Post Box
    const phoneBox = buildUKPhoneBox(streetLightGlows);
    phoneBox.position.set(11.4, 0.14, 13.9);
    const pillarBox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 1.38, 12),
      new THREE.MeshStandardMaterial({ color: '#C81E24', roughness: 0.36, metalness: 0.22 })
    );
    pillarBox.position.set(-10.4, 0.82, 13.8);
    pillarBox.castShadow = true;
    const pillarCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: '#B0181E', roughness: 0.36 })
    );
    pillarCap.position.set(-10.4, 1.5, 13.8);
    group.add(phoneBox, pillarBox, pillarCap);

    // Playful girls playing tag on the front left lawn even inside UK City!
    tagGame = createTagGame(3, { minX: -10.2, maxX: -3.4, minZ: 7.6, maxZ: 12.1 }, Math.random);
    const cityGirls: Array<[string, string, string, string]> = [
      ['#E85D75', '#C23B5A', '#F0C5A8', '#3A2318'],
      ['#45A5D5', '#2A6F9E', '#E2B493', '#231915'],
      ['#F2B705', '#D98E04', '#F3CDB0', '#5A3820'],
    ];
    tagGame.runners.forEach((runner, idx) => {
      const [top, skirt, skin, hair] = cityGirls[idx % cityGirls.length];
      const k = buildPerson(top, skirt, skin, 0.78, { isGirl: true, hairColor: hair });
      k.mesh.position.set(runner.x, 0.02, runner.z);
      group.add(k.mesh);
      tagKids.push(k);
    });

    // Animated UK vehicles driving on the LEFT with glowing headlights & taillights!
    const carSpecs: Array<{
      color: string;
      kind: 'sedan' | 'suv' | 'taxi' | 'van' | 'bus';
      axis: 'x' | 'z';
      dir: 1 | -1;
      lane: number;
      start: number;
      speed: number;
    }> = [
      // Eastbound on LEFT (north) lane z = 19.2
      { color: '#C81D25', kind: 'bus', axis: 'x', dir: 1, lane: 19.2, start: -24, speed: 6.4 },
      { color: '#14171D', kind: 'taxi', axis: 'x', dir: 1, lane: 19.2, start: -2, speed: 8.6 },
      // Westbound on LEFT (south) lane z = 24.4
      { color: '#F2F1ED', kind: 'van', axis: 'x', dir: -1, lane: 24.4, start: 44, speed: 7.4 },
      { color: '#1E3A5F', kind: 'sedan', axis: 'x', dir: -1, lane: 24.4, start: 10, speed: 9.0 },
      { color: '#7D2929', kind: 'suv', axis: 'x', dir: -1, lane: 24.4, start: -14, speed: 8.5 },
      // Cross-street left-hand lanes
      { color: '#1A1E24', kind: 'taxi', axis: 'z', dir: 1, lane: 23.2, start: -26, speed: 7.8 },
      { color: '#D0D6DD', kind: 'sedan', axis: 'z', dir: -1, lane: 17.8, start: 42, speed: 8.4 },
    ];
    for (const s of carSpecs) {
      const v = buildVehicle(s.color, s.kind, headlightBeams, taillightHalos, neighbourWindowMats);
      if (s.axis === 'x') {
        v.mesh.position.set(s.start, 0.03, s.lane);
        v.mesh.rotation.y = s.dir === 1 ? 0 : Math.PI;
      } else {
        v.mesh.position.set(s.lane, 0.03, s.start);
        v.mesh.rotation.y = s.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      }
      group.add(v.mesh);
      cars.push({
        mesh: v.mesh,
        axis: s.axis,
        direction: s.dir,
        lanePos: s.lane,
        coord: s.start,
        speed: s.speed,
        maxSpeed: s.speed,
        minBound: -52,
        maxBound: 56,
        stopLine: s.axis === 'x' ? (s.dir === 1 ? 10.6 : 30.2) : (s.dir === 1 ? 12.2 : 31.0),
        wheels: v.wheels,
        lights: v.lights,
      });
    }

    // Animated London commuters, stylish girls & women walking on both pavements & zebra crossings
    const pedestrianSpecs: Array<[string, string, number, number, 'x' | 'z', 1 | -1, number, number, boolean, string, string, boolean?]> = [
      ['#E85D75', '#8D2842', -18, 14.3, 'x', 1, 1.18, 34, true, '#F0C5A8', '#3A2318', true],
      ['#8D4B43', '#2B313B', 4, 14.1, 'x', -1, 1.35, 34, false, '#E2B89B', '#2F2620'],
      ['#5BA4CF', '#275982', -6, 29.4, 'x', 1, 1.2, 34, true, '#E6B99B', '#5A3820', true],
      ['#52B788', '#2D6A4F', 28, 14.3, 'x', -1, 1.32, 34, true, '#D9A685', '#231915'],
      ['#F2A65A', '#9A5B25', -24, 29.6, 'x', 1, 1.55, 34, true, '#F3CDB0', '#4A2E1B'],
      ['#4A5D7A', '#1E2228', 11, 29.2, 'x', -1, 1.12, 34, false, '#D8AC8A', '#2B2420', true],
      // Stylish girls walking across both UK zebra crossings
      ['#D96B98', '#7C3253', 13.8, 14.3, 'z', 1, 1.42, 29.4, true, '#F0C5A8', '#2E1B12'],
      ['#E9C46A', '#9E7324', 27.2, 29.4, 'z', -1, 1.22, 14.3, true, '#E2B493', '#3E261A', true],
      // Extra girls strolling past the front of the house
      ['#9B72CF', '#533A7B', -2, 14.6, 'x', 1, 1.15, 30, true, '#F2CBB0', '#332018', true],
      ['#E07A5F', '#8E3E2A', 16, 29.0, 'x', -1, 1.46, 32, true, '#DFB08F', '#261814'],
    ];
    for (const [shirt, pants, sx, sz, axis, dir, spd, rng, isGirl, skin, hair, phone] of pedestrianSpecs) {
      const p = buildPerson(shirt, pants, skin, isGirl ? 0.94 : 1, { isGirl, hairColor: hair, phone });
      p.mesh.position.set(sx, 0.14, sz);
      group.add(p.mesh);
      people.push({
        ...p,
        axis,
        direction: dir,
        baseX: sx,
        baseZ: sz,
        phase: Math.random() * 6,
        speed: spd,
        range: rng,
        mode: 'walk',
      });
    }

    // London plane street trees
    for (const tx of [-28, -14, 1, 30, 44]) {
      const t = buildTree(0.88, false, '#4A6838');
      t.position.set(tx, 0, 12.6);
      group.add(t);
    }
  } else {
    // --- ENVIRONMENT 3: TIGHT-KNIT AMERICAN SUBURB / VILLAGE ---
    const road = new THREE.Mesh(new THREE.BoxGeometry(140, 0.05, 8.2), asphaltMat);
    road.position.set(0, 0.01, 20.4);
    road.receiveShadow = true;
    group.add(road);

    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(140, 0.12, 2.1), curbMat);
    sidewalk.position.set(0, 0.05, 14.5);
    sidewalk.receiveShadow = true;
    group.add(sidewalk);

    // Closely-spaced authentic US Craftsman / Colonial neighbouring houses with LIVE garages, couples & visitors!
    const neighbors: Array<[number, number, number, string, string, number, boolean, string]> = [
      [-17.2, 0.6, 0, '#728274', '#3D424A', 2, true, '#2C3D4F'],   // Sage green next door left (LIVE GARAGE!)
      [-30.5, 0.9, 0, '#6B7C8D', '#2F343C', 2, false, '#6A2E2E'],  // Slate blue left
      [18.8, 0.4, 0, '#DDD6C5', '#46413D', 2, true, '#4E3424'],    // Warm ivory next door right (LIVE GARAGE!)
      [32.2, 0.8, 0, '#8A4E45', '#2F3238', 2, false, '#26382E'],   // Barn red far right
      [-19.5, 34.5, Math.PI, '#C9C2B2', '#3F444B', 2, true, '#3A2B22'], // Opposite left (LIVE GARAGE!)
      [-4.2, 34.5, Math.PI, '#6A7B89', '#2E3239', 2, false, '#22303D'],
      [11.5, 34.5, Math.PI, '#808B7B', '#48423D', 2, true, '#5B342B'],  // Opposite right (LIVE GARAGE!)
      [26.8, 34.5, Math.PI, '#DED9CE', '#34383E', 2, false, '#31373F'],
    ];
    neighbors.forEach(([nx, nz, ry, siding, roof, stories, hasGarage, doorCol], idx) => {
      const h = buildAmericanHouse(siding, roof, 9.6, 7.6, stories, anisotropy, neighbourWindowMats, {
        withGarage: hasGarage,
        doorColor: doorCol,
      });
      h.group.position.set(nx, 0, nz);
      h.group.rotation.y = ry;
      group.add(h.group);

      const dirZ: 1 | -1 = ry === 0 ? 1 : -1;
      const worldDoorX = nx + dirZ * h.doorLocalX;
      const worldDoorZ = nz + dirZ * 3.8;
      const worldGarageX = nx + dirZ * (h.garageLocalX ?? 2.2);

      // Neighbour concrete driveway leading straight to the street
      const ndrive = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 0.05, nz < 10 ? 12.2 : 10.6),
        concreteMat
      );
      ndrive.position.set(hasGarage ? worldGarageX : nx + dirZ * 2.4, 0.015, nz < 10 ? 10.6 : 29.4);
      group.add(ndrive);

      if (hasGarage) {
        const carPalette: Array<[string, 'suv' | 'sedan', [string, string], [string, string], GarageDeparture['phase'], number]> = [
          ['#2D3A47', 'suv', ['#E85D75', '#9A2A46'], ['#34699A', '#1F242B'], 'walk_to_garage', 0],
          ['#8C3E32', 'sedan', ['#52B788', '#2D6A4F'], ['#3B4856', '#22262E'], 'open_garage', 0.25],
          ['#3B526B', 'suv', ['#F2B705', '#9E7324'], ['#6D3A32', '#232830'], 'drive_out', 0],
          ['#5C6470', 'sedan', ['#9B72CF', '#533A7B'], ['#2E4A3E', '#1E2228'], 'walk_to_car', 0.2],
        ];
        const [cCol, cKind, gCols, bCols, startPh, startT] = carPalette[idx % carPalette.length];
        registerGarageDeparture(
          h.garageDoor,
          worldGarageX,
          nz + dirZ * 1.1,
          worldDoorX,
          worldDoorZ,
          dirZ,
          dirZ === 1 ? 18.6 : 22.1,
          dirZ === 1 ? -1 : 1,
          cCol,
          cKind,
          gCols,
          bCols,
          startPh,
          startT
        );
      } else if (nz < 10) {
        // Static parked car in non-animated side driveways
        const pCar = buildVehicle(
          nx < 0 ? '#3E5468' : '#7C453E',
          nx < 0 ? 'suv' : 'sedan',
          headlightBeams,
          taillightHalos
        );
        pCar.mesh.position.set(nx + 2.4, 0.04, 10.4);
        pCar.mesh.rotation.y = -Math.PI / 2;
        group.add(pCar.mesh);
      }

      // Live neighbour visitors entering & exiting front doors!
      if (idx < 6) {
        const visitorPalettes: Array<[string, string, boolean, HouseVisitor['phase'], number]> = [
          ['#5BA4CF', '#275982', true, 'to_house', 0],
          ['#D97706', '#2B3038', false, 'inside', 1.1],
          ['#E8708A', '#8E3048', true, 'open_out', 0.4],
          ['#4B6B5A', '#242930', false, 'away', 1.5],
          ['#9B72CF', '#533A7B', true, 'enter', 0],
          ['#E07A5F', '#2C2623', false, 'to_house', 0],
        ];
        const [sh, pa, isG, ph, tm] = visitorPalettes[idx];
        registerVisitor(
          h.doorPivot,
          worldDoorX,
          worldDoorZ,
          dirZ,
          dirZ === 1 ? 9.8 : 7.2,
          sh,
          pa,
          isG,
          isG ? '#F0C5A8' : '#DFB291',
          isG ? '#3A2318' : '#241C18',
          ph,
          tm
        );
      }

      // White picket fence between neighbouring yards
      const fenceMat = new THREE.MeshStandardMaterial({ color: '#EDEAE2', roughness: 0.7 });
      if (nz < 10 && Math.abs(nx) < 22) {
        const fence = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 10.0), fenceMat);
        fence.position.set(nx + (nx < 0 ? 5.6 : -5.6), 0.52, 7.8);
        group.add(fence);
      }
    });

    // Curbside mailboxes & streetlamps
    for (const mx of [-12.0, -3.5, 10.5, 22.8]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 1.15, 0.1),
        new THREE.MeshStandardMaterial({ color: '#4B3A2C', roughness: 0.9 })
      );
      post.position.set(mx, 0.58, 16.0);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.24, 0.52),
        new THREE.MeshStandardMaterial({ color: '#262A30', roughness: 0.55 })
      );
      box.position.set(mx, 1.18, 16.0);
      group.add(post, box);
    }

    for (const lx of [-18, 2, 24]) {
      const l = buildStreetLamp(streetLightGlows);
      l.position.set(lx, 0, 15.6);
      l.rotation.y = -Math.PI / 2;
      group.add(l);
    }

    // Trees tucked between yards
    const subTrees: Array<[number, number, number, string]> = [
      [-12.2, 4.5, 1.0, '#4E6B3A'],
      [13.4, 4.8, 0.95, '#476235'],
      [-24.2, 3.0, 1.15, '#55703E'],
      [25.6, 3.2, 1.1, '#3E5A31'],
      [-10.5, -10.5, 1.25, '#496537'],
      [8.0, -11.0, 1.2, '#425C33'],
    ];
    for (const [tx, tz, sc, col] of subTrees) {
      const t = buildTree(sc, false, col);
      t.position.set(tx, 0, tz);
      group.add(t);
    }

    // Driveway basketball hoop + two animated kids playing ball!
    const hoopPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 3.4, 8),
      new THREE.MeshStandardMaterial({ color: '#1F2329', metalness: 0.7, roughness: 0.4 })
    );
    hoopPole.position.set(10.1, 1.7, 9.8);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 1.05, 1.45),
      new THREE.MeshStandardMaterial({ color: '#F2F0EC', roughness: 0.4 })
    );
    board.position.set(9.78, 3.05, 9.8);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.03, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#C94E2D', metalness: 0.5, roughness: 0.4 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(9.45, 2.86, 9.8);
    group.add(hoopPole, board, rim);

    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#D36B2A', roughness: 0.76 })
    );
    ball.position.set(7.4, 0.85, 10.1);
    ball.castShadow = true;
    group.add(ball);
    basketball = { mesh: ball, basePos: new THREE.Vector3(7.4, 0.16, 10.1), phase: 0 };

    // Animated players on driveway
    const kid1 = buildPerson('#C94E2D', '#2A3548', '#D8AC8A', 0.88);
    kid1.mesh.position.set(7.2, 0.05, 10.6);
    kid1.mesh.rotation.y = Math.PI / 2;
    const kid2 = buildPerson('#34699A', '#22262E', '#B88462', 0.86);
    kid2.mesh.position.set(8.6, 0.05, 9.2);
    kid2.mesh.rotation.y = -Math.PI / 2;
    group.add(kid1.mesh, kid2.mesh);
    people.push(
      { ...kid1, axis: 'z', direction: 1, baseX: 7.2, baseZ: 10.6, phase: 0, speed: 0, range: 0, mode: 'play_ball' },
      { ...kid2, axis: 'z', direction: -1, baseX: 8.6, baseZ: 9.2, phase: 1.8, speed: 0, range: 0, mode: 'play_ball' }
    );

    // 3 playful girls playing tag (allan sellam) on the front left suburban lawn!
    tagGame = createTagGame(3, { minX: -10.2, maxX: -3.4, minZ: 7.5, maxZ: 12.1 }, Math.random);
    const subGirls: Array<[string, string, string, string]> = [
      ['#E85D75', '#C23B5A', '#F0C5A8', '#3A2318'],
      ['#45A5D5', '#2A6F9E', '#E2B493', '#231915'],
      ['#F2B705', '#D98E04', '#F3CDB0', '#5A3820'],
    ];
    tagGame.runners.forEach((runner, idx) => {
      const [top, skirt, skin, hair] = subGirls[idx % subGirls.length];
      const k = buildPerson(top, skirt, skin, 0.78, { isGirl: true, hairColor: hair });
      k.mesh.position.set(runner.x, 0.02, runner.z);
      group.add(k.mesh);
      tagKids.push(k);
    });

    // Commuters, girls walking (some looking at phones!) & jogger along suburban sidewalk
    const commuter1 = buildPerson('#2F4858', '#1F242B', '#E2B89B', 1, { phone: true });
    commuter1.mesh.position.set(-14, 0.1, 14.5);
    const jogger = buildPerson('#E85D75', '#962F4A', '#F0C5A8', 0.94, { isGirl: true, hairColor: '#3A2318' });
    jogger.mesh.position.set(16, 0.1, 14.5);
    const girlWalker1 = buildPerson('#5BA4CF', '#275982', '#E2B493', 0.94, { isGirl: true, hairColor: '#5A3820', phone: true });
    girlWalker1.mesh.position.set(-4, 0.1, 14.8);
    const girlWalker2 = buildPerson('#52B788', '#2D6A4F', '#F3CDB0', 0.92, { isGirl: true, hairColor: '#2E1B12' });
    girlWalker2.mesh.position.set(8, 0.1, 14.2);
    group.add(commuter1.mesh, jogger.mesh, girlWalker1.mesh, girlWalker2.mesh);
    people.push(
      { ...commuter1, axis: 'x', direction: 1, baseX: 0, baseZ: 14.5, phase: 0.4, speed: 1.08, range: 32, mode: 'walk' },
      { ...jogger, axis: 'x', direction: -1, baseX: 0, baseZ: 14.5, phase: 2.1, speed: 2.35, range: 32, mode: 'jog' },
      { ...girlWalker1, axis: 'x', direction: 1, baseX: 0, baseZ: 14.8, phase: 1.1, speed: 1.12, range: 30, mode: 'walk' },
      { ...girlWalker2, axis: 'x', direction: -1, baseX: 0, baseZ: 14.2, phase: 3.0, speed: 1.38, range: 30, mode: 'walk' }
    );

    // Gentle passing neighborhood cars (with glowing headlights/taillights in Night View)
    const subCar1 = buildVehicle('#2B4B44', 'suv', headlightBeams, taillightHalos);
    subCar1.mesh.position.set(-22, 0.03, 22.1);
    const subCar2 = buildVehicle('#5C6470', 'sedan', headlightBeams, taillightHalos);
    subCar2.mesh.position.set(28, 0.03, 18.6);
    subCar2.mesh.rotation.y = Math.PI;
    group.add(subCar1.mesh, subCar2.mesh);
    cars.push(
      {
        mesh: subCar1.mesh,
        axis: 'x',
        direction: 1,
        lanePos: 22.1,
        coord: -22,
        speed: 6.4,
        maxSpeed: 6.4,
        minBound: -46,
        maxBound: 46,
        stopLine: 999,
        wheels: subCar1.wheels,
        lights: subCar1.lights,
      },
      {
        mesh: subCar2.mesh,
        axis: 'x',
        direction: -1,
        lanePos: 18.6,
        coord: 28,
        speed: 6.8,
        maxSpeed: 6.8,
        minBound: -46,
        maxBound: 46,
        stopLine: 999,
        wheels: subCar2.wheels,
        lights: subCar2.lights,
      }
    );
  }

  return {
    group,
    streetLightGlows,
    neighbourWindowMats,
    headlightBeams,
    taillightHalos,
    belishaMats,
    nightPointLights,
    cars,
    people,
    houseVisitors,
    garageDepartures,
    signals,
    birds,
    basketball,
    tagGame,
    tagKids,
    dispose: () => {
      grassTex.dispose();
      asphaltTex.dispose();
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    },
  };
}
