/**
 * What a scenario says and asks. Only the opening and the ending stand in the way; the lesson, events and questions wait
 * beside the city, which goes on.
 */
import { useSignals } from "@cascivo/react";
import { useState } from "react";
import { TALES, type Line, type Tale } from "../../story";
import { MEDALS, medalOf } from "../scenario/medals";
import { count, goalText, type GoalState } from "../scenario/read";
import { Dialog } from "./Dialog";
import { Head } from "./Panels";
import { type Actions, ending, events, help, learning, opening, panel, tale, why } from "./store";

function Said({ of, line }: { of: Tale; line: Line }) {
  const [who, text] = line;
  const voice = who ? of.voices[who] : undefined;
  return (
    <p>
      {voice && (
        <>
          <b>{voice.name}</b> <span className="minor">{voice.role}</span>
          <br />
        </>
      )}
      {voice ? text : <i>{text}</i>}
    </p>
  );
}

function Question({ act }: { act: Actions }) {
  useSignals();
  const [later, setLater] = useState(-1);
  const t = tale.value;
  const q = t?.question;
  if (!t || !q) return null;
  const of = TALES[t.number]!;
  const texts = of.questions[q.n]!;
  if (later === q.n)
    return (
      <button type="button" className="panel chip" onClick={() => setLater(-1)}>
        A question is waiting
      </button>
    );
  return (
    <section className="panel" role="dialog" aria-label="Question">
      <Said of={of} line={texts.asks} />
      {texts.answers.map((a, i) => (
        <button key={a.choice} type="button" className="answer" onClick={() => act.answer(q.n, i)}>
          <b>{a.choice}</b>
          <span>{a.meaning}</span>
        </button>
      ))}
      <p className="minor">
        Unanswered for {count(Math.max(1, q.until - t.day))} more days, the last answer is taken.{" "}
        <button type="button" onClick={() => setLater(q.n)}>
          Later
        </button>
      </p>
      {why.value && <p className="note">{why.value}</p>}
    </section>
  );
}

function Events({ act }: { act: Actions }) {
  useSignals();
  const t = tale.value;
  const next = events.value[0];
  if (!t || !next) return null;
  const of = TALES[t.number]!;
  return (
    <section className="panel" aria-label="What happened" aria-live="polite">
      {of.events[next.n]!.map((line) => (
        <Said key={line[1]} of={of} line={line} />
      ))}
      <button type="button" onClick={() => act.read()}>
        {events.value.length > 1 ? `Next (${events.value.length - 1} more)` : "Close"}
      </button>
    </section>
  );
}

function Lesson({ act }: { act: Actions }) {
  useSignals();
  const [shut, setShut] = useState(false);
  const t = tale.value;
  if (!t || t.ended || t.step >= t.steps) return null;
  const of = TALES[t.number]!;
  const step = of.steps[t.step]!;
  if (shut)
    return (
      <button type="button" className="panel chip" onClick={() => setShut(false)}>
        Lesson, step {t.step + 1} of {t.steps}
      </button>
    );
  return (
    <section className="panel" aria-label="Lesson" aria-live="polite">
      <Said of={of} line={step.wish} />
      {help.value && <p className="help">{step.help}</p>}
      <p className="minor">
        Step {t.step + 1} of {t.steps}
        {t.stepWant > 1 && `: ${count(t.stepNow)} of ${count(t.stepWant)}`}
      </p>
      <div className="row">
        {!help.value && (
          <button type="button" onClick={() => act.help()}>
            How?
          </button>
        )}
        {t.stepPlace && (
          <button type="button" onClick={() => act.go(t.stepPlace!.x, t.stepPlace!.z)}>
            Show where
          </button>
        )}
        <button type="button" onClick={() => setShut(true)}>
          Hide
        </button>
      </div>
    </section>
  );
}

export function Story({ act }: { act: Actions }) {
  useSignals();
  if (!tale.value || learning.value || panel.value !== "none") return null;
  return (
    <div className="story">
      <Events act={act} />
      {/* The news explains what is asked, and both do not fit: one after the other. */}
      {events.value.length === 0 && <Question act={act} />}
      {!tale.value.question && events.value.length === 0 && <Lesson act={act} />}
    </div>
  );
}

function Goal({ goal, title, why: reason }: { goal: GoalState; title: string; why: string }) {
  return (
    <li>
      <h3>{goalText(goal, title)}</h3>
      <p>{goalText(goal, reason)}</p>
      <p>
        Now <b>{count(goal.now)}</b>
        {goal.hold > 0 && goal.held > 0 && `, held ${goal.held} of ${goal.hold} days`}
      </p>
      {goal.want[0] === goal.want[2] ? (
        <p data-got={goal.medal > 0}>
          {goal.medal > 0 ? `${MEDALS[goal.medal]} reached.` : "The sooner, the better the medal."}
        </p>
      ) : (
        <ul className="medals">
          {goal.want.map((want, i) => (
            <li key={MEDALS[i + 1]} data-got={goal.medal > i}>
              {MEDALS[i + 1]}: {goal.most ? "at most " : ""}
              {count(want)}
              {goal.medal > i && (goal.lasting ? " (so far)" : " (reached)")}
            </li>
          ))}
        </ul>
      )}
      {goal.by > 0 && <p className="minor">Next medal by day {count(goal.by)}.</p>}
      {goal.lasting && <p className="minor">Only the last day counts.</p>}
    </li>
  );
}

export function Goals({ act }: { act: Actions }) {
  useSignals();
  const t = tale.value;
  if (!t) return null;
  const of = TALES[t.number]!;
  return (
    <aside className="panel sheet side" aria-label="Goals">
      <Head title={of.title} act={act} />
      <p className="minor">
        {of.place}
        {t.days > 0 && `. Day ${count(t.day)} of ${count(t.days)}`}
      </p>
      <ul className="goals">
        {t.goals.map((goal, i) => (
          <Goal key={of.goals[i]!.title} goal={goal} {...of.goals[i]!} />
        ))}
      </ul>
    </aside>
  );
}

export function Opening({ act }: { act: Actions }) {
  useSignals();
  const of = TALES[opening.value];
  if (!of) return null;
  return (
    <Dialog className="panel sheet" label={of.title} onBack={() => act.start()}>
      <h1>{of.title}</h1>
      <p className="minor">{of.place}</p>
      {of.opening.map((line) => (
        <Said key={line[1]} of={of} line={line} />
      ))}
      <button type="button" className="go" autoFocus onClick={() => act.start()}>
        Start
      </button>
    </Dialog>
  );
}

export function Ending({ act }: { act: Actions }) {
  useSignals();
  const t = tale.value;
  const ended = ending.value;
  if (!t || !ended) return null;
  const of = TALES[t.number]!;
  const end = of.endings[ended - 1];
  if (!end) return null;
  const medal = medalOf(ended);
  return (
    <Dialog className="panel sheet" label={end.title} onBack={() => act.playOn()}>
      <h1>{end.title}</h1>
      <p className="medal">{medal ? `${MEDALS[medal]} medal` : "No medal"}</p>
      {end.lines.map((line) => (
        <Said key={line[1]} of={of} line={line} />
      ))}
      <button type="button" className="go" autoFocus onClick={() => act.playOn()}>
        Play on
      </button>
    </Dialog>
  );
}
