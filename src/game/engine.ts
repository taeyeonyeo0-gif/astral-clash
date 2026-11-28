export const roster = [
  {
    name: "검사",
    en: "Swordsman",
    style: "균형형 근접 전사",
    weapon: "롱소드",
    color: "#ab88ff",
    power: 4,
    speed: 3,
    reach: 3,
    range: 148,
    pace: 215,
    time: 0.43,
    heavy: "파쇄의 일격",
    ult: "천공의 단죄",
    cd: 5,
    ucd: 20,
  },
  {
    name: "궁수",
    en: "Archer",
    style: "자연의 원거리 사수",
    weapon: "자연의 활",
    color: "#65dfb2",
    power: 3,
    speed: 3,
    reach: 5,
    range: 500,
    pace: 230,
    time: 0.49,
    heavy: "가시 덩굴 화살",
    ult: "자연의 심판",
    cd: 5,
    ucd: 22,
  },
  {
    name: "도적",
    en: "Rogue",
    style: "민첩한 근접 암살자",
    weapon: "쌍단검",
    color: "#fa879b",
    power: 3,
    speed: 5,
    reach: 2,
    range: 97,
    pace: 290,
    time: 0.31,
    heavy: "그림자 급습",
    ult: "월영난무",
    cd: 4,
    ucd: 18,
  },
];
export type State =
  | "IDLE"
  | "WALK"
  | "JUMP"
  | "FALL"
  | "ATTACK"
  | "HEAVY_ATTACK"
  | "BLOCK"
  | "PARRY"
  | "DASH"
  | "HIT"
  | "AIRBORNE"
  | "ULTIMATE"
  | "WIN"
  | "LOSE"
  | "DOWNED"
  | "PUNISHING";
export type Phase =
  | "FIGHTING"
  | "DOWNED"
  | "PUNISHING_AVAILABLE"
  | "PUNISHING"
  | "FINISHED";
export const finishers = [
  "FINAL JUDGMENT",
  "NATURE’S EXECUTION",
  "SHADOW’S END",
];
export type Action =
  | "attack"
  | "heavy"
  | "block"
  | "dash"
  | "ult"
  | "jump"
  | "punish";
export interface CombatSpace {
  motion(f: Fighter, x: number, y: number, dx: number, dy: number): void;
  melee(f: Fighter, b: Fighter, reach: number, height: number): boolean;
  arrow(s: Shot, b: Fighter): boolean;
}
export class Fighter {
  kind: number;
  x: number;
  y = 0;
  vy = 0;
  vx = 0;
  face = 1;
  hp = 60;
  state: State = "IDLE";
  age = 0;
  duration = 0;
  move = 0;
  up = false;
  guard = false;
  chain = 0;
  comboTime = 0;
  landed = false;
  buffer = false;
  upper = false;
  heavyCd = 0;
  ultCd = 0;
  parryCd = 0;
  airHits = 0;
  airborneTime = 0;
  dashDir = 1;
  hits = 0;
  hitTime = 0;
  beat = 0;
  constructor(kind: number, x: number) {
    this.kind = kind;
    this.x = x;
  }
  get info() {
    return roster[this.kind];
  }
  get free() {
    return ["IDLE", "WALK", "JUMP", "FALL"].includes(this.state);
  }
  set(state: State, duration = 0) {
    this.state = state;
    this.age = 0;
    this.duration = duration;
    this.landed = false;
    this.beat = 0;
  }
}
export type FX = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  from: number;
  type: string;
};
export type Shot = {
  x: number;
  y: number;
  vy: number;
  dir: number;
  travel: number;
  owner: Fighter;
  damage: number;
  upper: boolean;
  mode: State;
  rain?: boolean;
};
export class Match {
  phase: Phase = "FIGHTING";
  winner = -1;
  phaseAge = 0;
  finalHit = false;
  impactAge = 0;
  space?: CombatSpace;
  fighters: [Fighter, Fighter];
  time = 0;
  freeze = 0;
  shake = 0;
  over = false;
  events: FX[] = [];
  shots: Shot[] = [];
  difficulty: number;
  think = 0.85;
  guardTime = 0;
  ai = true;
  onSound = (s: string, k: number) => {
    void s;
    void k;
  };
  constructor(kind = 0, enemy = 2, diff = 1) {
    this.fighters = [new Fighter(kind, 390), new Fighter(enemy, 710)];
    this.fighters[1].face = -1;
    this.difficulty = diff;
  }
  action(i: number, a: Action) {
    const f = this.fighters[i];
    if (this.phase !== "FIGHTING") {
      if (
        a === "punish" &&
        this.phase === "PUNISHING_AVAILABLE" &&
        i === this.winner
      ) {
        this.phase = "PUNISHING";
        this.phaseAge = 0;
        f.set("PUNISHING", 1.6);
        f.face = this.fighters[1 - i].x >= f.x ? 1 : -1;
        this.onSound("finish", f.kind);
        return true;
      }
      return false;
    }
    if (a === "punish") return false;
    if (
      a === "attack" &&
      f.state === "ATTACK" &&
      f.chain < 5 &&
      f.age >= f.duration * 0.35
    ) {
      f.buffer = true;
      return true;
    }
    if (!f.free) return false;
    if (a === "block") {
      f.guard = true;
      f.set("BLOCK");
      return true;
    }
    if (a === "dash") {
      f.dashDir = f.face;
      f.set("DASH", [0.22, 0.25, 0.26][f.kind]);
      return true;
    }
    if (a === "jump") {
      if (f.y > 0 || f.vy > 0) return false;
      f.vy = 510;
      f.set("JUMP");
      return true;
    }
    if (a === "heavy" || a === "ult") {
      if (a === "heavy" ? f.heavyCd > 0 : f.ultCd > 0) return false;
      f.upper = false;
      f.chain = 0;
      f.comboTime = 0;
      if (a === "heavy") {
        f.heavyCd = f.info.cd;
        f.set("HEAVY_ATTACK", [0.82, 0.78, 0.6][f.kind]);
      } else {
        f.ultCd = f.info.ucd;
        f.set("ULTIMATE", [1.28, 1.45, 1.1][f.kind]);
        this.effect(f, "skill", f.info.ult, f.info.color, 0.95);
      }
      this.onSound(a, f.kind);
      return true;
    }
    if (a === "attack") {
      f.chain = f.comboTime > 0 && f.chain < 5 ? f.chain + 1 : 1;
      f.upper = f.up;
      if (f.upper && f.vy > 0 && f.y < 45) {
        f.vy = 0;
        f.y = 0;
      }
      f.buffer = false;
      f.set("ATTACK", f.info.time * (f.chain === 5 ? 1.38 : 1));
      this.onSound("swing", f.kind);
      return true;
    }
    return false;
  }
  effect(
    f: Fighter,
    type: string,
    text: string,
    color = f.info.color,
    life = 0.55,
  ) {
    this.events.push({
      x: f.x,
      y: f.y + 80,
      text,
      color,
      life,
      from: life,
      type,
    });
  }
  inRange(f: Fighter, b: Fighter, range: number, height: number) {
    return this.space
      ? this.space.melee(f, b, range, height)
      : (b.x - f.x) * f.face >= -18 &&
          Math.abs(b.x - f.x) <= range &&
          Math.abs(b.y - f.y) < height;
  }
  down(f: Fighter, b: Fighter) {
    if (this.phase !== "FIGHTING") return;
    this.winner = this.fighters.indexOf(f);
    this.phase = "DOWNED";
    this.phaseAge = 0;
    this.shots = [];
    for (const p of this.fighters) {
      p.buffer = false;
      p.guard = false;
      p.move = 0;
      p.vx = 0;
      p.hits = 0;
      p.comboTime = 0;
    }
    b.set("DOWNED");
    f.set("IDLE");
  }
  ending(dt: number) {
    this.phaseAge += dt;
    const f = this.fighters[this.winner],
      b = this.fighters[1 - this.winner];
    for (const p of this.fighters) {
      p.age += dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      p.vy = p.y > 0 ? p.vy - 1060 * dt : 0;
    }
    const distance = Math.abs(b.x - f.x),
      reach = [148, 540, 112][f.kind];
    if (this.phase === "DOWNED") {
      if (this.phaseAge > 0.72) {
        this.phase = "PUNISHING_AVAILABLE";
        this.phaseAge = 0;
      }
      return;
    }
    if (this.phase === "PUNISHING_AVAILABLE") {
      f.face = b.x >= f.x ? 1 : -1;
      if (this.winner === 1 && this.ai) {
        f.move = distance > reach * 0.82 ? f.face : 0;
        if (!f.move && this.phaseAge > 0.67) this.action(1, "punish");
      }
      if (this.phase === "PUNISHING_AVAILABLE") {
        f.x = Math.max(48, Math.min(1052, f.x + f.move * f.info.pace * dt));
        const s = f.move ? "WALK" : "IDLE";
        if (f.state !== s) f.set(s);
      }
      return;
    }
    if (this.finalHit) {
      this.impactAge += dt;
      if (this.impactAge > 0.66) {
        this.phase = "FINISHED";
        this.over = true;
        f.set("WIN");
        b.set("LOSE");
      }
      return;
    }
    const t = this.phaseAge;
    if (f.kind === 2 && t > 0.32 && t < 0.57 && distance > 56)
      f.x = Math.max(48, Math.min(1052, f.x + f.face * 360 * dt));
    const impact = () => {
      this.finalHit = true;
      this.impactAge = 0;
      this.freeze = 0.13;
      this.shake = 12;
      this.effect(b, "wave", "", f.info.color, 0.85);
      this.effect(b, "hit", "결정타", f.info.color, 0.76);
      this.onSound("hit", f.kind);
    };
    if (t >= 0.91 && !f.landed) {
      f.landed = true;
      if (f.kind === 1) {
        this.shots.push({
          x: f.x + 24 * f.face,
          y: f.y + 48,
          vy: 0,
          dir: f.face,
          travel: 0,
          owner: f,
          damage: 0,
          upper: false,
          mode: "PUNISHING",
        });
        this.onSound("arrow", 1);
      } else if (this.inRange(f, b, reach, 120)) impact();
    }
    const s = this.shots[0];
    if (s) {
      s.x += s.dir * 820 * dt;
      s.travel += 820 * dt;
      if (
        s.travel <= reach &&
        (this.space
          ? this.space.arrow(s, b)
          : Math.abs(s.x - b.x) < 23 && Math.abs(s.y - b.y - 45) < 46)
      ) {
        this.shots = [];
        impact();
      } else if (s.travel > reach) this.shots = [];
    }
    if (!this.finalHit && t >= 1.65) {
      this.phase = "PUNISHING_AVAILABLE";
      this.phaseAge = 0;
      f.set("IDLE");
      this.effect(f, "miss", "거리 조정", "#e7c492", 1.2);
    }
  }
  hit(
    f: Fighter,
    target: Fighter,
    dmg: number,
    upper = false,
    mode: State = f.state,
  ) {
    if (this.phase !== "FIGHTING") return;
    if (
      target.state === "DASH" &&
      !upper &&
      mode === "ATTACK" &&
      (f.y > 20 || f.chain % 2 === 1)
    )
      return;
    if (target.state === "BLOCK" || target.state === "PARRY") {
      if (
        target.state === "BLOCK" &&
        target.age <= 0.3 &&
        target.parryCd <= 0
      ) {
        target.parryCd = 1.15;
        target.set("PARRY", 0.25);
        f.buffer = false;
        f.comboTime = 0;
        f.set("HIT", 0.52);
        this.freeze = 0.105;
        this.effect(target, "parry", "패링!", "#fff4ab");
        this.shots = this.shots.filter((s) => s.owner !== f);
        this.onSound("parry", target.kind);
      } else {
        this.effect(target, "block", "방어");
        this.onSound("block", target.kind);
      }
      return;
    }
    if (target.airHits >= 3 && target.y > 0) return;
    target.hp = Math.max(0, target.hp - dmg);
    target.buffer = false;
    target.comboTime = 0;
    target.chain = 0;
    target.guard = false;
    target.set(
      target.y > 1 || upper ? "AIRBORNE" : "HIT",
      mode === "ULTIMATE" ? 0.56 : mode === "HEAVY_ATTACK" ? 0.4 : 0.2,
    );
    const chip = mode === "ULTIMATE" && dmg <= 3;
    target.vx = (target.x >= f.x ? 1 : -1) * (chip ? 18 : dmg >= 6 ? 310 : 105);
    if (target.y > 0) target.airHits++;
    target.vy =
      target.airborneTime > 1.2
        ? Math.min(0, target.vy)
        : upper
          ? 530
          : chip
            ? Math.min(0, target.vy)
            : target.y > 0
              ? 165
              : 95;
    f.hits = f.hitTime > 0 ? f.hits + 1 : 1;
    f.hitTime = 1.1;
    this.freeze = dmg >= 7 ? 0.09 : 0.042;
    this.shake = dmg >= 7 ? 9 : 3.8;
    this.onSound("hit", f.kind);
    this.effect(target, "hit", `−${dmg}`, f.info.color);
    if (mode === "HEAVY_ATTACK" && f.kind === 1)
      this.effect(target, "vines", "", f.info.color, 0.48);
    if (mode === "ULTIMATE" && dmg > 3)
      this.effect(target, "wave", "", f.info.color, 0.62);
    if (!target.hp) this.down(f, target);
  }
  bot(dt: number) {
    const [p, e] = this.fighters,
      d = Math.abs(e.x - p.x),
      dir = Math.sign(p.x - e.x),
      level = this.difficulty;
    this.guardTime -= dt;
    if (this.guardTime <= 0) e.guard = false;
    this.think -= dt;
    if (this.think > 0) return;
    this.think =
      ([0.46, 0.31, 0.19][level] + Math.random() * 0.22) *
      (e.hp < 18 ? 0.8 : 1);
    const r = Math.random(),
      danger =
        ["ATTACK", "HEAVY_ATTACK", "ULTIMATE"].includes(p.state) &&
        p.age > 0.09 &&
        d < p.info.range + 50;
    e.move = d > e.info.range * 0.85 ? dir : e.kind === 1 && d < 205 ? -dir : 0;
    if (danger && r < 0.16 + 0.16 * level && this.action(1, "block")) {
      e.move = 0;
      this.guardTime = 0.33 + Math.random() * 0.36;
      return;
    }
    if (danger && r > 0.88) {
      this.action(1, "dash");
      return;
    }
    if (p.y > 80 && d < 180 && e.free) {
      this.action(1, "jump");
    }
    if (d <= e.info.range + (e.kind === 2 ? 70 : 0)) {
      if (r < 0.16 && this.time > 4 && e.ultCd <= 0) this.action(1, "ult");
      else if (r > 0.68 && e.heavyCd <= 0) this.action(1, "heavy");
      else if (r < 0.7 + 0.1 * level) {
        e.up = p.y > 60 || Math.random() < 0.09;
        this.action(1, "attack");
      }
    } else if (r < 0.14) this.action(1, "dash");
  }
  step(dt: number) {
    if (this.over) return;
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 54);
    this.events = this.events.filter((e) => (e.life -= dt) > 0);
    if (this.phase !== "FIGHTING") {
      this.ending(dt);
      return;
    }
    if (this.ai) this.bot(dt);
    for (const [i, f] of this.fighters.entries()) {
      if (this.phase !== "FIGHTING") break;
      const b = this.fighters[1 - i],
        oldX = f.x,
        oldY = f.y;
      f.age += dt;
      f.comboTime -= dt;
      f.hitTime -= dt;
      f.parryCd -= dt;
      f.heavyCd -= dt;
      f.ultCd -= dt;
      if (f.state === "BLOCK" && !f.guard) f.set("IDLE");
      if (f.state === "DASH") f.x += f.dashDir * [610, 670, 875][f.kind] * dt;
      if (f.free) {
        f.face = b.x >= f.x ? 1 : -1;
        f.x += f.move * f.info.pace * dt;
        const s =
          f.y > 0 || f.vy > 0
            ? f.vy > 0
              ? "JUMP"
              : "FALL"
            : f.move
              ? "WALK"
              : "IDLE";
        if (f.state !== s) f.set(s);
      }
      if (this.space)
        this.space.motion(f, oldX, oldY, f.x - oldX + f.vx * dt, f.vy * dt);
      else {
        f.y = Math.max(0, f.y + f.vy * dt);
        f.x += f.vx * dt;
      }
      f.vy = f.y > 0 ? f.vy - 1060 * dt : 0;
      f.vx *= Math.exp(-8 * dt);
      f.x = Math.max(48, Math.min(1052, f.x));
      if (f.y > 0) f.airborneTime += dt;
      else {
        f.airborneTime = 0;
        f.airHits = 0;
      }
      if (["ATTACK", "HEAVY_ATTACK", "ULTIMATE"].includes(f.state)) {
        const t = f.age / f.duration,
          ult = f.state === "ULTIMATE",
          heavy = f.state === "HEAVY_ATTACK",
          damage = ult
            ? [15, 9, 6][f.kind]
            : heavy
              ? 7
              : [2, 2, 3, 3, 4][f.chain - 1],
          impact = ult ? 0.68 : heavy ? 0.57 : 0.45;
        if (
          t > 0.23 &&
          t < impact &&
          ((f.kind === 2 && (heavy || ult)) ||
            (f.kind === 0 && ult) ||
            (f.state === "ATTACK" && f.chain === 4)) &&
          Math.abs(b.x - f.x) > 48
        )
          f.x += f.face * (ult ? 660 : heavy ? 600 : 110) * dt;
        if (f.kind === 0 && ult && f.age >= 0.31 && f.age - dt < 0.31)
          f.vy = 320;
        if (
          ult &&
          f.kind !== 0 &&
          f.beat < 3 &&
          t >= [0.29, 0.42, 0.55][f.beat]
        ) {
          f.beat++;
          if (f.kind === 1) {
            this.shots.push({
              x: b.x - 12 * f.face,
              y: b.y + 255,
              dir: f.face,
              vy: -790,
              travel: 0,
              owner: f,
              damage: 2,
              upper: false,
              mode: "ULTIMATE",
              rain: true,
            });
          } else if (this.inRange(f,b,107,110)) {
            this.hit(f, b, 3);
            if (f.state !== "ULTIMATE" || this.over) continue;
          }
        }
        if (
          f.kind === 1 &&
          f.state === "ATTACK" &&
          f.chain === 3 &&
          f.beat === 0 &&
          t >= 0.29
        ) {
          f.beat++;
          this.shots.push({
            x: f.x + f.face * 26,
            y: f.y + 88,
            vy: f.upper ? 120 : 0,
            dir: f.face,
            travel: 0,
            owner: f,
            damage: 1,
            upper: f.upper,
            mode: f.state,
          });
        }
        if (!f.landed && t >= impact && t < impact + 0.19) {
          if (f.kind === 1) {
            f.landed = true;
            this.shots.push({
              x: f.x + f.face * 28,
              y: f.y + 88,
              vy: f.upper ? 105 : f.chain === 2 ? 25 : 0,
              dir: f.face,
              travel: 0,
              owner: f,
              damage: f.state === "ATTACK" && f.chain === 3 ? 2 : damage,
              upper: f.upper,
              mode: f.state,
            });
            this.onSound("arrow", 1);
          } else if (
            this.inRange(
              f,
              b,
              f.info.range + (ult ? 42 : heavy ? 22 : 0),
              f.upper || ult ? 145 : 105,
            )
          ) {
            f.landed = true;
            this.hit(f, b, damage, f.upper);
          }
        }
      }
      if (f.duration && f.age >= f.duration) {
        const attack = f.state === "ATTACK",
          parry = f.state === "PARRY";
        f.set("IDLE");
        if (attack) {
          f.comboTime = 0.4;
          if (f.buffer) this.action(i, "attack");
        }
        if (parry && f.guard) {
          f.set("BLOCK");
          f.age = 0.31;
        }
      }
    }
    const [a, b] = this.fighters,
      gap = b.x - a.x;
    if (
      Math.abs(gap) < 42 &&
      Math.abs(b.y - a.y) < 70 &&
      a.state !== "DASH" &&
      b.state !== "DASH"
    ) {
      const correction =
        (42 - Math.abs(gap)) * 0.5 * (Math.sign(gap) || a.face);
      a.x -= correction;
      b.x += correction;
    }
    for (const f of this.fighters) f.x = Math.max(48, Math.min(1052, f.x));
    for (const s of [...this.shots]) {
      if (this.phase !== "FIGHTING") break;
      const target = this.fighters.find((f) => f !== s.owner)!;
      const dx = (s.rain ? 65 : s.mode === "ULTIMATE" ? 1050 : 800) * dt;
      s.x += s.dir * dx;
      s.y += s.vy * dt;
      s.travel += dx;
      const contact = this.space
        ? this.space.arrow(s, target)
        : Math.abs(s.x - target.x) < 25 &&
          s.y > target.y &&
          s.y < target.y + 143;
      if (contact) this.hit(s.owner, target, s.damage, s.upper, s.mode);
      if (
        contact ||
        s.y < 0 ||
        s.travel > (s.mode === "ULTIMATE" ? 1000 : s.damage === 7 ? 650 : 500)
      )
        this.shots = this.shots.filter((v) => v !== s);
    }
  }
}
