import { useState } from "react";
import { audio } from "../game/audio";
import ControlsPanel from "./ControlsPanel";
import StagePreview from "./StagePreview";

export default function MainMenu({ onStart, muted, onMute }: { onStart: () => void; muted: boolean; onMute: () => void }) {
  const [help, setHelp] = useState(false);
  return (
    <div className="menu-bg relative flex h-full w-full flex-col items-center overflow-hidden">
      <StagePreview selected={null} className="pointer-events-none absolute inset-x-0 bottom-0 h-[78%] opacity-95" />

      <div className="relative z-10 mt-3 flex flex-col items-center px-3 text-center anim-fade sm:mt-6 md:mt-10">
        <div className="mb-1 rounded-full border border-white/20 bg-black/30 px-3 py-0.5 text-xs font-semibold tracking-widest text-cyan-200 sm:mb-2 sm:px-4 sm:py-1 sm:text-sm" dir="ltr">
          3D FIGHTING GAME
        </div>
        <h1 className="title-glow text-2xl font-black leading-tight sm:text-4xl md:text-6xl" dir="ltr">
          <span className="gold-text">HABIBO HAKIM</span>
          <span className="mx-2 inline-block -skew-x-12 rounded bg-rose-600 px-2 py-0.5 text-xl text-white sm:mx-3 sm:px-3 sm:text-3xl md:text-5xl">VS</span>
          <span className="text-cyan-300">SANAD AL BAQQALI</span>
        </h1>
        <p className="mt-1.5 text-sm font-bold text-white/90 sm:mt-3 sm:text-lg md:text-2xl">حبيبو حكيم ضد سند البقالي</p>
        <p className="mt-0.5 text-xs text-white/60 sm:mt-1 sm:text-sm">المقاتل العملاق ضد الصغير المشاكس — من سيفوز بالنزال؟</p>
      </div>

      <div className="relative z-10 mt-auto mb-3 flex flex-col items-center gap-2 anim-fade sm:mb-8 sm:gap-3">
        <button
          data-testid="start-btn"
          className="btn-fight bg-gradient-to-b from-amber-300 to-orange-500 px-10 py-2.5 text-xl text-black shadow-[0_8px_30px_rgba(255,150,30,0.45)] sm:px-16 sm:py-4 sm:text-3xl"
          onClick={() => {
            audio.init();
            audio.sfx("ui");
            audio.startMusic();
            onStart();
          }}
        >
          ابدأ اللعب
        </button>
        <div className="flex gap-2 sm:gap-3">
          <button
            className="btn-fight bg-white/15 px-5 py-1.5 text-sm backdrop-blur hover:bg-white/25 sm:px-8 sm:py-2 sm:text-lg"
            onClick={() => {
              audio.init();
              audio.sfx("ui");
              setHelp(true);
            }}
          >
            طريقة اللعب
          </button>
          <button
            className="btn-fight bg-white/15 px-5 py-1.5 text-sm backdrop-blur hover:bg-white/25 sm:px-8 sm:py-2 sm:text-lg"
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
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm" onClick={() => setHelp(false)}>
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#14102a] p-4 shadow-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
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
