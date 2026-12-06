// Cook mode's step timers: which times a step's text offers a timer for.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { checkBefore, extraFor, findDonenessCue, findStepTimes, formatClock, shortDuration, splitByTimes } from "@/frontend/core/meals/utils/stepTimers";

const one = (text) => {
  const times = findStepTimes(text);
  assert.equal(times.length, 1, `one time in: ${text}`);
  return times[0];
};

test("timers: a number and a unit", () => {
  const t = one("Boil the eggs for 10 minutes, then cool.");
  assert.equal(t.seconds, 600);
  assert.equal(t.short, "10 min");
  assert.equal(t.hint, null);
  assert.equal("Boil the eggs for 10 minutes, then cool.".slice(t.start, t.end), "10 minutes");
  assert.equal(one("Rest for 30 secs.").seconds, 30);
  assert.equal(one("Simmer 2 hrs.").seconds, 7200);
  assert.equal(one("Cook 5min.").seconds, 300);
});

test("timers: about, ranges and halves", () => {
  const about = one("Drop in the carrot slices for around 1 minute, just until half cooked.");
  assert.equal(about.seconds, 60);
  assert.equal(about.hint, "about");
  assert.equal(about.extraSeconds, 30);
  assert.equal("Drop in the carrot slices for around 1 minute".slice(about.start), "around 1 minute");

  const range = one("Add the pork and cook for 5 to 7 minutes.");
  assert.equal(range.seconds, 300, "starts at the shorter time");
  assert.equal(range.extraSeconds, 120, "offers the rest of the range");
  assert.equal(range.hint, "of 5–7");
  assert.equal(one("Fry 3-4 minutes per side.").seconds, 180);
  assert.equal(one("Fry 3–4 mins per side.").extraSeconds, 60);

  assert.equal(one("Braise for 1½ hours.").seconds, 5400);
  assert.equal(one("Braise for 1 1/2 hours.").seconds, 5400);
  assert.equal(one("Braise for 1 and a half hours.").seconds, 5400);
  assert.equal(one("Braise for half an hour.").seconds, 1800);
  assert.equal(one("Simmer for 1 hour and 15 minutes.").seconds, 4500);
  assert.equal(one("Simmer for 1 hour 15 minutes.").short, "1 hr 15 min");
});

test("timers: words and articles", () => {
  assert.equal(one("Stir for a minute.").seconds, 60);
  assert.equal(one("Cook for an hour.").seconds, 3600);
  assert.equal(one("Simmer for five minutes.").seconds, 300);
  assert.equal(one("Simmer for forty-five minutes.").seconds, 2700);
});

test("timers: more, another, extra", () => {
  const more = "Cover and cook 2 more minutes.";
  const t = one(more);
  assert.equal(t.seconds, 120);
  assert.equal(more.slice(t.start, t.end), "2 more minutes", "the whole phrase is underlined");
  assert.equal(one("Cook 2 to 3 more minutes.").extraSeconds, 60);
  assert.equal(one("Simmer 1 extra minute.").seconds, 60);
  assert.equal(one("Cook for five more minutes.").seconds, 300);
  assert.equal(one("Cook another minute.").seconds, 60);
  assert.equal(one("Simmer for another 5 minutes.").seconds, 300);
  assert.equal(one("Simmer 5 minutes more.").seconds, 300);
});

test("timers: several in one step, in order", () => {
  const times = findStepTimes("Sauté the garlic for 1 minute. Add the water and simmer for 20 minutes.");
  assert.deepEqual(times.map((t) => t.seconds), [60, 1200]);
});

test("timers: vague or out of range times get none", () => {
  for (const text of [
    "Cook for a few minutes until golden.",
    "Stir for a couple of minutes.",
    "Cook a few more minutes.",
    "Add 2 more cups of water.",
    "Season to taste.",
    "Marinate overnight.",
    "Stir for 5 seconds.",
    "Marinate for 24 hours.",
    "Add 2 cups of water.",
    "Cut into 2-inch pieces.",
    "Preheat the oven to 180°C.",
    "Add the minced garlic.",
  ]) {
    assert.deepEqual(findStepTimes(text), [], text);
  }
});

test("timers: labels and the countdown", () => {
  assert.equal(shortDuration(45), "45 sec");
  assert.equal(shortDuration(90), "1 min 30 sec");
  assert.equal(shortDuration(3600), "1 hr");
  assert.equal(formatClock(52), "0:52");
  assert.equal(formatClock(51.2), "0:52", "rounds up, so 0:00 shows only when it's up");
  assert.equal(formatClock(725), "12:05");
  assert.equal(formatClock(3750), "1:02:30");
  assert.equal(formatClock(-3), "0:00");
  assert.deepEqual([extraFor(60), extraFor(300), extraFor(1800)], [30, 60, 300]);
});

test("timers: text split around the times, for underlining", () => {
  const text = "Boil for 3 minutes, then drain.";
  const parts = splitByTimes(text, findStepTimes(text));
  assert.deepEqual(parts, [
    { text: "Boil for ", time: null },
    { text: "3 minutes", time: 0 },
    { text: ", then drain.", time: null },
  ]);
});

test("checks: a doneness cue after the time, or in the next sentence", () => {
  const text = "Add the pork and cook for 5 to 7 minutes. Stir now and then, until it's no longer pink in the middle.";
  const [time] = findStepTimes(text);
  const cue = findDonenessCue(text, time);
  assert.equal(cue?.phrase, "until it's no longer pink in the middle");
  assert.equal(cue?.question, "No longer pink in the middle?");
  assert.equal(text.indexOf(cue.phrase) > 0, true, "the phrase is the step's own words, for underlining");

  const same = "Sauté the onions for 3 minutes until soft and translucent.";
  assert.equal(findDonenessCue(same, findStepTimes(same)[0])?.question, "Soft and translucent?");
  const golden = "Fry the garlic for 1 minute, until golden.";
  assert.equal(findDonenessCue(golden, findStepTimes(golden)[0])?.question, "Golden?");
});

test("checks: no cue for mixing words, other sentences, or a cue before the time", () => {
  const mix = "Whisk for 2 minutes until smooth and combined.";
  assert.equal(findDonenessCue(mix, findStepTimes(mix)[0]), null);
  const far = "Boil for 10 minutes. Drain. Fry the garlic until golden.";
  assert.equal(findDonenessCue(far, findStepTimes(far)[0]), null, "two sentences away");
  const before = "Cook until golden, then simmer for 10 minutes.";
  assert.equal(findDonenessCue(before, findStepTimes(before)[0]), null, "the cue belongs to an earlier action");
});

test("checks: when the check comes", () => {
  assert.deepEqual([checkBefore(300), checkBefore(420), checkBefore(120), checkBefore(60), checkBefore(45)], [60, 60, 30, 30, null]);
});
