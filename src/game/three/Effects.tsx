import { useMemo, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import type { Match, FX } from "../engine";
import { SCALE } from "../space";
const wx = (x: number) => (x - 550) * SCALE;
function label(text: string) {
  const cv = document.createElement("canvas");
  cv.width = 384;
  cv.height = 84;
  const c = cv.getContext("2d")!;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "bold 40px system-ui,sans-serif";
  c.lineWidth = 6;
  c.strokeStyle = "#1a141c";
  c.strokeText(text, 192, 42);
  c.fillStyle = "#fff4d6";
  c.fillText(text, 192, 42);
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function particleSystem() {
  const mat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    g = new T.OctahedronGeometry(1),
    mesh = new T.InstancedMesh(g, mat, 180);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count = 0;
  const parts = Array.from({ length: 180 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    t: 0,
    life: 0,
    r: 0,
    c: new T.Color(),
    leaf: false,
  }));
  return { mat, g, mesh, parts, next: 0 };
}
export function Effects({ m }: { m: Match }) {
  const set = useMemo(particleSystem, []),
    seen = useRef(new WeakSet<FX>()),
    root = useRef<T.Group>(null!),
    o = useMemo(() => new T.Object3D(), []),
    last = useRef(0),
    labels = useMemo(() => new Map<string, T.Texture>(), []);
  const pool = useMemo(() => {
    const shots = Array.from({ length: 14 }, () => {
      const g = new T.Group(),
        mat = new T.MeshStandardMaterial({
          color: "#ace49a",
          emissive: "#60e396",
          emissiveIntensity: 2.1,
          roughness: 0.25,
        });
      const shaft = new T.Mesh(
        new T.CylinderGeometry(0.014, 0.012, 0.69, 6),
        mat,
      );
      shaft.rotation.z = -Math.PI / 2;
      const head = new T.Mesh(new T.ConeGeometry(0.07, 0.19, 5), mat);
      head.rotation.z = -Math.PI / 2;
      head.position.x = 0.4;
      g.add(shaft, head);
      return g;
    });
    const rings = Array.from({ length: 8 }, () => {
      const mesh = new T.Mesh(
        new T.TorusGeometry(1, 0.012, 5, 64),
        new T.MeshBasicMaterial({
          color: "#ffcf8e",
          transparent: true,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      return mesh;
    });
    const text = Array.from(
      { length: 8 },
      () =>
        new T.Sprite(
          new T.SpriteMaterial({ transparent: true, depthWrite: false }),
        ),
    );
    return { shots, rings, text };
  }, []);
  const shields = useRef<(T.Mesh | null)[]>([]),
    orbs = useRef<(T.Mesh | null)[]>([]);
  useEffect(()=>{last.current=0;set.parts.forEach(p=>p.t=0);seen.current=new WeakSet()},[m,set]);
  useEffect(
    () => () => {
      set.mat.dispose();
      set.g.dispose();
      labels.forEach((t) => t.dispose());
      [...pool.shots, ...pool.rings, ...pool.text].forEach((p) =>
        p.traverse((o) => {
          if (o instanceof T.Mesh) {
            o.geometry.dispose();
            o.material.dispose();
          } else if (o instanceof T.Sprite) o.material.dispose();
        }),
      );
    },
    [pool, set, labels],
  );
  useFrame(({gl}) => {
    const dt = Math.max(0, Math.min(0.082, m.time - last.current));
    last.current = m.time;
    let ring = 0,
      text = 0;
    pool.shots.forEach((g, j) => {
      const s = m.shots[j];
      g.visible = !!s;
      if (!s) return;
      g.position.set(wx(s.x), s.y * SCALE, 0.02);
      g.rotation.z = Math.atan2(s.vy, s.dir * (s.rain ? 65 : 820));
      g.scale.setScalar(s.mode === "PUNISHING" ? 1.8 : s.damage >= 6 ? 1.4 : 1);
    });
    for (const e of m.events) {
      const t = 1 - e.life / e.from;
      if (!seen.current.has(e)) {
        seen.current.add(e);
        const n =
          e.type === "parry" || e.type === "wave"
            ? 39
            : e.type === "skill"
              ? 16
              : 13;
        const sparks = gl.shadowMap.enabled ? n : Math.ceil(n / 2);
        for (let j = 0; j < sparks; j++) {
          const p = set.parts[set.next++ % set.parts.length];
          p.x = wx(e.x);
          p.y = e.y * SCALE;
          p.z = 0.09;
          p.vx = (Math.random() - 0.5) * 7;
          p.vy = Math.random() * 4 - 0.65;
          p.vz = (Math.random() - 0.5) * 2.8;
          p.t = p.life = 0.25 + Math.random() * 0.38;
          p.r = 0.024 + Math.random() * 0.041;
          p.c.set(j % 4 === 0 ? "#fff4c6" : e.color);
          p.leaf = e.type === "vines" || e.color === "#65dfb2";
        }
      }
      if (
        (e.type === "hit" || e.type === "wave" || e.type === "parry") &&
        ring < 8
      ) {
        const r = pool.rings[ring++];
        r.visible = true;
        r.position.set(wx(e.x), 0.039, 0.02);
        r.scale.setScalar(0.18 + t * (e.type === "wave" ? 2.25 : 1.05));
        r.material.color.set(e.color);
        r.material.opacity = 1 - t;
      }
      if (e.text && text < 8) {
        const sp = pool.text[text++];
        if (!labels.has(e.text)) labels.set(e.text, label(e.text));
        sp.visible = true;
        sp.material.map = labels.get(e.text)!;
        sp.material.opacity = Math.min(1, e.life * 5);
        sp.position.set(wx(e.x), e.y * SCALE + 0.95 + t * 0.68, 0.33);
        sp.scale.set(2.05, 0.45, 1);
      }
    }
    pool.rings.slice(ring).forEach((a) => (a.visible = false));
    pool.text.slice(text).forEach((a) => (a.visible = false));
    let count = 0;
    for (const p of set.parts) {
      if (p.t <= 0) continue;
      p.t -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 5 * dt;
      const r = p.r * Math.min(1, p.t / 0.14);
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(p.t * 5, p.t * 7, -p.vx + p.t * 4);
      o.scale.set(r * 0.6, r * (p.leaf ? 1.2 : 2), r * 0.55);
      o.updateMatrix();
      set.mesh.setMatrixAt(count, o.matrix);
      set.mesh.setColorAt(count++, p.c);
    }
    set.mesh.count = count;
    set.mesh.instanceMatrix.needsUpdate = true;
    if (set.mesh.instanceColor) set.mesh.instanceColor.needsUpdate = true;
    m.fighters.forEach((f, i) => {
      const sh = shields.current[i],
        orb = orbs.current[i];
      if (sh) {
        sh.visible = f.state === "BLOCK" || f.state === "PARRY";
        sh.position.set(wx(f.x) + 0.33 * f.face, f.y * SCALE + 1.05, 0.04);
        sh.scale.set(0.45, 0.9, 0.57);
      }
      if (orb) {
        orb.visible =
          ["HEAVY_ATTACK", "ULTIMATE", "PUNISHING"].includes(f.state) &&
          !f.landed;
        orb.position.set(wx(f.x) + 0.52 * f.face, f.y * SCALE + 1.1, 0.24);
        orb.rotation.y = m.time * 5;
        orb.scale.setScalar(0.055 + (f.age / (f.duration || 1)) * 0.27);
      }
    });
  });
  return (
    <group ref={root}>
      <primitive object={set.mesh} />
      {[...pool.shots, ...pool.rings, ...pool.text].map((p) => (
        <primitive key={p.uuid} object={p} />
      ))}
      {m.fighters.map((f, i) => (
        <group key={i}>
          <mesh
            ref={(n) => {
              shields.current[i] = n;
            }}
            visible={false}
          >
            <icosahedronGeometry args={[1, 1]} />
            <meshBasicMaterial
              color={f.info.color}
              transparent
              opacity={0.23}
              wireframe
              depthWrite={false}
            />
          </mesh>
          <mesh
            ref={(n) => {
              orbs.current[i] = n;
            }}
            visible={false}
          >
            <octahedronGeometry />
            <meshBasicMaterial color={f.info.color} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
