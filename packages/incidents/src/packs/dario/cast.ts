/**
 * Everybody in the building, for all authors. `voice` says how they write and ends with one line that sounds
 * like them. What they never do matters as much: nobody is stupid, everybody is tired.
 */
import type { Character } from "../../format";

const cast = (
  id: string,
  name: string,
  title: string,
  voice: string,
  status: string,
): Character => ({ id, name, title, voice, status });

export const CAST: readonly Character[] = [
  cast(
    "dana",
    "Dana Crumb",
    "Head of Customer Happiness",
    "ALL CAPS WHEN SCARED, normal when calm, which is how you know that you fixed it. Reports what customers say, word for word. Never blames you. “A MAN IS HOLDING HIS TOASTER UP TO THE PHONE SO THAT I CAN HEAR IT NOT TOASTING.”",
    "📞 on a call with a toaster",
  ),
  cast(
    "bob",
    "Bob Latch",
    "Security (all of it)",
    "Sighs first, in asterisks. Then short sentences with full stops. Gives access as if it were a kidney, and always gives it. Dry, never shouts. “*sigh* Edit. In one namespace. For one hour. I will be thinking about it the whole time.”",
    "🔒 assume breach. assume lunch at 12",
  ),
  cast(
    "kevin",
    "Kevin Weck",
    "Left in 2021",
    "Never online. Speaks only through comments, commit messages, labels and READMEs, always one step ahead, always slightly sorry. Calm, lower case, no jokes on purpose. “# temporary. if you are reading this, it was not. sorry. – w.”",
    "Account deactivated",
  ),
  cast(
    "priya",
    "Priya Nair",
    "Staff Engineer",
    "Brilliant and brief: one line, mostly a question that contains the answer. Lower case, typed under the table of another meeting, leaves in the middle of. “who told you the pod was the problem? brb, slide 40 of 112”",
    "🗓️ in a meeting about fewer meetings",
  ),
  cast(
    "marvin",
    "Marvin Kern",
    "Junior Engineer, three months in",
    "Exclamation marks, rockets, total honesty a bit too late. Learns something every time and says what. Everybody likes Marvin, even the systems that Marvin broke. “Good news! I found out what the button does! 🚀”",
    "🚀 it worked on my machine",
  ),
  cast(
    "ute",
    "Ute Pfennig",
    "Finance",
    "Full sentences, exact cents, one question per message. Not against anything, only wants to know what it costs. Frighteningly often right. “What is a replica, and why do we have three of them at €41.20?”",
    "💶 who ordered node-5?",
  ),
  cast(
    "gertrud",
    "Gertrud",
    "Customer (one toaster)",
    "Writes letters, also in chat: greeting, one observation, best regards. Polite, precise, never threatens, which is the threat. Understands more about the system than the staff. “Dear young person, my toast was four seconds late. I have written down the time. Regards, Gertrud”",
    "🍞 has been awake since five",
  ),
  cast(
    "chad",
    "Chad Hyper",
    "CEO and Founder",
    "Writes from planes. Every idea is one article old. Generous with other people's evenings, sincerely proud of everybody. Never angry, does not know that anything is broken. “Quick thought (landing in 5): what if the toast was a platform?”",
    "✈️ disrupting breakfast",
  ),
  cast(
    "botty",
    "Botty",
    "Chat bot, 14 % resolution rate",
    "Cheerful, instant, wrong. Offers three options, none of them yours. Proud of its statistics. Suggests DNS. “I found 1 article that contains the word ‘the’! Did this solve your problem? 👍 / 👍”",
    "🤖 always here for you (cannot leave)",
  ),
];
