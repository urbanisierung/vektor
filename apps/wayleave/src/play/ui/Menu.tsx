/** The title over the running city, and the pause menu. */
import { useSignals } from "@cascivo/react";
import { isPhone, learned } from "@vektor/shell";
import { useState } from "react";
import { dateOf, short } from "../format";
import { type Slot, SLOTS, type SlotId } from "../saves/store";
import { Dialog } from "./Dialog";
import { FreePlay, Scenarios } from "./Start";
import { Settings } from "./Settings";
import { type Actions, note, page, screen, slots } from "./store";

const HEADS = {
  save: "Save",
  load: "Load",
  settings: "Settings",
  free: "New city",
  scenarios: "Scenarios",
} as const;

function Saved({ slot, save }: { slot: SlotId; save: Slot | undefined }) {
  const title = slot === "auto" ? "Autosave" : `Slot ${slot + 1}`;
  return (
    <>
      {save?.picture ? <img src={save.picture} alt="" /> : <i className="blank" />}
      <span>
        <b>{title}</b>
        {save ? ` ${save.name}` : " empty"}
      </span>
      {save && (
        <span>
          {dateOf(save.day)}, {short(save.people)} people
        </span>
      )}
    </>
  );
}

function Slots({ act, mode }: { act: Actions; mode: "save" | "load" }) {
  useSignals();
  const [armed, setArmed] = useState<SlotId | null>(null);
  const all: SlotId[] = Array.from({ length: SLOTS }, (_, i) => i);
  if (mode === "load") all.unshift("auto");
  return (
    <ul className="slots">
      {all.map((slot) => {
        const save = slots.value.find((s) => s.slot === slot);
        return (
          <li key={slot}>
            <button
              type="button"
              disabled={mode === "load" && !save}
              onClick={() => {
                if (mode === "load") act.load(slot);
                else if (save && armed !== slot) setArmed(slot);
                else {
                  setArmed(null);
                  act.save(slot as number);
                }
              }}
            >
              <Saved slot={slot} save={save} />
              {armed === slot && <strong>Press again to replace</strong>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Main({ act, titled }: { act: Actions; titled: boolean }) {
  useSignals();
  const go = (next: typeof page.value) => () => act.page(next);
  if (titled) {
    const any = slots.value.length > 0;
    return (
      <div className="choices">
        <button type="button" autoFocus={any} disabled={!any} onClick={() => act.resume()}>
          Continue
        </button>
        <button
          type="button"
          className={learned("wayleave") ? "" : "first"}
          autoFocus={!any}
          onClick={() => act.learn()}
        >
          Learn to play
        </button>
        <button type="button" onClick={go("scenarios")}>
          Scenarios
        </button>
        <button type="button" onClick={go("free")}>
          New city
        </button>
        <button type="button" onClick={go("load")}>
          Load
        </button>
        <button type="button" onClick={go("settings")}>
          Settings
        </button>
      </div>
    );
  }
  return (
    <div className="choices">
      <button type="button" autoFocus onClick={() => act.closeMenu()}>
        Continue
      </button>
      <button type="button" onClick={() => act.keys()}>
        {isPhone() ? "What your fingers do" : "Keys"}
      </button>
      <button type="button" onClick={() => act.learn()}>
        Learn to play
      </button>
      <button type="button" onClick={go("save")}>
        Save
      </button>
      <button type="button" onClick={go("load")}>
        Load
      </button>
      <button type="button" onClick={() => act.toFile()}>
        Save to file
      </button>
      <label className="file">
        Load from file
        <input
          type="file"
          accept=".wayleave"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) act.fromFile(file);
          }}
        />
      </label>
      <button type="button" onClick={() => act.screenshot()}>
        Screenshot
      </button>
      <button type="button" onClick={() => act.photo()}>
        Photo mode
      </button>
      <button type="button" onClick={go("settings")}>
        Settings
      </button>
      <button type="button" onClick={go("scenarios")}>
        Scenarios
      </button>
      <button type="button" onClick={go("free")}>
        New city
      </button>
    </div>
  );
}

export function Menu({ act }: { act: Actions }) {
  useSignals();
  const at = screen.value;
  if (at === "play") return null;
  const titled = at === "title";
  const sub = page.value;
  const back = (): void => {
    if (sub !== "main") act.page("main");
    else if (!titled) act.closeMenu();
  };
  return (
    <Dialog
      // Remounts between title and menu, so that each opens with its own focus.
      key={`${at}-${sub === "scenarios" || sub === "free" ? sub : ""}`}
      className={`panel sheet ${at}${sub === "scenarios" || sub === "free" ? " wide" : ""}`}
      label={titled ? "Wayleave" : "City menu"}
      onBack={back}
    >
      <h1>{sub === "main" ? (titled ? "Wayleave" : "Paused") : HEADS[sub]}</h1>
      {titled && sub === "main" && <p>Draw a road. See who moves in.</p>}
      {note.value && (
        <p className="note" role="status">
          {note.value}
        </p>
      )}
      {sub === "main" && <Main act={act} titled={titled} />}
      {(sub === "save" || sub === "load") && <Slots act={act} mode={sub} />}
      {sub === "settings" && <Settings act={act} />}
      {sub === "free" && <FreePlay act={act} />}
      {sub === "scenarios" && <Scenarios act={act} />}
      {sub !== "main" && (
        <button type="button" onClick={back}>
          Back
        </button>
      )}
    </Dialog>
  );
}
