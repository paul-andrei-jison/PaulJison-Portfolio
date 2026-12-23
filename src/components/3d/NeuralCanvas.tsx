'use client';

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  EdgesGeometry,
  Float32BufferAttribute,
  MathUtils,
  Quaternion,
  Vector3,
  type BufferAttribute,
  type Group,
  type LineSegments,
  type Material,
  type Mesh,
  type PerspectiveCamera,
  type ShaderMaterial,
} from 'three';
import { useDimension, WARP_MS, type Dimension, type WarpDirection } from '@/context/DimensionContext';

/** Phones get fewer nodes and narrower scenes. This module only ever loads in the browser. */
const IS_SMALL = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
const NODE_COUNT = IS_SMALL ? 60 : 110;
const SPREAD = { x: 24, y: 15, z: 16 };
const EDGE_DISTANCE = 3.3;
const EDGE_OPACITY = 0.12;
const EDGE_GLOW = 0.7;

/** Cursor reach, as a fraction of half the viewport height. */
const CURSOR_RADIUS = 0.5;
const REPULSION = 0.55;

const CAMERA_START_Z = 12;
const CAMERA_TRAVEL = 7;
const SCROLL_ROTATION = 1.4;
const CAMERA_FOV = 50;

/** Resting angle of the scene in each dimension. */
const POSE: Record<Dimension, { x: number; y: number }> = {
  home: { x: 0, y: 0 },
  ml: { x: 0.12, y: -0.32 },
  swe: { x: 0.5, y: 0.7 },
};

/*
 * During a warp every node travels exactly this far along the view axis, wrapping round from behind
 * the camera to the far end. One full lap brings it back where it belongs.
 */
const WARP_LAP = 32;
const WARP_FOV = 26;
const WARP_SURGE = 2.5;
const STREAK_LENGTH = 7;

const LAYER_COUNT = 5;
const LAYER_GAP = IS_SMALL ? 2.4 : 4.4;
const GRID_STEP = 2;
const GRID_HALF = 14;
const PLANE_GAP = 4;

const CYAN = new Color('#38BDF8');
const BLUE = new Color('#60A5FA');
const INDIGO = new Color('#818CF8');
const SLATE = new Color('#94A3B8');
const PALETTE = [CYAN, BLUE, BLUE, INDIGO];

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 nodeColor;
  attribute vec3 mlColor;
  attribute vec3 sweColor;
  attribute float energy;
  uniform float pixelsPerUnit;
  uniform vec3 weights;
  varying vec3 vColor;
  varying float vEnergy;
  varying float vFade;

  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    float depth = max(-viewPosition.z, 0.001);
    vColor = nodeColor * weights.x + mlColor * weights.y + sweColor * weights.z;
    vEnergy = energy;
    // Fade out right in front of the camera and far away.
    vFade = smoothstep(3.0, 7.0, depth) * (1.0 - 0.7 * smoothstep(14.0, 24.0, depth));
    gl_PointSize = min(0.3 * (1.0 + energy * 0.9) * pixelsPerUnit / depth, 72.0);
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vEnergy;
  varying float vFade;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float core = 1.0 - smoothstep(0.16, 0.26, d);
    float halo = pow(1.0 - d, 2.5) * (0.28 + vEnergy * 0.6);
    vec3 color = mix(vColor, vec3(1.0), core * (0.25 + vEnergy * 0.5));
    gl_FragColor = vec4(color, min(core * 0.9 + halo, 1.0) * vFade);
    #include <colorspace_fragment>
  }
`;

/** Small seeded PRNG, so the constellation is the same on every visit. */
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Pairs of node indices, with buffers for the lines between them. */
function createEdges(nodes: number[], colors: Float32Array) {
  return { nodes, colors, positionArray: new Float32Array(nodes.length * 3), colorArray: new Float32Array(nodes.length * 4) };
}
type Edges = ReturnType<typeof createEdges>;

/** Where each node sits, and its colour, in every dimension. */
function buildNodes() {
  const random = createRandom(42);
  const home = new Float32Array(NODE_COUNT * 3);
  const homeColors = new Float32Array(NODE_COUNT * 3);
  for (let i = 0; i < NODE_COUNT; i++) {
    home[i * 3] = (random() - 0.5) * SPREAD.x;
    home[i * 3 + 1] = (random() - 0.5) * SPREAD.y;
    home[i * 3 + 2] = (random() - 0.5) * SPREAD.z;
    PALETTE[i % PALETTE.length].toArray(homeColors, i * 3);
  }
  const homeEdges: number[] = [];
  for (let a = 0; a < NODE_COUNT; a++) {
    for (let b = a + 1; b < NODE_COUNT; b++) {
      const distance = Math.hypot(home[a * 3] - home[b * 3], home[a * 3 + 1] - home[b * 3 + 1], home[a * 3 + 2] - home[b * 3 + 2]);
      if (distance < EDGE_DISTANCE) homeEdges.push(a, b);
    }
  }

  // Machine learning: a layered network. Each layer is a small grid of units, linked to the next layer.
  const ml = new Float32Array(NODE_COUNT * 3);
  const mlColors = new Float32Array(NODE_COUNT * 3);
  const mlEdges: number[] = [];
  const perLayer = NODE_COUNT / LAYER_COUNT;
  const rows = Math.ceil(perLayer / 4);
  for (let i = 0; i < NODE_COUNT; i++) {
    const layer = i % LAYER_COUNT;
    const unit = Math.floor(i / LAYER_COUNT);
    ml[i * 3] = (layer - (LAYER_COUNT - 1) / 2) * LAYER_GAP + (random() - 0.5) * 0.3;
    ml[i * 3 + 1] = (Math.floor(unit / 4) - (rows - 1) / 2) * (IS_SMALL ? 3.4 : 2);
    ml[i * 3 + 2] = ((unit % 4) - 1.5) * 2.2;
    INDIGO.clone().lerp(CYAN, layer / (LAYER_COUNT - 1)).toArray(mlColors, i * 3);
    if (layer === LAYER_COUNT - 1) continue;
    for (const next of [unit, unit + 1, unit + 4]) mlEdges.push(i, (next % perLayer) * LAYER_COUNT + layer + 1);
  }

  // Software: nodes snap to the crossings of three stacked grid planes.
  const swe = new Float32Array(NODE_COUNT * 3);
  const sweColors = new Float32Array(NODE_COUNT * 3);
  const crossings = (GRID_HALF * 2) / GRID_STEP + 1;
  for (let i = 0; i < NODE_COUNT; i++) {
    swe[i * 3] = Math.floor(random() * crossings) * GRID_STEP - GRID_HALF;
    swe[i * 3 + 1] = ((i % 3) - 1) * PLANE_GAP;
    swe[i * 3 + 2] = Math.floor(random() * crossings) * GRID_STEP - GRID_HALF;
    (i % 2 ? BLUE : SLATE).toArray(sweColors, i * 3);
  }

  return {
    home, ml, swe, homeColors, mlColors, sweColors,
    homeEdges: createEdges(homeEdges, homeColors),
    mlEdges: createEdges(mlEdges, mlColors),
    positions: home.slice(),
    energy: new Float32Array(NODE_COUNT),
    streakPositions: new Float32Array(NODE_COUNT * 6),
    streakColors: new Float32Array(NODE_COUNT * 8),
  };
}

/** How much of each dimension is showing. Written once per frame, read by every part of the scene. */
type Weights = Record<Dimension, number>;

/** Lines follow their nodes and light up from the charged end. */
function updateEdges(lines: LineSegments | null, edges: Edges, weight: number, node: BufferAttribute, energy: BufferAttribute) {
  if (!lines) return;
  lines.visible = weight > 0.01;
  if (!lines.visible) return;
  const position = lines.geometry.attributes.position as BufferAttribute;
  const color = lines.geometry.attributes.color as BufferAttribute;
  for (let v = 0; v < edges.nodes.length; v++) {
    const n = edges.nodes[v];
    const other = edges.nodes[v ^ 1];
    const charge = energy.getX(n);
    // Mid-warp, one end may have wrapped to the far side already: hide that line.
    const isTorn = Math.abs(node.getZ(n) - node.getZ(other)) + Math.abs(node.getX(n) - node.getX(other)) > WARP_LAP * 0.6;
    position.setXYZ(v, node.getX(n), node.getY(n), node.getZ(n));
    color.setXYZW(
      v,
      MathUtils.lerp(edges.colors[n * 3], CYAN.r, charge),
      MathUtils.lerp(edges.colors[n * 3 + 1], CYAN.g, charge),
      MathUtils.lerp(edges.colors[n * 3 + 2], CYAN.b, charge),
      isTorn ? 0 : (EDGE_OPACITY + charge * EDGE_GLOW) * weight,
    );
  }
  position.needsUpdate = true;
  color.needsUpdate = true;
}

function EdgeLines({ edges, ref }: { edges: Edges; ref: RefObject<LineSegments | null> }) {
  return (
    <lineSegments ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[edges.positionArray, 3]} usage={DynamicDrawUsage} />
        <bufferAttribute attach="attributes-color" args={[edges.colorArray, 4]} usage={DynamicDrawUsage} />
      </bufferGeometry>
      <lineBasicMaterial vertexColors transparent depthWrite={false} blending={AdditiveBlending} />
    </lineSegments>
  );
}

/** Fades a dimension's own shapes. They draw for the first few frames so their shaders are ready early. */
function fadeGroup(group: Group, weight: number, elapsed: number) {
  group.visible = weight > 0.005 || elapsed < 1;
  if (!group.visible) return;
  for (const child of group.children) {
    const { material, userData } = child as Mesh;
    (material as Material).opacity = Math.max(weight, 0.002) * userData.opacity;
  }
}

const RINGS = [
  { radius: 5.4, z: -2, tilt: 0.3, speed: 0.22, color: CYAN, opacity: 0.4 },
  { radius: 7, z: -4, tilt: -0.4, speed: -0.16, color: INDIGO, opacity: 0.5 },
  { radius: 8.8, z: -6, tilt: 0.2, speed: 0.1, color: BLUE, opacity: 0.35 },
];
const RING_SCALE = IS_SMALL ? 0.6 : 1;

/** Machine learning: slow rings turning in depth around the network. */
function DepthRings({ weights }: { weights: RefObject<Weights> }) {
  const groupRef = useRef<Group>(null);
  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;
    fadeGroup(group, weights.current.ml, clock.elapsedTime);
    if (!group.visible) return;
    group.children.forEach((ring, i) => {
      ring.rotation.set(RINGS[i].tilt + Math.sin(clock.elapsedTime * RINGS[i].speed) * 0.5, clock.elapsedTime * RINGS[i].speed, 0);
    });
  });
  return (
    <group ref={groupRef}>
      {RINGS.map(({ radius, z, color, opacity }) => (
        <mesh key={radius} position={[0, 0, z]} scale={RING_SCALE} userData={{ opacity }}>
          <torusGeometry args={[radius, 0.018, 6, 120]} />
          <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} />
        </mesh>
      ))}
    </group>
  );
}

function buildArchitecture() {
  const lines: number[] = [];
  for (let at = -GRID_HALF; at <= GRID_HALF; at += GRID_STEP) {
    lines.push(at, 0, -GRID_HALF, at, 0, GRID_HALF, -GRID_HALF, 0, at, GRID_HALF, 0, at);
  }
  const grid = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(lines, 3));

  const box = new BoxGeometry(1, 1, 1);
  const cube = new EdgesGeometry(box);
  box.dispose();

  const random = createRandom(7);
  const cubes = Array.from({ length: IS_SMALL ? 7 : 13 }, (_, i) => ({
    x: (Math.floor(random() * 11) - 5) * GRID_STEP + GRID_STEP / 2,
    y: ((i % 3) - 1) * PLANE_GAP,
    z: (Math.floor(random() * 9) - 4) * GRID_STEP + GRID_STEP / 2,
    size: 1.2 + Math.floor(random() * 3) * 0.8,
    phase: random() * Math.PI * 2,
  }));
  return { grid, cube, cubes };
}

/** Software: stacked grid planes with wireframe blocks rising and sinking between them. */
function Architecture({ weights }: { weights: RefObject<Weights> }) {
  const planesRef = useRef<Group>(null);
  const cubesRef = useRef<Group>(null);
  const { grid, cube, cubes } = useMemo(() => buildArchitecture(), []);
  useEffect(() => () => { grid.dispose(); cube.dispose(); }, [grid, cube]);

  useFrame(({ clock }) => {
    if (!planesRef.current || !cubesRef.current) return;
    fadeGroup(planesRef.current, weights.current.swe, clock.elapsedTime);
    fadeGroup(cubesRef.current, weights.current.swe, clock.elapsedTime);
    if (!cubesRef.current.visible) return;
    const time = clock.elapsedTime;
    planesRef.current.children.forEach((plane, i) => { plane.position.y = (i - 1) * PLANE_GAP + Math.sin(time * 0.25 + i * 2) * 0.2; });
    cubesRef.current.children.forEach((block, i) => {
      block.position.y = cubes[i].y + cubes[i].size / 2 + Math.sin(time * 0.4 + cubes[i].phase) * 0.7;
    });
  });

  return (
    <>
      <group ref={planesRef}>
        {[0.16, 0.24, 0.2].map((opacity, i) => (
          <lineSegments key={i} geometry={grid} position={[0, (i - 1) * PLANE_GAP, 0]} userData={{ opacity }}>
            <lineBasicMaterial color={i === 1 ? BLUE : SLATE} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} />
          </lineSegments>
        ))}
      </group>
      <group ref={cubesRef}>
        {cubes.map(({ x, y, z, size }, i) => (
          <lineSegments key={i} geometry={cube} position={[x, y, z]} scale={size} userData={{ opacity: 0.75 }}>
            <lineBasicMaterial color={i % 3 ? BLUE : SLATE} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} />
          </lineSegments>
        ))}
      </group>
    </>
  );
}

interface SceneProps { animate: boolean; dimension: Dimension; isWarping: boolean; warpDirection: WarpDirection; }

// Geometries and materials are declared in JSX, so R3F disposes them on unmount.
function Scene({ animate, dimension, isWarping, warpDirection }: SceneProps) {
  const groupRef = useRef<Group>(null);
  const nodeMaterialRef = useRef<ShaderMaterial>(null);
  const positionRef = useRef<BufferAttribute>(null);
  const energyRef = useRef<BufferAttribute>(null);
  const homeEdgesRef = useRef<LineSegments>(null);
  const mlEdgesRef = useRef<LineSegments>(null);
  const streaksRef = useRef<LineSegments>(null);
  const weights = useRef<Weights>({ home: 1, ml: 0, swe: 0 });
  /** Progress through the current warp, 0 to 1. Rests at 1. */
  const warp = useRef(1);

  const input = useRef({ x: 0, y: 0, hasPointer: false, scroll: 0 });
  const data = useMemo(() => buildNodes(), []);
  const shader = useMemo(
    () => ({
      uniforms: { pixelsPerUnit: { value: 1 }, weights: { value: new Vector3(1, 0, 0) } },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
    [],
  );
  const scratch = useMemo(() => ({ projected: new Vector3(), push: new Vector3(), axis: new Vector3(), inverse: new Quaternion() }), []);

  // With reduced motion the canvas only draws on request.
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => { invalidate(); }, [dimension, invalidate]);
  useEffect(() => { if (isWarping) warp.current = 0; }, [isWarping]);

  useEffect(() => {
    if (!animate) return;

    // The canvas ignores pointer events, so track the pointer on the window.
    const onPointerMove = (e: PointerEvent) => {
      input.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      input.current.y = 1 - (e.clientY / window.innerHeight) * 2;
      input.current.hasPointer = true;
    };
    const onPointerGone = () => { input.current.hasPointer = false; };
    const onPointerUp = (e: PointerEvent) => { if (e.pointerType !== 'mouse') onPointerGone(); };
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      input.current.scroll = max > 0 ? MathUtils.clamp(window.scrollY / max, 0, 1) : 0;
    };

    onScroll();
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerGone, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerGone);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerGone);
      document.documentElement.removeEventListener('pointerleave', onPointerGone);
      window.removeEventListener('scroll', onScroll);
    };
  }, [animate]);

  useFrame(({ camera, size, viewport, clock }, frameDelta) => {
    const group = groupRef.current;
    const nodeMaterial = nodeMaterialRef.current;
    const position = positionRef.current;
    const energy = energyRef.current;
    const streaks = streaksRef.current;
    if (!group || !nodeMaterial || !position || !energy || !streaks) return;

    const delta = Math.min(frameDelta, 0.05);
    const time = animate ? clock.elapsedTime : 0;
    const { x, y, hasPointer, scroll } = input.current;
    /** Eases towards a value, or jumps straight to it with reduced motion. */
    const ease = (from: number, to: number, speed: number) => (animate ? MathUtils.damp(from, to, speed, delta) : to);

    const weight = weights.current;
    weight.home = ease(weight.home, dimension === 'home' ? 1 : 0, 7);
    weight.ml = ease(weight.ml, dimension === 'ml' ? 1 : 0, 7);
    weight.swe = ease(weight.swe, dimension === 'swe' ? 1 : 0, 7);
    nodeMaterial.uniforms.weights.value.set(weight.home, weight.ml, weight.swe);

    if (animate) warp.current = Math.min(warp.current + (delta * 1000) / WARP_MS, 1);
    const rush = Math.sin(warp.current * Math.PI) ** 2;
    const travel = warp.current < 1 ? MathUtils.smootherstep(warp.current, 0, 1) * WARP_LAP * warpDirection : 0;

    // Fly through the cloud and turn it as the page scrolls. Dimensions hold their own angle.
    const pose = POSE[dimension];
    const pageScroll = dimension === 'home' ? scroll : 0;
    const view = camera as PerspectiveCamera;
    view.position.z = ease(view.position.z, CAMERA_START_Z - pageScroll * CAMERA_TRAVEL - rush * WARP_SURGE * warpDirection, 3 + rush * 9);
    view.position.y = -rush * 1.2 * warpDirection;
    view.fov = CAMERA_FOV + rush * WARP_FOV;
    view.updateProjectionMatrix();
    group.rotation.y = ease(group.rotation.y, pose.y + pageScroll * SCROLL_ROTATION + x * 0.1 + Math.sin(time * 0.1) * 0.08, 3);
    group.rotation.x = ease(group.rotation.x, pose.x + pageScroll * 0.25 - y * 0.06, 3);
    group.updateMatrixWorld();
    view.updateMatrixWorld();
    nodeMaterial.uniforms.pixelsPerUnit.value = (size.height * viewport.dpr) / (2 * Math.tan(MathUtils.degToRad(view.fov) / 2));

    const aspect = size.width / size.height;
    const { projected, push, axis, inverse } = scratch;
    inverse.copy(group.quaternion).invert();
    axis.set(0, 0, 1).applyQuaternion(inverse);
    const streakPosition = streaks.geometry.attributes.position as BufferAttribute;
    const streakColor = streaks.geometry.attributes.color as BufferAttribute;
    streaks.visible = rush > 0.01 || time < 1;

    // A pulse sweeps through the network layer by layer, like a forward pass.
    const pulse = (time * 1.6) % (LAYER_COUNT + 3);

    for (let i = 0; i < NODE_COUNT; i++) {
      let nx = data.home[i * 3] * weight.home + data.ml[i * 3] * weight.ml + data.swe[i * 3] * weight.swe;
      let ny = data.home[i * 3 + 1] * weight.home + data.ml[i * 3 + 1] * weight.ml + data.swe[i * 3 + 1] * weight.swe;
      let nz = data.home[i * 3 + 2] * weight.home + data.ml[i * 3 + 2] * weight.ml + data.swe[i * 3 + 2] * weight.swe;
      if (travel !== 0) {
        const depth = nx * axis.x + ny * axis.y + nz * axis.z;
        const shift = MathUtils.euclideanModulo(depth + travel + WARP_LAP / 2, WARP_LAP) - WARP_LAP / 2 - depth;
        nx += axis.x * shift;
        ny += axis.y * shift;
        nz += axis.z * shift;
      }

      // Charge the nodes near the cursor and push them away from it.
      projected.set(nx, ny, nz).applyMatrix4(group.matrixWorld).project(view);
      const dx = (projected.x - x) * aspect;
      const dy = projected.y - y;
      const distance = Math.hypot(dx, dy);
      const inReach = hasPointer && projected.z < 1 && distance < CURSOR_RADIUS;
      const reach = inReach ? MathUtils.smoothstep(1 - distance / CURSOR_RADIUS, 0, 0.8) : 0;
      const firing = Math.max(0, 1 - Math.abs(pulse - (i % LAYER_COUNT) - 1)) * 0.55 * weight.ml;
      const charge = MathUtils.damp(energy.getX(i), Math.max(reach, firing), inReach ? 9 : 5, delta);
      energy.setX(i, charge);

      push.set(dx, dy, 0).multiplyScalar((reach > 0 ? charge * REPULSION : 0) / Math.max(distance, 0.05)).applyQuaternion(inverse);
      position.setXYZ(i, nx + push.x, ny + push.y, nz + push.z);

      if (streaks.visible) {
        const tail = -rush * STREAK_LENGTH * warpDirection;
        streakPosition.setXYZ(i * 2, nx, ny, nz);
        streakPosition.setXYZ(i * 2 + 1, nx + axis.x * tail, ny + axis.y * tail, nz + axis.z * tail);
        streakColor.setXYZW(i * 2, data.homeColors[i * 3], data.homeColors[i * 3 + 1], data.homeColors[i * 3 + 2], rush * 0.8);
        streakColor.setXYZW(i * 2 + 1, data.homeColors[i * 3], data.homeColors[i * 3 + 1], data.homeColors[i * 3 + 2], 0);
      }
    }

    updateEdges(homeEdgesRef.current, data.homeEdges, weight.home, position, energy);
    updateEdges(mlEdgesRef.current, data.mlEdges, weight.ml, position, energy);

    position.needsUpdate = true;
    energy.needsUpdate = true;
    streakPosition.needsUpdate = streaks.visible;
    streakColor.needsUpdate = streaks.visible;
  });

  return (
    <group ref={groupRef}>
      <EdgeLines ref={homeEdgesRef} edges={data.homeEdges} />
      <EdgeLines ref={mlEdgesRef} edges={data.mlEdges} />
      <lineSegments ref={streaksRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[data.streakPositions, 3]} usage={DynamicDrawUsage} />
          <bufferAttribute attach="attributes-color" args={[data.streakColors, 4]} usage={DynamicDrawUsage} />
        </bufferGeometry>
        <lineBasicMaterial vertexColors transparent depthWrite={false} blending={AdditiveBlending} />
      </lineSegments>
      <DepthRings weights={weights} />
      <Architecture weights={weights} />
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute ref={positionRef} attach="attributes-position" args={[data.positions, 3]} usage={DynamicDrawUsage} />
          <bufferAttribute attach="attributes-nodeColor" args={[data.homeColors, 3]} />
          <bufferAttribute attach="attributes-mlColor" args={[data.mlColors, 3]} />
          <bufferAttribute attach="attributes-sweColor" args={[data.sweColors, 3]} />
          <bufferAttribute ref={energyRef} attach="attributes-energy" args={[data.energy, 1]} usage={DynamicDrawUsage} />
        </bufferGeometry>
        <shaderMaterial ref={nodeMaterialRef} args={[shader]} />
      </points>
    </group>
  );
}

function supportsWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/** Browser-only: load with `ssr: false`. Renders nothing if WebGL is unavailable. */
export default function NeuralCanvas() {
  const [hasWebGL] = useState(supportsWebGL);
  const reducedMotion = useReducedMotion();
  const { activeDimension, isTransitioning, warpDirection } = useDimension();

  if (!hasWebGL) return null;

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, CAMERA_START_Z], fov: CAMERA_FOV }}
      frameloop={reducedMotion ? 'demand' : 'always'}
      gl={{ powerPreference: 'low-power' }}
      resize={{ scroll: false }}
      // R3F sets pointer-events: auto inline, which would override the wrapper.
      style={{ pointerEvents: 'none' }}
    >
      <Scene animate={!reducedMotion} dimension={activeDimension} isWarping={isTransitioning} warpDirection={warpDirection} />
    </Canvas>
  );
}
