import { parse, match, archived, words } from "./tracking.mjs";
const $ = (id) => document.getElementById(id),
  S = window.SpeechRecognition || window.webkitSpeechRecognition;
const key = "teleprompter2.",
  defaults = {
    size: 45,
    margin: 150,
    brightness: 35,
    line: 45,
    flipX: false,
    flipY: false,
    hud: true,
    popup: true,
    engine: "default",
    vocab: "",
  };
function warn(s = "") {
  $("notice").textContent = s;
  $("notice").hidden = !s;
}
function read(k, f) {
  try {
    return JSON.parse(localStorage.getItem(key + k)) ?? f;
  } catch {
    return f;
  }
}
function write(k, v) {
  try {
    localStorage.setItem(key + k, JSON.stringify(v));
    return true;
  } catch {
    warn("Storage unavailable or full. Keep a separate copy of your script.");
    $("save").textContent = "Unsaved";
    return false;
  }
}
const prefs = { ...defaults, ...read("prefs", {}) };
function library() {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(key + "doc."))
      .map((k) => read(k.slice(key.length), null))
      .filter(Boolean)
      .sort((a, b) => b.updated - a.updated);
  } catch {
    return [];
  }
}
function fresh() {
  return {
    id: crypto.randomUUID(),
    text: "",
    title: "",
    pos: 0,
    mode: "voice",
    updated: Date.now(),
  };
}
let doc = read("doc." + read("last", ""), null);
if (!doc || archived(doc)) doc = fresh();
let script,
  cursor = 0,
  bookmark = null,
  live = false,
  paused = false,
  display = null,
  stage = null,
  until,
  saveTimer,
  first = null,
  pace = 145,
  paceAt = null,
  paceWords = 0,
  paceTime = 0,
  phase = "Ready",
  lastChapter;
const outline = () => doc.mode === "outline";
function save() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!doc.text.trim() && !doc.title.trim()) return;
  doc.pos = cursor;
  doc.updated = Date.now();
  if (write("doc." + doc.id, doc) && write("last", doc.id))
    $("save").textContent = "Saved in this browser";
}
function queue() {
  clearTimeout(saveTimer);
  $("save").textContent = "Saving…";
  saveTimer = setTimeout(save, 450);
}
function button(title, fn) {
  let el = document.createElement("button");
  el.textContent = title;
  el.onclick = fn;
  return el;
}
function load(entry) {
  clearTimeout(saveTimer);
  saveTimer = null;
  doc = entry;
  bookmark = null;
  first = null;
  pace = 145;
  $("title").value = doc.title;
  $("script").value = doc.text;
  $("mode").value = doc.mode;
  $("shelf").close();
  $("keys").close();
  compile(doc.pos);
  $("script").focus();
}
function renderShelf(old) {
  $("recent").classList.toggle("active", !old);
  $("archive").classList.toggle("active", old);
  const list = $("entries");
  list.replaceChildren();
  for (const d of library().filter((x) => archived(x) === old)) {
    const el = button(d.title || d.text.trim().slice(0, 55), () => {
      load(d);
      save();
    });
    const meta = document.createElement("small");
    meta.textContent =
      new Date(d.updated).toLocaleDateString() + " · " + d.mode;
    el.append(meta);
    list.append(el);
  }
  if (!list.childElementCount)
    list.textContent = old ? "No archived scripts." : "No recent scripts.";
}
$("library").onclick = () => {
  if (saveTimer) save();
  renderShelf(false);
  $("shelf").showModal();
};
$("recent").onclick = () => renderShelf(false);
$("archive").onclick = () => renderShelf(true);
$("new").onclick = () => {
  save();
  load(fresh());
  write("last", "");
};
function replace(text) {
  if (!text.trim()) return;
  save();
  load({ ...fresh(), text, mode: doc.mode });
  save();
}
$("paste").onclick = async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (!live) replace(t);
  } catch {
    warn("Paste directly in the script editor with ⌘ V.");
    $("script").focus();
  }
};
$("script").onpaste = (e) => {
  const el = e.target;
  if (
    el.value &&
    el.selectionStart === 0 &&
    el.selectionEnd === el.value.length &&
    e.clipboardData.getData("text/plain")
  ) {
    e.preventDefault();
    replace(e.clipboardData.getData("text/plain"));
  }
};
$("script").oninput = (e) => {
  doc.text = e.target.value;
  first = null;
  bookmark = null;
  compile(0);
  queue();
};
$("title").oninput = (e) => {
  doc.title = e.target.value;
  queue();
};
$("mode").onchange = (e) => {
  doc.mode = e.target.value;
  bookmark = null;
  first = null;
  compile(0);
  queue();
};
$("help").onclick = () => $("keys").showModal();
$("demo").onclick = () => {
  save();
  load({
    ...fresh(),
    title: "Practice take",
    text: "[SECTION: The river]\nWhy would people travel all the way to the Jordan River for forgiveness?\n\n[Pause. Tell a story here.]\n\n[SECTION: The temple]\nThere was already a temple in Jerusalem. So what was John doing out in the wilderness?\n\n[SECTION: A new beginning]\nTo answer that question, we need to go back to Isaiah.",
  });
  save();
};
function compile(pos) {
  script = parse(doc.text, outline());
  cursor = Math.min(pos, script.count);
  lastChapter = undefined;
  $("count").textContent =
    script.count.toLocaleString() + (outline() ? " items" : " words");
  $("play").disabled = !script.count;
  $("list").replaceChildren();
  $("num").textContent = script.chapters.length || "";
  for (const c of script.chapters)
    $("list").append(button(c.title, () => jump(c.pos)));
  if (!script.chapters.length)
    $("list").innerHTML =
      "<p>Add <code>[SECTION: Title]</code> for a chapter or <code>[pause]</code> for a silent cue. Bracketed text is skipped.</p>";
  metrics();
}
function time(sec) {
  return (
    Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0")
  );
}
function metrics() {
  const percent = script.count ? Math.floor((cursor * 100) / script.count) : 0;
  const elapsed = time(first === null ? 0 : (performance.now() - first) / 1000);
  const eta =
    outline() || !script.count
      ? "—"
      : time(Math.ceil(((script.count - cursor) * 60) / pace));
  $("elapsed").textContent = elapsed;
  $("percent").textContent = percent + "%";
  $("eta").textContent = eta;
  document.querySelector("progress").value = percent;
  const chapter = script.chapters.findLastIndex(
    (c) => c.pos <= Math.min(cursor, script.count - 1),
  );
  if (chapter !== lastChapter) {
    Array.from($("list").children).forEach((x, i) =>
      x.classList.toggle("active", i === chapter),
    );
    lastChapter = chapter;
  }
  if (!stage) return;
  stage.querySelector(".hud span").textContent =
    script.chapters[chapter]?.title || "";
  stage.querySelector(".hud b").textContent = percent + "%";
  stage.querySelector(".hud time").textContent = elapsed;
  stage.querySelector(".rail div").style.height = percent + "%";
}
function status(name, detail = "") {
  phase = name;
  $("state").textContent = name;
  $("guide").textContent =
    detail ||
    (live
      ? outline()
        ? "Space advances • Left goes back"
        : paused
          ? "Space resumes listening. Elapsed time keeps running."
          : "Space pauses voice • Click a word to reposition • F fills the display"
      : "Play opens a compact window. Drag it to your display and press F for full screen.");
  if (stage) {
    const badge = stage.querySelector(".badge");
    badge.textContent = name === "Following" ? "●" : name;
    badge.classList.toggle(
      "warn",
      /Paused|error|Holding|Reconnect|Retry|blocked/i.test(name),
    );
  }
}
for (const [id, title, min, max] of [
  ["size", "Font size", 18, 120],
  ["margin", "Side margin", 0, 350],
  ["brightness", "Brightness", 15, 100],
  ["line", "Reading line", 10, 85],
]) {
  const label = document.createElement("label");
  label.innerHTML =
    title +
    '<input type="range" id="' +
    id +
    '" min="' +
    min +
    '" max="' +
    max +
    '"><output></output>';
  $("sliders").append(label);
}
for (const id of Object.keys(defaults)) {
  const el = $(id),
    prop = el.type === "checkbox" ? "checked" : "value";
  el[prop] = prefs[id];
  function output() {
    if (el.type === "range")
      el.nextElementSibling.textContent =
        el.value + (["size", "margin"].includes(id) ? "px" : "%");
  }
  output();
  el.oninput = () => {
    prefs[id] = el.type === "range" ? +el.value : el[prop];
    output();
    write("prefs", prefs);
    layout();
  };
}
const options = { langs: ["en-US"], processLocally: true };
let local = false;
async function checkLocal() {
  try {
    const s = await S.available(options);
    local = s === "available";
    $("support").textContent =
      "On-device English: " +
      s +
      ". Falls back to Chrome default if unavailable.";
    $("install").hidden = s !== "downloadable";
  } catch {
    $("support").textContent = "Local voice unavailable. Using Chrome default.";
  }
}
$("install").onclick = async () => {
  try {
    $("support").textContent = "Installing…";
    await S.install(options);
    await checkLocal();
  } catch {
    $("support").textContent =
      "Installation failed. Chrome default is still available.";
  }
};
$("settings").onclick = () => {
  $("prefs").showModal();
  checkLocal();
};
checkLocal();
let views = [],
  seen = 0;
function render(el) {
  const groups = [],
    frag = document.createDocumentFragment();
  for (const part of script.parts) {
    const span = document.createElement("span");
    span.textContent = part.text;
    if (part.pos != null) {
      span.dataset.pos = part.pos;
      (groups[part.pos] ??= []).push(span);
    }
    if (part.b) span.style.fontWeight = "700";
    if (part.i) span.style.fontStyle = "italic";
    if (part.cue) span.className = "cue";
    frag.append(span);
  }
  el.replaceChildren(frag);
  el.onclick = (e) => {
    if (e.target.dataset.pos !== undefined) jump(+e.target.dataset.pos);
  };
  views.push({ el, groups });
}
function paint(force = false) {
  for (const { el, groups } of views) {
    for (
      let j = Math.max(0, Math.min(seen, cursor));
      j <= Math.max(seen, cursor) && j < groups.length;
      j++
    )
      for (const node of groups[j])
        node.className = j < cursor ? "read" : j === cursor ? "here" : "";
    const active = groups[Math.min(cursor, script.count - 1)]?.[0];
    if (active) {
      const top =
        active.offsetTop -
        (el === $("monitor") ? el.offsetTop : 0) -
        (el.clientHeight * prefs.line) / 100;
      if (force || Math.abs(el.scrollTop - top) > 2) el.scrollTop = top;
    }
  }
  seen = cursor;
  metrics();
}
function layout() {
  if (!stage) return;
  const el = stage.querySelector(".scroll");
  stage.style.transform =
    "scale(" + (prefs.flipX ? -1 : 1) + "," + (prefs.flipY ? -1 : 1) + ")";
  el.style.fontSize = prefs.size + "px";
  el.style.padding = prefs.line + "vh min(" + prefs.margin + "px, 22vw) 100vh";
  el.style.color = "hsl(0 0% " + prefs.brightness + "%)";
  stage.querySelector(".rail").hidden = stage.querySelector(".hud").hidden =
    !prefs.hud;
  paint(true);
}
function fullscreen() {
  if (!stage) return;
  const d = stage.ownerDocument;
  const result = d.fullscreenElement
    ? d.exitFullscreen()
    : stage.requestFullscreen();
  result.catch(() => warn("Use the full screen button in the display window."));
}
function play() {
  if (live || !script.count) return;
  warn();
  display = prefs.popup
    ? window.open("", "_blank", "popup=yes,width=700,height=400,resizable=yes")
    : null;
  if (!display) {
    display = window;
    if (prefs.popup)
      warn("Pop-up blocked. Allow pop-ups to use a separate display.");
  }
  const d = display.document;
  if (display !== window) {
    d.title = "Prompter • F for full screen";
    const css = d.createElement("link");
    css.rel = "stylesheet";
    css.href = document.querySelector("link[rel=stylesheet]").href;
    css.onload = layout;
    d.head.append(css);
    display.addEventListener("keydown", keys);
  }
  stage = d.createElement("div");
  stage.className = "stage";
  stage.innerHTML =
    '<div class="scroll"></div><div class="badge"></div><div class="hud"><span></span><b></b><time></time></div><div class="rail"><div></div></div><div class="controls"></div>';
  d.body.append(stage);
  const controls = stage.querySelector(".controls");
  controls.append(button("Full screen", fullscreen), button("Stop", stop));
  stage.onmousemove = () => {
    controls.classList.add("show");
    clearTimeout(until);
    until = setTimeout(() => controls.classList.remove("show"), 2100);
  };
  stage.onmousemove();
  display.addEventListener("resize", layout);
  live = true;
  paused = false;
  first = null;
  paceAt = null;
  paceWords = paceTime = 0;
  pace = 145;
  if (cursor >= script.count) cursor = 0;
  toggle();
  seen = 0;
  render($("monitor"));
  render(stage.querySelector(".scroll"));
  layout();
  save();
  if (outline()) status("Outline");
  else begin();
}
function toggle() {
  for (const id of ["new", "paste", "mode", "play", "script", "library"])
    $(id).hidden = live;
  for (const id of ["stop", "monitor"]) $(id).hidden = !live;
  for (const id of ["engine", "popup", "vocab", "demo", "title"])
    $(id).disabled = live;
  $("pause").hidden = !live || outline();
  $("pause").textContent = "Pause";
  $("label").textContent = live ? "Live script" : "Script";
  $("tip").textContent = live ? "Click a word to jump" : "⌘ Enter to play";
}
function stop() {
  if (!live) return;
  live = false;
  cancel();
  save();
  if (display && !display.closed) {
    display.removeEventListener("resize", layout);
    if (display !== window) display.close();
  }
  stage?.remove();
  stage = display = null;
  views = [];
  $("monitor").replaceChildren();
  toggle();
  status("Ready");
  metrics();
}
setInterval(() => {
  if (live) {
    if (display.closed) stop();
    else metrics();
  }
}, 300);
window.addEventListener("pagehide", () => {
  if (live) stop();
  else if (saveTimer) save();
});
let rec = null,
  retry,
  failures = 0,
  withoutHints = false,
  browserFallback = false;
function cancel() {
  clearTimeout(retry);
  const old = rec;
  rec = null;
  try {
    old?.abort();
  } catch {}
  paceAt = null;
}
function halt(detail) {
  cancel();
  paused = true;
  $("pause").textContent = "Retry";
  status("Mic error", detail + " • Use arrows or retry.");
  warn(detail);
}
function begin() {
  cancel();
  failures = 0;
  withoutHints = false;
  browserFallback = false;
  listen();
}
function listen() {
  if (!live || paused || outline()) return;
  if (!S) {
    halt("Voice recognition unavailable. Open in Chrome.");
    return;
  }
  const r = (rec = new S());
  r.lang = "en-US";
  r.interimResults = true;
  r.continuous = true;
  const device =
    local &&
    prefs.engine === "local" &&
    !browserFallback &&
    "processLocally" in r;
  if (device) r.processLocally = true;
  if (!withoutHints && "phrases" in r && window.SpeechRecognitionPhrase) {
    try {
      const terms = [
        ...prefs.vocab.split(","),
        "Melchizedek",
        "Yeshua",
        "Haftarah",
        "Septuagint",
        "Yahweh",
        "Nebuchadnezzar",
        "aphesis",
        "Isaiah",
        "Pharisees",
        "Eschatology",
        ...script.display.filter((x) => /^[A-Z][a-z]{4,}$/.test(x)),
      ];
      r.phrases = [...new Set(terms.map((x) => x.trim()).filter(Boolean))]
        .slice(0, 80)
        .map((t) => new window.SpeechRecognitionPhrase(t, 3));
    } catch {
      withoutHints = true;
    }
  }
  status("Starting");
  r.onstart = () => {
    if (r === rec)
      status(
        "Listening",
        (device ? "On-device" : "Chrome default") +
          " • Timer starts on the first match.",
      );
  };
  let previous = "",
    segment = -1,
    carry = [];
  r.onresult = (e) => {
    if (r !== rec || !live || paused) return;
    failures = 0;
    let moved = false,
      heard = false;
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i],
        text = result[0].transcript.trim();
      if (!text) continue;
      if (i !== segment) {
        segment = i;
        previous = "";
      }
      if (text !== previous) {
        heard = true;
        previous = text;
        const incoming = words(text).slice(-14);
        const next = match(script, carry.concat(incoming).join(" "), cursor);
        if (next !== null) {
          const now = performance.now();
          first ??= now;
          if (paceAt !== null && now - paceAt < 2800 && next - cursor <= 5) {
            paceWords += next - cursor;
            paceTime += now - paceAt;
            if (paceTime > 8000)
              pace = Math.max(
                85,
                Math.min(230, (60000 * paceWords) / paceTime),
              );
          }
          paceAt = now;
          cursor = next;
          moved = true;
        }
      }
      if (result.isFinal) carry = carry.concat(words(text)).slice(-8);
    }
    if (moved) {
      paint();
      queue();
      status(cursor === script.count ? "Complete" : "Following");
    } else if (heard && cursor < script.count)
      status(
        "Holding",
        "Listening for your return. Click a word or use arrows to reposition.",
      );
  };
  function recover(error) {
    if (rec !== r) return;
    rec = null;
    try {
      r.abort();
    } catch {}
    if (error === "phrases-not-supported" && !withoutHints) withoutHints = true;
    else if (
      device &&
      ["language-not-supported", "service-not-allowed", "network"].includes(
        error,
      )
    )
      browserFallback = true;
    else if (error === "no-speech" || error === "ended") {
      failures = 0;
    } else if (
      [
        "not-allowed",
        "service-not-allowed",
        "audio-capture",
        "language-not-supported",
      ].includes(error) ||
      ++failures > 8
    ) {
      halt(
        error === "not-allowed"
          ? "Allow microphone access in Chrome, then retry."
          : "Recognition stopped (" + error + ")",
      );
      return;
    }
    status("Reconnecting");
    retry = setTimeout(
      listen,
      error === "network" ? Math.min(4000, 400 * failures) : 160,
    );
  }
  r.onerror = (e) => recover(e.error);
  r.onend = () => recover("ended");
  try {
    r.start();
  } catch (e) {
    recover(e.name);
  }
}
function pause() {
  if (!live || outline()) return;
  paused = !paused;
  $("pause").textContent = paused ? "Resume" : "Pause";
  if (paused) {
    cancel();
    status("Paused");
  } else {
    warn();
    begin();
  }
}
function jump(pos) {
  if (!script.count) return;
  cursor = Math.min(Math.max(0, pos), script.count - 1);
  paint(true);
  queue();
  if (live && !paused && !outline()) begin();
}
function move(points, dir) {
  const target =
    dir > 0
      ? points.find((x) => x > cursor)
      : points.findLast((x) => x < cursor);
  if (target !== undefined) jump(target);
  else if (dir > 0 && outline() && live) {
    cursor = script.count;
    paint();
    status("Complete");
  }
}
function keys(e) {
  if (document.querySelector("dialog[open]")) return;
  if (!live) {
    if (e.key === " " && e.target === document.body) {
      e.preventDefault();
      play();
      return;
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      play();
    }
    if (e.key === "Tab" && outline() && e.target === $("script")) {
      e.preventDefault();
      const s = e.target,
        at = s.selectionStart,
        start = s.value.lastIndexOf("\n", at - 1) + 1;
      if (!e.shiftKey) s.setRangeText("\t", start, start, "preserve");
      else if (s.value[start] === "\t")
        s.setRangeText("", start, start + 1, "preserve");
      s.dispatchEvent(new Event("input"));
    }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (
    ![
      " ",
      "escape",
      "arrowleft",
      "arrowright",
      "arrowup",
      "arrowdown",
      "r",
      "b",
      "f",
    ].includes(key)
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  if (key === "escape") {
    if (!display.document.fullscreenElement) stop();
    return;
  }
  if (key === "f") {
    fullscreen();
    return;
  }
  if (key === " " && !outline()) {
    pause();
    return;
  }
  if (key === "b") {
    if (e.shiftKey) {
      if (bookmark !== null) jump(bookmark);
    } else {
      bookmark = cursor;
      $("guide").textContent = "Bookmark saved. Shift B returns here.";
    }
    return;
  }
  const points =
    e.shiftKey || ["arrowup", "arrowdown"].includes(key) || outline()
      ? script.paragraphs
      : script.sentences;
  if (key === "r") jump(points.findLast((x) => x <= cursor) ?? 0);
  else {
    if (outline() && first === null) first = performance.now();
    move(points, ["arrowup", "arrowleft"].includes(key) ? -1 : 1);
  }
}
window.addEventListener("keydown", keys);
$("play").onclick = play;
$("stop").onclick = stop;
$("pause").onclick = pause;
$("reset").onclick = () => {
  first = null;
  pace = 145;
  paceTime = paceWords = 0;
  jump(0);
};
$("prev").onclick = () => move(script.sentences, -1);
$("next").onclick = () => move(script.sentences, 1);
load(doc);
