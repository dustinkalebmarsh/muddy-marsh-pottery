// Just for fun: the mug you can carve, and the owl that watches you.
{
const c = document.getElementById("mugplay"), x = c.getContext("2d");
const CLAY = "#f7f7f4", SLIP = "#15120f";
const body = new Path2D("M120 90C150 240 60 420 80 610Q95 790 190 820H530Q625 790 640 610C660 420 570 240 600 90Z");
const handle = new Path2D("M604 230C800 150 900 300 850 460C815 580 730 640 640 660");
let last = null, width = 8;

function line(ax, ay, bx, by, w) {
  x.save(); x.clip(body);
  x.strokeStyle = CLAY; x.lineWidth = w; x.lineCap = "round";
  x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.restore();
}
function coat() {
  x.clearRect(0, 0, c.width, c.height);
  x.strokeStyle = SLIP; x.lineWidth = 50; x.lineCap = "round"; x.stroke(handle);
  x.strokeStyle = CLAY; x.lineWidth = 34; x.lineCap = "butt"; x.setLineDash([4, 30]); x.stroke(handle); x.setLineDash([]);
  x.fillStyle = SLIP; x.fill(body);
  x.fillStyle = "#9db2f5"; x.beginPath(); x.ellipse(360, 90, 240, 30, 0, 0, 7); x.fill();
  x.fillStyle = "#0b0a09"; x.beginPath(); x.ellipse(360, 93, 222, 21, 0, 0, 7); x.fill();
  // a little grass to start the picture
  x.save(); x.clip(body); x.fillStyle = CLAY;
  for (let i = 0; i < 27; i++) {
    const gx = 90 + i * 21, h = 60 + (i * 47) % 90, lean = (i * 31) % 40 - 20;
    x.beginPath(); x.moveTo(gx - 5, 830); x.quadraticCurveTo(gx - 3, 830 - h * .6, gx + lean, 830 - h); x.quadraticCurveTo(gx + 5, 830 - h * .5, gx + 5, 830); x.fill();
  }
  x.restore();
}
const at = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
c.addEventListener("pointerdown", (e) => { c.setPointerCapture(e.pointerId); last = at(e); width = 8; line(...last, ...last, 8); });
c.addEventListener("pointermove", (e) => {
  if (!last) return;
  const p = at(e), speed = Math.hypot(p[0] - last[0], p[1] - last[1]);
  width += (Math.max(4, 13 - speed * .16) - width) * .3; // quick strokes cut thinner, like a real tool
  line(...last, ...p, width); last = p;
});
for (const n of ["pointerup", "pointercancel"]) c.addEventListener(n, () => { last = null; });
document.getElementById("recoat").onclick = coat;
coat();

const owl = document.getElementById("owl"), pupils = owl.querySelectorAll(".pupil");
addEventListener("pointermove", (e) => {
  const r = owl.getBoundingClientRect();
  if (r.top > innerHeight || r.bottom < 0) return;
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .38), d = Math.hypot(dx, dy) || 1, k = Math.min(10, d / 14);
  for (const p of pupils) p.setAttribute("transform", `translate(${dx / d * k} ${dy / d * k})`);
}, { passive: true });
}
