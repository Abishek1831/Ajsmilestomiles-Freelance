"use strict";
/* =========================================================
   AJ SMILES FOR MILES — create a Razorpay order (Netlify Function)

   POST /api/create-razorpay-order
     { amount: <paise>, receipt: "AJ…", items: [{ id, qty, size }], notes: { … } }
   -> { id, amount, currency, key_id }        (the browser then opens Razorpay Checkout with this order id)

   - AUTO-CAPTURE: the order is created with payment_capture = 1, so Razorpay captures every successful payment by itself.
   - The secret never leaves this function. Set these in Netlify -> Site configuration -> Environment variables (scope: Functions):
       RAZORPAY_KEY_ID      rzp_live_xxxxxxxxxxxx
       RAZORPAY_KEY_SECRET  (the secret that belongs to that key)
   - Safety: same-origin only, rate limited, amount bounded, and checked against the live catalogue so a customer
     cannot ask for a ₹1 order for expensive items.
   ========================================================= */

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "ajsmiles-c4cde";
const FS_BASE = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/(default)/documents";
const RZP_BASE = process.env.RAZORPAY_API_BASE || "https://api.razorpay.com/v1";
const MAX_PAISE = 500000 * 100;          // same ceiling as the Firestore order rules (₹5,00,000)
const MIN_PAISE = 100;                    // ₹1
const MIN_SHARE_OF_LIST_PRICE = 0.5;      // bulk discounts exist, so allow down to 50% of list price (shipping only adds to it)

const hits = new Map();
function rateOk(ip, now){
  if(hits.size > 3000) hits.clear();
  const arr = (hits.get(ip) || []).filter(function(t){ return now - t < 60000; });
  if(arr.length >= 8) return false;
  arr.push(now); hits.set(ip, arr); return true;
}
function json(status, body){
  return { statusCode: status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }, body: JSON.stringify(body) };
}
function originAllowed(event){
  const h = event.headers || {};
  const origin = h.origin || h.Origin;
  if(!origin) return true;
  let host; try { host = new URL(origin).host; } catch(e){ return false; }
  if(host === (h.host || h.Host)) return true;
  return String(process.env.ALLOWED_ORIGINS || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean).indexOf(origin) > -1;
}
function fetchWithTimeout(url, opts, ms){
  const ctl = new AbortController();
  const t = setTimeout(function(){ ctl.abort(); }, ms);
  return fetch(url, Object.assign({}, opts, { signal: ctl.signal })).finally(function(){ clearTimeout(t); });
}
function fsNum(v){ return v && ("integerValue" in v ? Number(v.integerValue) : ("doubleValue" in v ? v.doubleValue : 0)) || 0; }

/* list price of the cart from Firestore (size price when the product has sizes). Returns null if it cannot be worked out. */
async function listPrice(items){
  const total = { sum: 0 };
  for(const it of items){
    const res = await fetchWithTimeout(FS_BASE + "/products/" + encodeURIComponent(it.id), { headers: { Accept: "application/json" } }, 5000);
    if(res.status === 404) return { error: "An item in your cart is no longer available." };
    if(!res.ok) return null;
    const f = (await res.json()).fields || {};
    if(f.active && f.active.booleanValue === false) return { error: "An item in your cart is no longer available." };
    let unit = fsNum(f.price);
    const sizes = (f.sizes && f.sizes.arrayValue && f.sizes.arrayValue.values) || [];
    if(sizes.length){
      const wanted = sizes.map(function(s){ return (s.mapValue && s.mapValue.fields) || {}; }).filter(function(s){ return s.size && s.size.stringValue === it.size; })[0];
      if(wanted) unit = fsNum(wanted.price);
      else unit = Math.min.apply(null, sizes.map(function(s){ return fsNum(((s.mapValue || {}).fields || {}).price); }));
    }
    total.sum += unit * it.qty;
  }
  return { sum: total.sum };
}

/* discount (paise) a coupon would give on this cart, read from Firestore; 0 if the coupon is missing / inactive / expired */
async function couponPaise(code, listSum){
  try {
    if(!/^[A-Z0-9_-]{3,20}$/.test(code)) return 0;
    const res = await fetchWithTimeout(FS_BASE + "/coupons/" + encodeURIComponent(code), { headers: { Accept: "application/json" } }, 5000);
    if(!res.ok) return 0;
    const f = (await res.json()).fields || {};
    if(f.active && f.active.booleanValue === false) return 0;
    const ymd = new Date().toISOString().slice(0, 10);
    if(f.expiresAt && f.expiresAt.stringValue && f.expiresAt.stringValue.slice(0, 10) < ymd) return 0;
    const min = fsNum(f.minOrder); if(listSum < min) return 0;
    let off = (f.type && f.type.stringValue === "flat") ? fsNum(f.value) : Math.round(listSum * fsNum(f.value) / 100);
    const cap = fsNum(f.maxDiscount); if(!(f.type && f.type.stringValue === "flat") && cap > 0) off = Math.min(off, cap);
    return Math.max(0, Math.round(off)) * 100;
  } catch(e){ return 0; }
}

exports.handler = async function(event){
  if(event.httpMethod === "OPTIONS") return { statusCode: 204, headers: { Allow: "POST, OPTIONS" }, body: "" };
  if(event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  if(!originAllowed(event)) return json(403, { error: "Forbidden origin" });

  const keyId = process.env.RAZORPAY_KEY_ID, keySecret = process.env.RAZORPAY_KEY_SECRET;
  if(!keyId || !keySecret) return json(500, { error: "Online payment is not configured: set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the Netlify environment variables." });

  const h = event.headers || {};
  const ip = String(h["x-nf-client-connection-ip"] || (h["x-forwarded-for"] || "").split(",")[0] || "unknown").trim();
  if(!rateOk(ip, Date.now())) return json(429, { error: "Too many payment attempts. Please wait a minute and try again." });

  let body;
  try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : (event.body || "")); } catch(e){ return json(400, { error: "Invalid request." }); }
  if(!body || typeof body !== "object") return json(400, { error: "Invalid request." });

  const amount = Number(body.amount);
  if(!Number.isInteger(amount) || amount < MIN_PAISE || amount > MAX_PAISE) return json(400, { error: "Invalid amount." });
  const receipt = String(body.receipt || "");
  if(!/^AJ[0-9A-Z]{6,14}$/.test(receipt)) return json(400, { error: "Invalid order number." });

  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 40).map(function(i){
    return { id: String((i && i.id) || ""), qty: Math.max(1, Math.min(1000, parseInt(i && i.qty, 10) || 1)), size: String((i && i.size) || "") };
  }).filter(function(i){ return /^[A-Za-z0-9_-]{6,40}$/.test(i.id); });
  if(!items.length) return json(400, { error: "Your cart is empty." });

  try {
    const lp = await listPrice(items);
    if(lp && lp.error) return json(409, { error: lp.error });
    const cp = lp && body.coupon ? await couponPaise(String(body.coupon).toUpperCase(), lp.sum) : 0;
    if(lp && amount < Math.max(MIN_PAISE, Math.floor(lp.sum * 100 * MIN_SHARE_OF_LIST_PRICE) - cp)) return json(400, { error: "The amount does not match your cart. Please refresh the page and try again." });
  } catch(e){
    // catalogue check is a safety net only; a Firestore hiccup must not block a genuine payment
    console.warn("[razorpay] price check skipped:", e && e.message);
  }

  const notes = {};
  const n = body.notes && typeof body.notes === "object" ? body.notes : {};
  Object.keys(n).slice(0, 10).forEach(function(k){ notes[String(k).slice(0, 30)] = String(n[k] == null ? "" : n[k]).slice(0, 200); });
  notes.orderId = receipt;

  try {
    const res = await fetchWithTimeout(RZP_BASE + "/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(keyId + ":" + keySecret).toString("base64") },
      body: JSON.stringify({ amount: amount, currency: "INR", receipt: receipt, payment_capture: 1, notes: notes })   // payment_capture: 1 = AUTO-CAPTURE
    }, 9000);
    const data = await res.json().catch(function(){ return {}; });
    if(!res.ok || !data.id){
      const desc = (data.error && (data.error.description || data.error.reason)) || ("Razorpay returned " + res.status);
      console.error("[razorpay] order failed:", res.status, desc);
      return json(res.status === 401 ? 502 : 400, { error: res.status === 401 ? "Razorpay rejected the API keys (check RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)." : desc });
    }
    return json(200, { id: data.id, amount: data.amount, currency: data.currency, key_id: keyId });
  } catch(e){
    console.error("[razorpay] unreachable:", e && e.message);
    return json(502, { error: "Could not reach Razorpay. Please try again." });
  }
};
exports._test = { listPrice };
