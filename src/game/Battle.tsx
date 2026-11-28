import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type CSSProperties,
} from "react";
import { Match, finishers, type Action } from "./engine";
import Arena from "./three/Arena";
import { Icon, Mark } from "./Icon";
import { sound, unlock, musicOff, musicOn } from "./audio";
import "./battle.css";
import "./three/arena.css";
const actions: [Action, string, string, string][] = [
  ["block", "막기", "shield", "L"],
  ["dash", "대쉬", "dash", "I"],
  ["ult", "궁극기", "star", "U"],
  ["attack", "기본 공격", "sword", "J"],
  ["heavy", "강한 공격", "heavy", "K"],
];
export default function Battle({
  kind,
  diff,
  leave,
}: {
  kind: number;
  diff: number;
  leave: () => void;
}) {
  const [opponent] = useState(
      () => (kind + 1 + Math.floor(Math.random() * 2)) % 3,
    ),
    [m, setM] = useState(() => new Match(kind, opponent, diff)),
    [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false),
    [paused, pause] = useState(false),
    [, repaint] = useState(0),
    [stick, stickSet] = useState([0, 0]),
    held = useRef(new Set<string>()),
    touch = useRef({ id: -1, up: false, move: 0 }),
    [record, setRecord] = useState(0);
  const [a, b] = m.fighters;
  const onReady = useCallback(() => setReady(true), []),
    onFail = useCallback(() => setFailed(true), []);
  function clear() {
    held.current.clear();
    touch.current = { id: -1, up: false, move: 0 };
    stickSet([0, 0]);
    a.guard = false;
    a.move = 0;
    a.up = false;
  }
  function input() {
    a.move =
      touch.current.move ||
      Number(held.current.has("ArrowRight") || held.current.has("KeyD")) -
        Number(held.current.has("ArrowLeft") || held.current.has("KeyA"));
    a.up =
      touch.current.up ||
      held.current.has("KeyW") ||
      held.current.has("ArrowUp");
  }
  function again() {
    clear();
    setReady(false);
    setFailed(false);
    setRecord((i) => i + 1);
    setM(new Match(kind, opponent, diff));
    pause(false);
    unlock();
    musicOn();
  }
  useEffect(() => {
    m.onSound = sound;
    if (!ready || failed) return;
    const timer = setInterval(() => repaint((n) => n + 1), 76);
    const key = (ev: KeyboardEvent) => {
      const keys: Record<string, Action> = {
        KeyP: "punish",
        KeyJ: "attack",
        KeyK: "heavy",
        KeyL: "block",
        KeyI: "dash",
        KeyU: "ult",
        KeyW: "jump",
        ArrowUp: "jump",
      };
      if (
        ev.code === "Escape" &&
        ev.type === "keydown" &&
        !ev.repeat &&
        !m.over
      ) {
        clear();
        pause(!paused);
        return;
      }
      if (
        paused ||
        m.over ||
        !(
          keys[ev.code] ||
          ["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(ev.code)
        )
      )
        return;
      ev.preventDefault();
      if (ev.type === "keydown") {
        if (ev.repeat) return;
        held.current.add(ev.code);
        input();
        if (keys[ev.code]) m.action(0, keys[ev.code]);
      } else {
        held.current.delete(ev.code);
        if (ev.code === "KeyL") a.guard = false;
        input();
      }
    };
    const blur = () => {
      clear();
      if (!m.over) pause(true);
    };
    const hidden = () => {
      if (document.hidden) blur();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [m, paused, ready, failed]);
  useEffect(() => {
    if (paused || failed) musicOff();
    else musicOn();
  }, [paused, failed]);
  function joystick(e: PointerEvent<HTMLDivElement>) {
    if (paused || m.over) return;
    const st = touch.current;
    if (e.type === "pointerdown") {
      if (st.id !== -1) return;
      st.id = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (st.id !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect(),
      x = e.clientX - r.x - r.width / 2,
      y = e.clientY - r.y - r.height / 2,
      n = Math.max(1, Math.hypot(x, y) / (r.width * 0.31)),
      up = y < -r.height * 0.19,
      was = st.up;
    st.up = up;
    st.move =
      Math.abs(x) < r.width * (up ? 0.19 : 0.1)
        ? 0
        : Math.max(-1, Math.min(1, x / (r.width * 0.31)));
    input();
    if (up && !was) m.action(0, "jump");
    stickSet([x / n, y / n]);
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== touch.current.id) return;
    touch.current = { id: -1, move: 0, up: false };
    input();
    stickSet([0, 0]);
  }
  return (
    <main className="battle" data-phase={m.phase}>
      <header className="battle-top">
        <span className="brand">
          <Mark />
          ASTRAL CLASH
        </span>
        <span>
          월영의 유적 <i>/</i> {["쉬움", "보통", "어려움"][diff]}
        </span>
        <button
          aria-label="일시 정지"
          onClick={() => {
            clear();
            pause(true);
          }}
          disabled={m.over || !ready}
        >
          <Icon name="pause" />
        </button>
      </header>
      <div className="arena-view">
        <div
          className="world-view"
          aria-label={`${a.info.name}와 ${b.info.name}의 3D 경기장`}
        >
          <Arena
            m={m}
            paused={paused}
            onReady={onReady}
            onFail={onFail}
          />
        </div>
        <div className="hud">
          {[a, b].map((f, i) => (
            <div
              className={"hp-unit hp-" + i}
              key={`${record}-${i}`}
              style={{ "--c": f.info.color } as CSSProperties}
            >
              <div className="hp-name">
                <span>{i ? "CPU" : "1P"}</span>
                <strong>{f.info.name}</strong>
                <small>{f.hp} / 60</small>
              </div>
              <div
                className={
                  "hp " + (f.hp === 0 ? "downed" : f.hp <= 15 ? "danger" : "")
                }
              >
                <i style={{ width: (100 * f.hp) / 60 + "%" }} />
                <b style={{ width: (100 * f.hp) / 60 + "%" }} />
              </div>
              {f.hits >= 2 && f.hitTime > 0 && <em>{f.hits} HIT COMBO</em>}
            </div>
          ))}
          <strong className="versus">VS</strong>
        </div>
        {!ready && !failed && (
          <div className="world-loading" role="status">
            <Mark />
            <strong>월영의 유적</strong>
            <p>전사와 3D 전장을 준비하고 있어요…</p>
            <button className="secondary" onClick={leave}>
              로비로 돌아가기
            </button>
          </div>
        )}
        {failed && (
          <div className="world-loading" role="alert">
            <strong>3D 전장을 열 수 없어요</strong>
            <p>그래픽 가속을 지원하는 브라우저에서 다시 시도해 주세요.</p>
            <button className="secondary" onClick={leave}>
              로비로 돌아가기
            </button>
          </div>
        )}
        {ready && m.time < 1.05 && !paused && (
          <div className="fight-title">FIGHT!</div>
        )}
        {m.phase !== "FIGHTING" && !m.over && (
          <div className="punish-caption" aria-live="polite">
            <em>PUNISHING</em>
            <span>
              {m.phase === "PUNISHING"
                ? finishers[m.fighters[m.winner].kind]
                : m.winner === 0
                  ? "상대가 쓰러졌어요. 거리를 맞춰 마무리하세요."
                  : "상대가 마지막 일격을 준비해요."}
            </span>
          </div>
        )}
        {m.phase === "PUNISHING_AVAILABLE" && m.winner === 0 && !paused && (
          <button
            className="punish-key"
            aria-label="마무리 공격"
            onClick={() => m.action(0, "punish")}
          >
            <Icon name="sword" />
            <span>
              PUNISHING <small>마무리 공격 · P</small>
            </span>
          </button>
        )}
        <div className="board-controls">
          <div
            className="joystick"
            role="group"
            aria-label="이동 및 점프 조이스틱"
            onPointerDown={joystick}
            onPointerMove={joystick}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
          >
            <span>⌃</span>
            <i
              style={{ transform: `translate(${stick[0]}px,${stick[1]}px)` }}
            />
          </div>
          <div className="skills">
            {actions.map(([ac, label, ic, key]) => {
              const cd =
                ac === "heavy" ? a.heavyCd : ac === "ult" ? a.ultCd : 0;
              return (
                <button
                  key={ac}
                  className={"skill " + ac}
                  aria-label={label}
                  disabled={!ready || failed || paused || m.phase !== 'FIGHTING' || cd > 0}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    m.action(0, ac);
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) m.action(0, ac);
                  }}
                  onLostPointerCapture={() => {
                    if (ac === "block") a.guard = false;
                  }}
                  onPointerUp={() => {
                    if (ac === "block") a.guard = false;
                  }}
                  onPointerCancel={() => {
                    if (ac === "block") a.guard = false;
                  }}
                >
                  <kbd>{key}</kbd>
                  {cd > 0 ? (
                    <strong>{Math.ceil(cd)}초</strong>
                  ) : (
                    <Icon name={ic} size={22} />
                  )}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {(paused || m.over) && (
        <div
          className="interlude"
          role="dialog"
          aria-modal="true"
          aria-labelledby="match-status"
        >
          <section>
            <div className="result-mark">
              <Icon name={m.over ? "sword" : "pause"} size={28} />
            </div>
            <em>{m.over ? (a.hp ? "VICTORY" : "DEFEAT") : "PAUSE"}</em>
            <h1 id="match-status">
              {m.over ? (a.hp ? "대전 승리" : "대전 패배") : "일시 정지"}
            </h1>
            <p>
              {m.over
                ? `${a.hp ? a.info.name : b.info.name}의 승리 · ${a.hp} : ${b.hp}`
                : "준비가 되면 대전을 이어가세요."}
            </p>
            <button
              autoFocus
              className="primary"
              onClick={
                m.over
                  ? again
                  : () => {
                      unlock();
                      pause(false);
                    }
              }
            >
              <Icon name="play" />
              {m.over ? "다시 대전" : "계속하기"}
            </button>
            <button
              className="secondary"
              onClick={() => {
                clear();
                musicOn();
                leave();
              }}
            >
              캐릭터 선택으로
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
