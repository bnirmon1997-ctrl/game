import { useState } from "react";
import { audio } from "./game/audio";
import { CharId, Difficulty } from "./game/config";
import CharacterSelect from "./ui/CharacterSelect";
import GameScreen from "./ui/GameScreen";
import MainMenu from "./ui/MainMenu";

type Screen = "menu" | "select" | "game";

export default function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [cfg, setCfg] = useState<{ player: CharId; difficulty: Difficulty; run: number }>({ player: "habibo", difficulty: "normal", run: 0 });
  const [muted, setMuted] = useState(false);

  return (
    <div className="h-full w-full" dir="rtl">
      {screen === "menu" && (
        <MainMenu
          muted={muted}
          onMute={() => {
            audio.setMuted(!audio.muted);
            setMuted(audio.muted);
          }}
          onStart={() => setScreen("select")}
        />
      )}
      {screen === "select" && (
        <CharacterSelect
          onBack={() => setScreen("menu")}
          onConfirm={(player, difficulty) => {
            setCfg((c) => ({ player, difficulty, run: c.run + 1 }));
            setScreen("game");
          }}
        />
      )}
      {screen === "game" && (
        <GameScreen
          key={cfg.run}
          player={cfg.player}
          difficulty={cfg.difficulty}
          onRematch={() => setCfg((c) => ({ ...c, run: c.run + 1 }))}
          onMenu={() => setScreen("menu")}
        />
      )}
    </div>
  );
}
