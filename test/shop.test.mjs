import test from "node:test";
import assert from "node:assert/strict";
import mugs from "../netlify/functions/mugs.mjs";
import checkout from "../netlify/functions/checkout.mjs";

const variation = (id, amount, extra = {}) => ({ id, item_variation_data: { name: "Regular", track_inventory: true, price_money: { amount, currency: "CAD" }, ...extra } });
const item = (id, name, v, extra = {}, top = {}) => ({ type: "ITEM", id, item_data: { name, image_ids: ["img"], variations: v, ...extra }, ...top });
const pages = [
  { cursor: "p2", objects: [
    { type: "IMAGE", id: "img", image_data: { url: "https://x/y.jpg" } },
    item("moose", "Moose", [variation("m1", 6500)]),
    item("owl", "Owl", [variation("o1", 7000)]),
    item("nophoto", "No photo", [variation("n1", 100)], { image_ids: [] }),
    item("noprice", "No price", [{ id: "np", item_variation_data: {} }]),
  ] },
  { objects: [
    item("old", "Archived", [variation("a1", 100)], { is_archived: true }),
    item("else", "Elsewhere", [variation("e1", 100)], {}, { present_at_all_locations: false, present_at_location_ids: ["OTHER"] }),
    item("bowl", "Uncounted", [variation("b1", 4000, { track_inventory: false })]),
    item("manual", "Marked sold", [variation("s1", 100, { track_inventory: false, location_overrides: [{ location_id: "LOC", sold_out: true }] })]),
  ] },
];
let sent;
globalThis.fetch = async (url, init) => {
  if (url.includes("/catalog/list")) return Response.json(pages[url.includes("cursor=p2") ? 1 : 0]);
  if (url.includes("/inventory/")) return Response.json({ counts: [{ catalog_object_id: "m1", quantity: "1" }] });
  sent = JSON.parse(init.body);
  return Response.json({ payment_link: { url: "https://square.link/u/abc" } });
};
const setup = (o = {}) => Object.assign(process.env, { SQUARE_ACCESS_TOKEN: "t", SQUARE_LOCATION_ID: "LOC", SHIPPING: "18.50", ...o });
const buy = (lines) => checkout(new Request("https://shop.test/api/checkout", { method: "POST", body: JSON.stringify({ lines }) }), {});

test("sample mode until Square is connected", async () => {
  setup({ SQUARE_ACCESS_TOKEN: "" });
  assert.equal((await (await mugs()).json()).sample, true);
  assert.equal((await buy([{ id: "m1", qty: 1 }])).status, 503);
});
test("lists only items with a photo and price at this location", async () => {
  setup();
  const { mugs: list } = await (await mugs()).json();
  assert.deepEqual(list.map((m) => m.id).sort(), ["bowl", "manual", "moose", "owl"]);
  const stock = Object.fromEntries(list.map((m) => [m.id, m.options[0].stock]));
  assert.deepEqual(stock, { bowl: null, manual: 0, moose: 1, owl: 0 });
});
test("checkout sends ids, tax, shipping and return page to Square", async () => {
  setup();
  const res = await buy([{ id: "m1", qty: 1, price: 1 }]);
  assert.equal((await res.json()).url, "https://square.link/u/abc");
  assert.deepEqual(sent.order.line_items, [{ catalog_object_id: "m1", quantity: "1" }]);
  assert.deepEqual(sent.checkout_options.shipping_fee.charge, { amount: 1850, currency: "CAD" });
  assert.equal(sent.checkout_options.redirect_url, "https://shop.test/thanks.html");
});
test("refuses sold-out mugs, and repeats that add up past the stock", async () => {
  setup();
  assert.equal((await buy([{ id: "o1", qty: 1 }])).status, 409);
  assert.equal((await buy([{ id: "m1", qty: 1 }, { id: "m1", qty: 1 }])).status, 409);
});
test("refuses bad quantities and an undecided shipping price", async () => {
  setup();
  assert.equal((await buy([{ id: "m1", qty: -1 }])).status, 400);
  assert.equal((await buy([])).status, 400);
  setup({ SHIPPING: "" });
  assert.equal((await buy([{ id: "m1", qty: 1 }])).status, 503);
});
test("SHIPPING=square leaves the fee to Square", async () => {
  setup({ SHIPPING: "square" });
  await buy([{ id: "m1", qty: 1 }]);
  assert.equal(sent.checkout_options.shipping_fee, undefined);
});
