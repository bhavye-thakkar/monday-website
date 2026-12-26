// What Monday can turn into. Each `line` is something the public download (0.4.1) does: check the code before adding one.
//   hue: the page's and the jelly's colour (OKLCH degrees) · say: an example for the box · rx: words that ask for this job
//   face: x, y, gap between the eyes, size, mouth (0 = none), in the shape's own units · tilt: [yaw, pitch, roll] it stands in

export const JOBS = [
  {
    id: "operator", name: "Operator", hue: 285, say: "open Notepad",
    line: "opens, clicks and types in the apps you already have, and checks that each step worked.",
    rx: /\b(open|launch|start|click|type|press|close|switch|scroll|screenshot|window|app|browser|website|minimi[sz]e|maximi[sz]e|volume|brightness|wi-?fi|bluetooth)\b/i,
    face: [0.22, -0.32, 0.21, 0.155, 1], tilt: [0.18, 0, 0.16],
  },
  {
    id: "researcher", name: "Researcher", hue: 52, say: "find out what's new in home batteries",
    line: "searches the web, reads the pages themselves and gives you the answer with its sources.",
    rx: /\b(research|search|find out|look up|google|news|latest|headlines?|compare|who is|what is|what's new|weather|price)\b/i,
    face: [-0.2, 0.24, 0.23, 0.18, 1], tilt: [-0.2, 0, 0],
  },
  {
    id: "reader", name: "Reader", hue: 225, say: "summarize this PDF",
    line: "takes the file you drop on it and tells you what's inside. The file stays as it was.",
    rx: /\b(summari[sz]e|summary|pdf|read|file|document|attachment|contract|facts|explain this file)\b/i,
    face: [-0.02, 0.24, 0.25, 0.17, 1], tilt: [0.34, 0, -0.06],
  },
  {
    id: "notetaker", name: "Note-taker", hue: 350, say: "start the minutes",
    line: "listens to a meeting and writes down what was decided, who took what on, and by when.",
    rx: /\b((?<!(\d|two|three|five|ten|fifteen|twenty|thirty|forty|few) )minutes|meeting|mom|call|record|recording|transcri\w+|notes?|decisions?|action items?|dictat\w+)\b/i,
    face: [0, 0.36, 0.18, 0.15, 1], tilt: [0.2, 0, 0.1],
  },
  {
    id: "writer", name: "Writer", hue: 148, say: "write a report on solar roofs in Word",
    line: "builds the Word, PowerPoint or Excel file, then reads it back to check it.",
    rx: /\b(write|draft|report|word|powerpoint|slides?|presentation|deck|excel|spreadsheet|essay|letter)\b/i,
    face: [0.13, 0.22, 0.17, 0.145, 1], tilt: [0.1, 0, 0],
  },
  {
    id: "foreman", name: "Foreman", hue: 74, say: "ask Codex to fix the failing test",
    line: "hands code to Claude Code, Codex and others, then reads the test results for itself.",
    rx: /\b(code|codex|claude|gemini cli|kilo|grok|bug|fix|tests?|build|repo|git|deploy|refactor|function|project)\b/i,
    face: [0, 0.2, 0.26, 0.17, 1], tilt: [0.32, 0.16, 0],
  },
  {
    id: "doorman", name: "Doorman", hue: 262, say: "delete my old screenshots",
    line: "lets safe steps through, stops the risky ones until you say yes, and turns a few away for good.",
    rx: /\b(delete|remove|erase|install|uninstall|pay|buy|send|post|publish|password|safe|allow|approve|permission|shut ?down|restart)\b/i,
    face: [0, -0.27, 0.26, 0.18, 1], tilt: [-0.28, 0, 0.05],
  },
  {
    id: "timekeeper", name: "Timekeeper", hue: 190, say: "remind me at five to call the bank",
    line: "rings when you said it should: once, in ten minutes, or every weekday at nine.",
    rx: /\b(remind|reminder|timer|alarm|wake me|clock|time|o'?clock|tomorrow|every (day|week|weekday|hour)|in \d+ (min|minutes|hours?)|pomodoro)\b/i,
    face: [0, 0.04, 0.27, 0.18, 1], tilt: [0.26, 0, -0.07],
  },
  {
    id: "dj", name: "DJ", hue: 325, say: "play Blinding Lights",
    line: "plays, pauses and skips, and only says “playing” once Windows says so too.",
    rx: /\b(play|pause|resume|skip|next (song|track)|song|music|track|album|playlist|spotify|youtube|video|louder|quieter)\b/i,
    face: [-0.02, -0.58, 0.48, 0.16, 0], tilt: [-0.16, 0, 0.05],
  },
  {
    id: "courier", name: "Courier", hue: 30, say: "pair my phone",
    line: "brings your PC’s screen, its files and its questions to your Android phone.",
    rx: /\b(phone|mobile|android|pair|qr|remote|away|sofa|couch|outside|download(ed)? to my)\b/i,
    face: [0, 0.16, 0.2, 0.155, 1], tilt: [-0.36, 0, 0.08],
  },
  {
    id: "tutor", name: "Tutor", hue: 94, say: "explain this error",
    line: "explains whatever you circle on the screen: an error, a chart, a form in small print.",
    rx: /\b(explain|why|how (do|does|to|can)|teach|help me understand|error|mean|circle|what am i looking at|translate)\b/i,
    face: [0, 0.3, 0.25, 0.18, 1], tilt: [0.2, 0, -0.1],
  },
  {
    id: "listkeeper", name: "List-keeper", hue: 165, say: "show my tasks",
    line: "keeps your to-dos beside its own tasks, and ticks its own only once they’re checked.",
    rx: /\b(to-?dos?|list|add|tick|check off|done|tasks?|shopping|groceries|milk)\b/i,
    face: [-0.16, -0.42, 0.17, 0.14, 0.8], tilt: [0.12, 0, 0],
  },
];

export const EXTRA = {
  ball: { id: "ball", name: "Monday", hue: 22, face: [0, 0.12, 0.3, 0.17, 1], tilt: [0.1, 0, 0] },
  monday: { id: "monday", name: "Monday", hue: 22, face: [0, 0.14, 0.36, 0.2, 1], tilt: [0.12, 0, 0] },
  yes: { id: "yes", name: "Yes", hue: 262, face: [-0.16, -0.42, 0.17, 0.14, 0.8], tilt: [0.12, 0, 0] },
  no: { id: "no", name: "No", hue: 262, face: [0, 0.04, 0.2, 0.15, 0.8], tilt: [0.1, 0, 0] },
  aha: { id: "aha", name: "!", hue: 52, face: [0, 0.68, 0.16, 0.13, 0], tilt: [-0.1, 0, -0.06] },
  question: { id: "question", name: "?", hue: 52, face: [0.1, 0.9, 0.15, 0.13, 0], tilt: [-0.2, 0, 0.08] },
};

export const form = (id) => EXTRA[id] || JOBS.find((j) => j.id === id);

/** Which job does a sentence ask for? null when none of the words are known. */
export function jobFor(text) {
  const fits = JOBS.map((job) => ({ job, words: text.match(new RegExp(job.rx, "gi")) || [] })).filter((f) => f.words.length);
  return fits.length ? choose(fits) : null;
}

/** Several jobs fit ("remind me to call mum": a reminder, or a call?): the one with the most letters of the sentence behind it. */
function choose(fits) {
  // the job with the most matching letters wins, also over the Doorman: "delete the minutes from Tuesday" goes to the Note-taker
  const letters = (f) => f.words.join("").length;
  return fits.reduce((best, f) => (letters(f) > letters(best) ? f : best)).job;
}
