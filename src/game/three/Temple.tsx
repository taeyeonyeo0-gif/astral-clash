import { useMemo, useEffect } from "react";
import { useThree, useLoader } from "@react-three/fiber";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function mist(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  let u = x - ix,
    v = y - iy;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return T.MathUtils.lerp(
    T.MathUtils.lerp(noise(ix, iy), noise(ix + 1, iy), u),
    T.MathUtils.lerp(noise(ix, iy + 1), noise(ix + 1, iy + 1), u),
    v,
  );
}
function texture(w: number, h: number, sky: boolean) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d")!,
    im = c.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        X = x / w,
        Y = y / h,
        f =
          mist(X * 13, Y * 7) * 0.53 +
          mist(X * 39, Y * 21) * 0.29 +
          mist(X * 96, Y * 66) * 0.18,
        g = noise(x, y);
      if (sky) {
        const glow = Math.exp(-((X - 0.57) ** 2 * 7 + (Y - 0.53) ** 2 * 3));
        const v = (f - 0.47) * 44;
        im.data[i] = 30 + glow * 127 + v + Y * 19;
        im.data[i + 1] = 32 + glow * 75 + v * 0.83 + Y * 12;
        im.data[i + 2] = 43 + glow * 36 + v * 0.66 + Y * 8;
      } else {
        const v =
          122 + f * 90 + g * 24 + (Math.abs(f - 0.48) < 0.005 ? -37 : 0);
        im.data[i] = v;
        im.data[i + 1] = v * 0.97;
        im.data[i + 2] = v * 0.93;
      }
      im.data[i + 3] = 255;
    }
  c.putImageData(im, 0, 0);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  if (!sky) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
  }
  return tex;
}
const stone = (col: string) =>
  new T.MeshStandardMaterial({ color: col, roughness: 0.81, metalness: 0.12 });
function architecture() {
  const tile = texture(160, 160, false),
    group = new T.Group(),
    mats = [
      stone("#514b49"),
      stone("#655c51"),
      stone("#3e4045"),
      stone("#484749"),
      new T.MeshStandardMaterial({
        color: "#b6945b",
        metalness: 0.72,
        roughness: 0.35,
      }),
      new T.MeshStandardMaterial({
        color: "#bea97e",
        emissive: "#ac743a",
        emissiveIntensity: 0.6,
        roughness: 0.55,
      }),
      stone("#62544b"),
      stone("#454349"),
    ];
  for (const [i, m] of mats.entries())
    if (i !== 4 && i !== 5) {
      m.map = tile;
      m.bumpMap = tile;
      m.bumpScale = 0.06;
    }
  const batches = mats.map(() => [] as T.BufferGeometry[]),
    q = new T.Quaternion(),
    o = new T.Object3D();
  let seed = 291;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    mat: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.scale.set(1, 1, 1);
    o.updateMatrix();
    g.applyMatrix4(o.matrix);
    const ng = g.index ? g.toNonIndexed() : g;
    if (ng !== g) g.dispose();
    batches[mat].push(ng);
  }
  const box = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    m: number,
    ry = 0,
  ) => add(new T.BoxGeometry(w, h, d), x, y, z, m, 0, ry);
  const drum = (
    r: number,
    r2: number,
    h: number,
    x: number,
    y: number,
    z: number,
    m: number,
    n = 12,
  ) => add(new T.CylinderGeometry(r, r2, h, n), x, y, z, m);
  // Solid stone fighting terrace: a staggered field of individual three-dimensional pavers.
  box(29, 0.6, 12, 0, -0.35, -1, 2);
  for (let z = -6; z <= 4; z++) {
    for (let x = -9; x <= 9; x++) {
      const h = rnd() * 0.011;
      box(
        1.57,
        0.13 + h,
        0.985,
        x * 1.58 + (z % 2) * 0.79,
        -0.068 + h * 0.5,
        z,
        Math.floor(rnd() * 4),
      );
    }
  }
  for (const r of [3.08, 3.14, 3.76, 3.8])
    add(new T.TorusGeometry(r, 0.012, 4, 128), 0, 0.026, 0, 4, Math.PI / 2);
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20;
    box(
      0.027,
      0.012,
      i % 5 === 0 ? 0.21 : 0.11,
      Math.sin(a) * 3.62,
      0.032,
      Math.cos(a) * 3.62,
      4,
      a,
    );
  }
  function column(x: number, z: number, h: number) {
    box(1.28, 0.25, 1.28, x, 0.08, z, 1);
    box(1.1, 0.17, 1.1, x, 0.29, z, 3);
    drum(0.5, 0.63, 0.25, x, 0.5, z, 1);
    drum(0.405, 0.51, 0.21, x, 0.72, z, 0);
    drum(0.33, 0.415, h - 0.92, x, (h - 0.92) / 2 + 0.82, z, 0, 20);
    for (let j = 0; j < 10; j++) {
      const a = (Math.PI * j) / 5;
      drum(
        0.036,
        0.046,
        h - 0.98,
        x + Math.sin(a) * 0.36,
        (h - 0.98) / 2 + 0.82,
        z + Math.cos(a) * 0.36,
        1,
        5,
      );
    }
    for (const y of [0.83, 0.94, h - 0.28, h - 0.17])
      drum(0.46, 0.46, 0.07, x, y, z, 1);
    box(1.02, 0.2, 1.02, x, h, z, 1);
  }
  function arch(x: number, z: number, h: number, r: number) {
    for (let i = 0; i < 19; i++) {
      const a = (Math.PI * i) / 19 + 0.004,
        b = (Math.PI * (i + 1)) / 19 - 0.004;
      const s = new T.Shape();
      s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      s.lineTo(Math.cos(b) * r, Math.sin(b) * r);
      s.lineTo(Math.cos(b) * (r + 0.39), Math.sin(b) * (r + 0.39));
      s.lineTo(Math.cos(a) * (r + 0.39), Math.sin(a) * (r + 0.39));
      s.closePath();
      add(
        new T.ExtrudeGeometry(s, { depth: 0.51, bevelEnabled: false }),
        x,
        h,
        z - 0.25,
        i % 3,
      );
    }
  }
  for (let row = 0; row < 2; row++) {
    const z = -5.4 - row * 6;
    for (let i = -4; i <= 4; i++) {
      const x = i * 3.9 + (row ? 1.4 : 0),
        broken = (i + 4 + row * 2) % 5 === 1;
      column(x, z, broken ? 2.1 : 4.25 + row * 0.35);
      if (!broken && i < 4 && (i + 5 + row * 2) % 5 !== 1)
        arch(x + 1.95, z, 4.25 + row * 0.35, 1.94);
    }
  }
  for (const x of [-9.2, 9.2]) {
    column(x, 0.6, 5.8);
    for (let j = 0; j < 3; j++)
      box(1 + j * 0.25, 0.24, 1 + j * 0.25, x, -0.1 + j * 0.14, 1, 0);
  }
  // Braziers and broken masonry, away from the movement lane.
  for (const x of [-6, -2.8, 2.8, 6]) {
    const z = -2.7;
    drum(0.46, 0.64, 0.2, x, 0.11, z, 2);
    drum(0.17, 0.26, 0.64, x, 0.5, z, 4);
    drum(0.45, 0.15, 0.31, x, 0.93, z, 4);
    drum(0.37, 0.38, 0.055, x, 1.1, z, 5);
  }
  for (let j = 0; j < 77; j++) {
    const rr = 0.06 + rnd() * 0.5;
    add(
      new T.DodecahedronGeometry(rr),
      rnd() * 30 - 15,
      rr * 0.33,
      -3.7 - rnd() * 11,
      Math.floor(rnd() * 4),
      rnd(),
      rnd(),
      rnd(),
    );
  }
  for (let i = 0; i < 18; i++) {
    const rr = 2 + rnd() * 4,
      h = 1 + rnd() * 3;
    add(
      new T.IcosahedronGeometry(rr, 0).scale(1, h / rr, 0.85),
      i * 2.5 - 21,
      h * 0.23 - 1.8,
      -20 - rnd() * 4,
      6,
      0,
      rnd() * 6,
      rnd() * 0.2,
    );
  }
  for (let i = 0; i < batches.length; i++) {
    if (!batches[i].length) continue;
    const g = mergeGeometries(batches[i]);
    batches[i].forEach((p) => p.dispose());
    const m = new T.Mesh(g, mats[i]);
    m.castShadow = i < 4;
    m.receiveShadow = true;
    group.add(m);
  }
  void q;
  return group;
}
function eclipse() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const c = cv.getContext("2d")!,
    g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "#221d1d");
  g.addColorStop(0.29, "#33281f");
  g.addColorStop(0.305, "#8e6236");
  g.addColorStop(0.32, "#fff5c9");
  g.addColorStop(0.337, "#ffdb84");
  g.addColorStop(0.39, "rgba(255,170,63,.65)");
  g.addColorStop(0.58, "rgba(255,167,50,.14)");
  g.addColorStop(1, "rgba(255,160,70,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function Temple() {
  const scene = useThree((s) => s.scene),
    gl = useThree((s) => s.gl),
    arch = useMemo(architecture, []),
    sky = useMemo(() => texture(640, 256, true), []),
    sun = useMemo(eclipse, []);
  const matte = useLoader(T.TextureLoader, "/art/distant-ruins.webp");
  matte.colorSpace = T.SRGBColorSpace;
  useEffect(() => {
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 64;
    const c = cv.getContext("2d")!;
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, "#cbd4e4");
    g.addColorStop(0.5, "#af9c86");
    g.addColorStop(0.53, "#544941");
    g.addColorStop(1, "#29282b");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 64);
    c.fillStyle = "#fff1c8";
    c.fillRect(72, 14, 22, 15);
    c.fillStyle = "#eff4ff";
    c.fillRect(12, 17, 12, 14);
    const env = new T.CanvasTexture(cv);
    env.colorSpace = T.SRGBColorSpace;
    env.mapping = T.EquirectangularReflectionMapping;
    scene.environment = env;
    scene.environmentIntensity = 0.84;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [scene, gl]);
  useEffect(
    () => () => {
      const textures = new Set<T.Texture>();
      arch.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          if (o.material.map) textures.add(o.material.map);
          o.material.dispose();
        }
      });
      textures.forEach((t) => t.dispose());
      sky.dispose();
      sun.dispose();
    },
    [arch, sky, sun],
  );
  return (
    <>
      <color attach="background" args={["#716458"]} />
      <fogExp2 attach="fog" args={["#796e67", 0.038]} />
      <hemisphereLight args={["#cbd8ed", "#8f7766", 1.26]} />
      <directionalLight
        position={[-3, 6, 4]}
        intensity={1.95}
        color="#fff0db"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0006}
        shadow-normalBias={0.025}
      />
      <directionalLight position={[3, 4, -6]} intensity={3.8} color="#ffc47d" />
      <directionalLight
        position={[-5, 2, -2]}
        intensity={1.2}
        color="#a5c4ee"
      />
      <mesh position={[0, 4, -28]}>
        <planeGeometry args={[76, 35]} />
        <meshBasicMaterial map={sky} fog={false} toneMapped={false} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 12.7, 5, -13.3]}
          scale={[side * -1, 1, 1]}
        >
          <planeGeometry args={[18, 16]} />
          <meshBasicMaterial map={matte} side={T.DoubleSide} />
        </mesh>
      ))}
      <sprite position={[1.9, 3.48, -18]} scale={[7.8, 7.8, 1]}>
        <spriteMaterial
          map={sun}
          transparent
          depthWrite={false}
          fog={false}
          toneMapped={false}
        />
      </sprite>
      <primitive object={arch} />
    </>
  );
}
