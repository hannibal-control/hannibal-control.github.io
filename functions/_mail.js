// Mail de remerciement envoyé à l'acheteur après la délivrance de sa clé (Resend).
// Secret du projet Pages (jamais dans ce dépôt) : RESEND_API_KEY.
// Un échec d'envoi ne bloque jamais la licence : elle reste sur la page de remerciement et via /api/key.
const SITE = "https://hannibalaudiocontrol.com";
const PAGES = { VocalChain: "/vocal-chain/", KickChain: "/kick-chain/", MasterChain: "/mastering-chain/" };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function thanksMail(rec) {
  const page = SITE + (PAGES[rec.product] || "/");
  const key = (rec.key.match(/.{1,64}/g) || [rec.key]).join("\n");
  const subject = `Your ${rec.name} licence key`;
  const text = [
    `Thank you for your purchase!`, ``,
    `Product: ${rec.name}`, `Licence email: ${rec.email}`, `Computer: ${rec.code}`, `PayPal transaction: ${rec.txn}`, ``,
    `Your personal key:`, key, ``,
    `How to unlock:`,
    `1. Open the plugin in your DAW and click DEMO - UNLOCK.`,
    `2. Type the licence email above exactly as written, paste the whole key, click UNLOCK.`,
    `3. "Thank you! Your plugin is unlocked." confirms it. The key works on this computer only. Keep this email: you will need the key if you reinstall.`, ``,
    `Download and installers: ${page}`,
    `Installation & activation guide: ${SITE}/help/#activation`, ``,
    `A problem? Just reply to this email with your PayPal transaction number.`, ``,
    `Hannibal Audio Control by Exod.Mkrz`, SITE,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#0d0d0f;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#e9e4da">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#16161a;border:1px solid #2a2a30;border-radius:14px">
<tr><td align="center" style="padding:32px 28px 8px"><img src="${SITE}/img/mail-medal.png" width="120" height="120" alt="Hannibal Control" style="display:block;border:0">
<h1 style="margin:20px 0 6px;font-size:24px;color:#ffffff">Thank you for your purchase!</h1>
<p style="margin:0;font-size:15px;color:#b9b3a8">${esc(rec.name)}</p></td></tr>
<tr><td style="padding:22px 28px 0;font-size:14px;line-height:1.6">
<p style="margin:0 0 6px">Licence email: <strong style="color:#fff">${esc(rec.email)}</strong><br>Computer: <strong style="color:#fff">${esc(rec.code)}</strong><br>PayPal transaction: <strong style="color:#fff">${esc(rec.txn)}</strong></p>
<p style="margin:16px 0 8px">Your personal key:</p>
<pre style="margin:0;padding:14px;background:#0d0d0f;border:1px solid #2a2a30;border-radius:8px;font:13px/1.45 Consolas,Menlo,monospace;color:#fc4c3f;white-space:pre-wrap;word-break:break-all">${esc(key)}</pre>
<p style="margin:20px 0 6px;color:#fff;font-weight:bold">How to unlock</p>
<ol style="margin:0;padding-left:20px">
<li>Open the plugin in your DAW and click <strong>DEMO - UNLOCK</strong>.</li>
<li>Type the licence email above exactly as written, paste the whole key, click <strong>UNLOCK</strong>.</li>
<li>“Thank you! Your plugin is unlocked.” confirms it. The key works on this computer only. Keep this email: you will need the key if you reinstall.</li>
</ol></td></tr>
<tr><td align="center" style="padding:26px 28px 6px">
<a href="${page}" style="display:inline-block;background:#fc4c3f;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 26px;border-radius:8px">Download the installers</a></td></tr>
<tr><td align="center" style="padding:10px 28px 30px;font-size:13px;color:#b9b3a8">
<a href="${SITE}/help/#activation" style="color:#b9b3a8">Installation &amp; activation guide</a><br><br>
A problem? Just reply to this email with your PayPal transaction number.</td></tr>
</table>
<p style="margin:18px 0 0;font-size:12px;color:#77736b">Hannibal Audio Control by Exod.Mkrz · <a href="${SITE}" style="color:#77736b">hannibalaudiocontrol.com</a></p>
</td></tr></table></body></html>`;
  return { subject, text, html };
}

export async function sendThanks(env, rec) {
  if (!env.RESEND_API_KEY) return;
  try {
    const m = thanksMail(rec);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "authorization": "Bearer " + env.RESEND_API_KEY, "content-type": "application/json", "idempotency-key": "thanks-" + rec.order },
      body: JSON.stringify({ from: "Hannibal Audio Control <thanks@hannibalaudiocontrol.com>", to: [rec.email], reply_to: "hannibalaudiocontrol@gmail.com", subject: m.subject, html: m.html, text: m.text }),
    });
    console.log("Mail de remerciement", { order: rec.order, status: r.status });
  } catch (e) { console.log("Mail de remerciement : échec", { order: rec.order, err: String(e) }); }
}
