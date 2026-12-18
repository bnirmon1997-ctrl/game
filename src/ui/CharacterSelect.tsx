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
      <header className="relative z-10 flex items-center justify-between px-6 pt-4">
        <button className="btn-fight bg-white/15 px-6 py-2 font-bold hover:bg-white/25" onClick={onBack}>
          → رجوع
        </button>
        <h2 className="title-glow text-2xl font-black md:text-4xl">اختر مقاتلك</h2>
        <div className="w-24" />
      </header>

      <StagePreview selected={sel} className="pointer-events-none absolute inset-x-0 top-12 bottom-[250px] z-0" />

      <div className="relative z-10 mt-auto grid gap-4 p-4 md:grid-cols-[1fr_auto_1fr] md:items-stretch md:px-8">
        {ids.map((id) => {
          const c = CHARACTERS[id];
          const on = sel === id;
          return (
            <button
              key={id}
              data-testid={`pick-${id}`}
              onClick={() => choose(id)}
              className={`rounded-2xl border-2 p-4 text-start backdrop-blur transition ${id === "sanad" ? "md:order-3" : "md:order-1"} ${
                on ? "border-amber-300 bg-amber-300/15 shadow-[0_0_30px_rgba(255,211,77,0.35)]" : "border-white/15 bg-black/40 hover:border-white/40"
              }`}
              style={on ? { animation: "pulse-ring 1.6s infinite" } : undefined}
            >
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-2xl font-black">{c.nameAr}</div>
                  <div className="text-xs font-bold tracking-widest text-cyan-200" dir="ltr">
                    {c.nameEn}
                  </div>
                </div>
                <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold text-amber-200">{c.titleAr}</span>
              </div>
              <p className="mt-1 mb-2 min-h-[2.6rem] text-sm leading-snug text-white/75">{c.descAr}</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                <Stat label="القوة" v={c.display.power} color="linear-gradient(90deg,#ff7a3d,#ff3d3d)" />
                <Stat label="السرعة" v={c.display.speed} color="linear-gradient(90deg,#6dffb0,#17c964)" />
                <Stat label="الدفاع" v={c.display.defense} color="linear-gradient(90deg,#6fd6ff,#2a8cff)" />
                <Stat label="المدى" v={c.display.range} color="linear-gradient(90deg,#ffe066,#ffb02e)" />
              </div>
            </button>
          );
        })}

        <div className="flex flex-col items-center justify-between gap-3 md:order-2 md:min-w-[17rem]">
          <div className="w-full rounded-2xl border border-white/15 bg-black/40 p-3 text-center backdrop-blur">
            <div className="mb-1 text-sm text-white/70">مستوى الذكاء الاصطناعي</div>
            <div className="flex justify-center gap-2" dir="rtl">
              {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
                <button
                  key={d}
                  data-testid={`diff-${d}`}
                  onClick={() => {
                    setDiff(d);
                    audio.sfx("ui");
                  }}
                  className={`rounded-lg px-4 py-1.5 text-sm font-black transition ${diff === d ? "bg-amber-300 text-black" : "bg-white/10 hover:bg-white/20"}`}
                >
                  {DIFFICULTY[d].labelAr}
                </button>
              ))}
            </div>
            <div className="mt-2 text-xs text-white/60">
              خصمك: <b className="text-rose-300">{CHARACTERS[opp].nameAr}</b> (يتحكم به الذكاء الاصطناعي)
            </div>
          </div>
          <button
            data-testid="confirm-btn"
            className="btn-fight w-full bg-gradient-to-b from-rose-400 to-rose-600 px-8 py-3 text-2xl shadow-[0_8px_30px_rgba(255,60,100,0.45)]"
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
