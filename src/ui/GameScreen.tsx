import { useCallback, useEffect, useRef, useState } from "react";
import { audio } from "../game/audio";
import { CHARACTERS, CharId, Difficulty, ROUNDS_TO_WIN } from "../game/config";
import { Game, HudState } from "../game/Game";
import ControlsPanel from "./ControlsPanel";
import TouchControls from "./TouchControls";

interface Props {
  player: CharId;
  difficulty: Difficulty;
  onRematch: () => void;
  onMenu: () => void;
}

interface Announce { id: number; main: string; sub: string; kind: string }
interface Sub { id: number; who: CharId | "announcer"; text: string }
interface Popup { id: number; side: 0 | 1; text: string; color: string }
interface ComboView { id: number; side: 0 | 1; count: number; dmg: number }

function Bar({ pct, side, color }: { pct: number; side: 0 | 1; color: string }) {
  const w = `${Math.max(0, Math.min(1, pct)) * 100}%`;
  return (
    <div className={`relative h-5 w-full overflow-hidden border-2 border-white/80 bg-black/60 sm:h-7 ${side === 0 ? "-skew-x-12" : "skew-x-12"} shadow-[0_0_14px_rgba(0,0,0,0.6)]`}>
      <div className={`absolute inset-y-0 ${side === 0 ? "right-0" : "left-0"} bg-white/90`} style={{ width: w, transition: "width 0.9s ease 0.35s" }} />
      <div
        className={`absolute inset-y-0 ${side === 0 ? "right-0" : "left-0"}`}
        style={{ width: w, transition: "width 0.12s linear", background: pct < 0.3 ? "linear-gradient(180deg,#ff8a8a,#e11d1d)" : color }}
      />
      <div className="absolute inset-x-0 top-0 h-1/3 bg-white/25" />
    </div>
  );
}

export default function GameScreen({ player, difficulty, onRematch, onMenu }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const idc = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [announce, setAnnounce] = useState<Announce | null>(null);
  const [sub, setSub] = useState<Sub | null>(null);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [combo, setCombo] = useState<[ComboView | null, ComboView | null]>([null, null]);
  const [paused, setPaused] = useState(false);
  const [end, setEnd] = useState<{ winner: 0 | 1; wins: [number, number] } | null>(null);
  const [hint, setHint] = useState(true);
  const [muted, setMuted] = useState(audio.muted);
  const [touchUi, setTouchUi] = useState(() => typeof window !== "undefined" && (navigator.maxTouchPoints > 0 || "ontouchstart" in window));
  const comboTimers = useRef<[number, number]>([0, 0]);

  const opp: CharId = player === "habibo" ? "sanad" : "habibo";
  const names = [CHARACTERS[player], CHARACTERS[opp]];

  useEffect(() => {
    let cancelled = false;
    let game: Game | null = null;
    audio.init();
    audio.startMusic();
    const timers: number[] = [];
    Game.create(
      host.current!,
      { player, difficulty },
      {
        onHud: (h) => setHud(h),
        onAnnounce: (main, s, kind) => setAnnounce({ id: ++idc.current, main, sub: s, kind }),
        onSubtitle: (who, text) => setSub({ id: ++idc.current, who, text }),
        onPopup: (side, text, color) => {
          const id = ++idc.current;
          setPopups((p) => [...p.slice(-3), { id, side, text, color }]);
          timers.push(window.setTimeout(() => setPopups((p) => p.filter((x) => x.id !== id)), 1100));
        },
        onCombo: (side, count, dmg) => {
          setCombo((c) => {
            const n: [ComboView | null, ComboView | null] = [c[0], c[1]];
            n[side] = { id: ++idc.current, side, count, dmg };
            return n;
          });
          window.clearTimeout(comboTimers.current[side]);
          comboTimers.current[side] = window.setTimeout(() => setCombo((c) => (side === 0 ? [null, c[1]] : [c[0], null])), 1700);
        },
        onMatchEnd: (winner, wins) => setEnd({ winner, wins }),
      },
    )
      .then((g) => {
        if (cancelled) {
          g.dispose();
          return;
        }
        game = g;
        gameRef.current = g;
        g.cbPause = (p) => setPaused(p);
        (window as unknown as { __game?: Game }).__game = g;
        setLoading(false);
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setError(String(e?.message || e));
      });
    const hintT = window.setTimeout(() => setHint(false), 9000);
    return () => {
      cancelled = true;
      game?.dispose();
      gameRef.current = null;
      window.clearTimeout(hintT);
      timers.forEach((t) => window.clearTimeout(t));
      comboTimers.current.forEach((t) => window.clearTimeout(t));
      delete (window as unknown as { __game?: Game }).__game;
    };
  }, [player, difficulty]);

  const resume = useCallback(() => gameRef.current?.setPaused(false), []);
  const rematch = () => {
    setEnd(null);
    onRematch(); // يعيد تركيب الشاشة عبر المفتاح في App
  };

  const timeLow = hud && hud.time <= 10 && hud.phase === "fight";

  return (
    <div className="relative h-full w-full overflow-hidden bg-black" dir="ltr">
      <div ref={host} className="absolute inset-0" data-testid="game-host" />

      {loading && !error && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0b0820]" dir="rtl">
          <div className="h-14 w-14 animate-spin rounded-full border-4 border-white/20 border-t-amber-300" />
          <div className="mt-4 text-xl font-bold">جارٍ تحميل الحلبة والمقاتلين...</div>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#0b0820] p-6 text-center" dir="rtl">
          <div className="text-2xl font-black text-rose-400">تعذّر تشغيل اللعبة</div>
          <div className="max-w-xl text-sm text-white/70">تأكد أن متصفحك يدعم WebGL2 وأن تسريع العتاد مفعّل. ({error})</div>
          <button className="btn-fight bg-white/20 px-8 py-2 font-bold" onClick={onMenu}>
            القائمة الرئيسية
          </button>
        </div>
      )}

      {/* ===== HUD ===== */}
      {hud && !loading && (
        <div className="pointer-events-none absolute inset-0 z-10">
          <div className="absolute inset-x-0 top-0 flex items-start justify-center gap-2 px-3 pt-2 sm:gap-3 sm:px-4 sm:pt-3 md:px-8">
            {/* اللاعب 1 */}
            <div className="flex-1">
              <div className="mb-0.5 flex items-end justify-between px-1 sm:mb-1 sm:px-2" dir="rtl">
                <span className="rounded bg-cyan-500/80 px-1.5 text-[10px] font-black text-black sm:px-2 sm:text-xs">لاعب</span>
                <span className="title-glow text-sm font-black sm:text-lg md:text-2xl">{names[0].nameAr}</span>
              </div>
              <Bar pct={hud.hp[0]} side={0} color="linear-gradient(180deg,#fff27a,#ffb02e)" />
              <div className="mt-1 flex justify-end gap-1 sm:mt-1.5 sm:gap-1.5">
                {Array.from({ length: ROUNDS_TO_WIN }).map((_, i) => (
                  <span key={i} className={`h-2.5 w-2.5 rotate-45 border-2 border-white/80 sm:h-3.5 sm:w-3.5 ${i < hud.wins[0] ? "bg-amber-300" : "bg-black/50"}`} />
                ))}
              </div>
            </div>
            {/* المؤقت */}
            <div className="flex w-16 flex-col items-center sm:w-24">
              <div
                data-testid="timer"
                className={`flex h-10 w-14 items-center justify-center border-2 bg-black/70 text-2xl font-black tabular-nums sm:h-14 sm:w-20 sm:text-4xl md:h-16 md:w-24 md:text-5xl ${timeLow ? "animate-pulse border-rose-500 text-rose-400" : "border-white/80 text-amber-200"}`}
                style={{ clipPath: "polygon(12% 0,88% 0,100% 50%,88% 100%,12% 100%,0 50%)" }}
              >
                {hud.time}
              </div>
              <div className="mt-0.5 text-[10px] font-bold text-white/70 sm:mt-1 sm:text-xs" dir="rtl">
                الجولة {hud.round}
              </div>
            </div>
            {/* اللاعب 2 */}
            <div className="flex-1">
              <div className="mb-0.5 flex items-end justify-between px-1 sm:mb-1 sm:px-2" dir="rtl">
                <span className="title-glow text-sm font-black sm:text-lg md:text-2xl">{names[1].nameAr}</span>
                <span className="rounded bg-rose-500/80 px-1.5 text-[10px] font-black text-black sm:px-2 sm:text-xs">كمبيوتر</span>
              </div>
              <Bar pct={hud.hp[1]} side={1} color="linear-gradient(180deg,#fff27a,#ffb02e)" />
              <div className="mt-1 flex justify-start gap-1 sm:mt-1.5 sm:gap-1.5">
                {Array.from({ length: ROUNDS_TO_WIN }).map((_, i) => (
                  <span key={i} className={`h-2.5 w-2.5 rotate-45 border-2 border-white/80 sm:h-3.5 sm:w-3.5 ${i < hud.wins[1] ? "bg-amber-300" : "bg-black/50"}`} />
                ))}
              </div>
            </div>
          </div>

          {/* الكومبو */}
          {combo.map((c, i) =>
            c ? (
              <div key={c.id} className={`anim-combo absolute top-32 ${i === 0 ? "left-6 md:left-12" : "right-6 md:right-12"}`} dir="rtl">
                <div className="title-glow text-6xl font-black italic text-amber-300 md:text-7xl">{c.count}</div>
                <div className="-mt-2 text-2xl font-black text-white">كومبو!</div>
                <div className="text-sm font-bold text-rose-300">ضرر {c.dmg}</div>
              </div>
            ) : null,
          )}

          {/* نصوص منبثقة */}
          {popups.map((p) => (
            <div
              key={p.id}
              className="anim-float absolute top-[38%] text-4xl font-black"
              style={{ [p.side === 0 ? "left" : "right"]: "22%", color: p.color, textShadow: "0 3px 0 #000, 0 0 16px currentColor" } as React.CSSProperties}
              dir="rtl"
            >
              {p.text}
            </div>
          ))}

          {/* الإعلان */}
          {announce && !end && (
            <div key={announce.id} className="anim-announce absolute inset-x-0 top-[24%] flex flex-col items-center px-4" dir="rtl">
              <div
                className={`title-glow text-center font-black ${announce.kind === "ko" ? "text-5xl text-rose-500 sm:text-8xl md:text-9xl" : announce.kind === "fight" ? "gold-text text-5xl sm:text-8xl md:text-9xl" : "text-4xl text-white sm:text-6xl md:text-7xl"}`}
              >
                {announce.main}
              </div>
              {announce.sub && <div className="mt-1.5 rounded bg-black/50 px-3 py-0.5 text-sm font-bold text-cyan-200 sm:mt-2 sm:px-4 sm:py-1 sm:text-xl md:text-2xl">{announce.sub}</div>}
            </div>
          )}

          {/* الترجمة */}
          {sub && (
            <div key={sub.id} className="anim-sub absolute inset-x-0 bottom-14 flex justify-center px-4 sm:bottom-20" dir="rtl">
              <div className="max-w-xl rounded-xl bg-black/70 px-4 py-1.5 text-center text-sm font-bold shadow-xl backdrop-blur sm:max-w-2xl sm:px-5 sm:py-2 sm:text-xl md:text-2xl">
                <span className={sub.who === "habibo" ? "text-orange-300" : sub.who === "sanad" ? "text-emerald-300" : "text-cyan-200"}>
                  {sub.who === "announcer" ? "المذيع" : CHARACTERS[sub.who].nameAr}:
                </span>{" "}
                {sub.text}
              </div>
            </div>
          )}

          {/* تلميح التحكم */}
          {hint && !touchUi && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center px-2" dir="rtl">
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-xl bg-black/55 px-4 py-2 text-xs backdrop-blur md:text-sm">
                <span><span className="kbd">WASD</span> حركة</span>
                <span><span className="kbd">J</span> لكمة</span>
                <span><span className="kbd">K</span> ركلة</span>
                <span><span className="kbd">U</span> قوية</span>
                <span><span className="kbd">Space</span> قفز</span>
                <span><span className="kbd">Shift</span> دفاع</span>
                <span><span className="kbd">L</span> مراوغة</span>
                <span><span className="kbd">T</span> استفزاز</span>
                <span><span className="kbd">Esc</span> إيقاف</span>
              </div>
            </div>
          )}

          <div className={`pointer-events-auto absolute ${touchUi ? "top-20 left-3" : "bottom-3 left-3"} flex gap-2`}>
            <button
              className={`rounded-lg px-3 py-1.5 text-xs font-bold sm:text-sm ${touchUi ? "bg-amber-400/90 text-black" : "bg-black/50 hover:bg-black/70"}`}
              dir="rtl"
              onClick={() => setTouchUi((v) => !v)}
              title="إظهار/إخفاء أزرار اللمس"
            >
              🎮 لمس
            </button>
            <button
              className="rounded-lg bg-black/50 px-3 py-1.5 text-sm font-bold hover:bg-black/70"
              onClick={() => {
                audio.setMuted(!audio.muted);
                setMuted(audio.muted);
              }}
            >
              {muted ? "🔇" : "🔊"}
            </button>
            <button className="rounded-lg bg-black/50 px-3 py-1.5 text-sm font-bold hover:bg-black/70" dir="rtl" onClick={() => gameRef.current?.setPaused(true)}>
              ⏸ إيقاف
            </button>
          </div>
        </div>
      )}

      {/* أزرار اللمس للأندرويد والهواتف */}
      {hud && !loading && touchUi && !paused && !end && <TouchControls game={gameRef.current} />}

      {/* إيقاف مؤقت */}
      {paused && !end && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm" dir="rtl">
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#14102a] p-4 shadow-2xl sm:p-6">
            <h2 className="mb-4 text-center text-3xl font-black text-amber-300">إيقاف مؤقت</h2>
            <ControlsPanel compact />
            {audio.getAndroidTtsStatus() === "no_arabic_voice" && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
                <span>لتشغيل نطق الحوارات، يلزم تحميل الصوت العربي في إعدادات الهاتف.</span>
                <button className="rounded-lg bg-amber-400 px-3 py-1 font-bold text-black" onClick={() => audio.openAndroidTtsSettings()}>
                  فتح إعدادات الصوت
                </button>
              </div>
            )}
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button data-testid="resume-btn" className="btn-fight bg-amber-400 px-8 py-2 font-black text-black" onClick={resume}>
                استئناف
              </button>
              <button className="btn-fight bg-white/20 px-8 py-2 font-bold" onClick={onMenu}>
                القائمة الرئيسية
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نهاية المباراة */}
      {end && (
        <div className="absolute inset-0 z-30 flex items-end justify-center bg-gradient-to-t from-black/85 via-black/20 to-transparent p-8" dir="rtl">
          <div className="anim-fade flex flex-col items-center gap-3 text-center">
            <div className="text-lg font-bold text-white/80">{end.winner === 0 ? "🏆 مبروك! لقد انتصرت" : "💀 هُزمت هذه المرة"}</div>
            <div className="gold-text title-glow text-5xl font-black md:text-7xl">فاز {names[end.winner].nameAr}!</div>
            <div className="text-2xl font-black text-white/90" dir="ltr">
              {end.wins[0]} - {end.wins[1]}
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <button data-testid="rematch-btn" className="btn-fight bg-gradient-to-b from-amber-300 to-orange-500 px-8 py-3 text-xl font-black text-black" onClick={rematch}>
                مباراة جديدة
              </button>
              <button className="btn-fight bg-white/20 px-8 py-3 text-xl font-bold" onClick={onMenu}>
                القائمة الرئيسية
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
