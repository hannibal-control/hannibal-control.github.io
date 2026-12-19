/* Hannibal Control - achat avec délivrance automatique de la licence.
   L'acheteur saisit son e-mail et le code de son ordinateur, paie avec PayPal (bouton PayPal standard),
   PayPal prévient /api/ipn, qui vérifie le paiement et fabrique la clé ; /thanks/ l'affiche aussitôt.
   Le prix est contrôlé côté serveur (un montant inférieur ne délivre aucune clé). */
(function(){
"use strict";
/* Compte PayPal qui reçoit les paiements (adresse e-mail principale du compte). Vide = ventes fermées. */
const PAYPAL_BUSINESS = "hannibalaudiocontrol@gmail.com";
/* Bac à sable (faux argent), uniquement hors production avec ?paytest */
const PAYPAL_TEST_BUSINESS = "";
const ALPH="0123456789ABCDEFGHJKMNPQRSTVWXYZ", SRC="WBGMS";
function checkChar(t){let s=0;for(let i=0;i<t.length;i++)s+=(2*i+1)*ALPH.indexOf(t[i]);return ALPH[((s%32)+32)%32];}
function canonicalCode(typed){let s="";for(let c of String(typed||"").toUpperCase()){if(" -_\t".includes(c))continue;if(c==="O")c="0";if(c==="I"||c==="L")c="1";s+=c;}
  if(s.length!==14||!SRC.includes(s[0]))return "";for(const c of s)if(ALPH.indexOf(c)<0)return "";return checkChar(s.slice(0,13))===s[13]?s:"";}
const okEmail=e=>/^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(e)&&e.length<=120;
const css=`.buyer{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;margin:22px 0 6px;max-width:640px}
.buyer label{display:block;font-size:14px;color:var(--muted)}
.buyer input{display:block;width:100%;margin-top:6px;padding:11px 12px;border-radius:9px;border:1px solid var(--line,#38323b);background:rgba(0,0,0,.35);color:var(--bone,#eee);font:inherit;letter-spacing:.02em}
.buyer input:focus{outline:2px solid var(--gold,#e8bb5c);outline-offset:1px}
.buyer .bad{border-color:#d9534f}.buyer small{display:block;margin-top:5px;min-height:1.2em}
.buyer .hint{grid-column:1/-1;margin:0;font-size:13px;color:var(--muted);line-height:1.5}`;
window.HCBuy=function(c){
  const TEST_HOST=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)||/^[a-z0-9-]+\.hannibal-control\.pages\.dev$/.test(location.hostname);
  const PAY_TEST=TEST_HOST&&new URLSearchParams(location.search).has("paytest");
  const business=PAY_TEST?PAYPAL_TEST_BUSINESS:PAYPAL_BUSINESS;
  const action=PAY_TEST?"https://www.sandbox.paypal.com/cgi-bin/webscr":"https://www.paypal.com/cgi-bin/webscr";
  const note=document.getElementById("buy-note"), consent=document.getElementById("consent"), fin=document.querySelector("#buy .buy");
  if(PAY_TEST){const b=document.createElement("div");b.className="testbar";b.textContent="TEST MODE · PayPal sandbox · no real payment"+(business?"":" · no test account set");document.body.prepend(b);
    const m=document.createElement("meta");m.name="robots";m.content="noindex";document.head.append(m);}
  if(!((c.open||PAY_TEST)&&business)){consent.closest("label").hidden=true;return;}
  const st=document.createElement("style");st.textContent=css;document.head.append(st);
  const box=document.createElement("div");box.className="buyer";
  box.innerHTML=`<label>Your email (for your licence)<input type="email" id="bemail" autocomplete="email" maxlength="120" placeholder="you@example.com"><small id="bemailMsg"></small></label>
<label>Your computer code<input id="bcode" autocomplete="off" spellcheck="false" maxlength="24" placeholder="W-XXXX-XXXX-XXXX-X"><small id="bcodeMsg"></small></label>
<p class="hint">Install the free demo, open the plugin in your DAW, click <strong>DEMO - UNLOCK</strong>, then <strong>COPY MY CODE</strong> and paste it here. Your key is made for this computer and appears right after payment.</p>`;
  consent.closest("label").before(box);
  const em=document.getElementById("bemail"), cd=document.getElementById("bcode");
  const valid=()=>okEmail(em.value.trim().toLowerCase())&&!!canonicalCode(cd.value)&&consent.checked;
  const show=()=>{const e=em.value.trim(), k=cd.value.trim(), code=canonicalCode(k);
    em.classList.toggle("bad",!!e&&!okEmail(e.toLowerCase()));document.getElementById("bemailMsg").textContent=e&&!okEmail(e.toLowerCase())?"Check this email address.":"";
    cd.classList.toggle("bad",!!k&&!code);document.getElementById("bcodeMsg").textContent=k?(code?"Valid code: "+code[0]+"-"+code.slice(1,5)+"-"+code.slice(5,9)+"-"+code.slice(9,13)+"-"+code[13]:"This code is not valid: copy it again from the plugin."):"";
    if(valid())fin.removeAttribute("aria-disabled");else fin.setAttribute("aria-disabled","true");};
  [em,cd].forEach(x=>x.addEventListener("input",show));consent.addEventListener("change",show);
  document.querySelectorAll(".hero .buy").forEach(a=>{a.href="#buy";a.removeAttribute("aria-disabled");a.textContent="Buy · $"+c.price.replace(".00","");});
  fin.textContent="Buy with PayPal";fin.href="#buy";show();
  fin.addEventListener("click",ev=>{ev.preventDefault();
    if(!valid()){(!okEmail(em.value.trim().toLowerCase())?em:!canonicalCode(cd.value)?cd:consent).focus();show();return;}
    const order=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("");
    const email=em.value.trim().toLowerCase(), code=canonicalCode(cd.value);
    try{localStorage.setItem("hc-last-order",JSON.stringify({order,product:c.product,at:Date.now()}));}catch(e){}
    const base=location.origin;
    const f={cmd:"_xclick",business,item_name:"Hannibal "+c.product+" licence",item_number:c.sku,amount:c.price,currency_code:"USD",quantity:"1",
      no_shipping:"1",no_note:"1",charset:"utf-8",rm:"1",custom:order+"|"+email+"|"+code,notify_url:base+"/api/ipn",
      return:base+"/thanks/?o="+order+"&p="+encodeURIComponent(c.product),cancel_return:location.href.split("#")[0]+"#buy"};
    const form=document.createElement("form");form.method="post";form.action=action;
    for(const [k,v] of Object.entries(f)){const i=document.createElement("input");i.type="hidden";i.name=k;i.value=v;form.append(i);}
    document.body.append(form);form.submit();});
  note.textContent="Secure payment with PayPal (balance or card). Your key appears right after payment on the confirmation page and works on the computer whose code you entered. ";
  const h=document.createElement("a");h.href="../help/";h.textContent="Installation and activation guide";note.append(h,".");
};
})();
