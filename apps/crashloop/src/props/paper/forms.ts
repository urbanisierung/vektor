/** Which piece of stationery each letter of the game is. */
import type { Drawing, Random } from "../types";
import { FRAMED } from "./forms-framed";
import { HANDMADE } from "./forms-hand";
import { OFFICE } from "./forms-office";
import { SLIPS } from "./forms-slips";
import { box, dashed, drawn, type Look, type } from "./kit";
import { letter, type LetterKind } from "./letter";
import { paper } from "./stock";

const reserved: Look = {
  size: [210, 110],
  paint(c, text, random) {
    paper(c, 210, 110, "#f7f4ea", random);
    dashed(c, 0, 8, 210, 8);
    type(c, text, box(16, 18, 178, 82), 20, {
      bold: true,
      family: "serif",
      align: "center",
      down: 0.5,
    });
  },
};

export const LOOKS = { ...OFFICE, ...HANDMADE, ...FRAMED, ...SLIPS, reserved };
export type Form = keyof typeof LOOKS;

export const FORM_OF: Readonly<Record<string, Form>> = {
  "ada-sourdough-letter": "enveloped",
  "ada-buddy": "lined",
  "ada-checklist": "checklist",
  "ada-idle-sheet": "costSheet",
  "ada-plant-invoice": "invoice",
  "ada-gpt-article": "magazine",
  "ada-legal-letter": "legalHold",
  "ada-order-form": "orderForm",
  "ada-lawyer-chairs": "reserved",
  "ada-rotation-book": "openBook",
  "ada-notebook": "jotter",
  "ada-clipboard": "clipboard",
  "ada-form-7b": "carbonForm",
  "ada-blog-print": "webPrint",
  "ada-guest-list": "lectern",
  "ada-share-card": "farewell",
  "ada-night-shift": "roster",
  "ada-gertrud-letter": "sealed",
  approvals: "stained",
  "alibi-form": "form",
  "visitors-book": "visitors",
  "port-memo": "memo",
  "short-names": "proposal",
  "wellness-form": "clipboard",
  "sorry-draft": "redDraft",
  "gertrud-log": "jotter",
  "rye-invoice": "wetInvoice",
  "form-27b": "evidence",
  "key-book": "logbook",
  "form-27a": "approved",
  "vip-list": "shredded",
  "elbow-report": "report",
  "rye-licence": "licence",
  "toastmaster-certificate": "certificate",
  "obituary-notice": "obituary",
  "returned-mail": "returned",
  "lawyer-letter": "lawFirm",
  "tag-retention": "tag",
  "lobby-guestbook": "visitors",
  "kitchen-coffee-list": "tally",
  "warroom-bingo": "bingo",
  "noc-runbook": "laminated",
  "customers-grandma-list": "phoneList",
  "customers-sla": "serviceLevel",
  "operator-crd": "yamlPrint",
  "platform-mail-returned": "mailReply",
  "vault-shares": "keyShares",
  "nodes-node-5-receipt": "receipt",
  "controlplane-manual": "openBook",
  "security-phishing": "phishingReport",
  "security-badge-log": "badgeLog",
  "legacy-tickets": "notices",
  "td-press": "press",
  "td-ute-letter": "glassLetter",
  "td-greetings": "flyer",
  "friday-ute-letter": "pencilled",
  "traffic-savings-1": "saving",
  "traffic-savings-2": "saving",
  "traffic-savings-3": "saving",
  "traffic-savings-4": "saving",
  "traffic-pen-friend": "thread",
  "operator-birth-certificate": "birth",
  "operator-letter-five": "sealed",
  "td-checklist": "onboarding",
};

const KINDS: readonly (readonly [RegExp, LetterKind])[] = [
  [/^(from|to|subject|re):/im, "mail"],
  [/postmortem/i, "postmortem"],
  [/\bfax\b/i, "fax"],
  [/ticket|INC-\d/i, "ticket"],
];
/** For letters that no table knows: told by their words. */
export const letterKind = (text: string): LetterKind =>
  KINDS.find(([pattern]) => pattern.test(text))?.[1] ?? "letter";

export function letterFor(id: string, text: string, random: Random): Drawing {
  const form = Object.hasOwn(FORM_OF, id) ? FORM_OF[id] : undefined;
  return form ? drawn(LOOKS[form], text) : letter(text, random, { kind: letterKind(text) });
}
