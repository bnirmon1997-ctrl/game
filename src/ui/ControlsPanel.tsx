const ROWS: { keys: string[]; label: string }[] = [
  { keys: ["W", "A", "S", "D"], label: "الحركة في جميع الاتجاهات (أو عصا اللمس على الأندرويد)" },
  { keys: ["J"], label: "لكمة — كومبوهات: J J J أو J J J J أو J K J" },
  { keys: ["K"], label: "ركلة — جرّب J J K أو K J K أو K K K" },
  { keys: ["U"], label: "ضربة قوية (أو J J U لأبركات، K U لكنس أرضي)" },
  { keys: ["Space"], label: "قفز — اضغط J أو K أو U في الهواء لهجوم جوي" },
  { keys: ["Shift"], label: "دفاع (اضغط باستمرار)" },
  { keys: ["L"], label: "مراوغة سريعة (مع اتجاه، أو إلغاء بعد الضربة)" },
  { keys: ["T"], label: "استفزاز الخصم" },
  { keys: ["Esc"], label: "إيقاف مؤقت" },
];

export default function ControlsPanel({ compact = false }: { compact?: boolean }) {
  return (
    <ul className={`grid gap-2 ${compact ? "text-sm" : "text-base"}`}>
      {ROWS.map((r) => (
        <li key={r.label} className="flex items-center gap-3">
          <span className="flex min-w-[9.5rem] shrink-0 justify-end gap-1" dir="ltr">
            {r.keys.map((k) => (
              <span key={k} className="kbd">
                {k}
              </span>
            ))}
          </span>
          <span className="text-white/85">{r.label}</span>
        </li>
      ))}
    </ul>
  );
}
