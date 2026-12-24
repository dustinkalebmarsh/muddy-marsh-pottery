import { isConfigured, listMugs } from "../lib/square.mjs";

export default async () => {
  if (!isConfigured()) return Response.json({ sample: true, mugs: [] }, { headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json({ mugs: await listMugs() }, {
      headers: { "Cache-Control": "public, max-age=0, must-revalidate", "Netlify-CDN-Cache-Control": "public, max-age=60" },
    });
  } catch (err) {
    console.error(err.message);
    return Response.json({ error: "square" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
};

export const config = { path: "/api/mugs" };
