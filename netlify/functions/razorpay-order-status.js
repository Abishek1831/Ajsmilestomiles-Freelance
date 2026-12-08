"use strict";
/* =========================================================
   AJ SMILES FOR MILES — has this Razorpay order been paid? (Netlify Function)

   POST /api/razorpay-order-status   { razorpay_order_id }
   -> { paid: true|false, payment: { id, status, amount, method } | null }

   Used to RECOVER an order when the customer's phone lost the page after paying (e.g. the browser tab crashed or was
   killed while the UPI app was open): the browser asks us, we ask Razorpay directly, and only a really captured
   payment on that order counts. The secret stays here (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).
   ========================================================= */
const RZP_BASE = process.env.RAZORPAY_API_BASE || "https://api.razorpay.com/v1";
const hits = new Map();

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

exports.handler = async function(event){
  if(event.httpMethod === "OPTIONS") return { statusCode: 204, headers: { Allow: "POST, OPTIONS" }, body: "" };
  if(event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  if(!originAllowed(event)) return json(403, { error: "Forbidden origin" });
  const keyId = process.env.RAZORPAY_KEY_ID, keySecret = process.env.RAZORPAY_KEY_SECRET;
  if(!keyId || !keySecret) return json(500, { error: "Online payment is not configured." });

  const h = event.headers || {};
  const ip = String(h["x-nf-client-connection-ip"] || (h["x-forwarded-for"] || "").split(",")[0] || "unknown").trim();
  const now = Date.now();
  if(hits.size > 3000) hits.clear();
  const arr = (hits.get(ip) || []).filter(function(t){ return now - t < 60000; });
  if(arr.length >= 20) return json(429, { error: "Too many requests." });
  arr.push(now); hits.set(ip, arr);

  let b;
  try { b = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : (event.body || "")); } catch(e){ return json(400, { error: "Invalid request." }); }
  const orderId = String((b && b.razorpay_order_id) || "");
  if(!/^order_[A-Za-z0-9]{6,30}$/.test(orderId)) return json(400, { error: "Invalid order." });

  try {
    const ctl = new AbortController(); const t = setTimeout(function(){ ctl.abort(); }, 8000);
    const res = await fetch(RZP_BASE + "/orders/" + orderId + "/payments", { headers: { Authorization: "Basic " + Buffer.from(keyId + ":" + keySecret).toString("base64") }, signal: ctl.signal });
    clearTimeout(t);
    const data = await res.json().catch(function(){ return {}; });
    if(!res.ok) return json(502, { error: "Could not check the payment with Razorpay." });
    const list = Array.isArray(data.items) ? data.items : [];
    const done = list.filter(function(p){ return p && p.status === "captured"; })[0];
    return json(200, done ? { paid: true, payment: { id: done.id, status: done.status, amount: done.amount, method: done.method || "" } } : { paid: false, payment: null });
  } catch(e){
    return json(502, { error: "Could not reach Razorpay." });
  }
};
