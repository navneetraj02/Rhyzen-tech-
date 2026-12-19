import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Stars, Sparkles } from "@react-three/drei";
import { Suspense, useRef, useMemo } from "react";
import * as THREE from "three";
import { useScroll, MotionValue, useVelocity, useSpring } from "framer-motion";

// Optimized Speed Rays (zero allocations per render/frame)
function SpeedRays() {
  const { scrollYProgress } = useScroll();
  const velocity = useVelocity(scrollYProgress);
  const smoothVelocity = useSpring(velocity, { stiffness: 60, damping: 20 });
  const count = 16;

  const meshRef = useRef<THREE.Points>(null);

  const [posAttr, colAttr] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 2] = Math.random() * -100;

      const c = new THREE.Color(Math.random() > 0.5 ? "#117DDE" : "#198cf2");
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    return [new THREE.BufferAttribute(pos, 3), new THREE.BufferAttribute(col, 3)];
  }, []);

  useFrame(() => {
    if (!meshRef.current) return;
    const v = Math.abs(smoothVelocity.get()) * 35;
    if (v < 0.01) return;

    const posArray = posAttr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      posArray[i * 3 + 2] += (0.4 + v) * 2;
      if (posArray[i * 3 + 2] > 10) {
        posArray[i * 3 + 2] = -100;
      }
    }
    posAttr.needsUpdate = true;
    const mat = meshRef.current.material as THREE.PointsMaterial;
    mat.opacity = Math.min(0.55, v * 0.35);
  });

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <primitive object={posAttr} attach="attributes-position" />
        <primitive object={colAttr} attach="attributes-color" />
      </bufferGeometry>
      <pointsMaterial
        size={0.12}
        vertexColors
        transparent
        opacity={0.15}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

// Problem World
function ProblemWorld({ scrollProgress }: { scrollProgress: MotionValue<number> }) {
  const groupRef = useRef<THREE.Group>(null);
  const lines = useMemo(
    () =>
      Array.from({ length: 6 }, () => ({
        x: Math.random() * 20 - 10,
        y: Math.random() * 10 - 5,
      })),
    [],
  );

  useFrame(() => {
    if (!groupRef.current) return;
    const v = scrollProgress.get();
    const isVisible = v > 0.05 && v < 0.3;
    groupRef.current.visible = isVisible;
    if (!isVisible) return;
    const t = Math.max(0, Math.min(1, (v - 0.1) / 0.2));
    groupRef.current.position.z = 20 - t * 30;
  });

  return (
    <group ref={groupRef}>
      <Sparkles count={14} scale={10} size={1.4} speed={0.25} color="#117DDE" opacity={0.28} />
      {lines.map((pos, i) => (
        <mesh key={i} position={[pos.x, pos.y, -20]}>
          <boxGeometry args={[0.01, 0.01, 40]} />
          <meshBasicMaterial color="#117DDE" opacity={0.08} transparent />
        </mesh>
      ))}
    </group>
  );
}

function CameraController({ scrollProgress }: { scrollProgress: MotionValue<number> }) {
  const { camera } = useThree();

  useFrame(() => {
    const v = scrollProgress.get();
    const pointsZ = [8, 15, 12, 10, 15, 20, 10];
    const stops = [0, 0.1, 0.2, 0.4, 0.6, 0.8, 1];

    let cz = 8;
    for (let i = 0; i < stops.length - 1; i++) {
      if (v >= stops[i] && v <= stops[i + 1]) {
        const t = (v - stops[i]) / (stops[i + 1] - stops[i]);
        cz = pointsZ[i] + t * (pointsZ[i + 1] - pointsZ[i]);
        break;
      }
    }

    camera.position.z = cz;
    camera.position.y = v * 5;
    camera.lookAt(0, 0, 0);
  });

  return null;
}

export function MasterScene() {
  const { scrollYProgress } = useScroll();

  return (
    <div className="canvas-layer">
      <Canvas
        dpr={[1, 1.25]}
        gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      >
        <Suspense fallback={null}>
          <CameraController scrollProgress={scrollYProgress} />
          <ambientLight intensity={0.35} />
          <ProblemWorld scrollProgress={scrollYProgress} />
          <SpeedRays />
          <Stars radius={80} depth={40} count={250} factor={3.5} saturation={0} fade speed={0.6} />
        </Suspense>
      </Canvas>
    </div>
  );
}
