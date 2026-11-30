import React, { useRef, useEffect, useCallback, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { GLView } from 'expo-gl';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three-stdlib';
import { getTargetRotation } from '../game/diceOrientations';
import { DICE_TEXTURE_BASE64, DICE_TEXTURE_SIZE } from '../constants/diceFaceTextures';
import { useGameStore } from '../store/gameStore';
import { useGameAudio } from '../hooks/useGameAudio';

if (typeof document === 'undefined') {
  (globalThis as any).document = {
    createElement: () => ({}),
    createElementNS: () => ({}),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 6 Dice Table Layout: Initial & Random Non-Overlapping Table Scatter Generator
// ─────────────────────────────────────────────────────────────────────────────
const INITIAL_DICE_POSITIONS: [number, number, number][] = [
  [-1.25, 0.50, 0],
  [0.0, 0.50, 0],
  [1.25, 0.50, 0],
  [-1.25, -0.50, 0],
  [0.0, -0.50, 0],
  [1.25, -0.50, 0],
];

function generateRandomTablePositions(count: number = 6): [number, number, number][] {
  const minDist = 0.84;
  const minDistSq = minDist * minDist;
  const maxX = 1.42;
  const maxY = 0.72;

  // Shuffle the 6 spacious table sectors so dice scatter differently every round
  const sectors = [...INITIAL_DICE_POSITIONS];
  for (let i = sectors.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [sectors[i], sectors[j]] = [sectors[j], sectors[i]];
  }

  const positions: [number, number, number][] = [];

  for (let i = 0; i < count; i++) {
    const sector = sectors[i % sectors.length];
    let bestPos: [number, number, number] = [sector[0], sector[1], 0];
    let placed = false;

    for (let attempt = 0; attempt < 50; attempt++) {
      const x = Math.max(-maxX, Math.min(maxX, sector[0] + (Math.random() - 0.5) * 0.56));
      const y = Math.max(-maxY, Math.min(maxY, sector[1] + (Math.random() - 0.5) * 0.34));
      const overlaps = positions.some(([px, py]) => {
        const dx = px - x;
        const dy = py - y;
        return dx * dx + dy * dy < minDistSq;
      });
      if (!overlaps) {
        bestPos = [x, y, 0];
        placed = true;
        break;
      }
    }

    if (!placed) {
      bestPos = [sector[0], sector[1], 0];
    }
    positions.push(bestPos);
  }

  // Separation pass: guarantee zero overlap between any pair of settled dice
  for (let iter = 0; iter < 12; iter++) {
    let adjusted = false;
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const dx = positions[j][0] - positions[i][0];
        const dy = positions[j][1] - positions[i][1];
        const dist = Math.hypot(dx, dy) || 0.001;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.55;
          const nx = dx / dist;
          const ny = dy / dist;
          positions[i][0] = Math.max(-maxX, Math.min(maxX, positions[i][0] - nx * push));
          positions[i][1] = Math.max(-maxY, Math.min(maxY, positions[i][1] - ny * push));
          positions[j][0] = Math.max(-maxX, Math.min(maxX, positions[j][0] + nx * push));
          positions[j][1] = Math.max(-maxY, Math.min(maxY, positions[j][1] + ny * push));
          adjusted = true;
        }
      }
    }
    if (!adjusted) break;
  }

  return positions;
}

const DELAYS = [0, 80, 160, 50, 130, 210];

function createDieMesh(textures?: THREE.Texture[]): THREE.Group {
  const group = new THREE.Group();
  const SIZE = 0.46;
  const CORNER_RADIUS = 0.062; // Sleek rounded toy-wood die corner radius
  const SEGMENTS = 4; // Smooth rounded bevel curvature

  // 1. Sleek, high-gloss modern ivory-white dice body with smooth rounded corners
  const geo = new RoundedBoxGeometry(SIZE, SIZE, SIZE, SEGMENTS, CORNER_RADIUS);
  geo.computeVertexNormals();

  const bodyMat = new THREE.MeshPhongMaterial({
    color: 0xfffdf7,
    emissive: 0x1a0c06, // Warm lacquered ivory depth
    specular: new THREE.Color(0xfffbeb),
    shininess: 140, // High-gloss Channapatna toy-wood finish
  });
  const cube = new THREE.Mesh(geo, bodyMat);
  cube.castShadow = true;
  cube.receiveShadow = true;
  group.add(cube);

  // 2. High-contrast, crystal-clear face decals
  if (textures && textures.length === 6) {
    // Sized to fit prominent and flat within the rounded face boundary
    const DECAL_SIZE = SIZE * 0.78;
    const decalGeo = new THREE.PlaneGeometry(DECAL_SIZE, DECAL_SIZE);
    const OFFSET = SIZE / 2 + 0.003; // Just proud of surface to ensure zero z-fighting

    const faceConfigs = [
      // Face 1: +Z (Front) - Bat
      { pos: [0, 0, OFFSET], rot: [0, 0, 0], tex: textures[0] },
      // Face 2: +Y (Top) - Diamond
      { pos: [0, OFFSET, 0], rot: [-Math.PI / 2, 0, 0], tex: textures[1] },
      // Face 3: +X (Right) - Heart
      { pos: [OFFSET, 0, 0], rot: [0, Math.PI / 2, 0], tex: textures[2] },
      // Face 4: -X (Left) - Leaf
      { pos: [-OFFSET, 0, 0], rot: [0, -Math.PI / 2, 0], tex: textures[3] },
      // Face 5: -Y (Bottom) - Tree
      { pos: [0, -OFFSET, 0], rot: [Math.PI / 2, 0, 0], tex: textures[4] },
      // Face 6: -Z (Back) - Crown
      { pos: [0, 0, -OFFSET], rot: [0, Math.PI, 0], tex: textures[5] },
    ];

    faceConfigs.forEach((cfg) => {
      const decalMat = new THREE.MeshBasicMaterial({
        map: cfg.tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const decal = new THREE.Mesh(decalGeo, decalMat);
      decal.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      decal.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
      group.add(decal);
    });
  }

  return group;
}

function createShadowDisc(): THREE.Mesh {
  const geo = new THREE.CircleGeometry(0.26, 32);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return mesh;
}

function easeOutBounce(t: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) {
    return n1 * t * t;
  } else if (t < 2 / d1) {
    return n1 * (t -= 1.5 / d1) * t + 0.75;
  } else if (t < 2.5 / d1) {
    return n1 * (t -= 2.25 / d1) * t + 0.9375;
  } else {
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  }
}

function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Quintic smootherstep for buttery smooth zero-jerk convergence
function smootherstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

export interface DiceGridProps {
  overrideDiceResults?: { id?: number; value: number }[];
  overrideServerPhase?: 'BETTING' | 'LOCKED' | 'ROLLING' | 'SETTLED';
  overrideRollCount?: number;
  overrideRollTimeSeconds?: number;
  overrideOnDiceLanded?: () => void;
}

const DiceGrid: React.FC<DiceGridProps> = ({
  overrideDiceResults,
  overrideServerPhase,
  overrideRollCount,
  overrideRollTimeSeconds,
  overrideOnDiceLanded,
}) => {
  const storeState = useGameStore();
  const diceResults = overrideDiceResults ?? storeState.diceResults;
  const serverPhase = overrideServerPhase ?? storeState.serverPhase;
  const rollCount = overrideRollCount ?? storeState.rollCount;
  const rollTimeSeconds = overrideRollTimeSeconds ?? storeState.rollTimeSeconds;
  const onDiceLanded = overrideOnDiceLanded ?? storeState.onDiceLanded;
  const { playLand, playRoll } = useGameAudio();

  const playLandRef = useRef(playLand);
  playLandRef.current = playLand;
  const playRollRef = useRef(playRoll);
  playRollRef.current = playRoll;
  const onDiceLandedRef = useRef(onDiceLanded);
  onDiceLandedRef.current = onDiceLanded;

  const mountedRef = useRef(true);
  const [glKey, setGlKey] = useState(0);
  const glRef = useRef<ExpoWebGLRenderingContext | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const faceTexturesRef = useRef<THREE.Texture[] | null>(null);
  const diceGroupsRef = useRef<THREE.Group[]>([]);
  const shadowDiscsRef = useRef<THREE.Mesh[]>([]);

  // Dealer Hand Spawn Position in world coordinates (top center)
  const handPosRef = useRef<[number, number, number]>([0.0, 1.3, 0.4]);

  const diceResultsRef = useRef(diceResults);
  diceResultsRef.current = diceResults;
  const rollTimeSecRef = useRef(rollTimeSeconds);
  rollTimeSecRef.current = rollTimeSeconds;
  const serverPhaseRef = useRef(serverPhase);
  serverPhaseRef.current = serverPhase;

  type AnimState = {
    targetRot: [number, number, number];
    spinRot: [number, number, number];
    startTime: number;
    duration: number;
    phase: 'idle' | 'launch' | 'rolling' | 'settling' | 'collect' | 'done';
    totalRollDuration: number;
    launchDuration: number;
    rollDuration: number;
    settleDuration: number;
    // Dynamic physics / wandering parameters:
    settledPos: [number, number, number];
    settledTwistZ: number;
    scatterTarget: [number, number, number];
    wanderFreqX: number;
    wanderFreqZ: number;
    wanderAmpX: number;
    wanderAmpZ: number;
    phaseX: number;
    phaseZ: number;
    bounceFreq: number;
    bounceAmp: number;
    bouncePhase: number;
  };

  const animStatesRef = useRef<Array<AnimState>>(
    Array.from({ length: 6 }, (_, idx) => ({
      targetRot: [0, 0, 0],
      spinRot: [0, 0, 0],
      startTime: 0,
      duration: 1400,
      phase: 'idle',
      totalRollDuration: 8000,
      launchDuration: 850,
      rollDuration: 6400,
      settleDuration: 750,
      settledPos: INITIAL_DICE_POSITIONS[idx] || [0, 0, 0],
      settledTwistZ: 0,
      scatterTarget: [0, 0, 0],
      wanderFreqX: 1,
      wanderFreqZ: 1,
      wanderAmpX: 0.4,
      wanderAmpZ: 0.1,
      phaseX: 0,
      phaseZ: 0,
      bounceFreq: 5,
      bounceAmp: 0.55,
      bouncePhase: 0,
    }))
  );

  const rafRef = useRef<number | null>(null);
  const landedCountRef = useRef(0);
  const prevServerPhaseRef = useRef(serverPhase);
  const prevRollCountRef = useRef(rollCount);

  // Modular roll initiator with randomized scatter & trajectory generation
  const startRollAnimation = useCallback((results: typeof diceResults, totalDurationMs?: number) => {
    landedCountRef.current = 0;
    playRollRef.current();

    const HAND_POS = handPosRef.current;
    const now = performance.now();
    const totalRollMs = Math.max(3000, totalDurationMs || (rollTimeSecRef.current || 6) * 1000);
    const launchDuration = Math.min(850, Math.floor(totalRollMs * 0.12));
    const settleDuration = Math.min(750, Math.floor(totalRollMs * 0.10));
    const rollDuration = totalRollMs - launchDuration - settleDuration;

    const randomSettledPositions = generateRandomTablePositions(results.length);

    results.forEach((d, idx) => {
      const delay = DELAYS[idx] ?? 0;
      const settledPos = randomSettledPositions[idx] || INITIAL_DICE_POSITIONS[idx];
      const settledTwistZ = (Math.random() - 0.5) * 0.28;
      const baseTargetRot = getTargetRotation(d.value);
      const targetRot: [number, number, number] = [
        baseTargetRot[0],
        baseTargetRot[1],
        baseTargetRot[2] + settledTwistZ,
      ];
      const spinCount = Math.max(8, Math.floor(rollDuration / 380));

      const extraX = (spinCount + (idx % 3) + 3) * Math.PI * 2;
      const extraY = (spinCount + ((idx * 2) % 4) + 2) * Math.PI * 2;
      const extraZ = (Math.floor(spinCount / 2) + ((idx + 1) % 3) + 1) * Math.PI * 2;

      // Unique scatter target on the table felt when thrown
      const clampedScatterX = Math.max(-1.6, Math.min(1.6, settledPos[0] + (Math.random() - 0.5) * 0.6));
      const scatterY = Math.max(-0.55, Math.min(0.55, settledPos[1] + (Math.random() - 0.5) * 0.4));
      const scatterZ = (Math.random() - 0.5) * 0.18;
      const scatterTarget: [number, number, number] = [clampedScatterX, scatterY, scatterZ];

      animStatesRef.current[idx] = {
        targetRot,
        spinRot: [targetRot[0] + extraX, targetRot[1] + extraY, targetRot[2] + extraZ],
        startTime: now + delay,
        duration: launchDuration,
        phase: 'launch',
        totalRollDuration: totalRollMs,
        launchDuration,
        rollDuration: Math.max(1500, rollDuration - delay),
        settleDuration,
        settledPos,
        settledTwistZ,
        scatterTarget,
        wanderFreqX: 1.1 + Math.random() * 0.8,
        wanderFreqZ: 0.9 + Math.random() * 0.8,
        wanderAmpX: 0.35 + Math.random() * 0.25,
        wanderAmpZ: 0.10 + Math.random() * 0.08,
        phaseX: Math.random() * Math.PI * 2,
        phaseZ: Math.random() * Math.PI * 2,
        bounceFreq: Math.max(4, Math.floor(rollDuration / 950)) + Math.random() * 0.5,
        bounceAmp: 0.50 + Math.random() * 0.20,
        bouncePhase: Math.random() * 0.6,
      };

      const die = diceGroupsRef.current[idx];
      if (die) {
        die.visible = delay === 0;
        die.position.set(HAND_POS[0], HAND_POS[1], HAND_POS[2]);
        die.scale.setScalar(0.3);
      }
      const shadow = shadowDiscsRef.current[idx];
      if (shadow) {
        shadow.visible = false;
      }
    });
  }, []);

  const onContextCreate = useCallback(async (gl: ExpoWebGLRenderingContext) => {
    const canvasMock = {
      width: gl.drawingBufferWidth,
      height: gl.drawingBufferHeight,
      style: {},
      addEventListener: () => { },
      removeEventListener: () => { },
      clientHeight: gl.drawingBufferHeight,
      clientWidth: gl.drawingBufferWidth,
    } as unknown as HTMLCanvasElement;

    // expo-gl's WebGL2 context inherits from WebGLRenderingContext in JS, which causes
    // Three.js r162 to emit a false WebGL 1 deprecation warning despite running WebGL 2.0.
    const g = globalThis as any;
    const isWebGL2 =
      typeof g.WebGL2RenderingContext !== 'undefined' &&
      gl instanceof g.WebGL2RenderingContext;
    const savedWebGL1 = g.WebGLRenderingContext;
    if (isWebGL2) {
      g.WebGLRenderingContext = undefined;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasMock,
        context: gl as unknown as WebGLRenderingContext,
        antialias: true,
        alpha: true,
      });
    } finally {
      if (isWebGL2) {
        g.WebGLRenderingContext = savedWebGL1;
      }
    }
    renderer.setSize(gl.drawingBufferWidth, gl.drawingBufferHeight);
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    glRef.current = gl;
    const aspect = gl.drawingBufferWidth / Math.max(1, gl.drawingBufferHeight);
    const frustumSize = Math.max(2.9, 4.2 / aspect);
    // Front-on camera alignment: user sees 100% only the result settled face directly
    const camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      100
    );
    camera.position.set(0, 0, 5);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Balanced studio lighting for modern glossy dice with crystal clear face visibility
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(2, 6, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf1f5f9, 1.4);
    fillLight.position.set(-4, 2, 4);
    scene.add(fillLight);

    // Modern rim light that glints across the rounded corner edges as dice roll
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.8);
    rimLight.position.set(0, -4, 4);
    scene.add(rimLight);

    const ambient = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambient);

    // Decode embedded 128x128 RGBA DataTextures synchronously (100% reliable in Release APKs)
    const decodeBase64RGBA = (b64: string): Uint8Array => {
      const lookup = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
      const len = b64.length;
      let pad = 0;
      if (len > 0 && b64[len - 1] === '=') pad++;
      if (len > 1 && b64[len - 2] === '=') pad++;
      const outLen = (len * 3) / 4 - pad;
      const bytes = new Uint8Array(new ArrayBuffer(outLen));
      let p = 0;
      for (let i = 0; i < len; i += 4) {
        const c1 = lookup.indexOf(b64[i]);
        const c2 = lookup.indexOf(b64[i + 1]);
        const c3 = lookup.indexOf(b64[i + 2]);
        const c4 = lookup.indexOf(b64[i + 3]);
        const n = (c1 << 18) | (c2 << 12) | ((c3 & 63) << 6) | (c4 & 63);
        bytes[p++] = (n >> 16) & 255;
        if (p < outLen) bytes[p++] = (n >> 8) & 255;
        if (p < outLen) bytes[p++] = n & 255;
      }
      return bytes;
    };

    const loadTextures = async (): Promise<THREE.Texture[]> => {
      const textures: THREE.Texture[] = DICE_TEXTURE_BASE64.map((b64) => {
        const bytes = decodeBase64RGBA(b64);
        const tex = new THREE.DataTexture(
          bytes as unknown as BufferSource,
          DICE_TEXTURE_SIZE,
          DICE_TEXTURE_SIZE,
          THREE.RGBAFormat
        );
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        tex.flipY = false;
        if ((THREE as any).SRGBColorSpace) {
          tex.colorSpace = (THREE as any).SRGBColorSpace;
        }
        tex.needsUpdate = true;
        return tex;
      });
      faceTexturesRef.current = textures;
      return textures;
    };

    const initScene = (textures?: THREE.Texture[]) => {
      diceGroupsRef.current = [];
      shadowDiscsRef.current = [];
      const currentPhase = serverPhaseRef.current;

      INITIAL_DICE_POSITIONS.forEach((pos, idx) => {
        const shadow = createShadowDisc();
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.set(pos[0], pos[1] - 0.30, pos[2] - 0.05);
        shadow.visible = currentPhase === 'SETTLED';
        scene.add(shadow);
        shadowDiscsRef.current.push(shadow);

        const die = createDieMesh(textures);
        const HAND_POS = handPosRef.current;
        if (currentPhase === 'SETTLED') {
          die.position.set(pos[0], pos[1], pos[2]);
          die.scale.setScalar(1.0);
          die.visible = true;
          animStatesRef.current[idx].phase = 'done';
        } else {
          die.position.set(HAND_POS[0], HAND_POS[1], HAND_POS[2]);
          die.scale.setScalar(0.3);
          die.visible = false;
        }

        const initialVal = diceResultsRef.current[idx]?.value ?? (idx + 1);
        const [rx, ry, rz] = getTargetRotation(initialVal);
        die.rotation.set(rx, ry, rz);

        scene.add(die);
        diceGroupsRef.current.push(die);
      });

      if (currentPhase === 'ROLLING') {
        startRollAnimation(diceResultsRef.current);
      }

      // Continuous Render Loop
      const render = () => {
        if (!mountedRef.current) return;
        rafRef.current = requestAnimationFrame(render);
        const now = performance.now();
        const HAND_POS = handPosRef.current;

        diceGroupsRef.current.forEach((die, idx) => {
          const a = animStatesRef.current[idx];
          const basePos = a.settledPos;
          const shadow = shadowDiscsRef.current[idx];

          if (a.phase === 'launch') {
            const elapsed = now - a.startTime;
            if (elapsed < 0) {
              // Wait for individual staggered toss delay
              die.visible = false;
              if (shadow) shadow.visible = false;
              return;
            }
            die.visible = true;

            const t = Math.min(Math.max(elapsed / a.duration, 0), 1);
            const eased = easeInOut(t);

            // Parabolic toss arc from dealer's hand to randomized scatter destination
            const tossArc = Math.sin(t * Math.PI) * 0.65;
            const curX = HAND_POS[0] * (1 - eased) + a.scatterTarget[0] * eased;
            const curY = HAND_POS[1] * (1 - eased) + a.scatterTarget[1] * eased + tossArc;
            const curZ = HAND_POS[2] * (1 - eased) + a.scatterTarget[2] * eased;
            die.position.set(curX, curY, curZ);

            const scale = 0.3 * (1 - eased) + 1.0 * eased;
            die.scale.setScalar(scale);

            die.rotation.x += 0.20;
            die.rotation.y += 0.24;
            die.rotation.z += 0.10;

            if (shadow) {
              shadow.visible = true;
              shadow.position.set(curX, -0.35, curZ - 0.05);
              const shadowScale = eased * (1.0 - tossArc * 0.35);
              shadow.scale.setScalar(Math.max(0.2, shadowScale));
              (shadow.material as THREE.MeshBasicMaterial).opacity = 0.38 * eased;
            }

            if (t >= 1) {
              a.phase = 'rolling';
              a.startTime = now;
              a.duration = a.rollDuration;
            }
          } else if (a.phase === 'rolling') {
            const elapsed = now - a.startTime;
            const t = Math.min(Math.max(elapsed / a.duration, 0), 1);

            // 1. Organic rolling movement wandering across the open table felt
            const wTime = elapsed * 0.003;
            const wanderX = Math.sin(wTime * a.wanderFreqX + a.phaseX) * a.wanderAmpX
              + Math.cos(wTime * a.wanderFreqX * 0.55 + a.phaseX) * (a.wanderAmpX * 0.45);
            const wanderY = Math.sin(wTime * a.wanderFreqZ + a.phaseZ) * (a.wanderAmpZ * 2.2);

            const freeX = Math.max(-1.65, Math.min(1.65, a.scatterTarget[0] + wanderX));
            const freeY = Math.max(-0.58, Math.min(0.58, a.scatterTarget[1] + wanderY));
            const freeZ = a.scatterTarget[2];

            // 2. Realistic tumbling bouncing with progressive energy decay
            const energy = Math.max(0.08, (1 - t * 0.78));
            const bounceFactor = Math.abs(Math.sin(t * Math.PI * a.bounceFreq + a.bouncePhase)) * energy;
            const bounceY = bounceFactor * a.bounceAmp;

            // 3. Smooth Convergence to designated random table position:
            const convergenceStart = 0.62;
            let blend = 0;
            if (t > convergenceStart) {
              const u = (t - convergenceStart) / (1.0 - convergenceStart);
              blend = smootherstep(u);
            }

            const curX = freeX * (1 - blend) + basePos[0] * blend;
            const curZ = freeZ * (1 - blend) + basePos[2] * blend;
            const tableSurfaceY = freeY * (1 - blend) + basePos[1] * blend;
            const curY = tableSurfaceY + bounceY * (1 - blend * 0.72);

            die.position.set(curX, curY, curZ);

            // 4. Real-time dynamic drop shadow tracking under the moving die
            if (shadow) {
              shadow.visible = true;
              shadow.position.set(curX, tableSurfaceY - 0.28, curZ - 0.05);
              const heightAboveFloor = Math.max(0, curY - tableSurfaceY);
              const shadowScale = Math.max(0.55, 1.0 - heightAboveFloor * 0.40);
              shadow.scale.setScalar(shadowScale);
              (shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.16, 0.38 - heightAboveFloor * 0.18);
            }

            // 5. 3D Rotation tumbling and deceleration into target face
            const [tx, ty, tz] = a.targetRot;
            const [sx, sy, sz] = a.spinRot;

            let rotProgress: number;
            if (t <= convergenceStart) {
              rotProgress = (t / convergenceStart) * 0.68;
            } else {
              const u = (t - convergenceStart) / (1.0 - convergenceStart);
              // Cubic ease-out deceleration into target rotation
              const easeOutCubic = 1 - Math.pow(1 - u, 3);
              rotProgress = 0.68 + 0.32 * easeOutCubic;
            }

            die.rotation.x = sx * (1 - rotProgress) + tx * rotProgress;
            die.rotation.y = sy * (1 - rotProgress) + ty * rotProgress;
            die.rotation.z = sz * (1 - rotProgress) + tz * rotProgress;

            if (t >= 1) {
              a.phase = 'settling';
              a.startTime = now;
              a.duration = a.settleDuration;
            }
          } else if (a.phase === 'settling') {
            const elapsed = now - a.startTime;
            const t = Math.min(elapsed / a.duration, 1);
            const bounce = (1 - easeOutBounce(t)) * 0.10;

            die.position.set(basePos[0], basePos[1] + bounce, basePos[2]);
            const [tx, ty, tz] = a.targetRot;
            die.rotation.set(tx, ty, tz);

            if (shadow) {
              shadow.visible = true;
              shadow.position.set(basePos[0], basePos[1] - 0.28, basePos[2] - 0.05);
              const shadowScale = 1.0 - bounce * 0.4;
              shadow.scale.setScalar(shadowScale);
              (shadow.material as THREE.MeshBasicMaterial).opacity = 0.38;
            }

            if (t >= 1) {
              a.phase = 'done';
              die.position.set(basePos[0], basePos[1], basePos[2]);
              die.rotation.set(tx, ty, tz);
              if (shadow) {
                shadow.scale.setScalar(1.0);
                shadow.visible = true;
                (shadow.material as THREE.MeshBasicMaterial).opacity = 0.38;
              }

              landedCountRef.current += 1;
              if (landedCountRef.current >= 6) {
                playLandRef.current();
                onDiceLandedRef.current(idx);
              }
            }
          } else if (a.phase === 'collect') {
            const elapsed = now - a.startTime;
            const t = Math.min(Math.max(elapsed / a.duration, 0), 1);
            const eased = easeInOut(t);

            // Fly back to dealer hand and scale down
            const curX = basePos[0] * (1 - eased) + HAND_POS[0] * eased;
            const curY = basePos[1] * (1 - eased) + HAND_POS[1] * eased + Math.sin(t * Math.PI) * 0.35;
            const curZ = basePos[2] * (1 - eased) + HAND_POS[2] * eased;
            die.position.set(curX, curY, curZ);

            const scale = 1.0 * (1 - eased) + 0.3 * eased;
            die.scale.setScalar(scale);

            die.rotation.x += 0.12;
            die.rotation.y += 0.16;

            if (shadow) {
              shadow.position.set(curX, -0.35, curZ - 0.05);
              shadow.scale.setScalar(Math.max(0.1, 1 - eased));
              (shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.35 * (1 - eased));
            }

            if (t >= 1) {
              die.visible = false;
              if (shadow) shadow.visible = false;
              a.phase = 'idle';
            }
          } else if (a.phase === 'done') {
            // Keep resting on table at its random settled spot showing the settled result face
            const curVal = diceResultsRef.current[idx]?.value ?? (idx + 1);
            const [tx, ty, tz] = getTargetRotation(curVal);
            die.rotation.set(tx, ty, tz + a.settledTwistZ);
            die.position.set(basePos[0], basePos[1], basePos[2]);
            die.visible = true;
            if (shadow) {
              shadow.visible = true;
              shadow.position.set(basePos[0], basePos[1] - 0.28, basePos[2] - 0.05);
              shadow.scale.setScalar(1.0);
              (shadow.material as THREE.MeshBasicMaterial).opacity = 0.38;
            }
          } else if (a.phase === 'idle') {
            die.visible = false;
            if (shadow) shadow.visible = false;
          }
        });

        if (rendererRef.current && sceneRef.current && cameraRef.current) {
          rendererRef.current.render(sceneRef.current, cameraRef.current);
          gl.endFrameEXP();
        }
      };

      render();
    };

    loadTextures().then(initScene).catch(() => initScene(undefined));
  }, [startRollAnimation]);

  // Handle phase changes (Launch when ROLLING, Collect when BETTING_OPEN)
  useEffect(() => {
    const prevPhase = prevServerPhaseRef.current;
    prevServerPhaseRef.current = serverPhase;
    const prevRollCount = prevRollCountRef.current;
    prevRollCountRef.current = rollCount;
    const now = performance.now();

    const isNewRoll = (serverPhase === 'ROLLING' && prevPhase !== 'ROLLING') ||
      (serverPhase === 'ROLLING' && rollCount !== prevRollCount);

    if (isNewRoll) {
      startRollAnimation(diceResults);
    } else if (serverPhase === 'ROLLING') {
      // Dynamic mid-roll target update if admin updated manual dice during rolling
      diceResults.forEach((d, idx) => {
        const a = animStatesRef.current[idx];
        if (a) {
          const newTarget = getTargetRotation(d.value);
          const diffX = newTarget[0] - a.targetRot[0];
          const diffY = newTarget[1] - a.targetRot[1];
          const diffZ = newTarget[2] - a.targetRot[2];
          a.targetRot = newTarget;
          a.spinRot = [a.spinRot[0] + diffX, a.spinRot[1] + diffY, a.spinRot[2] + diffZ];
        }
      });
    } else if (serverPhase === 'BETTING_OPEN' && (prevPhase === 'SETTLED' || prevPhase === 'ROLLING')) {
      // 2. Animate dice collecting back to dealer's hand and disappear
      diceGroupsRef.current.forEach((die, idx) => {
        if (die && die.visible) {
          animStatesRef.current[idx] = {
            ...animStatesRef.current[idx],
            startTime: now,
            duration: 400 + idx * 25,
            phase: 'collect',
          };
        } else {
          animStatesRef.current[idx].phase = 'idle';
        }
      });
    }
  }, [serverPhase, rollCount, diceResults, startRollAnimation]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rendererRef.current?.dispose();
    };
  }, []);

  const handleContainerLayout = useCallback(
    (e: { nativeEvent: { layout: { width: number; height: number } } }) => {
      const { width, height } = e.nativeEvent.layout;
      if (width <= 0 || height <= 0) return;

      const gl = glRef.current;
      if (gl && gl.drawingBufferWidth > 0 && gl.drawingBufferHeight > 0) {
        const layoutAspect = width / height;
        const glAspect = gl.drawingBufferWidth / gl.drawingBufferHeight;
        // If native surface aspect drifted from drawingBuffer, remount GLView cleanly so dice never stretch
        if (Math.abs(layoutAspect - glAspect) > 0.08) {
          if (rafRef.current) cancelAnimationFrame(rafRef.current);
          rendererRef.current?.dispose();
          rendererRef.current = null;
          glRef.current = null;
          setGlKey((k) => k + 1);
        }
      }
    },
    []
  );

  return (
    <View style={styles.container} onLayout={handleContainerLayout}>
      <GLView key={glKey} style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
});

export default DiceGrid;
