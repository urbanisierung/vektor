import { useSignals } from "@cascivo/react";
import type { Settings as Values } from "../saves/settings";
import { type Actions, settings } from "./store";

const VOLUMES = [
  ["master", "Everything"],
  ["music", "Music"],
  ["effects", "Tools and news"],
] as const;
const FLAGS = [
  ["quietVoices", "Quiet voices: only urgent news speaks"],
  ["reducedMotion", "Reduced motion"],
] as const;

export function Settings({ act }: { act: Actions }) {
  useSignals();
  const s = settings.value;
  const set = (change: Partial<Values>): void => act.settings({ ...s, ...change });
  return (
    <div className="settings">
      {VOLUMES.map(([key, label]) => (
        <label key={key} className="slider">
          <span>{label}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(s[key] * 100)}
            aria-valuetext={`${Math.round(s[key] * 100)} percent`}
            onChange={(e) => set({ [key]: Number(e.target.value) / 100 })}
          />
          <output>{Math.round(s[key] * 100)}%</output>
        </label>
      ))}
      {FLAGS.map(([key, label]) => (
        <label key={key} className="check">
          <input
            type="checkbox"
            checked={s[key]}
            onChange={(e) => set({ [key]: e.target.checked })}
          />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
}
