// Lecture de la clé : par numéro de commande (page de remerciement) ou par n° de transaction PayPal + e-mail.
import { normEmail, json } from "../_licence.js";
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  let order = u.searchParams.get("o") || "";
  if (!order) {
    const txn = (u.searchParams.get("txn") || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{8,30}$/.test(txn)) return json({ status: "unknown" });
    order = (await env.LICENCES.get("txn:" + txn)) || "";
    if (!order) return json({ status: "unknown" });
    const r = await env.LICENCES.get("order:" + order, "json");
    if (!r || normEmail(u.searchParams.get("email")) !== r.email) return json({ status: "unknown" });
  }
  if (!/^[a-z0-9]{16,40}$/.test(order)) return json({ status: "unknown" });
  const r = await env.LICENCES.get("order:" + order, "json");
  if (!r) return json({ status: "waiting" });
  if (r.status !== "ready") return json({ status: r.status, name: r.name });
  return json({ status: "ready", name: r.name, email: r.email, code: r.code, key: r.key, txn: r.txn });
}
