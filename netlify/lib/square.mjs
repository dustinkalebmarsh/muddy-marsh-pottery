// Everything that talks to Square lives here.
const VERSION = "2025-01-23";
const env = (k) => (process.env[k] || "").trim();

export const isConfigured = () => Boolean(env("SQUARE_ACCESS_TOKEN") && env("SQUARE_LOCATION_ID"));
export const locationId = () => env("SQUARE_LOCATION_ID");

export async function square(path, body) {
  const host = env("SQUARE_ENV") === "production"
    ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
  const res = await fetch(host + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${env("SQUARE_ACCESS_TOKEN")}`,
      "Square-Version": VERSION,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const why = (data.errors || []).map((e) => `${e.code}: ${e.detail}`).join("; ");
    throw new Error(`Square ${res.status} on ${path.split("?")[0]} ${why}`);
  }
  return data;
}

async function catalog() {
  const objects = [];
  let cursor = "";
  do {
    const page = await square(`/v2/catalog/list?types=ITEM,IMAGE,CATEGORY${cursor && `&cursor=${encodeURIComponent(cursor)}`}`);
    objects.push(...(page.objects || []));
    cursor = page.cursor || "";
  } while (cursor);
  return objects;
}

async function stockCounts(ids) {
  const counts = new Map();
  for (let i = 0; i < ids.length; i += 500) {
    let cursor;
    do {
      const page = await square("/v2/inventory/counts/batch-retrieve", {
        catalog_object_ids: ids.slice(i, i + 500), location_ids: [locationId()], states: ["IN_STOCK"], cursor,
      });
      for (const c of page.counts || []) counts.set(c.catalog_object_id, Math.max(0, Math.floor(Number(c.quantity))));
      cursor = page.cursor;
    } while (cursor);
  }
  return counts;
}

const soldHere = (o) => {
  const at = locationId();
  if (o.is_deleted || (o.absent_at_location_ids || []).includes(at)) return false;
  return o.present_at_all_locations !== false || (o.present_at_location_ids || []).includes(at);
};

// An item shows on the site when it has a photo and a price.
// `stock: null` means Square isn't counting that item.
export async function listMugs() {
  const objects = await catalog();
  const images = new Map(), categories = new Map();
  for (const o of objects) {
    if (o.type === "IMAGE") images.set(o.id, o.image_data?.url);
    if (o.type === "CATEGORY") categories.set(o.id, o.category_data?.name);
  }
  const mugs = [];
  for (const o of objects) {
    const d = o.item_data;
    if (o.type !== "ITEM" || !d || d.is_archived || !soldHere(o)) continue;
    const photos = (d.image_ids || []).map((id) => images.get(id)).filter(Boolean);
    const options = (d.variations || []).filter(soldHere).map((v) => {
      const vd = v.item_variation_data || {};
      const here = (vd.location_overrides || []).find((l) => l.location_id === locationId()) || {};
      const money = here.price_money || vd.price_money;
      return {
        id: v.id, name: vd.name || "", price: money?.amount, currency: money?.currency,
        tracked: here.track_inventory ?? vd.track_inventory ?? false, soldOut: here.sold_out === true,
      };
    }).filter((v) => v.price > 0);
    if (!photos.length || !options.length) continue;
    const catId = d.reporting_category?.id || d.categories?.[0]?.id || d.category_id;
    mugs.push({
      id: o.id, name: d.name, description: d.description_plaintext || d.description || "",
      category: categories.get(catId) || "", photos, options, updated: o.updated_at || "",
    });
  }
  const counts = await stockCounts(mugs.flatMap((m) => m.options.filter((v) => v.tracked).map((v) => v.id)));
  for (const m of mugs) for (const v of m.options) {
    v.stock = v.soldOut ? 0 : v.tracked ? counts.get(v.id) ?? 0 : null;
    delete v.tracked; delete v.soldOut;
  }
  const available = (m) => m.options.some((v) => v.stock !== 0);
  return mugs.sort((a, b) => available(b) - available(a) || b.updated.localeCompare(a.updated));
}
