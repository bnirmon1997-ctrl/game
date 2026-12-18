import { useState } from "react";
import { audio } from "../game/audio";
import ControlsPanel from "./ControlsPanel";
import StagePreview from "./StagePreview";

export default function MainMenu({ onStart, muted, onMute }: { onStart: () => void; muted: boolean; onMute: () => void }) {
  const [help, setHelp] = useState(false);
  return (
    <div className="menu-bg relative flex h-full w-full flex-col items-center overflow-hidden">
      <StagePreview selected={null} className="pointer-events-none absolute inset-x-0 bottom-0 h-[78%] opacity-95" />

      <div className="relative z-10 mt-6 flex flex-col items-center px-4 text-center anim-fade md:mt-10">
        <div className="mb-2 rounded-full border border-white/20 bg-black/30 px-4 py-1 text-sm font-semibold tracking-widest text-cyan-200" dir="ltr">
          3D FIGHTING GAME
        </div>
        <h1 className="title-glow text-4xl font-black leading-tight md:text-6xl" dir="ltr">
          <span className="gold-text">HABIBO HAKIM</span>
          <span className="mx-3 inline-block -skew-x-12 rounded bg-rose-600 px-3 py-0.5 text-3xl text-white md:text-5xl">VS</span>
          <span className="text-cyan-300">SANAD AL BAQQALI</span>
        </h1>
        <p className="mt-3 text-lg font-bold text-white/90 md:text-2xl">حبيبو حكيم ضد سند البقالي</p>
        <p className="mt-1 text-sm text-white/60">المقاتل العملاق ضد الصغير المشاكس — من سيفوز بالنزال؟</p>
      </div>

      <div className="relative z-10 mt-auto mb-8 flex flex-col items-center gap-3 anim-fade">
        <button
          data-testid="start-btn"
          className="btn-fight bg-gradient-to-b from-amber-300 to-orange-500 px-16 py-4 text-3xl text-black shadow-[0_8px_30px_rgba(255,150,30,0.45)]"
          onClick={() => {
            audio.init();
            audio.sfx("ui");
            audio.startMusic();
            onStart();
          }}
        >
          ابدأ اللعب
        </button>
        <div className="flex gap-3">
          <button
            className="btn-fight bg-white/15 px-8 py-2 text-lg backdrop-blur hover:bg-white/25"
            onClick={() => {
              audio.init();
              audio.sfx("ui");
              setHelp(true);
            }}
          >
            طريقة اللعب
          </button>
          <button
            className="btn-fight bg-white/15 px-8 py-2 text-lg backdrop-blur hover:bg-white/25"
            onClick={() => {
              audio.init();
              onMute();
            }}
          >
            {muted ? "🔇 الصوت مغلق" : "🔊 الصوت يعمل"}
          </button>
        </div>
      </div>

      {help && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setHelp(false)}>
          <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#14102a] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-4 text-2xl font-black text-amber-300">التحكم (لوحة المفاتيح)</h2>
            <ControlsPanel />
            <button className="btn-fight mt-5 bg-amber-400 px-8 py-2 font-black text-black" onClick={() => setHelp(false)}>
              فهمت
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
