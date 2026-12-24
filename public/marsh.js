// The animals in the marsh. Tap one and the shop shows the mugs with that animal.
// An animal only turns up when at least one mug has its name in the title, description or category.
{
const scene = document.getElementById("marsh"), row = document.getElementById("critters"), grass = document.getElementById("rustle");
const still = matchMedia("(prefers-reduced-motion:reduce)").matches, CLAY = "#f7f7f4", INK = "#15120f";
const WORDS = { owl: /\bowl(s|et|ets)?\b/i, moose: /\bmoose\b/i, bear: /\bbears?\b/i, cat: /\b(cats?|kittens?|kitt(y|ies))\b/i };
const NAMES = { owl: "Owls", moose: "Moose", bear: "Bears", cat: "Cats" };
let seen = false, out = [];

function draw(a) {
  const eye = ([x, y, r, p]) => `<g class="lid"><circle cx="${x}" cy="${y}" r="${r}" fill="${CLAY}"/><g class="look"><circle cx="${x}" cy="${y}" r="${p}" fill="${r > 11 ? "#2a4bd0" : INK}"/>${r > 11 ? `<circle cx="${x}" cy="${y}" r="${p * .62}" fill="${INK}"/>` : ""}<circle cx="${x + p * .35}" cy="${y - p * .4}" r="${p * .27}" fill="${CLAY}"/></g></g>`;
  return `<svg viewBox="0 0 240 262" aria-hidden="true"><path d="${a.body}" fill="${INK}" stroke="${CLAY}" stroke-width="2.4" stroke-linejoin="round"/><path d="${a.fur}" fill="${CLAY}"/>${a.extra}${a.eyes.map(eye).join("")}</svg>`;
}

addEventListener("mugs-ready", ({ detail }) => {
  const found = Object.keys(WORDS).filter((k) => MARSH[k] && detail.some((m) => WORDS[k].test(`${m.name} ${m.description} ${m.category}`)));
  scene.hidden = !found.length;
  out = ["moose", "owl", "cat", "bear"].filter((k) => found.includes(k)).map((k) => {
    const b = document.createElement("button");
    b.className = `critter ${k}`; b.innerHTML = `${draw(MARSH[k])}<span>${NAMES[k]}</span>`;
    b.setAttribute("aria-label", `Show mugs with ${NAMES[k].toLowerCase()}`);
    b.onclick = () => {
      for (const o of out) o.setAttribute("aria-pressed", o === b);
      b.classList.add("hop"); setTimeout(() => b.classList.remove("hop"), 500); rustle(9);
      dispatchEvent(new CustomEvent("pick-animal", { detail: { test: (m) => WORDS[k].test(`${m.name} ${m.description} ${m.category}`), name: NAMES[k] } }));
    };
    b.onpointerenter = () => rustle(4);
    return b;
  });
  row.replaceChildren(...out);
  if (still || seen) rise();
});
addEventListener("pick-clear", () => { for (const o of out) o.removeAttribute("aria-pressed"); });

const rise = () => out.forEach((b, i) => setTimeout(() => { b.classList.add("up"); rustle(5); }, still ? 0 : 250 + i * 420));
// Now and then one ducks down and comes back.
setInterval(() => { if (!seen || still || document.hidden) return; const b = out[Math.floor(Math.random() * out.length)]; if (!b || b.matches(":hover,:focus-visible")) return; b.classList.remove("up"); rustle(4); setTimeout(() => { b.classList.add("up"); rustle(5); }, 1300); }, 5200);

let sway = 0, speed = 0, raf = 0;
function rustle(push) { if (still) return; speed += push * (Math.random() < .5 ? -1 : 1); if (!raf) raf = requestAnimationFrame(tick); }
function tick() { speed = (speed - sway * .09) * .9; sway += speed * .16; grass.style.transform = `skewX(${sway.toFixed(2)}deg)`; raf = Math.abs(speed) + Math.abs(sway) > .03 ? requestAnimationFrame(tick) : 0; }
let y = scrollY;
addEventListener("scroll", () => { const d = scrollY - y; y = scrollY; if (seen) rustle(Math.min(3, Math.abs(d) * .05)); }, { passive: true });
const watch = new IntersectionObserver(([e]) => { const first = e.isIntersecting && !seen; seen = e.isIntersecting; if (first) rise(); }, { threshold: .35 }); watch.observe(scene);
addEventListener("pointermove", (e) => {
  if (!seen) return;
  for (const b of out) { const r = b.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height * .4, d = Math.hypot(dx, dy) || 1;
    b.querySelectorAll(".look").forEach((g, i) => { const s = MARSH[b.classList[1]].eyes[i], k = Math.min((s[2] - s[3]) * .75, d / 20); g.setAttribute("transform", `translate(${dx / d * k} ${dy / d * k})`); }); }
}, { passive: true });
}
