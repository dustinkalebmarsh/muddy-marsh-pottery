{
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

// Shown only until Square is connected.
const SAMPLES = [
  ["moose", "Moose mug", "A moose in tall grass, framed by bare branches. Blue rim, black carved handle.", 1],
  ["owl", "Owl mug", "A wide-eyed owl tucked between two tree trunks. Black carved handle.", 1],
  ["flower", "Grater mug", "A dark mug with stamped flowers and a small grater built in beside the handle.", 2],
  ["bear", "Bear mug", "A bear's face carved right around the front of the mug. Blue inside.", 0],
].map(([id, name, description, stock]) => ({ id, name, description, category: "", photos: [`images/${id}.jpg`], options: [{ id: `s-${id}`, name: "", price: 6500, currency: "CAD", stock }] }));

let mugs = [], sample = false, filter = "", animal = null, current = null;
let cart = {};
try { cart = JSON.parse(localStorage.getItem("mm-cart")) || {}; } catch {}
const save = () => { try { localStorage.setItem("mm-cart", JSON.stringify(cart)); } catch {} };
const money = (cents, currency = "CAD") => new Intl.NumberFormat("en-CA", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(cents / 100);
const find = (id) => { for (const m of mugs) for (const o of m.options) if (o.id === id) return { m, o }; };
const isGone = (m) => m.options.every((o) => o.stock === 0);
const roomFor = (o) => o.stock === null ? 20 : Math.min(20, o.stock);
const priceText = (m) => {
  const p = m.options.map((o) => o.price), low = Math.min(...p), c = m.options[0].currency;
  return (Math.max(...p) > low ? "From " : "") + money(low, c);
};

function add(o) {
  cart[o.id] = Math.min((cart[o.id] || 0) + 1, roomFor(o));
  save(); $("mug").close(); drawCart(); $("cart").showModal();
}

function pick(a) {
  animal = a; filter = "";
  $("picked").hidden = !a; if (a) $("picked").firstElementChild.textContent = `${a.name} from the marsh.`;
  drawGrid();
}
addEventListener("pick-animal", (e) => { pick(e.detail); $("shop").scrollIntoView(); });
$("picked").querySelector("button").onclick = () => { pick(null); dispatchEvent(new Event("pick-clear")); };

function drawGrid() {
  const kinds = [...new Set(mugs.map((m) => m.category).filter(Boolean))];
  $("filters").replaceChildren(...(kinds.length > 1 ? ["", ...kinds] : []).map((k) => {
    const b = el("button", { textContent: k || "Everything", onclick: () => { filter = k; drawGrid(); } });
    b.setAttribute("aria-pressed", k === filter);
    return b;
  }));
  $("grid").replaceChildren(...mugs.filter((m) => (!filter || m.category === filter) && (!animal || animal.test(m))).map((m) => {
    const gone = isGone(m), single = m.options.length === 1;
    const photo = el("button", { className: "photo", onclick: () => openMug(m) }, el("img", { src: m.photos[0], alt: m.name, loading: "lazy" }));
    return el("li", { className: gone ? "gone" : "" }, photo, el("h3", { textContent: m.name }),
      el("div", { className: "price", textContent: priceText(m) }),
      el("button", { textContent: gone ? "Sold" : single ? "Add to cart" : "Choose one", disabled: gone, onclick: () => single ? add(m.options[0]) : openMug(m) }));
  }));
}

function openMug(m) {
  current = m;
  $("mug-photos").replaceChildren(...m.photos.map((src, i) => el("img", { src, alt: i ? `${m.name}, photo ${i + 1}` : m.name })));
  $("mug-name").textContent = m.name;
  $("mug-text").textContent = m.description;
  $("mug-option").replaceChildren(...m.options.map((o) => el("option", { value: o.id, textContent: `${o.name}, ${money(o.price, o.currency)}${o.stock === 0 ? " (sold)" : ""}` })));
  $("mug-option").hidden = m.options.length < 2;
  const first = m.options.find((o) => o.stock !== 0);
  if (first) $("mug-option").value = first.id;
  drawOption();
  $("mug").showModal();
  history.replaceState(null, "", `#mug-${m.id}`);
}
const chosen = () => current.options.find((o) => o.id === $("mug-option").value);
function drawOption() {
  const o = chosen();
  $("mug-price").textContent = money(o.price, o.currency);
  $("mug-add").disabled = o.stock === 0;
  $("mug-add").textContent = o.stock === 0 ? "Sold" : "Add to cart";
}

function drawCart() {
  let total = 0, count = 0, currency = "CAD";
  const rows = [];
  for (const [id, qty] of Object.entries(cart)) {
    const hit = find(id);
    if (!hit) continue;
    const { m, o } = hit;
    total += o.price * qty; count += qty; currency = o.currency;
    const set = (n) => { if (n < 1) delete cart[id]; else cart[id] = n; save(); drawCart(); };
    const step = (label, text, n, off) => { const b = el("button", { textContent: text, disabled: off, onclick: () => set(n) }); b.setAttribute("aria-label", label); return b; };
    rows.push(el("li", {}, el("img", { src: m.photos[0], alt: "" }),
      el("strong", { textContent: m.name + (m.options.length > 1 ? `, ${o.name}` : "") }), el("span", { textContent: money(o.price * qty, o.currency) }),
      el("div", { className: "qty" }, step(`One fewer ${m.name}`, "−", qty - 1, qty < 2), el("span", { textContent: qty }), step(`One more ${m.name}`, "+", qty + 1, qty >= roomFor(o))),
      el("button", { className: "close", textContent: "Remove", onclick: () => set(0) })));
  }
  $("lines").replaceChildren(...(rows.length ? rows : [el("li", {}, el("p", { textContent: "Nothing here yet.", style: "grid-column:1/-1" }))]));
  $("subtotal").textContent = money(total, currency);
  $("count").textContent = count;
  $("pay").disabled = !count;
}

// Drop anything from a saved cart that has since sold.
function tidyCart() {
  for (const id of Object.keys(cart)) {
    const room = find(id) ? roomFor(find(id).o) : 0;
    if (!room) delete cart[id]; else cart[id] = Math.min(cart[id], room);
  }
  save();
}

$("pay").onclick = async () => {
  const say = (t) => { $("cart-error").textContent = t; };
  say("");
  if (sample) return say("This is a sample shop. Checkout opens once Square is connected.");
  $("pay").disabled = true; $("pay").textContent = "Opening Square…";
  try {
    const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: Object.entries(cart).map(([id, qty]) => ({ id, qty })) }) });
    const data = await res.json();
    if (data.url) return location.assign(data.url);
    for (const s of data.short || []) { const hit = find(s.id); if (hit) hit.o.stock = s.left; }
    if (data.short) { tidyCart(); drawGrid(); }
    say(data.error);
  } catch { say("Couldn't reach the checkout. Check your connection and try again."); }
  $("pay").textContent = "Check out with Square";
  drawCart();
};
// Coming back from Square with the Back button
addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
$("mug-option").onchange = drawOption;
$("mug-add").onclick = () => add(chosen());
$("cart-open").onclick = () => { $("cart-error").textContent = ""; drawCart(); $("cart").showModal(); };
$("mug").addEventListener("close", () => history.replaceState(null, "", "#shop"));
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });

async function start() {
  try {
    if (document.querySelector('meta[name="shop-mode"]')) sample = true;
    else {
      const res = await fetch("/api/mugs");
      const data = await res.json();
      if (!res.ok) throw new Error();
      sample = Boolean(data.sample); mugs = data.mugs;
    }
  } catch {
    $("note").textContent = "The mugs didn't load. Refresh the page, or message @muddymarshpottery on Instagram.";
    return;
  }
  if (sample) { mugs = SAMPLES; $("note").after(el("p", { className: "sample", textContent: "Sample shop: names, prices and stock are made up until Square is connected." })); }
  else if (!mugs.length) $("note").textContent = "Everything has sold. Follow @muddymarshpottery on Instagram to see when the next mugs are ready.";
  tidyCart(); drawGrid(); drawCart();
  dispatchEvent(new CustomEvent("mugs-ready", { detail: mugs }));
  const linked = mugs.find((m) => location.hash === `#mug-${m.id}`);
  if (linked) openMug(linked);
}
start();
}
