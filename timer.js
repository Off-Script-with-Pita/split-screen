// @ts-check
const minutesInput = /** @type {HTMLInputElement} */ (document.getElementById("minutes"));
const secondsInput = /** @type {HTMLInputElement} */ (document.getElementById("seconds"));
const startButton = /** @type {HTMLButtonElement} */ (document.getElementById("startButton"));
const stopButton = /** @type {HTMLButtonElement} */ (document.getElementById("stopButton"));
const resetButton = /** @type {HTMLButtonElement} */ (document.getElementById("resetButton"));

/** Duration the timer starts at, and what Reset goes back to. Updated each time you Start fresh. */
let setMs = 0 * 60 * 1000;
/** Timestamp (ms) when the countdown hits zero. Only meaningful while running. */
let endTime = 0;
/** Time left when Stop was pressed, so Start can resume. null = not paused. */
/** @type {number | null} */
let pausedRemaining = null;
/** @type {number | null} */
let intervalId = null;

/** Split a duration into display parts. @param {number} ms */
function timeParts(ms) {
  // Round up so a 60s timer shows 1:00 at the start and 0:00 only at the end.
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  return { m: String(Math.floor(totalSec / 60)), s: String(totalSec % 60).padStart(2, "0") };
}

/** Show a duration in the minutes/seconds fields. @param {number} ms */
function showTime(ms) {
  const { m, s } = timeParts(ms);
  minutesInput.value = m;
  secondsInput.value = s;
}

// ---- Tab title ----
const baseTitle = document.title;

/** Put text in front of the page title, or restore it when called with nothing. @param {string} [prefix] */
function setTitle(prefix) {
  document.title = prefix ? `${prefix} – ${baseTitle}` : baseTitle;
}

/** Read the duration typed into the fields. Seconds over 59 roll over (90s = 1:30). */
function fieldsMs() {
  const m = parseInt(minutesInput.value, 10) || 0;
  const s = parseInt(secondsInput.value, 10) || 0;
  return (m * 60 + s) * 1000;
}

const ring = /** @type {SVGCircleElement | null} */ (document.querySelector("#ring"));

/** Fill the progress ring. 1 = full, 0 = empty. @param {number} fraction */
function setRing(fraction) {
  if (!ring) return;
  const f = Math.min(1, Math.max(0, fraction));
  ring.style.strokeDashoffset = String(100 * (1 - f));
  ring.style.opacity = f > 0 ? "1" : "0"; // hide the leftover round-cap dot at 0
}

/** @param {boolean} editable */
function setEditable(editable) {
  minutesInput.readOnly = !editable;
  secondsInput.readOnly = !editable;
}

function tick() {
  const remaining = endTime - Date.now();
  showTime(remaining);
  const { m, s } = timeParts(remaining);
  setTitle(`${m}:${s}`);
  setRing(setMs > 0 ? remaining / setMs : 0);
  if (remaining <= 0) {
    stopInterval();
    pausedRemaining = null;
    setEditable(true);
    setTitle("⏰ Time's up");
    playAlarm(true); // keeps ringing until Stop is pressed
  }
}

function stopInterval() {
  if (intervalId !== null) clearInterval(intervalId);
  intervalId = null;
}

// ---- Alarm sound ----
const soundSelect = /** @type {HTMLSelectElement} */ (document.getElementById("soundSelect"));
const previewButton = /** @type {HTMLButtonElement} */ (document.getElementById("previewButton"));
const SOUND_KEY = "alarmSound";

/** The selected sound, preloaded so it plays instantly. */
const alarmAudio = new Audio();
alarmAudio.addEventListener("ended", () => setPreviewIcon(false));

/** Swap the preview button's Phosphor icon between play and stop. @param {boolean} playing */
function setPreviewIcon(playing) {
  const icon = /** @type {HTMLElement} */ (previewButton.querySelector("i"));
  icon.className = `ph-fill ${playing ? "ph-stop" : "ph-play"} text-slate-600`;
  previewButton.setAttribute("aria-label", playing ? "Stop sample" : "Play sample");
}

function loadSelectedSound() {
  stopAlarm();
  alarmAudio.src = soundSelect.value;
  localStorage.setItem(SOUND_KEY, soundSelect.value);
}

/** @param {boolean} [loop]  true when the timer finishes: ring until Stop/Reset/Start. Previews play once. */
function playAlarm(loop = false) {
  stopAlarm();
  alarmAudio.loop = loop;
  setPreviewIcon(true);
  alarmAudio.play().catch((err) => {
    console.error("Alarm sound failed to play:", err);
    setPreviewIcon(false);
  });
}

function stopAlarm() {
  alarmAudio.pause();
  alarmAudio.currentTime = 0;
  setPreviewIcon(false);
}

// Restore the last choice (if that option still exists).
const savedSound = localStorage.getItem(SOUND_KEY);
if (savedSound && [...soundSelect.options].some((o) => o.value === savedSound)) {
  soundSelect.value = savedSound;
}
loadSelectedSound();

soundSelect.addEventListener("change", () => {
  loadSelectedSound();
  playAlarm(); // sample on select
});

previewButton.addEventListener("click", () => {
  if (!alarmAudio.paused) stopAlarm();
  else playAlarm();
});

function start() {
  // No audio "unlock" needed: once you've clicked anything on the page, Chrome lets it play sound.
  stopAlarm();

  if (intervalId !== null) return; // already running
  let ms = pausedRemaining;
  if (ms === null) {
    ms = fieldsMs();
    setMs = ms; // a fresh start: remember it for Reset
  }
  if (ms <= 0) return;
  pausedRemaining = null;
  endTime = Date.now() + ms;
  setEditable(false);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  tick();
  intervalId = setInterval(tick, 250);
}

startButton.addEventListener("click", start);

stopButton.addEventListener("click", () => {
  stopAlarm(); // also silences a ringing alarm
  if (intervalId === null) return;
  pausedRemaining = endTime - Date.now();
  stopInterval();
  const { m, s } = timeParts(pausedRemaining);
  setTitle(`⏸ ${m}:${s}`);
  setEditable(true);
});

resetButton.addEventListener("click", () => {
  stopAlarm();
  stopInterval();
  pausedRemaining = null;
  setEditable(true);
  showTime(setMs);
  setRing(1);
  setTitle();
});

for (const field of [minutesInput, secondsInput]) {
  // Select everything when clicked/tabbed into, so typing replaces the value.
  // (Arrow-key moves below place a cursor instead.)
  field.addEventListener("focus", () => field.select());
  field.addEventListener("input", () => {
    field.value = field.value.replace(/\D/g, ""); // digits only
    pausedRemaining = null; // editing a paused timer starts fresh from the new value
    setRing(1);
    setTitle();
  });
  // Tidy up when leaving a field: pad seconds, roll 90s over to 1:30.
  field.addEventListener("blur", () => {
    if (!field.readOnly) showTime(fieldsMs());
  });
  field.addEventListener("keydown", (e) => {
    if (e.key === "Enter") start();

    // ← → jump between minutes and seconds when the cursor is at the edge (or the value is all selected).
    const atStart = field.selectionEnd === 0;
    const atEnd = field.selectionStart === field.value.length;
    const allSelected = field.selectionStart === 0 && field.selectionEnd === field.value.length;
    if (e.key === "ArrowRight" && field === minutesInput && (atEnd || allSelected)) {
      e.preventDefault();
      secondsInput.focus();
      secondsInput.setSelectionRange(0, 0); // cursor at the start, as if it moved across
    } else if (e.key === "ArrowLeft" && field === secondsInput && (atStart || allSelected)) {
      e.preventDefault();
      minutesInput.focus();
      const end = minutesInput.value.length;
      minutesInput.setSelectionRange(end, end); // cursor at the end
    }

    // ↑ ↓ add/subtract a minute or a second. Rolls over right away (0:59 ↑ → 1:00), capped at 0:00–99:59.
    if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !field.readOnly) {
      e.preventDefault();
      const step = (field === minutesInput ? 60 : 1) * (e.key === "ArrowUp" ? 1 : -1);
      const raw = fieldsMs() / 1000 + step;
      // ↓ on minutes at 0:58 leaves it alone instead of wiping the seconds.
      const totalSec = raw < 0 && field === minutesInput ? fieldsMs() / 1000 : Math.min(99 * 60 + 59, Math.max(0, raw));
      showTime(totalSec * 1000);
      pausedRemaining = null; // same as typing: a paused timer starts fresh from the new value
      setRing(1);
      setTitle();
      field.setSelectionRange(field.value.length, field.value.length); // cursor at the end, no highlight
    }
  });
}

showTime(setMs);

// ---- Drag bar between slides and timer ----
const split = /** @type {HTMLDivElement} */ (document.getElementById("split"));
const divider = /** @type {HTMLDivElement} */ (document.getElementById("divider"));
const slides = /** @type {HTMLIFrameElement} */ (document.getElementById("slides"));

const DEFAULT_PCT = 75;
const MIN_PCT = 30; // slides never narrower than this
const MAX_PCT = 90; // timer never narrower than 100 - this
const STORAGE_KEY = "splitPct";

/** @param {number} pct  Share of the width (excluding the bar) given to the slides. */
function setSplit(pct) {
  const clamped = Math.min(MAX_PCT, Math.max(MIN_PCT, pct));
  // CSS variables (not grid-template-columns directly), so the phone layout can ignore them.
  split.style.setProperty("--slides", `${clamped}fr`);
  split.style.setProperty("--timer", `${100 - clamped}fr`);
  divider.setAttribute("aria-valuenow", String(Math.round(clamped)));
  localStorage.setItem(STORAGE_KEY, String(clamped));
  return clamped;
}

let currentPct = setSplit(Number(localStorage.getItem(STORAGE_KEY)) || DEFAULT_PCT);

/** @param {number} clientX */
function pctFromPointer(clientX) {
  const rect = split.getBoundingClientRect();
  const style = getComputedStyle(split);
  const left = rect.left + parseFloat(style.paddingLeft);
  const width =
    rect.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - divider.offsetWidth;
  return ((clientX - left - divider.offsetWidth / 2) / width) * 100;
}

divider.addEventListener("pointerdown", (e) => {
  divider.setPointerCapture(e.pointerId);
  // The iframe would otherwise swallow pointer events when the cursor passes over it.
  slides.style.pointerEvents = "none";
  document.body.style.cursor = "col-resize";
});

divider.addEventListener("pointermove", (e) => {
  if (!divider.hasPointerCapture(e.pointerId)) return;
  currentPct = setSplit(pctFromPointer(e.clientX));
});

function endDrag() {
  slides.style.pointerEvents = "";
  document.body.style.cursor = "";
}
divider.addEventListener("pointerup", endDrag);
divider.addEventListener("pointercancel", endDrag);

divider.addEventListener("dblclick", () => {
  currentPct = setSplit(DEFAULT_PCT);
});

// Keyboard: focus the bar (Tab) and use the arrow keys.
divider.addEventListener("keydown", (e) => {
  const step = e.shiftKey ? 10 : 2;
  if (e.key === "ArrowLeft") currentPct = setSplit(currentPct - step);
  else if (e.key === "ArrowRight") currentPct = setSplit(currentPct + step);
  else return;
  e.preventDefault();
});

// ---- Toggle visibility of timer and drag bar ----
const timerPanel = /** @type {HTMLDivElement} */ (document.getElementById("timer"));
const toggleTimer = /** @type {HTMLButtonElement} */ (document.getElementById("toggleTimer"));

/** @param {boolean} visible */
function setTimerVisible(visible) {
  timerPanel.style.display = visible ? "" : "none";
  divider.style.display = visible ? "" : "none";
  split.style.gridTemplateColumns = visible ? "" : "1fr";
  toggleTimer.textContent = visible ? "Hide timer" : "Show timer";
}

toggleTimer.addEventListener("click", () => {
  setTimerVisible(timerPanel.style.display === "none");
});
