import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei/core/Gltf";
import * as T from "three";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Fighter, Match } from "../engine";
import { SCALE } from "../space";
import { armSolver } from './armSolve';
export const files = [
  "/models/Knight.glb",
  "/models/Rogue_Hooded.glb",
  "/models/Rogue.glb",
];
const chains = [
  [
    "1H_Melee_Attack_Slice_Horizontal",
    "1H_Melee_Attack_Slice_Diagonal",
    "2H_Melee_Attack_Spin",
    "2H_Melee_Attack_Stab",
    "2H_Melee_Attack_Chop",
  ],
  [
    "2H_Ranged_Shoot",
    "2H_Ranged_Shooting",
    "2H_Ranged_Shoot",
    "2H_Ranged_Aiming",
    "2H_Ranged_Shoot",
  ],
  [
    "Dualwield_Melee_Attack_Slice",
    "1H_Melee_Attack_Slice_Diagonal",
    "Dualwield_Melee_Attack_Chop",
    "Dualwield_Melee_Attack_Stab",
    "2H_Melee_Attack_Spinning",
  ],
];
function clip(f: Fighter, landing: boolean) {
  const k = f.kind,
    s = f.state;
  if (s === "DOWNED" || s === "LOSE") return k === 2 ? "Death_B" : "Death_A";
  if (s === "WIN") return "Cheer";
  if (s === "PUNISHING")
    return [
      "2H_Melee_Attack_Chop",
      "2H_Ranged_Shooting",
      "2H_Melee_Attack_Spinning",
    ][k];
  if (s === "ATTACK")
    return f.upper
      ? [
          "1H_Melee_Attack_Slice_Diagonal",
          "2H_Ranged_Shoot",
          "Dualwield_Melee_Attack_Chop",
        ][k]
      : chains[k][f.chain - 1];
  if (s === "ULTIMATE")
    return ["2H_Melee_Attack_Chop", "Spellcast_Raise", "2H_Melee_Attack_Spin"][
      k
    ];
  if (s === "HEAVY_ATTACK")
    return [
      "2H_Melee_Attack_Slice",
      "2H_Ranged_Shooting",
      "Dualwield_Melee_Attack_Stab",
    ][k];
  if (s === "BLOCK") return "Blocking";
  if (s === "PARRY") return "Block_Attack";
  if (s === "HIT" || s === "AIRBORNE") return k === 1 ? "Hit_B" : "Hit_A";
  if (s === "DASH") return k === 2 ? "Dodge_Forward" : "Running_B";
  if (s === "JUMP") return "Jump_Start";
  if (s === "FALL") return "Jump_Idle";
  if (landing) return "Jump_Land";
  if (s === "WALK")
    return f.move * f.face < 0
      ? "Walking_C"
      : ["Walking_A", "Walking_B", "Running_A"][k];
  return ["2H_Melee_Idle", "2H_Ranged_Aiming", "Idle"][k];
}
function classMap(texture: T.Texture, k: number) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 512;
  const c = cv.getContext("2d")!;
  c.drawImage(texture.image as CanvasImageSource, 0, 0, 512, 512);
  const im = c.getImageData(0, 0, 512, 512);
  for (let i = 0; i < im.data.length; i += 4) {
    const r = im.data[i],
      g = im.data[i + 1],
      b = im.data[i + 2],
      v = (r + g + b) / 3;
    if (
      (Math.max(r, g, b) - Math.min(r, g, b) < 42 ||
        (r < 205 && r > g * 1.17) ||
        g > r * 1.15) &&
      v > 18
    ) {
      const tint =
        k === 0
          ? [0.79, 0.82, 0.94]
          : k === 1
            ? [0.53, 0.96, 0.7]
            : [1.07, 0.49, 0.54];
      im.data[i] = v * tint[0];
      im.data[i + 1] = v * tint[1];
      im.data[i + 2] = v * tint[2];
    }
  }
  c.putImageData(im, 0, 0);
  const map = new T.CanvasTexture(cv);
  map.flipY = false;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
function bow() {
  const rig = new T.Group(),
    curve = new T.CatmullRomCurve3([
      new T.Vector3(-0.24, -0.88, 0),
      new T.Vector3(0.045, -0.54, 0.025),
      new T.Vector3(0.14, -0.22, 0),
      new T.Vector3(0, 0, 0),
      new T.Vector3(0.14, 0.22, 0),
      new T.Vector3(0.045, 0.54, -0.025),
      new T.Vector3(-0.24, 0.88, 0),
    ]);
  const wood = new T.MeshStandardMaterial({
      color: "#997045",
      metalness: 0.16,
      roughness: 0.53,
    }),
    gold = new T.MeshStandardMaterial({
      color: "#dbb65c",
      metalness: 0.7,
      roughness: 0.28,
    }),
    leaf = new T.MeshStandardMaterial({
      color: "#33925a",
      emissive: "#246640",
      emissiveIntensity: 0.55,
    });
  rig.add(new T.Mesh(new T.TubeGeometry(curve, 24, 0.032, 7, false), wood));
  for (let i = 0; i < 10; i++) {
    const p = curve.getPoint((i + 0.5) / 10),
      mesh = new T.Mesh(new T.OctahedronGeometry(0.074), i % 3 ? leaf : gold);
    mesh.position.copy(p);
    mesh.scale.set(0.55, 1.6, 0.66);
    mesh.rotation.z = Math.sin(i) * 0.6;
    rig.add(mesh);
  }
  const str = new T.BufferGeometry();
  str.setAttribute(
    "position",
    new T.BufferAttribute(
      new Float32Array([-0.24, -0.88, 0, -0.24, 0, 0, -0.24, 0.88, 0]),
      3,
    ),
  );
  const string = new T.Line(str, new T.LineBasicMaterial({ color: "#c9ffad" }));
  string.frustumCulled = false;
  rig.add(string);
  return { rig, string };
}
function prepareRig(original: T.Group, k: number) {
  const body = cloneRig(original),
    owned: T.Material[] = [],
    textures: T.Texture[] = [],
    bowGear = k === 1 ? bow() : null;
  let sourceMap: T.Texture | undefined;
  body.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const name = o.name;
    if (/crossbow|shield|throwable|1H_Sword|^Knife/i.test(name))
      o.visible = k === 2 && name.startsWith("Knife");
    if (name === "2H_Sword") {
      o.scale.set(0.77, 0.8, 0.77);
    }
    o.castShadow = true;
    o.receiveShadow = true;
    const old = o.material as T.MeshStandardMaterial;
    const mat = old.clone();
    if (!sourceMap && old.map) {
      sourceMap = classMap(old.map, k);
      textures.push(sourceMap);
    }
    if (sourceMap) mat.map = sourceMap;
    const metal =
      /Sword|Helmet|Knife/.test(name) || (k === 0 && !/Cape|Head/.test(name));
    mat.metalness = metal ? 0.72 : 0.11;
    mat.roughness = metal ? 0.32 : 0.7;
    if (/Cape/.test(name)) {
      mat.color.set(["#987aad", "#56a878", "#a94955"][k]);
      mat.metalness = 0;
      mat.roughness = 0.88;
    }
    o.material = mat;
    owned.push(mat);
    o.frustumCulled = false;
  });
  const left =
      body.getObjectByName("handslotl") ?? body.getObjectByName("handslot.l"),
    right =
      body.getObjectByName("handslotr") ?? body.getObjectByName("handslot.r");
  if (bowGear && left) left.add(bowGear.rig);
  const weapon =
    k === 1
      ? bowGear?.rig
      : body.getObjectByName(k === 0 ? "2H_Sword" : "Knife");
  return {
    body,
    owned,
    textures,
    bowGear,
    right,
    left,
    weapon,
    head: body.getObjectByName("head"),
  };
}
export function Warrior({
  m,
  index,
  paused,
}: {
  m: Match;
  index: number;
  paused: boolean;
}) {
  const f = m.fighters[index],
    asset = useGLTF(files[f.kind], false, false),
    kit = useMemo(() => prepareRig(asset.scene, f.kind), [asset.scene, f.kind]);
  const root = useRef<T.Group>(null!),
    mixer = useMemo(() => new T.AnimationMixer(kit.body), [kit]),
    run = useRef({
      key: "",
      action: null as T.AnimationAction | null,
      y: 0,
      land: 0,
    });
  const tmp = useMemo(
    () => ({
      quat: new T.Quaternion(),
      orient: new T.Quaternion(),
      e: new T.Euler(),
      v: new T.Vector3(),
    }),
    [],
  );
  const ghost = useMemo(() => {
    if (f.kind !== 2) return null;
    const body = cloneRig(kit.body),
      bones: [T.Bone, T.Object3D][] = [],
      mat = new T.MeshBasicMaterial({
        color: "#be506b",
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
      });
    body.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material = mat;
        o.castShadow = false;
        o.receiveShadow = false;
      }
      if (o instanceof T.Bone) {
        const src = kit.body.getObjectByName(o.name);
        if (src) bones.push([o, src]);
      }
    });
    return { body, mat, bones };
  }, [kit, f.kind]);
  const hands=useMemo(()=>({left:armSolver(kit.body,'l'),right:armSolver(kit.body,'r')}),[kit]);
  const legs = useMemo(
    () =>
      ["upperlegl", "upperlegr", "lowerlegl", "lowerlegr"]
        .map((n) => kit.body.getObjectByName(n))
        .filter(Boolean),
    [kit],
  );
  const trail = useMemo(() => {
    const count = 16,
      arr = new Float32Array(count * 6),
      g = new T.BufferGeometry(),
      indices = [];
    g.setAttribute(
      "position",
      new T.BufferAttribute(arr, 3).setUsage(T.DynamicDrawUsage),
    );
    for (let i = 0; i < count - 1; i++) {
      const n = i * 2;
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
    g.setIndex(indices);
    const mat = new T.MeshBasicMaterial({
      color: f.info.color,
      transparent: true,
      opacity: 0.36,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new T.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    return { arr, g, mat, mesh, valid: 0, prev: "", point: new T.Vector3() };
  }, [f.info.color]);
  useEffect(
    () => () => {
      trail.mat.dispose();
      trail.g.dispose();
    },
    [trail],
  );
  useEffect(
    () => () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(kit.body);
      run.current.key = '';
      run.current.action = null;
      kit.owned.forEach((x) => x.dispose());
      kit.textures.forEach((x) => x.dispose());
      kit.bowGear?.rig.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Line) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      ghost?.mat.dispose();
    },
    [kit, mixer, ghost],
  );
  useFrame((_, delta) => {
    const dt = paused || m.freeze > 0 ? 0 : Math.min(delta, 0.09),
      r = run.current;
    root.current.position.set((f.x - 550) * SCALE, f.y * SCALE, 0);
    root.current.rotation.y = T.MathUtils.damp(
      root.current.rotation.y,
      f.face * 1.32,
      26,
      dt,
    );
    if (r.y > 1 && f.y === 0) r.land = 0.13;
    r.land -= dt;
    r.y = f.y;
    const name = clip(f, r.land > 0),
      key = name + ":" + f.state + ":" + f.chain;
    const atk = ["ATTACK", "HEAVY_ATTACK", "ULTIMATE", "PUNISHING"].includes(
        f.state,
      ),
      p = T.MathUtils.clamp(f.age / (f.duration || 1), 0, 1);
    if (r.key !== key) {
      const anim =
        asset.animations.find((a) => a.name === name) ??
        asset.animations.find((a) => a.name === "Idle")!;
      const old = r.action,
        next = mixer.clipAction(anim);
      r.key = key;
      r.action = next;
      if (old !== next) old?.fadeOut(0.065);
      next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
      const hold = ["DOWNED", "LOSE", "JUMP"].includes(f.state);
      next.setLoop(hold ? T.LoopOnce : T.LoopRepeat, hold ? 1 : Infinity);
      next.clampWhenFinished = hold;
      if(old)next.fadeIn(0.055);next.play();
    }
    const act = r.action!;
    if (atk) {
      const impact =
        f.state === "PUNISHING"
          ? 0.91 / 1.6
          : f.state === "ULTIMATE"
            ? 0.68
            : f.state === "HEAVY_ATTACK"
              ? 0.57
              : 0.45;
      let q =
        p < impact
          ? (0.54 * p) / impact
          : 0.54 + (0.46 * (p - impact)) / (1 - impact);
      if (f.kind === 2 && f.state === "PUNISHING" && p < impact)
        q = ((p / impact) * 2.54) % 1;
      act.timeScale = 0;
      act.time = act.getClip().duration * Math.min(0.999, q);
    } else if(f.state==='DOWNED'||f.state==='LOSE'){
      act.timeScale=0;act.time=act.getClip().duration*(f.state==='LOSE'?.999:Math.min(.999,f.age/.68));
    } else
      act.timeScale = f.state === "DASH" ? 2.5 : f.state === "WALK" ? 1.35 : 1;
    mixer.update(dt);
    if (kit.head) kit.head.scale.set(0.52, 0.6, 0.56);
    for (const bone of legs) if (bone) bone.scale.y = 1.16;
    kit.body.position.y =
      f.state === "DOWNED" || f.state === "LOSE" ? 0.015 : 0.1;
    const bend = f.state === "DASH" ? 0.22 : f.kind === 2 ? 0.09 : 0;
    kit.body.rotation.x = T.MathUtils.damp(kit.body.rotation.x, bend, 16, dt);
    kit.body.rotation.z = f.upper && atk ? Math.sin(p * Math.PI) * 0.18 : 0;
    if (kit.bowGear && kit.left) {
      const bg = kit.bowGear;
      if(atk){const h=f.state==='PUNISHING'?.70:f.state==='ULTIMATE'?1.42:f.upper?1.36:1.12;hands.left((f.x-550)*SCALE+f.face*.47,f.y*SCALE+h,.13)}
      kit.left.getWorldQuaternion(tmp.quat);
      tmp.orient.setFromEuler(
        tmp.e.set(
          0,
          f.face > 0 ? -0.15 : Math.PI + 0.15,
          atk && f.upper ? f.face * 0.32 : 0,
        ),
      );
      bg.rig.quaternion.copy(tmp.quat.invert().multiply(tmp.orient));
      const attr = bg.string.geometry.getAttribute(
        "position",
      ) as T.BufferAttribute;
      const strike =
        f.state === "PUNISHING"
          ? 0.91 / 1.6
          : f.state === "ULTIMATE"
            ? 0.68
            : f.state === "HEAVY_ATTACK"
              ? 0.57
              : 0.45;
      const draw = atk
        ? p < strike
          ? p / strike
          : Math.max(0, 1 - (p - strike) * 16)
        : 0.19;
      attr.setXYZ(1, -0.24 - draw * 0.48, draw * 0.035, draw * 0.025);
      attr.needsUpdate = true;
      if(atk){tmp.v.fromBufferAttribute(attr,1);bg.rig.localToWorld(tmp.v);hands.right(tmp.v.x,tmp.v.y,tmp.v.z)}
    }
    if (ghost) {
      const show =
        f.state === "DASH" ||
        f.state === "PUNISHING" ||
        f.state === "ULTIMATE" ||
        f.state === "PARRY";
      ghost.body.visible = show;
      if (show) {
        ghost.body.position.z = -0.32 - 0.14 * Math.sin(f.age * 24);
        ghost.body.rotation.copy(kit.body.rotation);
        for (const [o, src] of ghost.bones) {
          o.quaternion.slerp(src.quaternion, 0.53);
          o.position.copy(src.position);
          o.scale.copy(src.scale);
        }
      }
    }
    if (kit.weapon && atk && f.kind !== 1 && p > 0.15 && p < 0.9) {
      if (trail.prev !== key) trail.valid = 0;
      trail.prev = key;
      if (dt > 0) {
        trail.arr.copyWithin(6, 0, trail.arr.length - 6);
        for (let j = 0; j < 2; j++) {
          trail.point.set(0, (j ? 1 : 0.2) * (f.kind === 0 ? 1.93 : 0.72), 0);
          kit.weapon.localToWorld(trail.point);
          root.current.worldToLocal(trail.point);
          trail.point.toArray(trail.arr, j * 3);
        }
        trail.valid = Math.min(16, trail.valid + 1);
        trail.g.attributes.position.needsUpdate = true;
        trail.g.setDrawRange(0, (trail.valid - 1) * 6);
      }
      trail.mesh.visible = trail.valid > 1;
    } else {
      trail.valid = 0;
      trail.mesh.visible = false;
    }
  }, -1);
  return (
    <group ref={root} scale={f.kind === 0 ? 0.91 : f.kind === 1 ? 0.91 : 0.89}>
      <primitive object={kit.body} />
      <primitive object={trail.mesh} />
      {ghost && <primitive object={ghost.body} />}
    </group>
  );
}
