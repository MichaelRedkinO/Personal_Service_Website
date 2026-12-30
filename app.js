import { EMAIL, FORM_KEY, SERVICES } from "./config.js";
import { firebaseConfig } from "./firebase-config.js";
import { renderCalendar, describe, todayKey } from "./calendar.js";

const $ = id => document.getElementById(id);
const euro = n => "€" + n.toLocaleString("en-IE");
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/* 1. The picture. rain.js draws it in a worker, after the page has loaded. Without it the still picture stays. */
function night() {
  const canvas = $("rain");
  if (!canvas.transferControlToOffscreen || !window.Worker) return;
  const page = () => ({ width: canvas.clientWidth, height: canvas.clientHeight, dpr: devicePixelRatio || 1 });
  // Nothing moves for people who asked their system for less motion. The still picture is enough.
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rain = new Worker("rain.js"), off = canvas.transferControlToOffscreen();
  let play = true;
  rain.onmessage = ({ data }) => {
    if (data === "ready") { canvas.classList.add("on"); $("pause").hidden = false; }
    if (data === "off") canvas.classList.remove("on");
    if (data !== "ready") $("pause").hidden = true;
  };
  rain.postMessage({ canvas: off, page: page(), play }, [off]);

  new ResizeObserver(() => rain.postMessage({ page: page() })).observe(canvas);
  new IntersectionObserver(([e]) => rain.postMessage({ visible: e.isIntersecting })).observe(canvas);
  $("hero").addEventListener("pointermove", e => {
    if (e.pointerType !== "touch") rain.postMessage({ point: [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1] });
  });
  $("pause").addEventListener("click", () => {
    play = !play;
    rain.postMessage({ play });
    $("pause").setAttribute("aria-pressed", !play);
    $("pause").textContent = play ? "Stop the rain" : "Let it rain";
  });
}
addEventListener("load", () => (window.requestIdleCallback || setTimeout)(night));
new IntersectionObserver(([e]) => $("header").classList.toggle("solid", !e.isIntersecting), { rootMargin: "-80px 0px 0px 0px" }).observe($("say"));

/* 2. Prices */
$("services").append(...SERVICES.map(s => make("label", { className: "service" },
  make("input", { type: "checkbox", value: s.id }),
  make("b", { textContent: s.name }),
  make("span", { className: "desc", textContent: s.desc }),
  make("span", { className: "time", textContent: s.time }),
  make("span", { className: "price", textContent: s.price ? "from " + euro(s.price) : "ask me" }))));
const picked = () => SERVICES.filter(s => $("services").querySelector(`[value="${s.id}"]`).checked);

function totalText() {
  const list = picked(), sum = list.reduce((a, s) => a + s.price, 0);
  if (!list.length) return "Nothing ticked yet";
  if (!sum) return "I’ll price it for you";
  return "From " + euro(sum) + (list.some(s => !s.price) ? ", plus the extra" : "");
}
$("services").addEventListener("change", () => {
  $("total").textContent = totalText();
  $("summary").hidden = !picked().length;
  $("summary-list").replaceChildren(...(picked().length ? [make("li", { textContent: picked().map(s => s.name).join(", ") + ` (${totalText()})` })] : []));
});

/* 3. Availability. One small request, no Google code on the page. */
let days = {};
function drawDays() {
  renderCalendar($("months"), days);
  $("cal-words").textContent = describe(days);
  $("status").textContent = { busy: "Taking small jobs only right now", full: "Booked today, taking later dates", away: "Away today, replies may be slower" }[days[todayKey()]] || "Open for new projects";
}
async function loadDays() {
  try {
    const res = await fetch(firebaseConfig.databaseURL + "/availability.json", { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(res.status);
    days = (await res.json()) || {};
    drawDays();
  } catch {
    $("cal-words").textContent = "The live calendar didn’t load. Ask me about dates in your message and I’ll tell you.";
    $("months").hidden = $("legend").hidden = true;
  }
}
drawDays();
loadDays();

/* 4. Enquiry */
$("mail").textContent = EMAIL;
$("mail").href = "mailto:" + EMAIL;
if (FORM_KEY) {
  $("send").textContent = "Send enquiry";
  $("send-note").textContent = "I’ll reply to the email address you give here.";
}

$("form").addEventListener("submit", async e => {
  e.preventDefault();
  if ($("f-site").value) return;                       // a hidden box only bots fill in
  const name = $("f-name").value.trim(), email = $("f-email").value.trim();
  const extra = [...$("summary-list").children].map(li => "Interested in: " + li.textContent);
  const body = [$("f-msg").value.trim(), "", "Name: " + name, "Email: " + email, ...extra].join("\n");
  const subject = "New project: " + name;

  if (!FORM_KEY) {
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent("Hi,\n\n" + body)}`;
    $("toast").textContent = "Your email app should be open now. If nothing happened, copy my address and write to me there.";
    return;
  }
  $("send").disabled = true;
  $("toast").textContent = "Sending…";
  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ access_key: FORM_KEY, subject, name, email, message: body })
    });
    if (!res.ok) throw new Error(res.status);
    $("form").reset();
    $("toast").textContent = "Enquiry sent. I’ll reply within one working day.";
  } catch {
    $("toast").textContent = "That didn’t send. Copy my address and write to me directly, your text is still here.";
  } finally {
    $("send").disabled = false;
  }
});

$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(EMAIL); $("toast").textContent = "Email address copied."; }
  catch { $("toast").textContent = "Couldn’t copy it. My address is " + EMAIL; }
});

$("year").textContent = new Date().getFullYear();
