// Notification de paiement PayPal (IPN) : vérifie le paiement auprès de PayPal, puis fabrique et enregistre la clé.
import { PRODUCTS, canonicalCode, normEmail, validEmail, makeKey } from "../_licence.js";
import { sendThanks } from "../_mail.js";
const VERIFY = { live: "https://ipnpb.paypal.com/cgi-bin/webscr", sandbox: "https://ipnpb.sandbox.paypal.com/cgi-bin/webscr" };
export async function onRequestPost({ request, env, waitUntil }) {
  const raw = await request.text();
  const p = new URLSearchParams(raw);
  const mode = env.PAYPAL_ENV === "sandbox" ? "sandbox" : "live";
  // 1. authenticité : PayPal doit répondre VERIFIED au message renvoyé tel quel
  const v = await fetch(env.PAYPAL_VERIFY_URL || VERIFY[mode], { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "HannibalControl-IPN" }, body: "cmd=_notify-validate&" + raw });
  if ((await v.text()).trim() !== "VERIFIED") return new Response("invalid", { status: 200 });
  // 2. contrôles du paiement
  const txn = p.get("txn_id") || "";
  const receiver = normEmail(env.PAYPAL_RECEIVER);
  const toUs = [p.get("receiver_email"), p.get("business"), p.get("receiver_id")].some(x => normEmail(x) === receiver);
  const prod = PRODUCTS[p.get("item_number") || ""];
  const custom = (p.get("custom") || "").split("|");          // commande|email|code
  const order = custom[0] || "", email = normEmail(custom[1]), code = canonicalCode(custom[2]);
  if (!txn || !toUs || !prod || !/^[a-z0-9]{16,40}$/.test(order) || !validEmail(email) || !code) {
    console.log("IPN ignorée", { txn, toUs, item: p.get("item_number"), order, emailOk: validEmail(email), codeOk: !!code });
    return new Response("ignored", { status: 200 });
  }
  const amountOk = p.get("mc_currency") === "USD" && Number(p.get("mc_gross")) >= Number(prod.price);
  const status = p.get("payment_status");
  const base = { order, txn, email, code, product: prod.id, name: prod.name, payer: normEmail(p.get("payer_email")), at: new Date().toISOString() };
  if (status !== "Completed" || !amountOk) {
    const rec = { ...base, status: amountOk ? "pending" : "amount", paypalStatus: status, gross: p.get("mc_gross"), currency: p.get("mc_currency") };
    const prev = await env.LICENCES.get("order:" + order, "json");
    if (!prev || prev.status !== "ready") await env.LICENCES.put("order:" + order, JSON.stringify(rec));
    return new Response("noted", { status: 200 });
  }
  const prev = await env.LICENCES.get("order:" + order, "json");
  if (prev && prev.status === "ready") return new Response("ok", { status: 200 });   // déjà délivrée (PayPal renvoie parfois l'IPN)
  const key = await makeKey(env.SIGNING_KEY_PKCS8, email, prod.id, code, env.TEST_MODULUS_HEX || undefined);   // TEST_MODULUS_HEX : tests uniquement
  const rec = { ...base, status: "ready", key };
  await env.LICENCES.put("order:" + order, JSON.stringify(rec));
  await env.LICENCES.put("txn:" + txn, order);
  waitUntil(sendThanks(env, rec));   // mail de remerciement, après l'enregistrement de la clé ; un échec ne bloque rien
  return new Response("ok", { status: 200 });
}
