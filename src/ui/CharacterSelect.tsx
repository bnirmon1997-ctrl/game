import { useState } from "react";
import { audio } from "../game/audio";
import { CHARACTERS, CharId, DIFFICULTY, Difficulty } from "../game/config";
import StagePreview from "./StagePreview";

function Stat({ label, v, color }: { label: string; v: number; color: string }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-14 shrink-0 text-white/75">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${v * 10}%`, background: color }} />
      </div>
    </div>
  );
}

export default function CharacterSelect({ onConfirm, onBack }: { onConfirm: (c: CharId, d: Difficulty) => void; onBack: () => void }) {
  const [sel, setSel] = useState<CharId>("habibo");
  const [diff, setDiff] = useState<Difficulty>("normal");
  const opp: CharId = sel === "habibo" ? "sanad" : "habibo";
  const ids: CharId[] = ["habibo", "sanad"];

  const choose = (id: CharId) => {
    setSel(id);
    audio.sfx("ui");
    const c = CHARACTERS[id];
    audio.speak(id === "habibo" ? "أنا هو حبيبو حكيم!" : "أنا سند البقالي!", id, true);
    void c;
  };

  return (
    <div className="menu-bg relative flex h-full w-full flex-col overflow-y-auto overflow-x-hidden">
      <header className="relative z-10 flex items-center justify-between px-3 pt-2 sm:px-6 sm:pt-4">
        <button className="btn-fight bg-white/15 px-4 py-1 text-sm font-bold hover:bg-white/25 sm:px-6 sm:py-2 sm:text-base" onClick={onBack}>
          → رجوع
        </button>
        <h2 className="title-glow text-lg font-black sm:text-2xl md:text-4xl">اختر مقاتلك</h2>
        <div className="w-16 sm:w-24" />
      </header>

      <StagePreview selected={sel} className="pointer-events-none absolute inset-x-0 top-10 bottom-[160px] z-0 sm:top-12 sm:bottom-[230px]" />

      <div className="relative z-10 mt-auto grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 p-2 sm:gap-4 sm:p-4 md:px-8">
        {ids.map((id) => {
          const c = CHARACTERS[id];
          const on = sel === id;
          return (
            <button
              key={id}
              data-testid={`pick-${id}`}
              onClick={() => choose(id)}
              className={`rounded-xl border-2 p-2.5 text-start backdrop-blur transition sm:rounded-2xl sm:p-4 ${id === "sanad" ? "order-3" : "order-1"} ${
                on ? "border-amber-300 bg-amber-300/15 shadow-[0_0_30px_rgba(255,211,77,0.35)]" : "border-white/15 bg-black/40 hover:border-white/40"
              }`}
              style={on ? { animation: "pulse-ring 1.6s infinite" } : undefined}
            >
              <div className="flex items-baseline justify-between gap-1 sm:gap-2">
                <div>
                  <div className="text-base font-black sm:text-2xl">{c.nameAr}</div>
                  <div className="hidden text-xs font-bold tracking-widest text-cyan-200 sm:block" dir="ltr">
                    {c.nameEn}
                  </div>
                </div>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 sm:px-3 sm:py-1 sm:text-sm">{c.titleAr}</span>
              </div>
              <p className="mt-1 mb-1.5 hidden text-xs leading-snug text-white/75 sm:block sm:min-h-[2.4rem] sm:text-sm">{c.descAr}</p>
              <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 sm:gap-x-4 sm:gap-y-1">
                <Stat label="القوة" v={c.display.power} color="linear-gradient(90deg,#ff7a3d,#ff3d3d)" />
                <Stat label="السرعة" v={c.display.speed} color="linear-gradient(90deg,#6dffb0,#17c964)" />
                <Stat label="الدفاع" v={c.display.defense} color="linear-gradient(90deg,#6fd6ff,#2a8cff)" />
                <Stat label="المدى" v={c.display.range} color="linear-gradient(90deg,#ffe066,#ffb02e)" />
              </div>
            </button>
          );
        })}

        <div className="order-2 flex min-w-[11rem] flex-col items-center justify-between gap-2 sm:min-w-[17rem] sm:gap-3">
          <div className="w-full rounded-xl border border-white/15 bg-black/40 p-2 text-center backdrop-blur sm:rounded-2xl sm:p-3">
            <div className="mb-1 text-xs text-white/70 sm:text-sm">مستوى الذكاء الاصطناعي</div>
            <div className="flex justify-center gap-1 sm:gap-2" dir="rtl">
              {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
                <button
                  key={d}
                  data-testid={`diff-${d}`}
                  onClick={() => {
                    setDiff(d);
                    audio.sfx("ui");
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-black transition sm:px-4 sm:py-1.5 sm:text-sm ${diff === d ? "bg-amber-300 text-black" : "bg-white/10 hover:bg-white/20"}`}
                >
                  {DIFFICULTY[d].labelAr}
                </button>
              ))}
            </div>
            <div className="mt-1 hidden text-xs text-white/60 sm:mt-2 sm:block">
              خصمك: <b className="text-rose-300">{CHARACTERS[opp].nameAr}</b> (يتحكم به الذكاء الاصطناعي)
            </div>
          </div>
          <button
            data-testid="confirm-btn"
            className="btn-fight w-full bg-gradient-to-b from-rose-400 to-rose-600 px-6 py-2 text-lg shadow-[0_8px_30px_rgba(255,60,100,0.45)] sm:px-8 sm:py-3 sm:text-2xl"
            onClick={() => {
              audio.sfx("ui");
              onConfirm(sel, diff);
            }}
          >
            قاتِل!
          </button>
        </div>
      </div>
    </div>
  );
}
