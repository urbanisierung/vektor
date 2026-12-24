import { useSignals } from "@cascivo/react";
import type { Settings as Values } from "../saves/settings";
import { type Actions, settings } from "./store";

const QUALITIES = [
  ["auto", "Automatic"],
  ["low", "Low"],
  ["medium", "Medium"],
  ["high", "High"],
  ["phone", "Phone"],
] as const;
const PALETTES = [
  ["usual", "Usual"],
  ["deutan", "For deuteranopia"],
  ["protan", "For protanopia"],
  ["tritan", "For tritanopia"],
] as const;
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
      <label className="slider">
        <span>Picture quality (after reload)</span>
        <select
          value={s.quality}
          onChange={(e) => set({ quality: e.target.value as Values["quality"] })}
        >
          {QUALITIES.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="slider">
        <span>Colours of the data views</span>
        <select
          value={s.palette}
          onChange={(e) => set({ palette: e.target.value as Values["palette"] })}
        >
          {PALETTES.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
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
