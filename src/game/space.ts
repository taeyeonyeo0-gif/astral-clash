import R from "@dimforge/rapier3d-compat";
import type { CombatSpace, Fighter, Shot } from "./engine";
export const SCALE = 1 / 80;
const rot = { x: 0, y: 0, z: 0, w: 1 },
  zero = { x: 0, y: 0, z: 0 };
let initialization: Promise<void> | undefined;
export function preparePhysics() {
  return (initialization ??= R.init());
}
// Positions have one owner: Match. Rapier sweeps its proposed motion, and tests its active hit volumes.
export class ArenaSpace implements CombatSpace {
  body = new R.Capsule(0.64, 0.24);
  ground = new R.Cuboid(12, 0.2, 3);
  wall = new R.Cuboid(0.2, 4, 3);
  hurt = new R.Cuboid(0.23, 0.87, 0.22);
  downed = new R.Cuboid(0.38, 0.32, 0.25);
  arrowHead = new R.Ball(0.077);
  active = new R.Cuboid(1, 0.4, 0.3);
  motion(f: Fighter, x: number, y: number, dx: number, dy: number) {
    const pos = { x: (x - 550) * SCALE, y: y * SCALE + 0.88, z: 0 };
    if (dy < 0) {
      const hit = this.body.castShape(
        pos,
        rot,
        { x: 0, y: dy * SCALE, z: 0 },
        this.ground,
        { x: 0, y: -0.2, z: 0 },
        rot,
        zero,
        0,
        1,
        true,
      );
      if (hit) dy *= hit.time_of_impact;
    }
    if (dx && Math.abs(x + dx - 550) > 498) {
      const hit = this.body.castShape(
        pos,
        rot,
        { x: dx * SCALE, y: 0, z: 0 },
        this.wall,
        { x: Math.sign(dx) * (502 * SCALE + 0.44), y: 3, z: 0 },
        rot,
        zero,
        0,
        1,
        true,
      );
      if (hit) dx *= hit.time_of_impact;
    }
    f.x = x + dx;
    f.y = Math.max(0, y + dy);
    if (f.y < 0.05 && f.vy <= 0) f.y = 0;
  }
  melee(f: Fighter, t: Fighter, range: number, height: number) {
    const down = t.state === 'DOWNED';
    const len = range * SCALE - (down ? 0.38 : 0.23);
    this.active.halfExtents.x = len / 2;
    this.active.halfExtents.y = Math.max(0.12, height * SCALE - 0.87);
    return this.active.intersectsShape(
      { x: f.x * SCALE + (f.face * len) / 2, y: f.y * SCALE + (down ? 0.43 : 70 * SCALE), z: 0 },
      rot,
      down ? this.downed : this.hurt,
      { x: t.x * SCALE, y: t.y * SCALE + (down ? 0.36 : 70 * SCALE), z: 0 },
      rot,
    );
  }
  arrow(s: Shot, f: Fighter) {
    const down = f.state === "DOWNED";
    return this.arrowHead.intersectsShape(
      { x: s.x * SCALE, y: s.y * SCALE, z: 0 },
      rot,
      down ? this.downed : this.hurt,
      { x: f.x * SCALE, y: f.y * SCALE + (down ? 0.36 : 0.87), z: 0 },
      rot,
    );
  }
}
