// npm test: which job does the hero pick for a sentence?
import test from "node:test";
import assert from "node:assert/strict";
import { JOBS, jobFor } from "./jobs.js";
import { DETAILS } from "./details.js";

const wants = {
  "remind me at six to call mum": "timekeeper", "set an alarm for six": "timekeeper", "start the minutes": "notetaker",
  "open word and write a report": "writer", "send this to my phone": "courier", "how do I fix a flat tyre": "tutor",
  "read this contract": "reader", "what's the weather today": "researcher", "pause the music": "dj", "open notepad": "operator",
  "take a screenshot": "operator", "shut down the PC": "doorman", "delete the pdf I downloaded": "doorman",
  "fix the bug in my project": "foreman", "add eggs to my shopping list": "listkeeper", "set a timer for ten minutes": "timekeeper", "remind me in 20 minutes": "timekeeper", "read me the minutes": "notetaker", "asdf": undefined, "": undefined,
};
for (const [says, id] of Object.entries(wants)) test(`"${says}" -> ${id ?? "nobody"}`, () => assert.equal(jobFor(says)?.id, id));
for (const job of JOBS) test(`the ${job.name}'s own example picks the ${job.name}`, () => assert.equal(jobFor(job.say)?.id, job.id));
for (const job of JOBS) test(`the ${job.name} opens with a full text, and its examples are its own`, () => {
  const d = DETAILS[job.id];
  assert.ok(d.head && d.does && d.asks && d.finds && d.steps.length === 3 && d.say.length === 3);
  for (const say of d.say) assert.equal(jobFor(say)?.id, job.id, say);
});
