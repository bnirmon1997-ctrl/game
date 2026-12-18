import { useEffect, useRef } from "react";
import { CharId } from "../game/config";
import { Preview } from "../game/preview";

/** لوحة معاينة ثلاثية الأبعاد للشخصيتين (تُستخدم في القائمة واختيار الشخصية) */
export default function StagePreview({ selected, className = "" }: { selected: CharId | null; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const prev = useRef<Preview | null>(null);
  const selRef = useRef<CharId | null>(selected);
  selRef.current = selected;

  useEffect(() => {
    let dead = false;
    let p: Preview | null = null;
    try {
      p = new Preview(ref.current!);
      p.init().then(() => {
        if (dead) return;
        p!.setSelected(selRef.current);
      });
      prev.current = p;
    } catch (e) {
      console.error("Preview failed", e);
    }
    return () => {
      dead = true;
      p?.dispose();
      prev.current = null;
    };
  }, []);

  useEffect(() => {
    prev.current?.setSelected(selected);
  }, [selected]);

  return (
    <div className={className}>
      <canvas ref={ref} className="h-full w-full" data-testid="preview-canvas" />
    </div>
  );
}
