import {
  Component,
  Suspense,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei/core/PerspectiveCamera";
import { useGLTF } from "@react-three/drei/core/Gltf";
import * as T from "three";
import type { Match } from "../engine";
import { ArenaSpace, preparePhysics, SCALE } from "../space";
import { Temple } from "./Temple";
import { Warrior, files } from "./Warrior";
import { Effects } from "./Effects";
export class SceneBoundary extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
type Props = {
  m: Match;
  paused: boolean;
  onReady: () => void;
  onFail: () => void;
};
function Simulation({ m, paused, onReady }: Props) {
  const acc = useRef(0),
    sceneCam = useRef<T.PerspectiveCamera>(null!),
    clock = useRef(0),
    aim = useMemo(() => new T.Vector3(0, 1, 0), []),
    smooth = useRef({ x: 0, y: 1, z: 6 }),
    budget = useRef({ slow: 0, reduced: false }),
    gl = useThree((s) => s.gl),
    setDpr = useThree((s) => s.setDpr);
  // Suspend both fighters together: their clocks start only after both rigs can be shown.
  useGLTF(files[m.fighters[0].kind], false, false);
  useGLTF(files[m.fighters[1].kind], false, false);
  useEffect(() => {
    acc.current = 0;
    smooth.current = { x: 0, y: 1, z: 7 };
    clock.current = 0;
    m.space = new ArenaSpace();
    onReady();
    return () => {
      m.space = undefined;
    };
  }, [m, onReady]);
  useFrame(({ size }, delta) => {
    if (!m.space) return;
    const dt = Math.min(delta, 0.115);
    if (!paused) {
      acc.current += dt;
      while (acc.current >= 1 / 120) {
        m.step(1 / 120);
        acc.current -= 1 / 120;
      }
      clock.current += dt;
    }
    const c = sceneCam.current;
    if (!c) return;
    const [a, b] = m.fighters,
      sep = Math.abs(a.x - b.x) * SCALE,
      mid = ((a.x + b.x) * 0.5 - 550) * SCALE,
      ratio = size.width / size.height,
      finish = m.phase === "PUNISHING",
      heavy = m.fighters.some(
        (f) => f.state === "HEAVY_ATTACK" || f.state === "ULTIMATE",
      ),
      targetDist = Math.max(
        (sep + 2.05) / (2 * Math.tan((Math.PI * 32) / 360) * ratio),
        (finish ? 3.25 : heavy ? 3.64 : 4.18) /
          (2 * Math.tan((Math.PI * 32) / 360)),
      );
    const s = smooth.current,
      cin = finish ? Math.min(1, m.phaseAge * 2.1) : 0;
    const offset = finish ? m.fighters[m.winner].face * -0.62 * cin : 0;
    s.x = T.MathUtils.damp(s.x, mid, 8, dt);
    s.y = T.MathUtils.damp(
      s.y,
      1.05 + Math.max(a.y, b.y) * SCALE * 0.48,
      7,
      dt,
    );
    s.z = T.MathUtils.damp(s.z, targetDist, 6, dt);
    const shake = m.shake * 0.007;
    c.position.set(
      s.x + offset + Math.sin(clock.current * 112) * shake,
      s.y + 1.28 - 0.55 * cin + Math.cos(clock.current * 91) * shake,
      s.z,
    );
    aim.set(s.x, s.y, 0);
    c.lookAt(aim);
    if (delta > 0.053 && clock.current > 1)
      budget.current.slow += Math.min(delta, 0.12);
    else budget.current.slow = Math.max(0, budget.current.slow - 0.012);
    if (budget.current.slow > 1.1 && !budget.current.reduced) {
      budget.current.reduced = true;
      setDpr(Math.min(0.85, gl.getPixelRatio()));
      gl.shadowMap.enabled = false;
    }
  }, -2);
  return (
    <>
      <PerspectiveCamera
        ref={sceneCam}
        makeDefault
        position={[0, 2.4, 7]}
        fov={32}
        near={0.08}
        far={92}
      />
      <Temple />
      <Warrior m={m} index={0} paused={paused} />
      <Warrior m={m} index={1} paused={paused} />
      <Effects m={m} />
      <group>
        {m.fighters.map((f, i) => (
          <Footprint key={i} f={f} />
        ))}
      </group>
    </>
  );
}
function Footprint({ f }: { f: Match["fighters"][number] }) {
  const shadow = useRef<T.Mesh>(null!);
  useFrame(() => {
    shadow.current.position.set((f.x - 550) * SCALE, 0.024, 0.03);
    shadow.current.scale.set(0.43 + f.y * 0.0005, 0.25, 1);
  });
  return (
    <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[1, 24]} />
      <meshBasicMaterial
        color="#171317"
        transparent
        opacity={0.24}
        depthWrite={false}
      />
    </mesh>
  );
}
function Arena(props: Props) {
  const [physics, setPhysics] = useState(false);
  useEffect(() => {
    let live = true;
    preparePhysics()
      .then(() => {
        if (live) setPhysics(true);
      })
      .catch(props.onFail);
    return () => {
      live = false;
    };
  }, [props.onFail]);
  return (
    <SceneBoundary onFail={props.onFail}>
      {physics && (
        <Canvas
          shadows
          frameloop={props.paused ? "demand" : "always"}
          dpr={[1, 1.5]}
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            alpha: false,
          }}
          onCreated={({ gl, setDpr }) => {
            gl.toneMapping = T.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.08;
            const ctx = gl.getContext(),
              ext = ctx.getExtension("WEBGL_debug_renderer_info");
            if (
              ext &&
              /swiftshader|llvmpipe|software/i.test(
                String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL)),
              )
            ) {
              setDpr(0.68);
              gl.shadowMap.enabled = false;
            }
          }}
        >
          <Suspense fallback={null}>
            <Simulation {...props} />
          </Suspense>
        </Canvas>
      )}
    </SceneBoundary>
  );
}
export default memo(Arena);
