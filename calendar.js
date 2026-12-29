export const STATUS = ["busy", "full", "away"];
export const LABEL = { open: "open", busy: "busy, small work only", full: "fully booked", away: "away" };
const pad = n => String(n).padStart(2, "0");
export const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => keyOf(new Date());

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

// Draws 3 months into `box`. Pass onPick(key) to make days tappable (admin page).
export function renderCalendar(box, map, onPick) {
  box.textContent = "";
  const now = new Date(), today = todayKey();
  for (let m = 0; m < 3; m++) {
    const first = new Date(now.getFullYear(), now.getMonth() + m, 1);
    const title = first.toLocaleString("en-IE", { month: "long", year: "numeric" });
    const month = el("div", "month"), grid = el("div", "grid");
    month.append(el("h3", "", title), grid);
    "MTWTFSS".split("").forEach(c => grid.append(el("div", "dn", c)));
    for (let i = 0; i < (first.getDay() + 6) % 7; i++) grid.append(el("div"));
    const len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= len; d++) {
      const key = keyOf(new Date(first.getFullYear(), first.getMonth(), d));
      const s = STATUS.includes(map[key]) ? map[key] : "";
      const cls = ["day", s, key < today && "past", key === today && "today"].filter(Boolean).join(" ");
      const day = el(onPick ? "button" : "div", cls, String(d));
      if (onPick) {
        day.type = "button";
        day.setAttribute("aria-label", `${d} ${title}, ${LABEL[s || "open"]}`);
        day.addEventListener("click", () => onPick(key));
      }
      grid.append(day);
    }
    box.append(month);
  }
}

// Says the same thing in words, for screen readers and for people in a hurry.
export function describe(map) {
  const today = todayKey(), runs = [];
  const last = new Date(); last.setMonth(last.getMonth() + 3, 0);
  for (let d = new Date(); d <= last; d.setDate(d.getDate() + 1)) {
    const key = keyOf(d), s = STATUS.includes(map[key]) ? map[key] : null;
    const run = runs[runs.length - 1];
    if (run && run.s === s) run.to = new Date(d); else runs.push({ s, from: new Date(d), to: new Date(d) });
  }
  const f = d => d.toLocaleDateString("en-IE", { day: "numeric", month: "long" });
  const taken = runs.filter(r => r.s);
  if (!taken.length) return "I’m free to start any day in the next three months.";
  const words = { busy: "Small work only", full: "Fully booked", away: "Away" };
  return taken.slice(0, 5).map(r => `${words[r.s]}: ${keyOf(r.from) === keyOf(r.to) ? f(r.from) : `${f(r.from)} to ${f(r.to)}`}.`).join(" ") + " All other days are open.";
}
