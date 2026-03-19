/* ─── DOM refs ─── */
const $ = id => document.getElementById(id);
const screens    = { setup: $("setup"), test: $("test"), results: $("results") };
const durBtns    = document.querySelectorAll(".dur-btn");
const wordsTrack = $("wordsTrack");
const timerVal   = $("timerVal");
const input      = $("typingInput");

/* ─── State (reset each run) ─── */
let state = {};

function resetState(dur) {
  return {
    duration   : dur,
    words      : [],       // fetched word list
    curWord    : 0,        // index of active word
    curChar    : 0,        // chars correctly typed in active word
    typed      : "",       // raw buffer for current word
    started    : false,
    finished   : false,
    timer      : null,     // setInterval id
    remaining  : dur,
    totalChars : 0,
    correct    : 0,
    incorrect  : 0,
    startTime  : 0,
  };
}

/* ─── Screen switcher ─── */
function show(name) {
  Object.entries(screens).forEach(([k, el]) => {
    el.classList.toggle("active", k === name);
  });
}

/* ─── Duration selector ─── */
durBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    durBtns.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
  });
});

function getDur() {
  const active = document.querySelector(".dur-btn.active");
  return Number(active?.dataset.dur || 30);
}

/* ─── Fetch words & build DOM ─── */
async function loadTest() {
  const dur   = getDur();
  state       = resetState(dur);
  timerVal.textContent = String(dur).padStart(2, "0");
  timerVal.classList.remove("urgent");
  $("liveWpm").textContent  = "0";
  $("liveAcc").textContent  = "100";

  const res   = await fetch("/api/words?count=80");
  state.words = await res.json();
  renderWords();
  show("test");
  input.focus();
}

/* ─── Render word spans with per-char spans + cursor ─── */
function renderWords() {
  wordsTrack.innerHTML = "";
  state.words.forEach((w, i) => {
    const div = document.createElement("div");
    div.className = "word" + (i === 0 ? " active" : "");
    div.id = "w" + i;

    w.split("").forEach((ch, ci) => {
      const span = document.createElement("span");
      span.className = "ch";
      span.id = `c${i}_${ci}`;
      span.textContent = ch;
      div.appendChild(span);
    });

    // cursor placeholder (only injected into active word)
    if (i === 0) {
      const cur = document.createElement("span");
      cur.className = "cursor";
      cur.id = "cursor";
      div.appendChild(cur);
    }

    wordsTrack.appendChild(div);
  });
}

/* ─── Update active word highlights ─── */
function updateHighlight() {
  const w   = state.words[state.curWord];
  const div = $("w" + state.curWord);
  if (!div) return;

  w.split("").forEach((ch, i) => {
    const span = $(`c${state.curWord}_${i}`);
    span.className = "ch";
    if (i < state.typed.length) {
      span.classList.add(state.typed[i] === ch ? "typed" : "wrong");
    }
  });

  // move cursor after last typed char (or at start)
  let cursor = $("cursor");
  if (!cursor) {
    cursor = document.createElement("span");
    cursor.className = "cursor";
    cursor.id = "cursor";
  }
  const pos = state.typed.length;
  if (pos < w.length) {
    div.insertBefore(cursor, $(`c${state.curWord}_${pos}`));
  } else {
    div.appendChild(cursor);
  }
}

/* ─── Advance to next word ─── */
function advanceWord() {
  const prev = $("w" + state.curWord);
  prev.classList.remove("active");
  prev.classList.add("done-correct");
  // clear ch states on completed word — just leave typed styling
  state.curWord++;
  state.typed   = "";
  state.curChar = 0;

  if (state.curWord >= state.words.length) {
    // ran out of words — fetch more quietly
    fetch("/api/words?count=40").then(r => r.json()).then(more => {
      state.words.push(...more);
      more.forEach((w, i) => {
        const idx = state.words.length - more.length + i;
        const div = document.createElement("div");
        div.className = "word";
        div.id = "w" + idx;
        w.split("").forEach((ch, ci) => {
          const span = document.createElement("span");
          span.className = "ch";
          span.id = `c${idx}_${ci}`;
          span.textContent = ch;
          div.appendChild(span);
        });
        wordsTrack.appendChild(div);
      });
      activateWord();
    });
    return;
  }
  activateWord();
}

function activateWord() {
  const div = $("w" + state.curWord);
  if (div) div.classList.add("active");
  updateHighlight();
  // scroll active word into view
  div?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/* ─── Timer logic ─── */
function startTimer() {
  state.started   = true;
  state.startTime = Date.now();
  state.timer     = setInterval(tick, 1000);
}

function tick() {
  state.remaining--;
  timerVal.textContent = String(state.remaining).padStart(2, "0");
  if (state.remaining <= 5) timerVal.classList.add("urgent");
  updateLiveStats();
  if (state.remaining <= 0) endTest();
}

function stopTimer() {
  if (state.timer) clearInterval(state.timer);
}

/* ─── Live WPM / Accuracy ─── */
function updateLiveStats() {
  const elapsed = (Date.now() - state.startTime) / 1000 / 60; // minutes
  const wpm     = elapsed > 0 ? Math.round((state.correct / 5) / elapsed) : 0;
  const total   = state.totalChars;
  const acc     = total > 0 ? Math.round((state.correct / total) * 100) : 100;
  $("liveWpm").textContent = wpm;
  $("liveAcc").textContent = acc;
}

/* ─── Input handler ─── */
input.addEventListener("input", () => {
  if (state.finished) return;
  if (!state.started) startTimer();

  const val  = input.value;
  const word = state.words[state.curWord];

  // count new chars typed since last snapshot
  const newChars = val.length - state.typed.length;
  if (newChars > 0) {
    // tally each new char
    for (let i = state.typed.length; i < val.length; i++) {
      state.totalChars++;
      if (i < word.length && val[i] === word[i]) {
        state.correct++;
      } else {
        state.incorrect++;
      }
    }
  }

  state.typed = val;
  updateHighlight();
  updateLiveStats();

  // word completed correctly when typed === word (including trailing space)
  if (val === word) {
    // reset input without triggering extra events
    input.value = "";
    advanceWord();
  }
});

// catch backspace in empty input (no "input" event fires)
input.addEventListener("keydown", e => {
  if (state.finished) { e.preventDefault(); return; }
  // block navigation keys
  if (["Tab","ArrowUp","ArrowDown"].includes(e.key)) e.preventDefault();
});

/* ─── End test & show results ─── */
function endTest() {
  state.finished = true;
  stopTimer();
  input.blur();

  const elapsed  = (Date.now() - state.startTime) / 1000 / 60;
  const wpm      = elapsed > 0 ? Math.round((state.correct / 5) / elapsed) : 0;
  const total    = state.totalChars;
  const acc      = total > 0 ? Math.round((state.correct / total) * 100) : 100;

  // fill results UI
  $("resWpm").textContent      = wpm;
  $("resAcc").textContent      = acc + "%";
  $("resTotal").textContent    = total;
  $("resCorrect").textContent  = state.correct;
  $("resIncorrect").textContent= state.incorrect;
  $("resDuration").textContent = state.duration + "s";

  show("results");
  saveResult(wpm, acc, total);
}

/* ─── POST result to backend ─── */
async function saveResult(wpm, acc, total) {
  const status = $("saveStatus");
  status.textContent = "Saving results…";
  status.classList.remove("saved");
  try {
    await fetch("/api/result", {
      method  : "POST",
      headers : { "Content-Type": "application/json" },
      body    : JSON.stringify({
        duration     : state.duration,
        wpm          : wpm,
        accuracy     : acc,
        totalChars   : total,
        correctChars : state.correct,
        incorrectChars: state.incorrect,
      }),
    });
    status.textContent = "✓ Results saved";
    status.classList.add("saved");
  } catch {
    status.textContent = "Save failed — check console";
  }
}

/* ─── Wiring ─── */
$("startBtn").addEventListener("click", loadTest);
$("restartBtn").addEventListener("click", loadTest);

// keep input focused during test
document.addEventListener("click", () => {
  if (screens.test.classList.contains("active") && !state.finished) {
    input.focus();
  }
});