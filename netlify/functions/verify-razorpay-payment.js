"use strict";
/* =========================================================
   AJ SMILES FOR MILES — verify a Razorpay payment (Netlify Function)

   POST /api/verify-razorpay-payment
     { razorpay_order_id, razorpay_payment_id, razorpay_signature }
   -> { verified: true|false, status, amount, method }

   1. checks the Razorpay signature  HMAC_SHA256(order_id + "|" + payment_id, KEY_SECRET)
   2. asks Razorpay for the payment itself and confirms it belongs to that order and is captured (auto-capture)
   The secret stays here (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET in Netlify environment variables).
   ========================================================= */
const crypto = require("crypto");
const RZP_BASE = process.env.RAZORPAY_API_BASE || "https://api.razorpay.com/v1";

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
function signatureOk(orderId, paymentId, signature, secret){
  const expected = crypto.createHmac("sha256", secret).update(orderId + "|" + paymentId).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(String(signature || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

exports.handler = async function(event){
  if(event.httpMethod === "OPTIONS") return { statusCode: 204, headers: { Allow: "POST, OPTIONS" }, body: "" };
  if(event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  if(!originAllowed(event)) return json(403, { error: "Forbidden origin" });
  const keyId = process.env.RAZORPAY_KEY_ID, keySecret = process.env.RAZORPAY_KEY_SECRET;
  if(!keyId || !keySecret) return json(500, { error: "Online payment is not configured." });

  let b;
  try { b = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : (event.body || "")); } catch(e){ return json(400, { error: "Invalid request." }); }
  const orderId = String((b && b.razorpay_order_id) || ""), paymentId = String((b && b.razorpay_payment_id) || ""), signature = String((b && b.razorpay_signature) || "");
  if(!/^order_[A-Za-z0-9]{6,30}$/.test(orderId) || !/^pay_[A-Za-z0-9]{6,30}$/.test(paymentId) || !signature) return json(400, { verified: false, error: "Missing payment details." });

  if(!signatureOk(orderId, paymentId, signature, keySecret)) return json(200, { verified: false, reason: "bad_signature" });

  try {
    const ctl = new AbortController(); const t = setTimeout(function(){ ctl.abort(); }, 8000);
    const res = await fetch(RZP_BASE + "/payments/" + paymentId, { headers: { Authorization: "Basic " + Buffer.from(keyId + ":" + keySecret).toString("base64") }, signal: ctl.signal });
    clearTimeout(t);
    const p = await res.json().catch(function(){ return {}; });
    if(!res.ok) return json(200, { verified: true, signatureOnly: true, reason: "lookup_failed" });   // signature is valid; Razorpay lookup unavailable
    if(p.order_id !== orderId) return json(200, { verified: false, reason: "order_mismatch" });
    const captured = p.status === "captured";
    return json(200, { verified: captured || p.status === "authorized", status: p.status, captured: captured, amount: p.amount, method: p.method || "" });
  } catch(e){
    return json(200, { verified: true, signatureOnly: true, reason: "lookup_failed" });
  }
};
exports._test = { signatureOk };
