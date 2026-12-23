'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import {
  AdditiveBlending,
  Color,
  DynamicDrawUsage,
  MathUtils,
  Quaternion,
  Vector3,
  type BufferAttribute,
  type Group,
  type PerspectiveCamera,
  type ShaderMaterial,
} from 'three';

const NODE_COUNT = 110;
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

const CYAN = new Color('#38BDF8');
const BLUE = new Color('#60A5FA');
const INDIGO = new Color('#818CF8');
const PALETTE = [CYAN, BLUE, BLUE, INDIGO];

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 nodeColor;
  attribute float energy;
  uniform float pixelsPerUnit;
  varying vec3 vColor;
  varying float vEnergy;
  varying float vFade;

  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    float depth = max(-viewPosition.z, 0.001);
    vColor = nodeColor;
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

function buildConstellation() {
  const random = createRandom(42);
  const rest = new Float32Array(NODE_COUNT * 3);
  const colors = new Float32Array(NODE_COUNT * 3);

  for (let i = 0; i < NODE_COUNT; i++) {
    rest[i * 3] = (random() - 0.5) * SPREAD.x;
    rest[i * 3 + 1] = (random() - 0.5) * SPREAD.y;
    rest[i * 3 + 2] = (random() - 0.5) * SPREAD.z;
    PALETTE[i % PALETTE.length].toArray(colors, i * 3);
  }

  /** Node index for each line vertex; consecutive pairs form an edge. */
  const edgeNodes: number[] = [];
  for (let a = 0; a < NODE_COUNT; a++) {
    for (let b = a + 1; b < NODE_COUNT; b++) {
      const distance = Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]);
      if (distance < EDGE_DISTANCE) edgeNodes.push(a, b);
    }
  }

  const edgePositions = new Float32Array(edgeNodes.length * 3);
  const edgeColors = new Float32Array(edgeNodes.length * 4);
  edgeNodes.forEach((node, vertex) => {
    edgePositions.set(rest.subarray(node * 3, node * 3 + 3), vertex * 3);
    edgeColors.set(colors.subarray(node * 3, node * 3 + 3), vertex * 4);
    edgeColors[vertex * 4 + 3] = EDGE_OPACITY;
  });

  return { rest, colors, edgeNodes, positions: rest.slice(), energy: new Float32Array(NODE_COUNT), edgePositions, edgeColors };
}

// Geometries and materials are declared in JSX, so R3F disposes them on unmount.
function Constellation({ animate }: { animate: boolean }) {
  const groupRef = useRef<Group>(null);
  const nodeMaterialRef = useRef<ShaderMaterial>(null);
  const positionRef = useRef<BufferAttribute>(null);
  const energyRef = useRef<BufferAttribute>(null);
  const edgePositionRef = useRef<BufferAttribute>(null);
  const edgeColorRef = useRef<BufferAttribute>(null);

  const input = useRef({ x: 0, y: 0, hasPointer: false, scroll: 0 });
  const data = useMemo(() => buildConstellation(), []);
  const shader = useMemo(
    () => ({
      uniforms: { pixelsPerUnit: { value: 1 } },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
    [],
  );
  const scratch = useMemo(() => ({ projected: new Vector3(), push: new Vector3(), inverse: new Quaternion() }), []);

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
    const edgePosition = edgePositionRef.current;
    const edgeColor = edgeColorRef.current;
    if (!group || !nodeMaterial || !position || !energy || !edgePosition || !edgeColor) return;

    const fov = MathUtils.degToRad((camera as PerspectiveCamera).fov);
    nodeMaterial.uniforms.pixelsPerUnit.value = (size.height * viewport.dpr) / (2 * Math.tan(fov / 2));
    if (!animate) return;

    const delta = Math.min(frameDelta, 0.05);
    const { x, y, hasPointer, scroll } = input.current;

    // Fly through the cloud and turn it as the page scrolls.
    camera.position.z = MathUtils.damp(camera.position.z, CAMERA_START_Z - scroll * CAMERA_TRAVEL, 3, delta);
    group.rotation.y = MathUtils.damp(group.rotation.y, scroll * SCROLL_ROTATION + x * 0.1 + Math.sin(clock.elapsedTime * 0.1) * 0.08, 3, delta);
    group.rotation.x = MathUtils.damp(group.rotation.x, scroll * 0.25 - y * 0.06, 3, delta);
    group.updateMatrixWorld();
    camera.updateMatrixWorld();

    // Charge the nodes near the cursor and push them away from it.
    const aspect = size.width / size.height;
    const { projected, push, inverse } = scratch;
    inverse.copy(group.quaternion).invert();
    for (let i = 0; i < NODE_COUNT; i++) {
      projected.fromArray(data.rest, i * 3).applyMatrix4(group.matrixWorld).project(camera);
      const dx = (projected.x - x) * aspect;
      const dy = projected.y - y;
      const distance = Math.hypot(dx, dy);
      const inReach = hasPointer && projected.z < 1 && distance < CURSOR_RADIUS;
      const target = inReach ? MathUtils.smoothstep(1 - distance / CURSOR_RADIUS, 0, 0.8) : 0;
      const charge = MathUtils.damp(energy.getX(i), target, inReach ? 9 : 3, delta);
      energy.setX(i, charge);

      push.set(dx, dy, 0).multiplyScalar((charge * REPULSION) / Math.max(distance, 0.05)).applyQuaternion(inverse);
      position.setXYZ(i, data.rest[i * 3] + push.x, data.rest[i * 3 + 1] + push.y, data.rest[i * 3 + 2] + push.z);
    }

    // Edges follow their nodes and light up from the charged end.
    for (let v = 0; v < data.edgeNodes.length; v++) {
      const node = data.edgeNodes[v];
      const charge = energy.getX(node);
      edgePosition.setXYZ(v, position.getX(node), position.getY(node), position.getZ(node));
      edgeColor.setXYZW(
        v,
        MathUtils.lerp(data.colors[node * 3], CYAN.r, charge),
        MathUtils.lerp(data.colors[node * 3 + 1], CYAN.g, charge),
        MathUtils.lerp(data.colors[node * 3 + 2], CYAN.b, charge),
        EDGE_OPACITY + charge * EDGE_GLOW,
      );
    }

    position.needsUpdate = true;
    energy.needsUpdate = true;
    edgePosition.needsUpdate = true;
    edgeColor.needsUpdate = true;
  });

  return (
    <group ref={groupRef}>
      <lineSegments frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute ref={edgePositionRef} attach="attributes-position" args={[data.edgePositions, 3]} usage={DynamicDrawUsage} />
          <bufferAttribute ref={edgeColorRef} attach="attributes-color" args={[data.edgeColors, 4]} usage={DynamicDrawUsage} />
        </bufferGeometry>
        <lineBasicMaterial vertexColors transparent depthWrite={false} blending={AdditiveBlending} />
      </lineSegments>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute ref={positionRef} attach="attributes-position" args={[data.positions, 3]} usage={DynamicDrawUsage} />
          <bufferAttribute attach="attributes-nodeColor" args={[data.colors, 3]} />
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

  if (!hasWebGL) return null;

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, CAMERA_START_Z], fov: 50 }}
      frameloop={reducedMotion ? 'demand' : 'always'}
      gl={{ powerPreference: 'low-power' }}
      resize={{ scroll: false }}
      // R3F sets pointer-events: auto inline, which would override the wrapper.
      style={{ pointerEvents: 'none' }}
    >
      <Constellation animate={!reducedMotion} />
    </Canvas>
  );
}
