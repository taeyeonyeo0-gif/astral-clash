import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { roster } from "../game/engine";
import { Icon, Mark } from "../game/Icon";
import { musicOn, musicOff, sound, unlock, volume } from "../game/audio";
const Battle = lazy(() => import("../game/Battle"));
import "../game/lobby.css";
import "../game/citadel.css";
const Inspector=lazy(()=>import('../game/three/Inspector'));
const weapons = ["sword", "bow", "dagger"],
  levels = ["쉬움", "보통", "어려움"];
const controls = [
  ["← → / A D", "좌우 이동", "조이스틱을 좌우로 기울여요."],
  ["↑ / W", "점프", "위를 향한 채 공격하면 올려치기가 나가요."],
  ["J", "기본 공격", "공격 도중 다음 타를 입력해 5타까지 이어요."],
  ["K", "강한 공격", "강한 경직과 넉백을 일으켜요."],
  ["L", "막기 · 패링", "길게 눌러 막고, 피격 전 0.3초 안에 눌러 패링해요."],
  ["I", "대쉬", "전방으로 빠르게 파고들어 높은 공격을 피해요."],
  ["U", "궁극기", "전사마다 다른 필살기를 사용해요."],
  ["P", "마무리 공격", "상대 체력이 0이면 거리를 맞춰 PUNISHING을 누르세요. 빗나가면 다시 시도할 수 있어요."],
];
function prefs() {
  try {
    return JSON.parse(localStorage.getItem("astral.options") || "{}");
  } catch {
    return {};
  }
}
export default function Home() {
  const [sel, select] = useState(0),
    [modal, setModal] = useState(""),
    [diff, setDiff] = useState<number>(() => prefs().diff ?? 1),
    [bg, setBg] = useState<number>(() => prefs().bg ?? 25),
    [fx, setFx] = useState<number>(() => prefs().fx ?? 65),
    [mute, setMute] = useState<boolean>(() => prefs().mute ?? false),
    [battle, setBattle] = useState(false),
    [showNav, setNav] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    section = useRef<HTMLElement>(null);
  const chosen = roster[sel];
  useEffect(() => {
    Object.assign(volume, { bg: bg / 100, fx: fx / 100, muted: mute });
    try {
      localStorage.setItem(
        "astral.options",
        JSON.stringify({ diff, bg, fx, mute }),
      );
    } catch {
      /* Optional device preferences. */
    }
  }, [diff, bg, fx, mute]);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
    } else dialog.current?.close();
  }, [modal]);
  useEffect(() => () => musicOff(), []);
  function activate() {
    unlock();
    musicOn();
    sound("menu");
  }
  function choose(i: number) {
    activate();
    select(i);
    setNav(true);
  }
  function start() {
    activate();
    setModal("");
    setBattle(true);
    window.scrollTo(0, 0);
  }
  if (battle)
    return (
      <Suspense
        fallback={
          <main className="boot" role="status">
            <strong>ASTRAL CLASH</strong>
            <span>전장을 준비하고 있어요…</span>
          </main>
        }
      >
        <Battle
          kind={sel}
          diff={diff}
          leave={() => {
            setBattle(false);
            setNav(true);
          }}
        />
      </Suspense>
    );
  return (
    <div className="lobby">
      <header className="mast">
        <div className="inner mast-inner">
          <button
            className="brand"
            aria-label="아스트랄 클래시 로비"
            onClick={() => {
              setNav(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <Mark />
            ASTRAL CLASH
          </button>
          <nav aria-label="메인 메뉴">
            <button
              className={!showNav ? "active" : ""}
              onClick={() => {
                setNav(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              대전 로비
            </button>
            <button
              className={showNav ? "active" : ""}
              onClick={() => {
                setNav(true);
                section.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                });
                section.current
                  ?.querySelector("button")
                  ?.focus({ preventScroll: true });
              }}
            >
              캐릭터 선택
            </button>
          </nav>
          <div className="tools">
            <button
              aria-label={mute ? "음소거 해제" : "음소거"}
              aria-pressed={mute}
              onClick={() => {
                unlock();
                setMute(!mute);
                musicOn();
              }}
            >
              <Icon name={mute ? "mute" : "audio"} />
            </button>
            <i />
            <button
              onClick={() => {
                activate();
                setModal("settings");
              }}
            >
              <Icon name="gear" /> <span>설정</span>
            </button>
          </div>
        </div>
      </header>
      <main className="inner main">
        <section className="hero">
          <img
            className="hero-art"
            src="/art/citadel.webp"
            alt="일식의 빛이 비치는 유적에서 검을 맞대는 두 전사"
          />
          <div className="hero-shade" />
          <div className="hero-copy">
            <span className="mode">
              <span /> 3D 대전 <i /> 1 VS 1
            </span>
            <h1>
              ASTRAL
              <br />
              <strong>CLASH</strong>
            </h1>
            <p>
              세 전사, 하나의 전장. <b>마지막 일격으로 승부하세요.</b>
            </p>
            <div className="hero-actions">
              <button className="primary" onClick={start}>
                <Icon name="play" size={17} /> 대전 시작
              </button>
              <button
                className="secondary"
                onClick={() => {
                  activate();
                  setModal("guide");
                }}
              >
                <Icon name="pad" /> 조작 가이드
              </button>
            </div>
          </div>
          <div className="stage-tag">
            <span>STAGE 01</span>
            <i /> 월영의 유적
          </div>
        </section>
        <section className="roster" ref={section}>
          <div className="row-heading">
            <h2>
              <i />
              캐릭터 선택 <small>FIGHTER SELECT</small>
            </h2>
            <span>
              <b>03</b> FIGHTERS
            </span>
          </div>
          <div className="cards">
            {roster.map((r, i) => (
              <button
                key={r.en}
                className={"fighter-card " + (sel === i ? "selected" : "")}
                style={
                  {
                    "--c": r.color,
                    "--shade": ["#24202b", "#102827", "#321b23"][i],
                  } as CSSProperties
                }
                onClick={() => choose(i)}
                aria-pressed={sel === i}
              >
                <img src={"/art/portrait-" + i + ".webp"} alt="" />
                <span className="card-wash" />
                <span className="card-info">
                  <span className="fighter-id">FIGHTER / 0{i + 1}</span>
                  <strong>{r.name}</strong>
                  <em>{r.en.toUpperCase()}</em>
                  <span className="style">
                    <Icon name={weapons[i]} size={14} />
                    {r.style}
                  </span>
                </span>
                {sel === i && (
                  <span className="picked">
                    <Icon name="check" size={12} /> 선택됨
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
        <div className="options-bar">
          <div className="diff">
            <Icon name="sliders" />
            <strong>대전 난이도</strong>
            <div className="seg">
              {levels.map((n, i) => (
                <button
                  key={n}
                  aria-pressed={i === diff}
                  onClick={() => {
                    activate();
                    setDiff(i);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <button
            className="detail-link"
            onClick={() => {
              activate();
              setModal("fighter");
            }}
          >
            {chosen.name} 상세 정보 <Icon name="chevron" size={15} />
          </button>
        </div>
        <footer>
          <span>
            <i /> 전투 준비 완료
          </span>
          <span>
            ASTRAL CLASH <b>/</b> VER. 2.0
          </span>
        </footer>
      </main>
      <dialog
        ref={dialog}
        onCancel={() => setModal("")}
        onClick={(e) => {
          if (e.target === dialog.current) setModal("");
        }}
        aria-labelledby="panel-name"
      >
        <div className="panel">
          <div className="row-heading">
            <h2 id="panel-name">
              <i />
              {modal === "settings"
                ? "게임 설정"
                : modal === "guide"
                  ? "조작 가이드"
                  : "전사 정보"}
            </h2>
            <button
              className="close"
              aria-label="닫기"
              onClick={() => setModal("")}
            >
              <Icon name="close" />
            </button>
          </div>
          {modal === "settings" ? (
            <>
              <p className="muted">음량과 대전 난이도를 조절해요.</p>
              {[
                ["배경음", bg, setBg],
                ["효과음", fx, setFx],
              ].map(([s, v, fn]) => (
                <label className="slider" key={String(s)}>
                  {String(s)} <b>{Number(v)}%</b>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={Number(v)}
                    onChange={(e) => {
                      (fn as (v: number) => void)(+e.target.value);
                      if (s === "효과음") sound("hit");
                    }}
                  />
                </label>
              ))}
              <div className="diff">
                <strong>난이도</strong>
                <div className="seg">
                  {levels.map((n, i) => (
                    <button
                      key={n}
                      aria-pressed={i === diff}
                      onClick={() => setDiff(i)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <button className="primary" onClick={() => setModal("")}>
                설정 완료
              </button>
            </>
          ) : modal === "guide" ? (
            <>
              <p className="muted">
                키보드 또는 터치로 조작해요. 모바일은 가로 화면을 권장해요.
              </p>
              {controls.map(([key, title, txt]) => (
                <div className="guide-line" key={key}>
                  <kbd>{key}</kbd>
                  <div>
                    <b>{title}</b>
                    <p>{txt}</p>
                  </div>
                </div>
              ))}
              <button className="primary" onClick={() => setModal("")}>
                로비로 돌아가기
              </button>
            </>
          ) : modal === "fighter" ? (
            <>
              <div className="bio">
                <Suspense fallback={<div className="inspector">모델을 준비하고 있어요…</div>}><Inspector kind={sel}/></Suspense>
                <div>
                  <em>{chosen.en}</em>
                  <h3>{chosen.name}</h3>
                  <p>{chosen.style}</p>
                  {[
                    ["공격력", chosen.power],
                    ["속도", chosen.speed],
                    ["사거리", chosen.reach],
                  ].map(([n, v]) => (
                    <div className="stat" key={n}>
                      {n}
                      <span>
                        {"▰".repeat(Number(v))}
                        <i>{"▰".repeat(5 - Number(v))}</i>
                      </span>
                    </div>
                  ))}
                  <p>체력 60 · {chosen.weapon}</p>
                </div>
              </div>
              <p className="skilldesc">
                강한 공격　<b>{chosen.heavy}</b> · {chosen.cd}초<br />
                궁극기　　 <b>{chosen.ult}</b> · {chosen.ucd}초
              </p>
              <button className="primary" onClick={start}>
                <Icon name="play" />
                대전 시작
              </button>
            </>
          ) : null}
        </div>
      </dialog>
    </div>
  );
}
