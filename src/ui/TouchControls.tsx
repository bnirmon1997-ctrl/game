import { useRef, useState } from "react";
import { Game } from "../game/Game";

interface Props {
  game: Game | null;
}

interface ActionBtnProps {
  label: string;
  sub?: string;
  code: string;
  color: string;
  size?: "lg" | "md" | "sm";
  game: Game | null;
}

function ActionBtn({ label, sub, code, color, size = "md", game }: ActionBtnProps) {
  const [active, setActive] = useState(false);
  const pid = useRef<number | null>(null);

  const dims =
    size === "lg"
      ? "h-14 w-14 text-xs sm:h-18 sm:w-18 sm:text-base"
      : size === "sm"
        ? "h-9 w-12 text-[10px] sm:h-11 sm:w-14 sm:text-xs"
        : "h-11 w-11 text-[11px] sm:h-15 sm:w-15 sm:text-sm";

  return (
    <button
      type="button"
      className={`flex touch-none select-none flex-col items-center justify-center rounded-full border-2 font-black shadow-lg backdrop-blur-sm transition-transform ${dims} ${
        active ? "scale-90 brightness-125" : "scale-100"
      }`}
      style={{
        background: color,
        borderColor: active ? "#fff" : "rgba(255,255,255,0.45)",
        boxShadow: active ? "0 0 18px rgba(255,255,255,0.5)" : "0 4px 12px rgba(0,0,0,0.45)",
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (pid.current !== null) return;
        pid.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        game?.press(code, true);
      }}
      onPointerUp={(e) => {
        if (pid.current !== e.pointerId) return;
        pid.current = null;
        setActive(false);
        game?.press(code, false);
      }}
      onPointerCancel={(e) => {
        if (pid.current !== e.pointerId) return;
        pid.current = null;
        setActive(false);
        game?.press(code, false);
      }}
    >
      <span className="leading-none">{label}</span>
      {sub && <span className="mt-0.5 text-[10px] font-bold opacity-80">{sub}</span>}
    </button>
  );
}

export default function TouchControls({ game }: Props) {
  const padRef = useRef<HTMLDivElement>(null);
  const stickPid = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxR = 36;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    // +X يمين، +Y للأعلى (عكس إحداثيات الشاشة)
    const nx = Math.abs(dx) < 6 ? 0 : dx / maxR;
    const ny = Math.abs(dy) < 6 ? 0 : -dy / maxR;
    game?.setTouchMove(nx, ny);
  };

  const resetStick = () => {
    stickPid.current = null;
    setKnob({ x: 0, y: 0 });
    game?.setTouchMove(0, 0);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-7 sm:pb-6" dir="ltr">
      {/* عصا التحكم الافتراضية (يسار) */}
      <div
        ref={padRef}
        className="pointer-events-auto relative flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 border-white/30 bg-black/35 backdrop-blur-sm sm:h-32 sm:w-32"
        onPointerDown={(e) => {
          e.preventDefault();
          if (stickPid.current !== null) return;
          stickPid.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (stickPid.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (stickPid.current !== e.pointerId) return;
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (stickPid.current !== e.pointerId) return;
          resetStick();
        }}
      >
        <div className="pointer-events-none absolute inset-2.5 rounded-full border border-white/15" />
        <div
          className="pointer-events-none h-11 w-11 rounded-full border-2 border-white/75 bg-white/30 shadow-lg sm:h-13 sm:w-13"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* أزرار القتال (يمين) */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <ActionBtn label="استفزاز" code="KeyT" size="sm" color="rgba(168,85,247,0.55)" game={game} />
          <ActionBtn label="مراوغة" code="KeyL" size="sm" color="rgba(34,197,94,0.6)" game={game} />
          <ActionBtn label="دفاع" code="ShiftLeft" size="sm" color="rgba(56,189,248,0.6)" game={game} />
        </div>
        <div className="flex items-end gap-2.5">
          <div className="flex flex-col gap-2">
            <ActionBtn label="قفز" code="Space" size="md" color="rgba(255,255,255,0.22)" game={game} />
            <ActionBtn label="قوية" sub="U" code="KeyU" size="md" color="rgba(239,68,68,0.72)" game={game} />
          </div>
          <ActionBtn label="ركلة" sub="K" code="KeyK" size="md" color="rgba(249,115,22,0.75)" game={game} />
          <ActionBtn label="لكمة" sub="J" code="KeyJ" size="lg" color="rgba(234,179,8,0.82)" game={game} />
        </div>
      </div>
    </div>
  );
}
