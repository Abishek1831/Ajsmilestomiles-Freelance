/* =========================================================
   AJ SMILES FOR MILES — app.js
   Vanilla-JS SPA: router + cart + wishlist + checkout + tracking
   ========================================================= */

/* ---------- CONFIG (site-wide defaults) ---------- */
let SHOP_WHATSAPP = SHOP_WHATSAPP_DEFAULT;   // shop's WhatsApp number (with country code, no +) — leave blank until the client provides one
let SHOP_PHONE    = (typeof SHOP_PHONE_DEFAULT !== "undefined") ? SHOP_PHONE_DEFAULT : "";
let SHOP_INSTAGRAM = SHOP_INSTAGRAM_DEFAULT;
let SHOP_FACEBOOK  = SHOP_FACEBOOK_DEFAULT;
let SHOP_EMAIL     = SHOP_EMAIL_DEFAULT;
let SHOP_ADDRESS   = (typeof SHOP_ADDRESS_DEFAULT !== "undefined") ? SHOP_ADDRESS_DEFAULT : "";
let SHOP_MAP_URL   = (typeof SHOP_MAP_URL_DEFAULT !== "undefined") ? SHOP_MAP_URL_DEFAULT : "";
let MIN_ORDER_AMOUNT = (typeof MIN_ORDER_AMOUNT_DEFAULT !== "undefined") ? MIN_ORDER_AMOUNT_DEFAULT : 199;

/* Primary support channel: WhatsApp if a number has been configured,
   otherwise Instagram DM (the handle the client gave us). Every "message
   us" button in the storefront should go through these three helpers so
   it automatically upgrades to WhatsApp the moment a number is added. */
function hasWhatsApp(){ return !!(SHOP_WHATSAPP && String(SHOP_WHATSAPP).trim()); }
function contactHref(message){
  if(hasWhatsApp()) return `https://wa.me/${SHOP_WHATSAPP}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
  return SHOP_INSTAGRAM || "#";
}
function contactLabel(){ return hasWhatsApp() ? "WhatsApp" : "Instagram"; }
function contactIconName(){ return hasWhatsApp() ? "whatsapp" : "instagram"; }

/* Universal broken-image fallback: a local, always-available asset so a
   dead/blocked product, category or banner image URL never shows a blank
   box. Used via onerror="this.onerror=null;this.src='${IMG_FALLBACK}'". */
const IMG_FALLBACK = "assets/logo.png";

const STATUS_STEPS = ["Placed", "Confirmed", "Couried", "Delivered"];

/* Live order tracking state (declared up here because init() runs while this file is still being evaluated). */
const ORDER_STATUS_LABEL = { Pending: "Placed", Confirmed: "Confirmed", Processing: "Processing", Shipped: "Shipped", Delivered: "Delivered", Cancelled: "Cancelled" };
var _remoteStatus = {};           // status-only records for orders that are not saved in this browser
var _trackUnsubs = {};            // orderId -> stop function

/* Editable site copy — change defaults in js/site-config.js (SITE_CONTENT_DEFAULTS). */
let SITE = { ...SITE_CONTENT_DEFAULTS };

/* ---------- STATE (persisted) ---------- */
const Store = {
  get cart(){ try { return JSON.parse(localStorage.getItem("aj_cart")||"[]"); } catch(e){ return []; } },
  set cart(v){ try { localStorage.setItem("aj_cart", JSON.stringify(v)); } catch(e){} updateBadges(); },
  get wishlist(){ try { return JSON.parse(localStorage.getItem("aj_wishlist")||"[]"); } catch(e){ return []; } },
  set wishlist(v){ try { localStorage.setItem("aj_wishlist", JSON.stringify(v)); } catch(e){} updateBadges(); },
  get orders(){ try { const o = JSON.parse(localStorage.getItem("aj_orders")||"[]"); return Array.isArray(o) ? o : []; } catch(e){ return []; } },
  set orders(v){ try { localStorage.setItem("aj_orders", JSON.stringify(Array.isArray(v) ? v : [])); } catch(e){} },
  get user(){ try { return JSON.parse(localStorage.getItem("aj_user")||"null"); } catch(e){ return null; } },
  set user(v){ try { localStorage.setItem("aj_user", JSON.stringify(v)); } catch(e){} },
  get buyNowItem(){ try { return JSON.parse(sessionStorage.getItem("aj_buy_now")||"null"); } catch(e){ return null; } },
  set buyNowItem(v){ try { if(v) sessionStorage.setItem("aj_buy_now", JSON.stringify(v)); else sessionStorage.removeItem("aj_buy_now"); } catch(e){} },
};
window.Store = Store;

function findProduct(id){
  if(id == null) return null;
  const s = String(id).trim();
  return PRODUCTS.find(p => p && String(p.id).trim() === s);
}
function fmt(n){ if(n == null || isNaN(n)) return "-"; return "Rs " + Number(n).toLocaleString("en-IN"); }
function tintClass(p){ return "tint-" + (p.tint||"gold"); }
function trackEvent(name, params={}){
  if(typeof gtag === "function" && AJ_GA4_MEASUREMENT_ID !== "G-XXXXXXXXXX") gtag("event", name, params);
  try {
    if(typeof window.clarity === "function") window.clarity("event", name);
  } catch(e){}
}
function updateSEOMetadata(path, params){
  try {
    let title = "AJ Smiles For Miles — Custom Photo Frames & Personalised Gifts";
    let desc = "Your one-stop custom gifting store. Personalised photo frames, custom gifts, and corporate & return gifts with fast delivery across India & worldwide.";
    let canonical = "https://www.ajsmilesformiles.example/";

    // Remove any previously injected dynamic product/breadcrumb schemas
    document.querySelectorAll("script[data-dynamic-seo='true']").forEach(s => s.remove());

    if(path === "shop"){
      const cat = params?.get("category");
      const occ = params?.get("occasion");
      const newOnly = params?.get("new") === "1";
      const q = params?.get("q") || params?.get("search");

      if(cat){
        const catObj = getAllCategories().find(c => c.id === cat);
        const name = catObj ? catObj.name : (cat.charAt(0).toUpperCase() + cat.slice(1));
        title = `${name} | AJ Smiles For Miles`;
        desc = `Explore our ${name.toLowerCase()} collection at AJ Smiles For Miles — personalised photo frames and gifts delivered across India & worldwide.`;
        canonical = `https://www.ajsmilesformiles.example/#/shop?category=${encodeURIComponent(cat)}`;
      } else if(occ){
        const occObj = getAllOccasions().find(o => o.id === occ);
        const name = occObj ? occObj.name : (occ.charAt(0).toUpperCase() + occ.slice(1));
        title = `${name} Gifts | AJ Smiles For Miles`;
        desc = `Discover custom photo frames for ${name.toLowerCase()} at AJ Smiles For Miles. Made with love and delivered across India.`;
        canonical = `https://www.ajsmilesformiles.example/#/shop?occasion=${encodeURIComponent(occ)}`;
      } else if(newOnly){
        title = `New Arrivals — Fresh Photo Frames | AJ Smiles For Miles`;
        desc = `Shop the latest custom photo frames and gifts at AJ Smiles For Miles.`;
        canonical = `https://www.ajsmilesformiles.example/#/shop?new=1`;
      } else if(q){
        title = `Search Results for “${q}” | AJ Smiles For Miles`;
        desc = `Browse photo frames matching “${q}” at AJ Smiles For Miles.`;
      } else {
        title = `Shop All Gifts | AJ Smiles For Miles`;
        desc = `Browse our full catalogue of custom photo frames, gifts and corporate & return gifts.`;
        canonical = `https://www.ajsmilesformiles.example/#/shop`;
      }
    } else if(path === "product"){
      const id = params?.get("id");
      const prod = findProduct(id);
      if(prod){
        title = `${prod.name} | AJ Smiles For Miles`;
        const cleanDesc = (prod.desc || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        desc = cleanDesc.slice(0, 160) || `Buy ${prod.name} online at AJ Smiles For Miles — personalised photo frames made with love.`;
        canonical = `https://www.ajsmilesformiles.example/#/product?id=${encodeURIComponent(prod.id)}`;

        // Dynamic Product JSON-LD Schema
        const prodSchema = {
          "@context": "https://schema.org/",
          "@type": "Product",
          "name": prod.name,
          "image": [prod.image || "https://www.ajsmilesformiles.example/assets/logo.png"],
          "description": cleanDesc || prod.name,
          "sku": prod.id,
          "offers": {
            "@type": "Offer",
            "url": window.location.href,
            "priceCurrency": "INR",
            "price": prod.price || 0,
            "availability": prod.inStock !== false ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            "seller": {
              "@type": "Organization",
              "name": "AJ Smiles For Miles"
            }
          }
        };

        const catObj = getAllCategories().find(c => c.id === prod.category);
        const catName = catObj ? catObj.name : "Gifts";

        // Dynamic BreadcrumbList JSON-LD Schema
        const breadcrumbSchema = {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.ajsmilesformiles.example/#/home" },
            { "@type": "ListItem", "position": 2, "name": catName, "item": `https://www.ajsmilesformiles.example/#/shop?category=${encodeURIComponent(prod.category || "")}` },
            { "@type": "ListItem", "position": 3, "name": prod.name }
          ]
        };

        const script1 = document.createElement("script");
        script1.type = "application/ld+json";
        script1.dataset.dynamicSeo = "true";
        script1.textContent = JSON.stringify(prodSchema);
        document.head.appendChild(script1);

        const script2 = document.createElement("script");
        script2.type = "application/ld+json";
        script2.dataset.dynamicSeo = "true";
        script2.textContent = JSON.stringify(breadcrumbSchema);
        document.head.appendChild(script2);
      }
    } else if(path === "about"){
      title = `About Our Story & Craft | AJ Smiles For Miles`;
      desc = `Learn about AJ Smiles For Miles: personalised photo frames made with love.`;
      canonical = `https://www.ajsmilesformiles.example/#/about`;
    } else if(path === "help" || path === "faq"){
      title = `Frequently Asked Questions (FAQ) & Support | AJ Smiles For Miles`;
      desc = `Find answers to common questions about orders, customization, shipping and gifts at AJ Smiles For Miles.`;
      canonical = `https://www.ajsmilesformiles.example/#/faq`;
    } else if(path === "policy"){
      const sec = params?.get("section") || "terms";
      const policyNames = {
        terms: "Terms of Service",
        privacy: "Privacy Policy",
        shipping: "Shipping & Delivery Policy",
        cancellation: "Cancellation & Refund Policy"
      };
      const polTitle = policyNames[sec] || "Customer Policy";
      title = `${polTitle} | AJ Smiles For Miles`;
      desc = `Read the official ${polTitle.toLowerCase()} for AJ Smiles For Miles customer orders.`;
      canonical = `https://www.ajsmilesformiles.example/#/policy?section=${encodeURIComponent(sec)}`;
    }

    // Apply document title
    document.title = title;

    // Apply Meta Description
    let metaDesc = document.querySelector("meta[name='description']");
    if(metaDesc) metaDesc.setAttribute("content", desc);

    // Apply Canonical
    let linkCanon = document.querySelector("link[rel='canonical']");
    if(linkCanon) linkCanon.setAttribute("href", canonical);

    // Apply Open Graph
    let ogTitle = document.querySelector("meta[property='og:title']");
    if(ogTitle) ogTitle.setAttribute("content", title);
    let ogDesc = document.querySelector("meta[property='og:description']");
    if(ogDesc) ogDesc.setAttribute("content", desc);
    let ogUrl = document.querySelector("meta[property='og:url']");
    if(ogUrl) ogUrl.setAttribute("content", canonical);

    // Apply Twitter Card
    let twTitle = document.querySelector("meta[name='twitter:title']");
    if(twTitle) twTitle.setAttribute("content", title);
    let twDesc = document.querySelector("meta[name='twitter:description']");
    if(twDesc) twDesc.setAttribute("content", desc);

  } catch(e){
    console.warn("SEO update warning:", e);
  }
}

function trackPageView(path){
  try {
    if(typeof gtag === "function" && typeof AJ_GA4_MEASUREMENT_ID !== "undefined" && AJ_GA4_MEASUREMENT_ID && AJ_GA4_MEASUREMENT_ID !== "G-XXXXXXXXXX"){
      gtag("event", "page_view", {
        page_title: document.title || "AJ Smiles For Miles",
        page_location: window.location.href,
        page_path: window.location.pathname + (window.location.hash || "")
      });
    }
    if(typeof window.clarity === "function"){
      window.clarity("set", "page", window.location.hash || "#/home");
    }
  } catch(e){}
}

function escHtml(str){
  return String(str || "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
const escapeHtml = escHtml;
const escAttr = escHtml;

function cleanProductDescription(desc){
  if(!desc) return "";
  let s = String(desc);
  s = s.replace(/<p>\s*Add a touch of traditional elegance with this beautiful handcrafted return gift\. Perfect for pooja ceremonies, weddings, festivals, housewarming, and meaningful milestones\.\s*<\/p>/gi, "");
  s = s.replace(/Add a touch of traditional elegance with this beautiful handcrafted return gift\. Perfect for pooja ceremonies, weddings, festivals, housewarming, and meaningful milestones\./gi, "");
  // Strip any leading empty paragraphs, line breaks, or &nbsp;
  s = s.replace(/^(?:\s*<p>(?:<br\s*\/?>|&nbsp;|\s)*<\/p>|\s*<br\s*\/?>|\s*&nbsp;)+/gi, "");
  // Also strip any trailing empty paragraphs
  s = s.replace(/(?:<p>(?:<br\s*\/?>|&nbsp;|\s)*<\/p>|<br\s*\/?>|&nbsp;|\s)+$/gi, "");
  // Ensure the very first heading doesn't have an unwanted top margin
  s = s.replace(/<h3([^>]*)margin:\s*16px 0 8px/gi, '<h3$1margin:0 0 8px');
  return s.trim();
}

function getAllCategories(){
  let base = (Array.isArray(SITE?.categories) && SITE.categories.length)
    ? SITE.categories
    : ((typeof CATEGORIES !== "undefined" && Array.isArray(CATEGORIES) && CATEGORIES.length) ? CATEGORIES : []);
  return base.map(c => {
    const overrideImg = SITE?.categoryImages?.[c.id] || "";
    return { ...c, image: overrideImg || c.image || "" };
  });
}

function renderRichText(text){
  if(!text) return "";
  let s = String(text).trim();
  if(!s) return "";

  // Convert markdown bold/italic/lists if markdown is present without HTML block tags
  if(!/<\/?(p|div|ul|ol|li|table|h[1-6]|span|mark|strong|em|b|i)\b/i.test(s)){
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*]+)\*([^*]|$)/g, '$1<em>$2</em>$3');

    // If single line string with no line breaks or list indicators, do not wrap in paragraph tag
    if(!s.includes("\n") && !/^[•\-\*]\s+/.test(s) && !/^\d+[\.\)]\s+/.test(s)){
      return s;
    }

    const blocks = s.split(/\n{2,}/);
    s = blocks.map(block => {
      const rawLines = block.split("\n").map(l => l.trim()).filter(Boolean);
      if(!rawLines.length) return "";
      const isBulletList = rawLines.every(l => /^[•\-\*]\s+/.test(l));
      if(isBulletList){
        const items = rawLines.map(l => `<li>${l.replace(/^[•\-\*]\s+/, "")}</li>`).join("");
        return `<ul class="pd-desc-list">${items}</ul>`;
      }
      const isNumList = rawLines.every(l => /^\d+[\.\)]\s+/.test(l));
      if(isNumList){
        const items = rawLines.map(l => `<li>${l.replace(/^\d+[\.\)]\s+/, "")}</li>`).join("");
        return `<ol class="pd-desc-list">${items}</ol>`;
      }
      return `<p>${rawLines.join("<br>")}</p>`;
    }).join("");
  }

  // Sanitize with DOMParser for security
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(s, "text/html");

    // Repair invalid list structures and ghost empty LIs
    doc.body.querySelectorAll('ul, ol').forEach(list => {
      Array.from(list.children).forEach(child => {
        if(child.tagName !== 'LI'){
          const nestedLis = child.querySelectorAll('li');
          if(nestedLis.length > 0){
            const inheritedStyle = child.getAttribute('style') || '';
            nestedLis.forEach(li => {
              if(inheritedStyle){
                const span = doc.createElement('span');
                span.setAttribute('style', inheritedStyle);
                while(li.firstChild) span.appendChild(li.firstChild);
                li.appendChild(span);
              }
              list.insertBefore(li, child);
            });
            child.remove();
          } else {
            if(!child.textContent || !child.textContent.trim()){
              child.remove();
            } else {
              const li = doc.createElement('li');
              list.insertBefore(li, child);
              li.appendChild(child);
            }
          }
        }
      });

      list.querySelectorAll('li').forEach(li => {
        const text = li.textContent.replace(/[\u200B\s]/g, '');
        if(!text && !li.querySelector('img, video, iframe')){
          li.remove();
        } else if(li.style && li.style.fontSize){
          const fsz = li.style.fontSize;
          li.style.fontSize = '';
          if(!li.getAttribute('style')) li.removeAttribute('style');
          const span = doc.createElement('span');
          span.style.fontSize = fsz;
          while(li.firstChild) span.appendChild(li.firstChild);
          li.appendChild(span);
        }
      });
    });

    const allowedTags = new Set(['B','STRONG','I','EM','U','S','STRIKE','DEL','SPAN','MARK','P','DIV','BR','UL','OL','LI','A','H1','H2','H3','H4','H5','H6','BLOCKQUOTE','TABLE','THEAD','TBODY','TR','TH','TD','PRE','CODE','HR','SUB','SUP']);
    const allowedStyles = new Set(['color','background','background-color','font-size','font-family','text-align','font-weight','font-style','text-decoration','letter-spacing','line-height','text-transform','margin','margin-top','margin-bottom','margin-left','margin-right','padding','padding-top','padding-bottom','padding-left','padding-right','border','border-radius','display','max-width','width']);

    function cleanNode(node){
      if(node.nodeType === Node.TEXT_NODE) return;
      if(node.nodeType === Node.ELEMENT_NODE){
        const tag = node.tagName.toUpperCase();
        if(tag === 'FONT'){
          const span = doc.createElement('span');
          if(node.getAttribute('color')) span.style.color = node.getAttribute('color');
          if(node.getAttribute('face')) span.style.fontFamily = node.getAttribute('face');
          if(node.getAttribute('size')){
            const sMap = { '1':'11px', '2':'13px', '3':'15px', '4':'18px', '5':'22px', '6':'28px' };
            span.style.fontSize = sMap[node.getAttribute('size')] || '15px';
          }
          while(node.firstChild) span.appendChild(node.firstChild);
          node.parentNode.replaceChild(span, node);
          cleanNode(span);
          return;
        }
        if(node.getAttribute('align')){
          const a = node.getAttribute('align').toLowerCase();
          if(['left','center','right','justify'].includes(a)){
            node.style.textAlign = a;
          }
          node.removeAttribute('align');
        }
        // Strip spans with no visible text (prevents empty red pills on blank lines)
        if(tag === 'SPAN' || tag === 'FONT'){
          const vis = node.textContent.replace(/[\u200B\uFEFF\s]/g, '');
          if(!vis && !node.querySelector('img, video, iframe, br')){
            node.remove();
            return;
          }
        }

        if(!allowedTags.has(tag)){
          const frag = doc.createDocumentFragment();
          while(node.firstChild) frag.appendChild(node.firstChild);
          node.parentNode.replaceChild(frag, node);
          return;
        }
        Array.from(node.attributes).forEach(attr=>{
          const name = attr.name.toLowerCase();
          if(tag === 'A' && (name === 'href' || name === 'target' || name === 'rel')){
            if(name === 'href' && (attr.value.trim().toLowerCase().startsWith('javascript:') || attr.value.trim().toLowerCase().startsWith('data:'))){
              node.removeAttribute('href');
            }
            if(name === 'target' && attr.value === '_blank'){
              node.setAttribute('rel', 'noopener noreferrer');
            }
          } else if(name === 'style'){
            const style = node.style;
            const isBlock = ['P','DIV','LI','UL','OL','H1','H2','H3','H4','H5','H6'].includes(tag);
            const kept = [];
            allowedStyles.forEach(prop => {
              if(isBlock && (prop === 'background' || prop === 'background-color')) return;
              const val = style.getPropertyValue(prop);
              if(val) kept.push(`${prop}:${val}`);
            });
            if(kept.length) node.setAttribute('style', kept.join(';'));
            else node.removeAttribute('style');
          } else {
            node.removeAttribute(name);
          }
        });
        Array.from(node.childNodes).forEach(cleanNode);
      } else {
        node.remove();
      }
    }
    Array.from(doc.body.childNodes).forEach(cleanNode);
    return doc.body.innerHTML;
  } catch(e){
    return s.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  }
}

function getAllOccasions(){
  const customOccs = Array.isArray(SITE?.occasions) ? SITE.occasions : [];
  const base = (typeof OCCASIONS !== "undefined" ? OCCASIONS : []).slice();
  const map = new Map();
  base.forEach(o => map.set(o.id, o));
  customOccs.forEach(o => {
    const existing = map.get(o.id) || {};
    map.set(o.id, { ...existing, ...o });
  });
  return Array.from(map.values());
}

function sanitizeReviewSubtitle(loc){
  if(!loc) return "Bengaluru · Verified Buyer";
  let s = String(loc);
  s = s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/gi, "");
  s = s.replace(/\+?91[\s\-\.]*\d+/gi, "");
  s = s.replace(/\+?\d[\d\s\-()]{4,}\d/g, "");
  s = s.replace(/Customer\s*\([^\)]*\)/gi, "");
  s = s.replace(/Verified\s+Buyer/gi, "");
  s = s.replace(/^[\s,·\-\/]+|[\s,·\-\/]+$/g, "").trim();
  if(!s || s.toLowerCase() === "customer" || s.toLowerCase() === "ajsmiles customer" || s.length < 3) return "Bengaluru · Verified Buyer";
  return s;
}

function sanitizeReviewAuthor(name){
  if(!name) return "Valued Customer";
  let s = String(name);
  s = s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/gi, "");
  s = s.replace(/\+?91[\s\-\.]*\d+/gi, "");
  s = s.replace(/\+?\d[\d\s\-()]{4,}\d/g, "");
  s = s.replace(/^[\s,·\-\/]+|[\s,·\-\/]+$/g, "").trim();
  return s || "Valued Customer";
}

/* ---------- SIZE-BASED PRICING HELPER ---------- */
function getProductPrice(p, size){
  if(!p) return 0;
  if(size && p.sizePrices && typeof p.sizePrices === "object" && p.sizePrices[size] != null){
    const sp = Number(p.sizePrices[size]);
    if(!isNaN(sp) && sp > 0) return sp;
  }
  if(size && Array.isArray(p.sizePricing)){
    const found = p.sizePricing.find(item => String(item.size).trim().toLowerCase() === String(size).trim().toLowerCase());
    if(found && !isNaN(Number(found.price)) && Number(found.price) > 0) return Number(found.price);
  }
  return Number(p.price) || 0;
}

function getProductMrp(p, size){
  if(!p) return null;
  if(size && p.sizeMrps && typeof p.sizeMrps === "object" && p.sizeMrps[size] != null){
    const sm = Number(p.sizeMrps[size]);
    if(!isNaN(sm) && sm > 0) return sm;
  }
  if(size && Array.isArray(p.sizePricing)){
    const found = p.sizePricing.find(item => String(item.size).trim().toLowerCase() === String(size).trim().toLowerCase());
    if(found){
      if(!isNaN(Number(found.mrp)) && Number(found.mrp) > 0) return Number(found.mrp);
      return null;
    }
  }
  if(size && ((Array.isArray(p.sizes) && p.sizes.length > 0) || (p.sizePrices && Object.keys(p.sizePrices).length > 0))){
    return null;
  }
  return p.mrp ? Number(p.mrp) : null;
}

/* ---------- CART OPERATIONS ---------- */
function addToCart(id, qty=1, customNote="", size="", showToast=true){
  const product = findProduct(id);
  const minQty = Math.max(1, Number(product?.minQuantity) || 1);
  if(qty < minQty){
    qty = minQty;
  }
  const sizes = Array.isArray(product?.sizes) ? product.sizes.filter(Boolean) : [];
  if(!size && sizes.length > 0){
    size = sizes[0];
  }
  const cart = Store.cart;
  const existing = cart.find(l => l.id===id && l.note===customNote && l.size===size);
  if(existing){ existing.qty += qty; }
  else{ cart.push({ id, qty, note:customNote, ...(size ? { size } : {}) }); }
  Store.cart = cart;
  const unitPrice = getProductPrice(product, size);
  if(product) trackEvent("add_to_cart", { currency:"INR", value:Number(unitPrice)*qty, items:[{ item_id:product.id, item_name:product.name, price:Number(unitPrice), quantity:qty }] });
  if(showToast){
    if(minQty > 1 && qty === minQty && (!existing || existing.qty === minQty)){
      toast(`Added ${qty} items (min. order: ${minQty}) to cart`, "checkCircle");
    } else {
      toast("Added to your cart", "checkCircle");
    }
  }
}
function removeFromCart(idx){ const cart=Store.cart; cart.splice(idx,1); Store.cart=cart; renderCartDrawer(); }
function getBulkDiscountPercent(qty){
  return 0;
}

function getLinePrice(price, qty){
  const disc = getBulkDiscountPercent(qty);
  const unit = disc ? Math.round(price * (1 - disc / 100)) : price;
  return { unitPrice: unit, totalPrice: unit * qty, discountPercent: disc, savings: (price - unit) * qty };
}

function changeQty(idx, delta){
  const cart = Store.cart;
  const line = cart[idx];
  if(!line) return;
  const p = findProduct(line.id);
  const minQty = Math.max(1, Number(p?.minQuantity) || 1);
  if(delta < 0 && line.qty <= minQty){
    toast(`Minimum purchase quantity for ${p ? p.name : 'this item'} is ${minQty}`, "info");
    return;
  }
  cart[idx].qty = Math.max(minQty, cart[idx].qty + delta);
  Store.cart = cart; renderCartDrawer();
}
function cartTotals(){
  const cart = Store.cart;
  let totalSavings = 0;
  const subtotal = cart.reduce((s,l)=>{
    const p = findProduct(l.id);
    if(!p) return s;
    const basePrice = getProductPrice(p, l.size);
    const calc = getLinePrice(basePrice, l.qty);
    totalSavings += calc.savings;
    return s + calc.totalPrice;
  }, 0);
  return { subtotal, total: subtotal, count: cart.reduce((s,l)=>s+l.qty,0), totalSavings };
}

function checkoutItemsTotals(items){
  const list = Array.isArray(items) ? items : [];
  let totalSavings = 0;
  const subtotal = list.reduce((s,l)=>{
    const p = findProduct(l.id);
    if(!p) return s;
    const basePrice = getProductPrice(p, l.size);
    const calc = getLinePrice(basePrice, l.qty);
    totalSavings += calc.savings;
    return s + calc.totalPrice;
  }, 0);
  return { subtotal, total: subtotal, count: list.reduce((s,l)=>s+l.qty,0), totalSavings };
}

/* ---- coupons: one applied coupon at a time; the discount is always recomputed from the current subtotal ---- */
function computeCouponOff(c, subtotal){
  if(!c || !(subtotal > 0) || subtotal < (Number(c.minOrder) || 0)) return 0;
  let off = c.type === "flat" ? Number(c.value) : Math.round(subtotal * Number(c.value) / 100);
  if(c.type !== "flat" && Number(c.maxDiscount) > 0) off = Math.min(off, Number(c.maxDiscount));
  return Math.max(0, Math.min(Math.round(off) || 0, subtotal - 1));
}
function couponOff(subtotal){
  if(window.__fixedCouponOff != null) return window.__fixedCouponOff;     // finishing an already-paid order
  return computeCouponOff(window.__coupon, subtotal);
}
function payableSubtotal(totals){ return totals.subtotal - couponOff(totals.subtotal); }
function updateCouponUI(){
  const totals = getCheckoutContext().totals, off = couponOff(totals.subtotal), c = window.__coupon;
  const row = document.getElementById("checkoutCouponRow"), msg = document.getElementById("couponMsg"), input = document.getElementById("couponInput"), btn = document.getElementById("couponBtn");
  if(row){
    row.style.display = off > 0 ? "flex" : "none";
    const l = document.getElementById("checkoutCouponLabel"), a = document.getElementById("checkoutCouponAmt");
    if(l) l.textContent = c ? "Coupon (" + c.code + ")" : "Coupon";
    if(a) a.textContent = "–" + fmt(off);
  }
  if(input && c){ input.value = c.code; input.readOnly = true; }
  if(input && !c){ input.readOnly = false; }
  if(btn){ btn.textContent = c ? "Remove" : "Apply"; btn.setAttribute("onclick", c ? "removeCoupon()" : "applyCouponCode()"); }
  if(msg){
    if(c && off > 0){ msg.textContent = "Coupon applied — you save " + fmt(off); msg.className = "coupon-msg ok"; }
    else if(c && (Number(c.minOrder) || 0) > totals.subtotal){ msg.textContent = "Add " + fmt((Number(c.minOrder) || 0) - totals.subtotal) + " more to use " + c.code; msg.className = "coupon-msg"; }
  }
}
window.applyCouponCode = async function(){
  const input = document.getElementById("couponInput"), msg = document.getElementById("couponMsg");
  const code = String(input ? input.value : "").trim().toUpperCase();
  const say = (t, ok) => { if(msg){ msg.textContent = t; msg.className = "coupon-msg" + (ok ? " ok" : " err"); } };
  if(!/^[A-Z0-9_-]{3,20}$/.test(code)){ say("Enter a valid coupon code"); return; }
  if(!window.AJ_CLOUD || !window.AJ_CLOUD.getCoupon){ say("Coupons are unavailable right now"); return; }
  say("Checking…");
  let c = null;
  try { c = await window.AJ_CLOUD.getCoupon(code); } catch(e){ say("Could not check the coupon. Please try again."); return; }
  const today = new Date(); const ymd = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
  if(!c || c.active === false){ say("This coupon code is not valid"); return; }
  if(c.expiresAt && String(c.expiresAt).slice(0, 10) < ymd){ say("This coupon has expired"); return; }
  const subtotal = getCheckoutContext().totals.subtotal;
  if(subtotal < (Number(c.minOrder) || 0)){ say("This coupon needs an order of at least " + fmt(c.minOrder)); return; }
  window.__coupon = { code: code, type: c.type === "flat" ? "flat" : "percent", value: Number(c.value) || 0, minOrder: Number(c.minOrder) || 0, maxDiscount: Number(c.maxDiscount) || 0 };
  updateCouponUI();
  if(window.__refreshCheckoutTotals) window.__refreshCheckoutTotals();
};
window.removeCoupon = function(){
  window.__coupon = null;
  const input = document.getElementById("couponInput"), msg = document.getElementById("couponMsg");
  if(input){ input.value = ""; input.readOnly = false; }
  if(msg){ msg.textContent = ""; msg.className = "coupon-msg"; }
  updateCouponUI();
  if(window.__refreshCheckoutTotals) window.__refreshCheckoutTotals();
};

function getCheckoutContext(){
  if(window.__recoverCtx) return { isBuyNow: false, recovered: true, items: window.__recoverCtx.items, totals: window.__recoverCtx.totals };   // finishing an order whose payment already went through
  const isBuyNow = !!Store.buyNowItem;
  const items = isBuyNow ? [Store.buyNowItem] : Store.cart;
  const totals = checkoutItemsTotals(items);
  return { isBuyNow, items, totals };
}

function toggleWishlist(id){
  let wl = Store.wishlist;
  if(wl.includes(id)){ wl = wl.filter(x=>x!==id); toast("Removed from wishlist","heart"); }
  else{ wl.push(id); toast("Saved to wishlist","heartFill"); }
  Store.wishlist = wl;
  document.querySelectorAll(`[data-wish="${id}"]`).forEach(btn=>{
    const saved = Store.wishlist.includes(id);
    btn.classList.toggle("active", saved);
    btn.innerHTML = icon(saved ? "heartFill" : "heart") + (btn.classList.contains("wish-action") ? `<span>${saved ? "Saved" : "Wishlist"}</span>` : "");
    if(btn.classList.contains("wish-action")){
      btn.setAttribute("aria-label", saved ? "Remove from wishlist" : "Save to wishlist");
      btn.setAttribute("title", saved ? "Remove from wishlist" : "Save to wishlist");
    }
  });
}
function updateBadges(){
  const distinctCount = Array.isArray(Store.cart) ? Store.cart.length : 0;
  document.querySelectorAll(".cart-count").forEach(el=> el.textContent = distinctCount);
  document.querySelectorAll(".wish-count").forEach(el=> el.textContent = Store.wishlist.length);
}

/* ---------- TOAST ---------- */
function toast(msg, iconName="checkCircle"){
  let t = document.getElementById("toast");
  if(!t){ t = document.createElement("div"); t.id="toast"; t.className="toast"; document.body.appendChild(t); }
  t.innerHTML = icon(iconName) + "<span>"+msg+"</span>";
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(()=> t.classList.remove("show"), 2400);
}

/* ---------- SPARKLE RAIN ---------- */
function mountSparkles(container, count=22){
  container.innerHTML="";
  for(let i=0;i<count;i++){
    const s = document.createElement("span");
    s.className="sparkle";
    s.style.left = Math.random()*100 + "%";
    s.style.animationDuration = (4+Math.random()*4).toFixed(2)+"s";
    s.style.animationDelay = (Math.random()*6).toFixed(2)+"s";
    const size = 3 + Math.random()*5;
    s.style.width = size+"px"; s.style.height = size+"px";
    container.appendChild(s);
  }
}

/* ---------- MARQUEE ---------- */
let MARQUEE_MSGS = [ ...SITE_CONTENT_DEFAULTS.marqueeMessages ];
function parseMarqueeList(msgs){
  if(!msgs) return [ ...SITE_CONTENT_DEFAULTS.marqueeMessages ];
  if(!Array.isArray(msgs)) msgs = [msgs];
  const out = [];
  msgs.forEach(m => {
    if(typeof m === "string"){
      const parts = m.split(/[,\n]+/).map(s=>s.trim()).filter(Boolean);
      out.push(...parts);
    } else if(m){
      out.push(String(m).trim());
    }
  });
  return out.length ? out : [ ...SITE_CONTENT_DEFAULTS.marqueeMessages ];
}
function mountMarquee(){
  const track = document.getElementById("marqueeTrack");
  if(!track) return;
  const list = parseMarqueeList(MARQUEE_MSGS);
  const items = [...list, ...list].map(m => {
    let clean = renderRichText(m).trim();
    clean = clean.replace(/^<p[^>]*>/i, '').replace(/<\/p>$/i, '').replace(/^<div[^>]*>/i, '').replace(/<\/div>$/i, '');
    return `<span>${clean}</span>`;
  }).join("");
  track.innerHTML = items;
}

/* =========================================================
   ROUTER
   ========================================================= */
let routeHistory = [];
function recordRoute(){
  const cur = location.hash || "#/home";
  if(!routeHistory.length || routeHistory[routeHistory.length - 1] !== cur){
    routeHistory.push(cur);
    if(routeHistory.length > 30) routeHistory.shift();
  }
}

function goBackPage(currentPath){
  const cur = location.hash.replace(/^#\/?/, "").split("?")[0];
  if(currentPath === "account" || cur === "account"){
    location.hash = "#/home";
    return;
  }
  if(routeHistory.length > 1){
    routeHistory.pop();
    const prev = routeHistory.pop() || "#/home";
    location.hash = prev;
    return;
  }
  if(window.history.length > 1){
    window.history.back();
    setTimeout(()=>{
      if(location.hash.replace(/^#\/?/, "").split("?")[0] === cur){
        location.hash = "#/home";
      }
    }, 120);
  } else {
    location.hash = "#/home";
  }
}
window.goBackPage = goBackPage;

function parseRoute(){
  let path = "home";
  let qs = "";

  if(location.hash && location.hash !== "#" && location.hash !== "#/"){
    const cleanHash = location.hash.replace(/^#\/?/, "");
    const parts = cleanHash.split("?");
    path = parts[0] || "home";
    qs = parts[1] || "";
  } else {
    const cleanPath = location.pathname.replace(/^\/+|\/+$/g, "");
    if(cleanPath && cleanPath !== "index.html"){
      path = cleanPath;
      qs = location.search.replace(/^\?/, "");
    }
  }

  if(path === "returns" || path === "refunds"){
    qs = "p=shipping";
    path = "policy";
  } else if(["terms", "privacy", "shipping"].includes(path)){
    qs = `p=${path}`;
    path = "policy";
  }

  const params = new URLSearchParams(qs);
  return { path: path || "home", params };
}
function go(hash){ location.hash = hash; }

function navigateShopAll(event){
  if(event) event.preventDefault();
  closeMobileNav();
  if(location.hash === "#/shop"){
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    location.hash = "#/shop";
  }
}
window.navigateShopAll = navigateShopAll;

function filterShopCategory(catId, event){
  if(event) event.preventDefault();
  closeMobileNav();
  const target = catId ? `#/shop?category=${encodeURIComponent(catId)}` : "#/shop";
  if(location.hash === target){
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    location.hash = target;
  }
}
window.filterShopCategory = filterShopCategory;

function filterShopOccasion(occId, event){
  if(event) event.preventDefault();
  closeMobileNav();
  const target = occId ? `#/shop?occasion=${encodeURIComponent(occId)}` : "#/shop";
  if(location.hash === target){
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    location.hash = target;
  }
}
window.filterShopOccasion = filterShopOccasion;

window.addEventListener("hashchange", render);
let _appInitialized = false;
function safeInit(){
  if(_appInitialized) return;
  _appInitialized = true;
  init();
}
// Start once every deferred script has run (DOMContentLoaded), so cloud.js has already painted the cached catalogue and the product / checkout pages never render against an empty list.
// Starting from inside this file (while it is still being evaluated) made routes that use const/let declared further down crash on a refresh.
if(document.readyState === "complete"){
  safeInit();
} else {
  window.addEventListener("DOMContentLoaded", safeInit);
  window.addEventListener("load", safeInit);   // safety net; safeInit only ever runs once
}

/* =========================================================
   PROTECTION SUITE: ANTI-SCREENSHOT & ANTI-IMAGE-THEFT
   ========================================================= */
function initAntiScreenshotProtection(){
  // 1. Prevent right-click context menu on images and product cards
  document.addEventListener("contextmenu", (e) => {
    if(e.target.closest("input, textarea, select")) return;
    const isProtected = e.target.closest(".product-card, .pd-media, .pd-image-section, .hero-carousel-section, .hero-spotlight-section, .royal-cat-grid, img");
    if(isProtected){
      e.preventDefault();
      toast("Image copying and saving are protected on this site.", "info");
      return false;
    }
  }, { passive: false });

  // 2. Prevent dragging images
  document.addEventListener("dragstart", (e) => {
    if(e.target.tagName === "IMG" || e.target.closest("img")){
      e.preventDefault();
      return false;
    }
  }, { passive: false });

  // 3. Intercept PrintScreen and common capture shortcuts
  function handleScreenshotAttempt(){
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText("").catch(() => {});
    }
    document.body.classList.add("anti-screenshot-flash");
    setTimeout(() => {
      document.body.classList.remove("anti-screenshot-flash");
    }, 1200);
    toast("Screenshots and screen capture are restricted on this website.", "alert");
  }

  window.addEventListener("keyup", (e) => {
    if(e.key === "PrintScreen" || e.keyCode === 44){
      handleScreenshotAttempt();
    }
  });

  window.addEventListener("keydown", (e) => {
    if(e.key === "PrintScreen" || e.keyCode === 44){
      handleScreenshotAttempt();
      e.preventDefault();
    }
    if((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P' || e.key === 's' || e.key === 'S')){
      e.preventDefault();
      handleScreenshotAttempt();
    }
  });

  // 4. Obscure catalog & product imagery when window loses focus (e.g. Snipping Tool Win+Shift+S)
  window.addEventListener("blur", () => {
    document.body.classList.add("anti-screenshot-blur");
  });
  window.addEventListener("focus", () => {
    document.body.classList.remove("anti-screenshot-blur");
  });
  document.addEventListener("visibilitychange", () => {
    if(document.hidden){
      document.body.classList.add("anti-screenshot-blur");
    } else {
      document.body.classList.remove("anti-screenshot-blur");
    }
  });
}

function init(){
  try {
    const sp = new URLSearchParams(window.location.search);
    if(sp.has("name") && sp.has("phone")){
      const u = Store.user || {};
      const addr = u.address || {};
      u.name = sp.get("name") || u.name || "";
      u.phone = sp.get("phone") || u.phone || "";
      u.email = sp.get("email") || u.email || "";
      addr.line = sp.get("address") || addr.line || "";
      addr.city = sp.get("city") || addr.city || "";
      addr.state = sp.get("state") || addr.state || "";
      addr.pincode = sp.get("pincode") || addr.pincode || "";
      addr.name = u.name;
      addr.phone = u.phone;
      u.address = addr;
      Store.user = u;
      const cleanUrl = window.location.pathname + "#/checkout";
      window.history.replaceState({}, document.title, cleanUrl);
      location.hash = "#/checkout";
    }
  } catch(e){}

  mountMarquee();
  bindGlobalUI();
  pruneUnavailableItems();
  updateBadges();
  render();
  applySiteContentToDOM();
  initEntranceLoginPopup();
  initSocialProofNotifications();
  initAntiScreenshotProtection();
}

function applySiteContentToDOM(){
  const waHref = contactHref("Hi AJ Smiles For Miles, I'd like to know more about your custom photo frames.");

  document.querySelectorAll("#waFloat, .footer-social a[aria-label*='WhatsApp'], .mobile-social-row a[aria-label*='WhatsApp']").forEach(a=>{
    a.href = waHref;
    a.classList.toggle("is-whatsapp", hasWhatsApp());
    a.setAttribute("aria-label", hasWhatsApp() ? "WhatsApp" : "Message us on Instagram");
    const svgHost = a.querySelector(".ico") || a;
    if(svgHost) svgHost.innerHTML = ICONS[contactIconName()] || svgHost.innerHTML;
  });
  document.querySelectorAll("a[aria-label='Instagram']").forEach(a=> a.href = SHOP_INSTAGRAM);
  document.querySelectorAll("a[aria-label='Facebook']").forEach(a=>{
    if(SHOP_FACEBOOK){ a.href = SHOP_FACEBOOK; } else { a.closest("a")?.remove(); }
  });

  // Desktop & Mobile email links — only shown once the client provides a real email
  document.querySelectorAll(".footer-enquiry a[href^='mailto:'], .mobile-enquiry-line a[href^='mailto:']").forEach(a => {
    if(SHOP_EMAIL){ a.href = `mailto:${SHOP_EMAIL}`; a.textContent = SHOP_EMAIL; }
    else { a.closest("p")?.remove(); }
  });

  // Desktop & Mobile phone links — only shown once the client provides a real number
  document.querySelectorAll(".footer-enquiry a[href^='tel:'], .mobile-enquiry-line a[href^='tel:']").forEach(a => {
    if(hasWhatsApp()){
      const phoneDisplay = `+91 ${SHOP_WHATSAPP.length === 12 && SHOP_WHATSAPP.startsWith("91") ? SHOP_WHATSAPP.slice(2) : SHOP_WHATSAPP}`;
      a.href = `tel:+${SHOP_WHATSAPP}`;
      a.textContent = phoneDisplay;
    } else {
      a.closest("p")?.remove();
    }
  });

  const footerAbout = document.getElementById("footerAbout");
  if(footerAbout && SITE.footerAbout) footerAbout.textContent = SITE.footerAbout;
  const footerAccDesc = document.querySelector(".footer-accordion-desc");
  if(footerAccDesc && SITE.footerAbout) footerAccDesc.textContent = SITE.footerAbout;

  const footerContact = document.getElementById("footerContact");
  if(footerContact){
    const waLine = hasWhatsApp()
      ? `<a href="${waHref}" target="_blank" rel="noopener">WhatsApp Us</a>`
      : `<a href="${SHOP_INSTAGRAM}" target="_blank" rel="noopener">Message us on Instagram</a>`;
    const emailLine = SHOP_EMAIL ? `<br><a href="mailto:${SHOP_EMAIL}">Email Us</a>` : "";
    footerContact.innerHTML = waLine + emailLine;
  }

  // "Visit Our Store" footer block — address, both numbers, email & directions
  document.querySelectorAll(".footer-store-address").forEach(el => { if(SHOP_ADDRESS) el.textContent = SHOP_ADDRESS; });
  document.querySelectorAll(".footer-store-phone1").forEach(a => { if(hasWhatsApp()) a.href = `tel:+${SHOP_WHATSAPP}`; else a.remove(); });
  document.querySelectorAll(".footer-store-phone2").forEach(a => { if(SHOP_PHONE) a.href = `tel:+${SHOP_PHONE}`; else a.remove(); });
  document.querySelectorAll(".footer-store-email").forEach(a => { if(SHOP_EMAIL) a.href = `mailto:${SHOP_EMAIL}`; else a.remove(); });
  document.querySelectorAll(".footer-directions-btn").forEach(a => { if(SHOP_MAP_URL) a.href = SHOP_MAP_URL; });

  const tfRaw = Array.isArray(SITE.trustFeatures) ? SITE.trustFeatures : (SITE_CONTENT_DEFAULTS?.trustFeatures || []);
  let tf = tfRaw.filter(item => {
    if(!item) return false;
    const title = (item.title || "").trim().toLowerCase();
    if(!title || title === "na") return false;
    if(title.includes("3day") || title.includes("3 days") || title.includes("return policy")) return false;
    return true;
  });
  if(!Array.isArray(SITE.trustFeatures)){
    const hasSupport = tf.some(b => b.showLinks || b.id === "support" || b.id === "trust_5" || (b.title && b.title.toLowerCase().includes("support")) || (b.subtitle && b.subtitle.toLowerCase().includes("email us")));
    if(!hasSupport){
      tf.push({
        id: "support",
        icon: "trustSupport",
        title: "Friendly Support",
        subtitle: "Message us on Instagram",
        showLinks: true
      });
    }
  }
  const siteTrustBar = document.getElementById("siteTrustBar");
  if(siteTrustBar){
    siteTrustBar.style.display = tf.length ? "" : "none";
  }
  const trustGrid = document.getElementById("trustBarGrid");
  if(trustGrid && Array.isArray(tf)){
    trustGrid.innerHTML = tf.map((item, idx) => {
      let iconHtml = "";
      if(item.image){
        iconHtml = `<img src="${item.image}" alt="${escapeHtml(item.title||'')}" loading="lazy">`;
      } else if(item.icon && typeof ICONS !== "undefined" && ICONS[item.icon]){
        iconHtml = ICONS[item.icon];
      }

      let title = (item.title && item.title.trim() && item.title.trim().toUpperCase() !== "NA")
        ? renderRichText(item.title.trim())
        : (idx === 3 || item.id === "support" || item.id === "trust_5" ? "Friendly Support" : "Authentic Quality");
      if(typeof title === "string" && title.toLowerCase().includes("expert assistance")) title = "Friendly Support";

      let subHtml = "";
      const isSupportBadge = item.showLinks || item.id === "support" || item.id === "trust_5" || (item.title && item.title.toLowerCase().includes("support")) || (item.subtitle && item.subtitle.toLowerCase().includes("email us"));
      if(isSupportBadge){
        subHtml = `
          <p class="trust-bar-sub trust-bar-links">
            ${SHOP_EMAIL ? `<a href="mailto:${SHOP_EMAIL}" id="trustLinkEmail">Email us</a>` : ""}
            ${hasWhatsApp() ? `<a href="tel:+${SHOP_WHATSAPP}" id="trustLinkPhone">Call us</a>` : ""}
            <a href="${waHref}" target="_blank" rel="noopener" id="trustLinkWa">${hasWhatsApp() ? "Whatsapp us" : "Message us on Instagram"}</a>
          </p>`;
      } else {
        subHtml = `<p class="trust-bar-sub" id="trustSub${idx}">${renderRichText(item.subtitle || "")}</p>`;
      }

      return `
        <div class="trust-bar-item">
          ${iconHtml ? `<div class="trust-bar-icon">${iconHtml}</div>` : ""}
          <h4 class="trust-bar-title" id="trustTitle${idx}">${title}</h4>
          ${subHtml}
        </div>`;
    }).join("");
  }
  const tWa = document.getElementById("trustLinkWa");
  if(tWa) { tWa.href = waHref; }

  // Rate Us Banner Strip dynamic site content
  const stripEl = document.getElementById("rateUsBannerStrip");
  if(stripEl){
    if(SITE.rateStripVisible === false){
      stripEl.style.display = "none";
    } else {
      stripEl.style.display = "";
      const eyebrowEl = document.getElementById("rateStripEyebrow");
      if(eyebrowEl && SITE.rateStripEyebrow) eyebrowEl.innerHTML = renderRichText(SITE.rateStripEyebrow);
      const mainEl = document.getElementById("rateStripMain");
      if(mainEl && SITE.rateStripText) mainEl.innerHTML = renderRichText(SITE.rateStripText);
      const btnTextEl = document.getElementById("rateStripBtnText");
      if(btnTextEl && SITE.rateStripBtnText) btnTextEl.innerHTML = renderRichText(SITE.rateStripBtnText);
    }
  }
}

/* The page has CSS scroll-behavior:smooth, so a plain scrollTo() animates and is cut short when the page content is swapped (landing mid-page after clicking a nav link). Route changes must jump instantly. */
function jumpTo(y){ window.scrollTo({ top: y, left: 0, behavior: "instant" }); }

function render(opts){
  const soft = !!(opts && opts.soft === true);
  const keepY = soft ? (window.pageYOffset || 0) : 0;
  if(!soft){ closeMobileNav(); recordRoute(); }
  const { path, params } = parseRoute();
  const app = document.getElementById("app");
  if(!soft) jumpTo(0);

  let html = "";
  if(path==="home") html = viewHome();
  else if(path==="shop") html = viewShop(params);
  else if(path==="categories") { location.hash = "#/shop"; return; }
  else if(path==="about") html = viewAbout();
  else if(path==="product") html = viewProduct(params.get("id"));
  else if(path==="wishlist") html = viewWishlist();
  else if(path==="account") html = viewAccount();
  else if(path==="checkout") html = viewCheckout();
  else if(path==="track") html = viewTrack(params.get("id"));
  else if(path==="help" || path==="faq") html = viewHelp(params);
  else if(path==="policy") html = viewPolicy(params);
  else html = viewHome();

  if(path && path !== "home"){
    const isAccount = path === "account";
    const backHref = isAccount ? "#/home" : (routeHistory.length > 1 ? routeHistory[routeHistory.length - 2] : "#/home");
    const pageBackBar = `<div class="page-top-back-bar container">
      <a href="${backHref}" class="page-top-back-btn" onclick="goBackPage('${path}'); return false;" aria-label="Go back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
        <span>Back</span>
      </a>
    </div>`;
    html = pageBackBar + html;
  }

  app.innerHTML = html;

  if(!soft) updateSEOMetadata(path, params);
  highlightNav(path, params);
  afterRender(path, params);
  if(soft) jumpTo(keepY); else { jumpTo(0); trackPageView(path); }
}

/* Called by js/cloud.js whenever the live product list changes. Only the
   product-driven pages are redrawn (never checkout/account, so nothing a
   customer is typing gets wiped) and the scroll position is kept. */
function refreshProductViews(changedIds){
  const { path, params } = parseRoute();
  if(path === "checkout" && window.__checkoutWaiting){ window.__checkoutWaiting = false; render({ soft: true }); return; }   // the checkout was waiting for the catalogue
  if(["home", "shop", "product", "wishlist", "undefined", "", undefined].indexOf(path) === -1) return;
  // on a product page, leave the customer's chosen size / quantity alone unless that product itself changed
  if(path === "product" && Array.isArray(changedIds) && changedIds.indexOf(String(params.get("id")).trim()) === -1) return;
  render({ soft: true });
}
window.refreshProductViews = refreshProductViews;

/* Drops cart / wishlist lines whose product no longer exists. Only safe once
   the live product list has loaded, otherwise a slow connection would empty
   everyone's cart. */
function pruneUnavailableItems(){
  if(!window.__productsReady) return;
  Store.cart = Store.cart.filter(line => findProduct(line.id));
  Store.wishlist = Store.wishlist.filter(id => findProduct(id));
  updateBadges();
}
window.pruneUnavailableItems = pruneUnavailableItems;

function highlightNav(path, params){
  const isNew = path === "shop" && params?.get("new") === "1";
  document.querySelectorAll(".main-nav a, .mobile-nav a, .mobile-subnav-rail a").forEach(a=>{
    const hrefRoute = (a.getAttribute("href") || "").replace(/^#\/?/, "").split("?")[0];
    if(a.dataset.route === "new") {
      a.classList.toggle("active", isNew);
    } else if(a.dataset.route === "shop") {
      a.classList.toggle("active", path === "shop" && !isNew);
    } else if(a.dataset.route === "faq" || a.dataset.route === "help" || hrefRoute === "faq" || hrefRoute === "help") {
      a.classList.toggle("active", path === "faq" || path === "help");
    } else {
      a.classList.toggle("active", (a.dataset.route && a.dataset.route === path) || hrefRoute === path);
    }
  });
}

/* =========================================================
   VIEW: HOME
   ========================================================= */
function viewHome(){
  const explicitBestsellers = PRODUCTS.filter(p => {
    if(p.featuredBestseller === true) return true;
    const tags = (p.tags || []).map(t => String(t).toLowerCase());
    if(tags.includes("bestseller") || tags.includes("best-seller")) return true;
    const dLabels = (p.displayLabels || []).map(l => (typeof l === "object" ? l.name : String(l)).toLowerCase());
    if(dLabels.includes("bestseller") || dLabels.includes("best-seller")) return true;
    return false;
  });
  const homeProducts = explicitBestsellers.length
    ? explicitBestsellers
    : PRODUCTS.filter(p => p.featured || p.showOnHome !== false).slice(0, 8);
  const newIn = PRODUCTS.filter(p=>p.featuredNew || (p.tags||[]).map(String).some(tag=>tag.toLowerCase()==="new")).slice(0,8);

  const heroVals = Array.isArray(SITE.heroValues) ? SITE.heroValues : [
    { title: "Curated collections", subtitle: "For weddings, festivals and meaningful milestones" },
    { title: "Authentic Quality", subtitle: "Handcrafted brass, teak wood & eco weaves" },
    { title: "Made personal", subtitle: "Custom names, tags and ribbon details on every gift" }
  ];
  const heroCols = Math.max(1, heroVals.length);
  const heroMaxW = Math.min(1200, Math.max(760, heroCols * 260));

  const rawBanners = (Array.isArray(SITE.heroBanners) && SITE.heroBanners.length)
    ? SITE.heroBanners
    : (typeof DEFAULT_HERO_BANNERS !== "undefined" ? DEFAULT_HERO_BANNERS : []);

  const activeBanners = rawBanners
    .filter(b => b && b.isActive !== false)
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  const slides = activeBanners.length ? activeBanners : [
    {
      title: "Timeless Brass Craftsmanship",
      subtitle: "Discover beautifully handcrafted brass products.",
      buttonText: "Shop Brass",
      buttonLink: "#/shop?category=brass",
      category: "brass",
      image: "assets/brass_bells_1488x992.jpg"
    }
  ];

  const spDef = (SITE.heroSpotlight && typeof SITE.heroSpotlight === "object") ? SITE.heroSpotlight : {};
  const heroSp = {
    eyebrow: spDef.eyebrow || "AJ SMILES FOR MILES ❤️",
    heading: spDef.heading || "Gifts Made Personal. <em>Memories Made Forever.</em>",
    description: spDef.description || "Personalised Photo Frames | Customised Gifts | Corporate Gifts | Return Gifts",
    primaryBtnText: spDef.primaryBtnText || "Shop all frames",
    primaryBtnLink: spDef.primaryBtnLink || "#/shop",
    secondaryBtnText: spDef.secondaryBtnText || "New arrivals",
    secondaryBtnLink: spDef.secondaryBtnLink || "#/shop?new=1"
  };
  const heroPrices = PRODUCTS.map(p => Number(p.price)).filter(n => n > 0);
  const heroMinPrice = heroPrices.length ? Math.min(...heroPrices) : 0;
  const allCategories = getAllCategories();
  const catsMap = {};
  allCategories.forEach(c => { catsMap[c.id] = c.name; });

  return `
  <!-- ================= HERO STAGE: headline + framed carousel ================= -->
  <section class="hero-stage" id="heroStage">
    <div class="hero-stage-bg" aria-hidden="true"><span class="orb o1"></span><span class="orb o2"></span><span class="orb o3"></span></div>
    <div class="container hero-stage-grid">
      <div class="hero-spotlight-section">
        <div class="hero-spotlight-container">
          <div class="hero-spotlight-eyebrow"><i></i>${escapeHtml(heroSp.eyebrow)}</div>
          <h1 class="hero-spotlight-heading">${renderRichText(heroSp.heading)}</h1>
          <p class="hero-spotlight-desc">${renderRichText(heroSp.description)}</p>
          <div class="hero-spotlight-actions">
            <a href="${escAttr(heroSp.primaryBtnLink)}" class="hero-spotlight-btn-primary"><span>${escapeHtml(heroSp.primaryBtnText)}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg></a>
            <a href="${escAttr(heroSp.secondaryBtnLink)}" class="hero-spotlight-btn-secondary">${escapeHtml(heroSp.secondaryBtnText)}</a>
          </div>
          <ul class="hero-proof">
            <li><b>100+</b><span>frame designs</span></li>
            <li><b>Pan-India &amp; International</b><span>delivery</span></li>
            <li><b>Rs 150</b><span>starting price</span></li>
          </ul>
        </div>
      </div>
      <section class="hero-carousel-section" id="heroCarouselSection">
        <span class="hv-frame hv-frame-a" aria-hidden="true"></span><span class="hv-frame hv-frame-b" aria-hidden="true"></span>
    <div class="hero-carousel-wrapper" id="heroCarouselWrapper" tabindex="0" aria-label="Featured Collections Carousel">
      <div class="hero-carousel-track" id="heroCarouselTrack">
        ${slides.map((b, idx) => {
          const rawCat = b.category || "";
          const catName = catsMap[rawCat] || rawCat || "COLLECTION";
          const imgUrl = cleanProductImageUrl(b.image || "assets/brass_bells_1488x992.jpg");
          const btnText = b.buttonText || "Explore Collection";
          const btnLink = b.buttonLink || (rawCat ? `#/shop?category=${encodeURIComponent(rawCat)}` : "#/shop");
          const slideTitle = b.title || "Timeless Handcrafted Treasures";
          const slideDesc = b.subtitle || "";
          return `
          <div class="hero-carousel-slide${b.poster ? " is-poster" : ""} ${idx === 0 ? "active" : ""}" data-index="${idx}" role="group" aria-label="Slide ${idx + 1} of ${slides.length}" aria-hidden="${idx !== 0}">
            <div class="hero-slide-bg">
              <img src="${imgUrl}" alt="${escAttr(slideTitle)}" class="hero-slide-img" onerror="this.onerror=null; this.src='${IMG_FALLBACK}'" loading="${idx === 0 ? "eager" : "lazy"}">
              <div class="hero-slide-scrim"></div>
              <div class="sparkle-field hero-slide-sparkles"></div>
            </div>
            <div class="container hero-slide-content-wrap">
              <div class="hero-slide-content">
                <div class="hero-slide-category"><span class="gem">✦</span> ${escapeHtml(catName.toUpperCase())}</div>
                <h2 class="hero-slide-title">${renderRichText(slideTitle)}</h2>
                ${slideDesc ? `<p class="hero-slide-desc">${renderRichText(slideDesc)}</p>` : ""}
                ${btnText ? `
                <div class="hero-slide-actions">
                  <a href="${escAttr(btnLink)}" class="btn btn-primary hero-slide-btn">
                    <span>${escapeHtml(btnText)}</span>
                    <svg class="btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
                  </a>
                </div>` : ""}
              </div>
            </div>
          </div>`;
        }).join("")}
      </div>

      ${slides.length > 1 ? `
      <!-- Slide Indicator Dots -->
      <div class="hero-carousel-dots" id="heroDotsTrack" role="tablist">
        ${slides.map((_, i) => `<button class="hero-dot ${i === 0 ? "active" : ""}" data-slide="${i}" aria-label="Go to slide ${i + 1}" role="tab" aria-selected="${i === 0}"></button>`).join("")}
      </div>` : ""}
    </div>
        <div class="hero-float-chip" aria-hidden="true"><b>Made to order</b><span>personalised with your photos</span></div>
      </section>
    </div>
  </section>

  ${(() => {
    const cats = getAllCategories();
    if(!cats || !cats.length) return "";
    return `
  <!-- SHOP BY CATEGORY -->
  <section class="section category-section">
    <div class="container">
      <div class="royal-category-head">
        <span class="section-kicker">Collections</span>
        <h2 class="royal-cat-heading">${renderRichText(SITE.categoryHeading || "Shop by frame style")}</h2>
        <div class="royal-cat-subtitle">${renderRichText(SITE.categoryLead || "A frame for every kind of memory.")}</div>
      </div>
      <div class="royal-cat-grid">
        ${cats.map((c, ci) => {
          const tag = c.tag || c.subtitle || "Collection";
          const blurb = c.blurb || "";
          const img = c.image || ((SITE.categoryImages && SITE.categoryImages[c.id]) ? SITE.categoryImages[c.id] : (CATEGORY_DEFAULT_IMAGES[c.id] || ""));
          return `
            <a class="royal-cat-card" href="#/shop?category=${encodeURIComponent(c.id)}">
              <div class="royal-cat-circle-wrap">
                <div class="royal-cat-circle">
                  ${img ? `<img src="${img}" alt="${escapeHtml(c.name)}" loading="lazy" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">` : icon("gift")}
                </div>
                <span class="royal-cat-no" aria-hidden="true">${String(ci + 1).padStart(2, "0")}</span>
              </div>
              <div class="royal-cat-tag">${escapeHtml(tag)}</div>
              <h3 class="royal-cat-title">${escapeHtml(c.name)}</h3>
              ${blurb ? `<div class="royal-cat-blurb">${renderRichText(blurb)}</div>` : ""}
              <span class="royal-cat-link">Explore <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg></span>
            </a>
          `;
        }).join("")}
      </div>
    </div>
  </section>`;
  })()}

  ${SITE.hideBestsellers !== true ? `
  <!-- 1. HOMEPAGE BESTSELLERS (1st section requested) -->
  <section class="section bestsellers-section" style="padding-top:30px">
    <div class="container">
      <div class="section-head">
        <div><h2>${renderRichText(SITE.bestsellerHeading || "Bestsellers")}</h2><p>${renderRichText(SITE.bestsellerLead || "The pieces our customers reorder again and again.")}</p></div>
        <a href="#/shop?label=bestseller" class="see-all">View all →</a>
      </div>
      ${homeProducts.length ? `<div class="product-grid">${homeProducts.slice(0, 24).map(p=>productCard(p, true, explicitBestsellers.length ? "Bestseller" : (p.featuredBestseller ? "Bestseller" : null))).join("")}</div>` : `<div class="empty-state">${icon("gift")}<p>Products selected to show on home page will appear here.</p></div>`}
    </div>
  </section>` : ""}


  <!-- HOW IT WORKS -->
  <section class="section process-section" aria-labelledby="processHeading">
    <div class="container">
      <div class="process-head">
        <span class="section-kicker">How it works</span>
        <h2 id="processHeading">From your photo to your wall in <em>three steps</em></h2>
      </div>
      <ol class="process-steps">
        <li class="process-step"><span class="process-no">01</span><h3>Share your photos</h3><p>Pick a frame, then send us your photos and names on WhatsApp.</p></li>
        <li class="process-step"><span class="process-no">02</span><h3>Confirm your details</h3><p>We confirm your names, dates and photo choice with you before we start.</p></li>
        <li class="process-step"><span class="process-no">03</span><h3>We craft &amp; deliver</h3><p>Hand-finished, carefully packed and shipped across India and worldwide.</p></li>
      </ol>
    </div>
  </section>

  <!-- 2. SHOP BY BUDGET TIERS (2nd section requested) -->


  ${SITE.hideCatalog !== true ? (() => {
    const catalogProducts = PRODUCTS.filter(p => p.showOnHome === true || p.showInCatalog === true);
    if(!catalogProducts.length) return "";
    return `
  <!-- 3. HOMEPAGE CATALOG (3rd section requested) -->
  <section class="section catalog-section" style="padding-top:28px">
    <div class="container">
      <div class="section-head">
        <div>
          <h2>${renderRichText(SITE.catalogHeading || "Catalog")}</h2>
          <p>${renderRichText(SITE.catalogLead || "Custom photo frames for every occasion.")}</p>
        </div>
        <a href="#/shop" class="see-all">View all →</a>
      </div>
      <div class="product-grid">
        ${catalogProducts.slice(0, 24).map(p => productCard(p, true)).join("")}
      </div>
    </div>
  </section>`;
  })() : ""}

  ${SITE.hideNewArrivals !== true ? `
  <!-- 4. NEW ARRIVALS -->
  <section class="section" style="padding-top:24px">
    <div class="container">
      <div class="section-head">
        <div><h2>${renderRichText(SITE.newArrivalsHeading || "New Arrivals")}</h2><p>${renderRichText(SITE.newArrivalsLead || "Fresh additions to our curated gift collection.")}</p></div>
        <a href="#/shop?new=1" class="see-all">View all →</a>
      </div>
      ${newIn.length ? `<div class="product-grid">${newIn.map(p=>productCard(p, true, "New")).join("")}</div>` : `<div class="empty-state">${icon("gift")}<p>New products will appear here after they are added from the admin panel.</p></div>`}
    </div>
  </section>` : ""}

  ${SITE.hideHandcrafted !== true ? (() => {
    const handcraftedProducts = PRODUCTS.filter(p => p.featuredHandcrafted || (p.tags||[]).some(t => ["handcrafted","handmade"].includes(String(t).toLowerCase())));
    if(!handcraftedProducts.length) return "";
    return `
  <!-- 5. HOMEPAGE FRESHLY HANDCRAFTED -->
  <section class="section" style="padding-top:24px">
    <div class="container">
      <div class="section-head">
        <div><h2>${renderRichText(SITE.handcraftedHeading || "Freshly Handcrafted")}</h2><p>${renderRichText(SITE.handcraftedLead || "Celebrate the beauty of thoughtful craftsmanship with our collection of handcrafted pieces.")}</p></div>
        <a href="#/shop?label=handcrafted" class="see-all">View all →</a>
      </div>
      <div class="product-grid">${handcraftedProducts.slice(0, 12).map(p=>productCard(p, true, "Made to order")).join("")}</div>
    </div>
  </section>`;
  })() : ""}


  ${(() => {
    const customSections = [];
    const knownSectionNames = new Set(["new", "bestseller", "featured", "homepage", "handcrafted"]);
    (Array.isArray(SITE.customDisplayLabels) ? SITE.customDisplayLabels : []).forEach(lbl => {
      if(typeof lbl === "object" && lbl){
        if(lbl.showOnHome === false) return;
        const n = (lbl.name || "").trim();
        if(n && !knownSectionNames.has(n.toLowerCase())){
          knownSectionNames.add(n.toLowerCase());
          customSections.push({
            name: n,
            heading: lbl.heading || n,
            lead: lbl.lead || lbl.description || `Handpicked ${n} collection for your memories.`
          });
        }
      } else if(typeof lbl === "string" && lbl.trim()){
        const n = lbl.trim();
        if(!knownSectionNames.has(n.toLowerCase())){
          knownSectionNames.add(n.toLowerCase());
          customSections.push({
            name: n,
            heading: n,
            lead: `Handpicked ${n} collection for your memories.`
          });
        }
      }
    });

    PRODUCTS.forEach(p => {
      (p.displayLabels || []).forEach(lName => {
        const n = (typeof lName === "object" ? lName.name : String(lName)).trim();
        if(n && !knownSectionNames.has(n.toLowerCase())){
          knownSectionNames.add(n.toLowerCase());
          customSections.push({
            name: n,
            heading: n,
            lead: `Handpicked ${n} collection for your memories.`
          });
        }
      });
    });

    return customSections.map(sec => {
      const matching = PRODUCTS.filter(p => {
        const dLabels = (p.displayLabels || []).map(s => (typeof s === "object" ? s.name : String(s)).toLowerCase());
        const pTags = (p.tags || []).map(s => String(s).toLowerCase());
        return dLabels.includes(sec.name.toLowerCase()) || pTags.includes(sec.name.toLowerCase());
      });
      if(!matching.length) return "";
      return `
    <!-- CUSTOM SECTION: ${escapeHtml(sec.name)} -->
    <section class="section" style="padding-top:10px">
      <div class="container">
        <div class="section-head">
          <div><h2>${renderRichText(sec.heading)}</h2><p>${renderRichText(sec.lead)}</p></div>
          <a href="#/shop?label=${encodeURIComponent(sec.name)}" class="see-all">View all →</a>
        </div>
        <div class="product-grid">
          ${matching.slice(0, 12).map(p => productCard(p, true, sec.name)).join("")}
        </div>
      </div>
    </section>`;
    }).join("");
  })()}


  <!-- CORPORATE / BULK BAND -->
  <section class="section bulk-section">
    <div class="container">
      <div class="bulk-band">
        <div class="bulk-copy">
          <span class="section-kicker">Corporate &amp; return gifts</span>
          <h2>Gifting for a team, an event or a wedding?</h2>
          <p>Award frames and return-gift sets with your logo, names and colours. Tell us the quantity and we will send a quote.</p>
        </div>
        <div class="bulk-actions">
          <button type="button" class="btn btn-primary bulk-btn" onclick="openBulkInquiryModal()"><span>Request a bulk quote</span></button>
          <a class="bulk-link" href="${contactHref("Hi! I'd like a quote for corporate / return gifts.")}" target="_blank" rel="noopener">or chat on ${contactLabel()}</a>
        </div>
      </div>
    </div>
  </section>

  ${renderHomeStoreGallery()}

  ${renderCustomerReviewsSection()}

  ${renderMemeSection()}

  ${renderWorksSection()}

  ${renderDesignsSection()}

  ${renderFounderSection()}
  `;
}

/* "Our beautiful works": two showcase pieces with quotes, near the bottom of the home page. */
function renderWorksSection(){
  const works = [
    { img: "assets/works/work-1.jpg", alt: "A restored and framed family portrait made by AJ Smiles For Miles", cap: "Restored with care. Framed with love." },
    { img: "assets/works/work-2.jpg", alt: "A custom photo collage made by AJ Smiles For Miles", cap: "Made for the stars. Made the same way for you." }
  ];
  return `
  <section class="section works-section reveal" aria-labelledby="worksHeading">
    <div class="container">
      <div class="works-head">
        <span class="works-kicker">OUR BEAUTIFUL WORKS</span>
        <h2 id="worksHeading">Moments worth <em>framing</em></h2>
        <p class="works-quote">“Every frame carries a story — some of ours were made for celebrities, all of them are made with love.”</p>
      </div>
      <div class="works-grid">
        ${works.map(w => `<figure class="works-item"><img src="${escAttr(w.img)}" alt="${escAttr(w.alt)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'"><figcaption>${escapeHtml(w.cap)}</figcaption></figure>`).join("")}
      </div>
      <p class="works-foot">Your memories deserve the same love as the stars. ❤️</p>
    </div>
  </section>`;
}

/* Founder's story block at the very bottom of the home page (above the footer). */
function renderFounderSection(){
  const url = (SITE && SITE.founderLinkedIn) || "https://www.linkedin.com/in/jamuna-varshini-a20963177";
  const name = (SITE && SITE.founderName) || "AJ";
  return `
  <section class="section founder-section" aria-labelledby="founderHeading">
    <div class="container">
      <div class="founder-card">
        <span class="founder-kicker">FOUNDER'S STORY</span>
        <h2 id="founderHeading">Meet the Founder</h2>
        <p class="founder-name">${escapeHtml(name)}</p>
        <p class="founder-text">The story behind AJ Smiles For Miles. Connect with our founder on LinkedIn.</p>
        <a class="founder-link" href="${escAttr(url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escAttr(name)} on LinkedIn">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>
          <span>View LinkedIn profile</span>
        </a>
      </div>
      ${renderPressBlock()}
    </div>
  </section>`;
}

/* Light-hearted customer "memes": one card at a time, swipe (phone) or use the arrows (laptop), right in the same spot. */
const MEMES = [
  { img: "assets/meme/ayan-meme.jpg", alt: "A Tamil meme: Namakku epavume AJ Smiles For Miles dhaa - where did you buy that cute birthday frame?" },
  { img: "assets/meme/meme-2.jpg", alt: "A Tamil meme with before and after family photos made by AJ Smiles For Miles: give AJ Smiles a chance" },
  { img: "assets/meme/meme-3.jpg", alt: "A Tamil meme with before and after wedding and family photos made by AJ Smiles For Miles" },
  { img: "assets/meme/meme-4.jpg", alt: "A Tamil meme: here all photo frames are sold at a lower price - AJ Smiles For Miles" }
];
function renderMemeSection(){
  return `
  <section class="section meme-section" aria-labelledby="memeHeading">
    <div class="container">
      <div class="works-head">
        <span class="works-kicker">GIFT SCENE-LA ✨</span>
        <h2 id="memeHeading">Namakku epavume <em>AJ Smiles For Miles</em> dhaa..!!</h2>
      </div>
      <div class="meme-stage">
        <button type="button" class="meme-arrow meme-prev" onclick="stripNav('memeTrack', -1)" aria-label="Previous picture">&#8249;</button>
        <div class="meme-track" id="memeTrack" tabindex="0" aria-label="Pictures. Swipe sideways to see more.">
          ${MEMES.map((m, i) => `<button type="button" class="meme-card" onclick="openImageLightbox('${m.img}', '${escAttr(m.alt)}')" aria-label="Open picture ${i + 1} full size"><img src="${m.img}" alt="${escAttr(m.alt)}" loading="${i === 0 ? "eager" : "lazy"}" decoding="async" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'"></button>`).join("")}
        </div>
        <button type="button" class="meme-arrow meme-next" onclick="stripNav('memeTrack', 1)" aria-label="Next picture">&#8250;</button>
      </div>
      <div class="meme-dots" id="memeDots" aria-hidden="true">${MEMES.map((m, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("")}</div>
      <p class="meme-hint">Swipe to see more · tap a picture to open it</p>
    </div>
  </section>`;
}
/* scroll a swipe strip one card left / right (arrow buttons) */
window.stripNav = function(trackId, dir){
  const t = document.getElementById(trackId); if(!t || !t.children.length) return;
  const step = (t.children[1] ? t.children[1].offsetLeft - t.children[0].offsetLeft : t.children[0].offsetWidth) || t.clientWidth;
  const max = t.scrollWidth - t.clientWidth;
  let to = t.scrollLeft + dir * step;
  if(to > max + 4) to = 0; else if(to < -4) to = max;     // wrap around at either end
  t.scrollTo({ left: to, behavior: "smooth" });
};

/* Designs we have already made for customers: swipe strip on phones, a grid on bigger screens. */
const DESIGN_FILES = [1, 2, 3, 4, 5, 6, 8, 9, 10];
function renderDesignsSection(){
  return `
  <section class="section designs-section" aria-labelledby="designsHeading">
    <div class="container">
      <div class="works-head">
        <span class="works-kicker">DESIGNS WE'VE CREATED</span>
        <h2 id="designsHeading">Frames made for <em>real people</em></h2>
        <p class="works-quote">A few of the custom frames we've designed for our customers. Yours could be next.</p>
      </div>
      <div class="designs-track" id="designsTrack" tabindex="0" aria-label="Custom frame designs. Swipe sideways to see more.">
        ${DESIGN_FILES.map((n, i) => `<button type="button" class="design-item" onclick="openImageLightbox('assets/designs/design-${n}.jpeg', 'Custom frame design ${i + 1} by AJ Smiles For Miles')" aria-label="Open design ${i + 1} full size"><img src="assets/designs/design-${n}.jpeg" alt="Custom frame design ${i + 1} by AJ Smiles For Miles" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'"></button>`).join("")}
      </div>
      <div class="press-dots" id="designsDots" aria-hidden="true">${DESIGN_FILES.map((n, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("")}</div>
      <p class="press-hint">Swipe to see more · tap a design to view it</p>
    </div>
  </section>`;
}

/* "As featured in" magazine pages under the founder card: a swipe carousel on phones, a 3-up row on bigger screens. */
const PRESS_PAGES = [
  { img: "assets/press/thozhi-page-64.jpg", alt: "Thozhi magazine, page 64: the founder of AJ Smiles For Miles featured in the Restoration Art story" },
  { img: "assets/press/thozhi-page-65.jpg", alt: "Thozhi magazine, page 65: custom gifts and 3D name lamps made by AJ Smiles For Miles" },
  { img: "assets/press/thozhi-page-66.jpg", alt: "Thozhi magazine, page 66: personalised chocolates and gift sets made by AJ Smiles For Miles" }
];
function renderPressBlock(){
  return `
      <div class="press">
        <span class="press-kicker">AS FEATURED IN</span>
        <h3 class="press-title">Thozhi Magazine</h3>
        <div class="press-track" id="pressTrack" tabindex="0" aria-label="Magazine pages. Swipe sideways to see more.">
          ${PRESS_PAGES.map((p, i) => `<button type="button" class="press-item" onclick="openPressImage(${i})" aria-label="Open magazine page ${i + 1} full size"><img src="${escAttr(p.img)}" alt="${escAttr(p.alt)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'"></button>`).join("")}
        </div>
        <div class="press-dots" id="pressDots" aria-hidden="true">${PRESS_PAGES.map((p, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("")}</div>
        <p class="press-hint">Swipe to see more · tap a page to read it</p>
      </div>`;
}
function initPressSlider(){ initSwipeStrip("pressTrack", "pressDots"); initSwipeStrip("designsTrack", "designsDots"); initSwipeStrip("memeTrack", "memeDots"); }
function initSwipeStrip(trackId, dotsId){
  const track = document.getElementById(trackId), dots = document.querySelectorAll("#" + dotsId + " i");
  if(!track || !dots.length) return;
  const update = () => {
    const items = Array.from(track.children); if(!items.length) return;
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0, bestD = Infinity;
    items.forEach((it, k) => { const d = Math.abs(it.offsetLeft - track.offsetLeft + it.offsetWidth / 2 - mid); if(d < bestD){ bestD = d; best = k; } });
    dots.forEach((d, k) => d.classList.toggle("on", k === best));
  };
  track.addEventListener("scroll", update, { passive: true });
  dots.forEach((d, k) => d.addEventListener("click", () => { const it = track.children[k]; if(it) track.scrollTo({ left: it.offsetLeft - track.offsetLeft - (track.clientWidth - it.offsetWidth) / 2, behavior: "smooth" }); }));
}
window.openPressImage = function(i){ const p = PRESS_PAGES[i]; if(p) openImageLightbox(p.img, p.alt); };
window.openImageLightbox = function(src, alt){
  const p = { img: src, alt: alt || "" };
  closePressImage();
  const box = document.createElement("div");
  box.className = "press-lightbox"; box.id = "pressLightbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  box.innerHTML = `<button type="button" class="press-lightbox-x" aria-label="Close">&times;</button><img src="${escAttr(p.img)}" alt="${escAttr(p.alt)}">`;
  box.addEventListener("click", e => { if(e.target.tagName !== "IMG") closePressImage(); });
  document.body.appendChild(box);
  document.addEventListener("keydown", pressEsc);
};
function pressEsc(e){ if(e.key === "Escape") closePressImage(); }
function closePressImage(){ const b = document.getElementById("pressLightbox"); if(b) b.remove(); document.removeEventListener("keydown", pressEsc); }

function limitReviewWords(str, maxWords = 200){
  if(!str) return "";
  const trimmed = String(str).trim();
  const words = trimmed.split(/\s+/);
  if(words.length > maxWords){
    return words.slice(0, maxWords).join(" ") + "…";
  }
  if(words.length <= 2 && trimmed.length > 260){
    return trimmed.slice(0, 240) + "…";
  }
  return trimmed;
}

function renderHomeStoreGallery(){
  const photos = (Array.isArray(SITE.storeGallery) && SITE.storeGallery.length ? SITE.storeGallery : (SITE_CONTENT_DEFAULTS?.storeGallery || [])).slice(0, 4);
  if(!photos.length) return "";
  const addr = SITE.storeAddress || SHOP_ADDRESS || "";
  const mapUrl = SITE.mapUrl || SHOP_MAP_URL || "";
  return `
  <!-- VISIT OUR STORE (homepage teaser) -->
  <section class="section home-store-section">
    <div class="container home-store-inner">
      <div class="home-store-copy">
        <span class="section-kicker">Our store</span>
        <h2>Step inside AJ Smiles For Miles</h2>
        <p>${addr ? escapeHtml(addr) : "Visit our Kuniyamuthur store to see our frames in person."}</p>
        <div class="home-store-actions">
          ${mapUrl ? `<a class="btn btn-primary" href="${mapUrl}" target="_blank" rel="noopener"><span>Get Directions</span></a>` : ""}
          <a class="home-store-link" href="#/about">More about us →</a>
        </div>
      </div>
      <div class="home-store-gallery">
        ${photos.map(p => `<figure class="home-store-item"><img src="${p.image}" alt="${escapeHtml(p.alt || 'AJ Smiles For Miles store photo')}" loading="lazy" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'"></figure>`).join("")}
      </div>
    </div>
  </section>`;
}

function renderCustomerReviewsSection(){
  const s = SITE;
  const reviews = (Array.isArray(s.customerReviews) && s.customerReviews.length)
    ? s.customerReviews
    : (typeof DEFAULT_CUSTOMER_REVIEWS !== "undefined" ? DEFAULT_CUSTOMER_REVIEWS : []);

  if(!reviews.length) return "";

  const eyebrow = s.reviewsEyebrow || "AUTHENTIC CELEBRATIONS";
  const heading = s.reviewsHeading || "Let customers speak for us";
  const countText = s.reviewsCountText || "from 3,292 reviews";
  const badgeText = s.reviewsBadgeText || "Verified Gifting Platform";

  return `
  <!-- ================= CUSTOMER REVIEWS / TESTIMONIALS SECTION (MATCHES PIC 1) ================= -->
  <section class="section reviews-section" id="customerReviewsSection">
    <div class="container">
      <div class="reviews-header">
        <span class="section-kicker">${escapeHtml(eyebrow)}</span>
        <h2>${escapeHtml(heading)}</h2>
        <div class="reviews-meta">
          <span class="reviews-meta-stars" aria-hidden="true">★★★★★</span>
          <span class="reviews-meta-count">${escapeHtml(countText)}</span>
          ${badgeText ? `<span class="reviews-meta-badge">${escapeHtml(badgeText)}</span>` : ""}
        </div>
      </div>

      <div class="reviews-carousel-outer">
        <button type="button" class="review-nav-arrow prev" onclick="scrollReviewsTrack(-1)" aria-label="Previous Reviews">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>

        <div class="reviews-grid" id="reviewsTrack">
          ${reviews.map(r => `
            <div class="review-card wedtree-review-card">
              <div class="review-body">
                <div class="review-card-stars" aria-label="${Math.min(5, Math.max(1, Number(r.stars) || 5))} out of 5 stars">${"★".repeat(Math.min(5, Math.max(1, Number(r.stars) || 5)))}</div>
                <h4 class="review-title">${escapeHtml(r.title || "")}</h4>
                <p class="review-comment">“${escapeHtml(limitReviewWords(r.comment, 200))}”</p>
              </div>
              <div class="review-author">
                <strong>${escapeHtml(r.name || "Customer")}</strong>
                ${r.location ? `<span class="review-location">${escapeHtml(r.location)}</span>` : (r.city || r.occasion ? `<span class="review-location">${escapeHtml([r.city, r.occasion].filter(Boolean).join(" · "))}</span>` : "")}
                ${r.verified !== false ? `
                <span class="review-verified">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>
                  Verified Purchase
                </span>` : ""}
              </div>
            </div>
          `).join("")}
        </div>

        <button type="button" class="review-nav-arrow next" onclick="scrollReviewsTrack(1)" aria-label="Next Reviews">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </button>
      </div>
    </div>
  </section>`;
}

window.scrollReviewsTrack = function(dir){
  const el = document.getElementById("reviewsTrack");
  if(!el) return;
  const card = el.querySelector(".review-card");
  const gap = parseFloat(window.getComputedStyle(el).gap) || 16;
  const step = card ? (card.offsetWidth + gap) : 300;
  el.scrollBy({ left: dir * step, behavior: "smooth" });
};

function iconForCategory(name){
  const legacy = { kalash:"vase", candle:"flame", tray:"tray", bag:"bag", basket:"basketIco" };
  return legacy[name] || name || "gift";
}
function tintClassFor(iconName){
  const map = {
    kalash:"tint-gold", candle:"tint-rose", tray:"tint-wood", bag:"tint-green", basket:"tint-jute",
    image:"tint-wood", flower:"tint-rose", sparkles:"tint-gold", mail:"tint-blush",
    basketIco:"tint-rose", cake:"tint-blush", boxIco:"tint-wood", heart:"tint-rose", shield:"tint-green"
  };
  return map[iconName] || "tint-gold";
}

function productMediaIcon(p){
  const map = { kalash:"vase", idol:"statue", bowl:"bowlIco", box:"boxIco", candle:"flame",
    flower:"flower", teddy:"teddy", tray:"tray", bag:"bag", basket:"basketIco" };
  return map[p.icon] || "gift";
}
function cleanProductImageUrl(img){
  if(!img) return "";
  const s = (typeof img === "string" ? img : (img.url || "")).trim();
  if(!s) return "";
  if(s.includes("cloudinary.com") && s.includes("/upload/")){
    return s.replace(/\/upload\/(?:b_white,c_pad,h_1000,w_1000\/)?/, "/upload/");
  }
  return s;
}

function detectProductImageOrientation(img){
  if(!img) return;
  function update(){
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if(!nw || !nh) return;
    const isLandscape = (nw / nh) >= 1.08;
    
    // Product Card
    const pm = img.closest('.product-media');
    if(pm){
      if(isLandscape){
        pm.classList.add('is-landscape', 'landscape');
        const card = pm.closest('.product-card');
        if(card) card.classList.add('has-landscape-media');
      } else {
        pm.classList.remove('is-landscape', 'landscape');
        const card = pm.closest('.product-card');
        if(card) card.classList.remove('has-landscape-media');
      }
    }
    
    // Product Detail Page Main Image
    const pd = img.closest('.pd-media') || document.getElementById('pdMainMedia');
    if(pd && (img.id === 'pdMainImage' || img.classList.contains('pd-media-main'))){
      if(isLandscape){
        pd.classList.add('is-landscape', 'landscape');
      } else {
        pd.classList.remove('is-landscape', 'landscape');
      }
    }
  }

  if(img.complete && img.naturalWidth > 0){
    update();
  } else {
    img.addEventListener('load', update, { once: true });
  }
}
window.detectProductImageOrientation = detectProductImageOrientation;

function checkAllImagesForLandscape(){
  try {
    document.querySelectorAll('.product-media img.pm-main, .pd-media img.pd-media-main, #pdMainImage').forEach(detectProductImageOrientation);
  } catch(e){}
}
window.checkAllImagesForLandscape = checkAllImagesForLandscape;

function productMedia(p){
  if(p && p.image){
    const cleanImg = cleanProductImageUrl(p.image);
    const alt = (p.name||"").replace(/"/g,'&quot;');
    return `<img class="pm-bg" src="${cleanImg}" alt="" aria-hidden="true" loading="lazy" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'"><img class="pm-main" src="${cleanImg}" alt="${alt}" loading="lazy" onload="detectProductImageOrientation(this)" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">`;
  }
  return icon(productMediaIcon(p||{}));
}
const CATEGORY_DEFAULT_IMAGES = {};

const OCCASION_DEFAULT_IMAGES = {};

function occasionMedia(occ){
  const imgUrl = occ.image || (SITE.occasionImages && SITE.occasionImages[occ.id]) || OCCASION_DEFAULT_IMAGES[occ.id] || "";
  if(imgUrl) return `<img src="${imgUrl}" alt="${escHtml(occ.name)}" loading="lazy" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">`;
  return icon(occ.icon || "star");
}

function categoryMedia(category){
  const configuredImage = (SITE.categoryImages && SITE.categoryImages[category.id]) || category.image;
  if(configuredImage) return `<img src="${configuredImage}" alt="${category.name}" loading="lazy" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">`;
  const featured = PRODUCTS.find(p=>p.category===category.id && p.image);
  if(featured) return `<img src="${featured.image}" alt="${category.name}" loading="lazy" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">`;
  const fallback = CATEGORY_DEFAULT_IMAGES[category.id];
  if(fallback) return `<img src="${fallback}" alt="${category.name}" loading="lazy" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">`;
  return icon(iconForCategory(category.icon));
}

function productCard(p, showTag=true, labelOverride=""){
  const inWish = Store.wishlist.includes(p.id);
  const off = p.mrp ? Math.round((1-p.price/p.mrp)*100) : 0;
  const tags = (p.tags || []).filter(t => !["homepage","catalog","home"].includes(String(t).trim().toLowerCase()));
  const oos = !!p.outOfStock;
  const customLabel = (Array.isArray(p.displayLabels) && p.displayLabels[0]) ? (typeof p.displayLabels[0] === "object" ? p.displayLabels[0].name : p.displayLabels[0]) : "";
  let displayTag = labelOverride || (customLabel || (p.featuredBestseller ? "Bestseller" : (p.featuredNew ? "New" : (tags[0] || ""))));
  if(["homepage","catalog","home"].includes(String(displayTag).trim().toLowerCase())){
    displayTag = "";
  }
  const catObj = getAllCategories().find(c=>c.id===p.category);
  const catName = catObj?.name || "";
  const minQty = Math.max(1, Number(p.minQuantity) || 1);
  return `
  <div class="product-card">
    <a href="#/product?id=${p.id}" class="product-media ${tintClass(p)}">
      ${oos ? `<span class="product-tag oos-tag">Out of stock${p.restockNote?` · ${p.restockNote}`:""}</span>` : (showTag && displayTag ? `<span class="product-tag">${displayTag}</span>` : "")}
      ${productMedia(p)}
    </a>
    <div class="product-quick">
      <button data-wish="${p.id}" class="${inWish?'active':''}" onclick="toggleWishlist('${p.id}')" aria-label="Wishlist">${icon(inWish?"heartFill":"heart")}</button>
    </div>
    <div class="product-body">
      ${catName ? `<span class="p-cat">${escapeHtml(catName)}</span>` : ""}
      <h4><a href="#/product?id=${p.id}">${p.name}</a></h4>
      <div class="price-row">
        <span class="now">${fmt(p.price)}</span>
        ${p.mrp?`<span class="was">${fmt(p.mrp)}</span>`:""}
        ${off?`<span class="discount-label">${off}% off</span>`:""}
      </div>
      <div class="product-actions">
        <button class="btn btn-outline btn-sm" ${oos?`onclick="notifyOosToast()" disabled`:`onclick="addToCart('${p.id}',${minQty})"`}>${oos?`<span>Out of stock</span>`:`${icon("cart")}<span class="btn-text-full">${minQty > 1 ? `Add (${minQty})` : "Add to cart"}</span><span class="btn-text-short">${minQty > 1 ? `+${minQty}` : "Add"}</span>`}</button>
        <a class="btn btn-primary btn-sm" href="#/product?id=${p.id}">View</a>
      </div>
    </div>
  </div>`;
}
function notifyOosToast(){ toast("Currently out of stock — check back soon","package"); }

function viewCategories(){
  return `
  <section class="page-hero container">
    <p class="account-kicker">CURATED GIFT FINISHES</p>
    <h1>Shop by Category</h1>
    <p>Explore thoughtful pieces for every celebration, crafted in authentic materials.</p>
    <span class="section-ornament" aria-hidden="true"><i></i><b>◆</b><i></i></span>
  </section>
  <section class="section categories-page-section">
    <div class="container">
      <div class="cat-showcase-grid">
        ${getAllCategories().map(category=>`
          <a class="cat-showcase-card" href="#/shop?category=${category.id}">
            <div class="cat-showcase-media ${tintClassFor(category.icon)}">
              ${categoryMedia(category)}
            </div>
            <div class="cat-showcase-banner">
              <span class="cat-showcase-name">${category.name}</span>
            </div>
            <div class="cat-showcase-details">
              <p class="cat-showcase-blurb">${category.blurb}</p>
              <span class="cat-showcase-action">Browse Collection ${icon("chevronRight")}</span>
            </div>
          </a>`).join("")}
      </div>
    </div>
  </section>`;
}

function safeAboutText(value){
  return String(value||"").replace(/[&<>"']/g, ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "'":"&#39;"}[ch]));
}
function viewAbout(){
  return `
  <section class="about-hero page-hero container">
    <p class="account-kicker">${renderRichText(SITE.aboutEyebrow || "OUR STORY")}</p>
    <h1>${renderRichText(SITE.aboutHeading || "Thoughtful gifts, made personal")}</h1>
    <div>${renderRichText(SITE.aboutIntro || "")}</div>
    <span class="section-ornament" aria-hidden="true"><i></i><b>◆</b><i></i></span>
  </section>
  <section class="about-story section">
    <div class="container about-story-inner">
      <div class="about-story-brand">
        <p class="account-kicker">AJ SMILES FOR MILES</p>
        <h2>${renderRichText(SITE.aboutStoryHeading || "Made for meaningful moments")}</h2>
      </div>
      <div class="about-story-text">${renderRichText(SITE.aboutStory || "We turn your favourite photos into custom frames and gifts for weddings, birthdays and every milestone in between.")}</div>
    </div>
  </section>
  ${viewAboutVisitUs()}
  ${viewAboutGallery()}`;
}

function viewAboutGallery(){
  const photos = (Array.isArray(SITE.storeGallery) && SITE.storeGallery.length ? SITE.storeGallery : (SITE_CONTENT_DEFAULTS?.storeGallery || [])).slice(0, 8);
  if(!photos.length) return "";
  return `
  <section class="about-gallery section">
    <div class="container">
      <div class="section-head">
        <div>
          <p class="account-kicker">OUR STORE</p>
          <h2>A peek inside AJ Smiles For Miles</h2>
          <p>Step into our Kuniyamuthur store — here's a look around.</p>
        </div>
      </div>
      <div class="about-gallery-grid">
        ${photos.map(p => `
          <figure class="about-gallery-item">
            <img src="${p.image}" alt="${escapeHtml(p.alt || 'AJ Smiles For Miles store photo')}" loading="lazy" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">
          </figure>`).join("")}
      </div>
    </div>
  </section>`;
}

function viewAboutVisitUs(){
  const addr = SITE.storeAddress || SHOP_ADDRESS || "";
  const mapUrl = SITE.mapUrl || SHOP_MAP_URL || "";
  const mapEmbed = addr ? `https://www.google.com/maps?q=${encodeURIComponent(addr)}&output=embed` : "";
  return `
  <section class="about-visit section">
    <div class="container about-visit-inner">
      <div class="about-visit-info">
        <p class="account-kicker">FIND US</p>
        <h2>Visit Our Store</h2>
        <p class="about-visit-lead">Drop by to see our frames in person, pick up an order, or just say hi.</p>
        <address class="about-visit-address">${icon("mapPin")}<span>${addr}</span></address>
        <div class="about-visit-contacts">
          ${hasWhatsApp() ? `<a href="tel:+${SHOP_WHATSAPP}">${icon("phone")}<span>+91 75989 42203</span></a>` : ""}
          ${SHOP_PHONE ? `<a href="tel:+${SHOP_PHONE}">${icon("phone")}<span>+91 96292 42505</span></a>` : ""}
          ${SHOP_EMAIL ? `<a href="mailto:${SHOP_EMAIL}">${icon("mail")}<span>${SHOP_EMAIL}</span></a>` : ""}
        </div>
        ${mapUrl ? `<a class="btn btn-primary about-visit-directions" href="${mapUrl}" target="_blank" rel="noopener">Get Directions</a>` : ""}
      </div>
      ${mapEmbed ? `<div class="about-visit-map"><iframe src="${mapEmbed}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="AJ Smiles For Miles store location"></iframe></div>` : ""}
    </div>
  </section>`;
}

/* =========================================================
   VIEW: SHOP
   ========================================================= */
function viewShop(params){
  const cat = params.get("category")||"";
  const occ = params.get("occasion")||"";
  const sort = params.get("sort")||"";
  const query = (params.get("q")||"").trim().toLowerCase();
  const maxPrice = Number(params.get("maxPrice")) || 0;
  const minPrice = Number(params.get("minPrice")) || 0;
  const newOnly = params.get("new")==="1";
  const label = (params.get("label")||"").trim();

  const allCategories = getAllCategories();
  const catLower = (cat || "").toLowerCase();
  const catObj = cat ? allCategories.find(c =>
    String(c.id).toLowerCase() === catLower ||
    String(c.name || "").toLowerCase() === catLower ||
    String(c.id).replace(/^cat_/, "").replace(/_\d+$/, "").toLowerCase() === catLower ||
    String(c.slug || "").toLowerCase() === catLower
  ) : null;
  const targetCatId = catObj ? catObj.id : cat;

  let list = PRODUCTS.slice();
  if(cat){
    list = list.filter(p => {
      if(!p || !p.category) return false;
      const pCat = String(p.category).trim();
      const pCatLower = pCat.toLowerCase();
      return pCat === targetCatId ||
             pCat === cat ||
             pCatLower === catLower ||
             (catObj && (pCat === catObj.name || pCatLower === catObj.name.toLowerCase()));
    });
  }
  if(occ) list = list.filter(p=>(p.occasion||[]).includes(occ));
  if(label){
    const lLow = label.toLowerCase();
    list = list.filter(p=> (Array.isArray(p.displayLabels) && p.displayLabels.some(l => String(l).toLowerCase() === lLow)) || (p.tags||[]).some(t => String(t).toLowerCase() === lLow));
  }
  if(query) list = list.filter(p=>[p.name,p.desc,p.category,(p.tags||[]).join(" ")].filter(Boolean).join(" ").toLowerCase().includes(query));
  if(maxPrice) list = list.filter(p=>Number(p.price)<=maxPrice);
  if(minPrice) list = list.filter(p=>Number(p.price)>=minPrice);
  if(newOnly) list = list.filter(p=>p.featuredNew || (p.tags||[]).some(tag=>String(tag).toLowerCase()==="new"));
  if(sort==="low") list.sort((a,b)=>a.price-b.price);
  if(sort==="high") list.sort((a,b)=>b.price-a.price);

  const occObj = getAllOccasions().find(o=>o.id===occ);
  const isAbove500 = (minPrice >= 500) || (maxPrice >= 99999);
  const pageTitle = newOnly ? "New Arrivals" : label ? `${label} Collection` : occObj ? `${occObj.name} Gifts` : catObj ? `${catObj.name} Collection` : query ? `Search results for “${query}”` : isAbove500 ? "Luxury Gifts Rs 500 & Above" : maxPrice ? `Gifts under ${fmt(maxPrice)}` : minPrice ? `Gifts above ${fmt(minPrice)}` : "All Gifts";
  const pageDesc = newOnly ? "Fresh additions to our frame collection." : label ? `Explore handpicked ${label} items for your memories.` : occObj ? occObj.blurb : catObj ? catObj.blurb : "Explore thoughtfully handmade gifts with bespoke personalization and pristine delivery.";

  const chip = (label, active, href, onclick) => `<a class="chip ${active?'active':''}" href="${href}" ${onclick ? `onclick="${onclick}"` : ""}>${label}</a>`;

  return `
  <section class="page-hero container">
    <span class="account-kicker">${newOnly ? "LATEST DROPS" : occObj ? "CELEBRATION FAVORS" : catObj ? "HANDCRAFTED" : "CURATED COLLECTION"}</span>
    <h1>${pageTitle}</h1>
    <p>${pageDesc}</p>
  </section>
  <section class="section">
    <div class="container">
      <div class="filter-bar">
        <div class="filter-controls-group">
          <div class="filter-sort">
            <select id="sortSelect" onchange="applySort(this.value)">
              <option value="">Sort: Featured</option>
              <option value="low" ${sort==='low'?'selected':''}>Price: Low to High</option>
              <option value="high" ${sort==='high'?'selected':''}>Price: High to Low</option>
            </select>
          </div>
          <div class="filter-sort filter-budget">
            <select id="budgetSelect" onchange="applyBudgetFilter(this.value)">
              <option value="">Budget: All</option>
              ${((SITE.budgetTiers && SITE.budgetTiers.length) ? SITE.budgetTiers : PRICE_TIERS).map(t=>{
                const val = t.max < 99999 ? `max:${t.max}` : `min:${t.min}`;
                const isSel = (t.max < 99999 && maxPrice === t.max) || (t.min >= 500 && minPrice === 500);
                return `<option value="${val}" ${isSel ? 'selected' : ''}>${t.label}</option>`;
              }).join("")}
            </select>
          </div>
        </div>
        <div class="filter-scroll">
          ${chip("All Gifts", !cat && !occ && !query && !newOnly, `#/shop${maxPrice?`?maxPrice=${maxPrice}`:minPrice?`?minPrice=${minPrice}`:""}`, "filterShopCategory('', event)")}
          <span class="social-divider"></span>
          ${getAllCategories().map(c=>chip(c.name, cat===c.id, `#/shop?category=${c.id}${occ?`&occasion=${occ}`:""}${maxPrice?`&maxPrice=${maxPrice}`:""}${minPrice?`&minPrice=${minPrice}`:""}${newOnly?`&new=1`:""}`, `filterShopCategory('${c.id}', event)`)).join("")}
        </div>
      </div>

      ${(cat || occ || maxPrice || minPrice || query || newOnly) ? `
      <div style="display:flex;align-items:center;gap:8px;margin:-10px 0 20px;flex-wrap:wrap">
        <span style="font-size:12px;color:var(--ink-soft)">Active filters:</span>
        ${newOnly ? `<span class="pill in-stock">✨ New Arrivals <a href="#/shop?${new URLSearchParams({ ...(cat?{category:cat}:{}), ...(occ?{occasion:occ}:{}), ...(maxPrice?{maxPrice}:{}), ...(minPrice?{minPrice}:{}) })}" style="margin-left:4px;color:inherit">&times;</a></span>` : ""}
        ${cat ? `<span class="pill in-stock">${catObj?.name || cat} <a href="#/shop?${new URLSearchParams({ ...(occ?{occasion:occ}:{}), ...(maxPrice?{maxPrice}:{}), ...(minPrice?{minPrice}:{}), ...(newOnly?{new:"1"}:{}) })}" style="margin-left:4px;color:inherit">&times;</a></span>` : ""}
        ${occ ? `<span class="pill in-stock">${occObj?.name || occ} <a href="#/shop?${new URLSearchParams({ ...(cat?{category:cat}:{}), ...(maxPrice?{maxPrice}:{}), ...(minPrice?{minPrice}:{}), ...(newOnly?{new:"1"}:{}) })}" style="margin-left:4px;color:inherit">&times;</a></span>` : ""}
        ${isAbove500 ? `<span class="pill in-stock">Rs 500 &amp; Above <a href="#/shop?${new URLSearchParams({ ...(cat?{category:cat}:{}), ...(occ?{occasion:occ}:{}), ...(newOnly?{new:"1"}:{}) })}" style="margin-left:4px;color:inherit">&times;</a></span>` : maxPrice ? `<span class="pill in-stock">Under ${fmt(maxPrice)} <a href="#/shop?${new URLSearchParams({ ...(cat?{category:cat}:{}), ...(occ?{occasion:occ}:{}), ...(newOnly?{new:"1"}:{}) })}" style="margin-left:4px;color:inherit">&times;</a></span>` : ""}
        <a href="#/shop" onclick="navigateShopAll(event)" style="font-size:12px;color:var(--maroon);text-decoration:underline;margin-left:6px">Clear all</a>
      </div>` : ""}

      ${list.length ? `<div class="product-grid">${list.map(p=>productCard(p, true)).join("")}</div>` :
        `<div class="empty-state">${icon("gift")}<p>No products match your current filters.</p><a href="#/shop" onclick="navigateShopAll(event)" class="btn btn-outline btn-sm">Clear all filters</a></div>`}
    </div>
  </section>`;
}

/* =========================================================
   VIEW: PRODUCT DETAIL
   ========================================================= */
function viewProduct(id){
  const p = findProduct(id);
  if(!p) return `<div class="container section"><p>Product not found. <a href="#/shop">Back to shop</a></p></div>`;
  const inWish = Store.wishlist.includes(p.id);
  let off = p.mrp ? Math.round((1-p.price/p.mrp)*100) : 0;
  let related = [];
  if(Array.isArray(p.frequentlyPairedProductIds) && p.frequentlyPairedProductIds.length > 0){
    related = p.frequentlyPairedProductIds.map(pid => findProduct(pid)).filter(Boolean);
  }
  if(!related.length){
    related = PRODUCTS.filter(r => (p.category ? r.category === p.category : true) && r.id !== p.id).slice(0, 4);
    if(related.length < 2){
      related = PRODUCTS.filter(r => r.id !== p.id).slice(0, 4);
    }
  }
  const oos = !!p.outOfStock;
  const sizes = Array.isArray(p.sizes) ? p.sizes.filter(Boolean) : [];
  const minQty = Math.max(1, Number(p.minQuantity) || 1);
  pdQtyValue = minQty;
  pdSizeValue = (sizes.length > 0) ? sizes[0] : "";

  trackEvent("view_item", { currency:"INR", value:Number(p.price||0), items:[{ item_id:p.id, item_name:p.name, price:Number(p.price||0), quantity:1 }] });

  const initialUnitPrice = getProductPrice(p, pdSizeValue);
  const initialMrp = getProductMrp(p, pdSizeValue);
  const initialCalc = getLinePrice(initialUnitPrice, 1);
  off = (initialMrp && initialMrp > initialUnitPrice) ? Math.round((1 - initialUnitPrice / initialMrp) * 100) : 0;
  const isInitialSizeOos = pdSizeValue && (
    (Array.isArray(p.outOfStockSizes) && p.outOfStockSizes.includes(pdSizeValue)) ||
    (Array.isArray(p.sizePricing) && p.sizePricing.some(sp => sp.size === pdSizeValue && sp.outOfStock)) ||
    (p.sizeOutOfStock && p.sizeOutOfStock[pdSizeValue])
  );
  const rawAssurances = Array.isArray(SITE.productAssurances)
    ? SITE.productAssurances
    : (typeof DEFAULT_PRODUCT_ASSURANCES !== "undefined" ? DEFAULT_PRODUCT_ASSURANCES : [
        { id: "delivery", icon: "truck", title: "Delivery & Dispatch Timeline", subtitle: "Dispatched based on availability · 1–2 days (Karnataka), 2–4 days (outside)" },
        { id: "packaging", icon: "shield", title: "Safe Multi-Layer Packaging", subtitle: "Fragile & celebration gifts arrive in pristine condition" }
      ]);
  const assurances = rawAssurances.filter(item => {
    if(!item) return false;
    const title = (item.title || "").toLowerCase();
    if(title.includes("return")) return false;
    return true;
  }).map(item => {
    let title = item.title || "";
    let subtitle = item.subtitle || "";
    if(/same[\s-]*day/i.test(title) || /24[–-]48\s*hours/i.test(subtitle) || /fast pan-india/i.test(title)){
      title = "Delivery & Dispatch Timeline";
      subtitle = "Dispatched based on availability · 1–2 days (Karnataka), 2–4 days (outside)";
    }
    return { ...item, title, subtitle };
  });

  const allImages = [];
  const addGalleryImg = (url) => {
    if(!url) return;
    const u = typeof url === "string" ? url : (url.url || "");
    const cleaned = cleanProductImageUrl(u);
    if(cleaned && !allImages.includes(cleaned)){
      allImages.push(cleaned);
    }
  };
  addGalleryImg(p.image);
  if(Array.isArray(p.slides)) p.slides.forEach(addGalleryImg);
  if(Array.isArray(p.images)) p.images.forEach(addGalleryImg);

  let shippingIconSvg = "";
  const iconChoice = SITE.shippingTimelineIcon || "truckOutline";
  if(iconChoice !== "none"){
    if(iconChoice === "package" || iconChoice === "packageOutline") shippingIconSvg = icon("packageOutline") || icon("package");
    else if(iconChoice === "shield" || iconChoice === "shieldOutline") shippingIconSvg = icon("shieldOutline") || icon("shield");
    else if(iconChoice === "clock" || iconChoice === "clockOutline") shippingIconSvg = icon("clockOutline") || icon("clock");
    else if(iconChoice === "sparkles" || iconChoice === "sparklesOutline") shippingIconSvg = icon("sparklesOutline") || icon("sparkles");
    else shippingIconSvg = icon("shippingTruckOutline") || `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="13" height="11" rx="1.5"/><path d="M14 8h4.5l3.5 3.5V15h-8V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><line x1="8" y1="18.5" x2="15" y2="18.5"/></svg>`;
  }

  const catObj = getAllCategories().find(c=>c.id===p.category);
  const catName = catObj?.name || "";

  return `
  <div class="container" style="padding-top:26px">
    <div class="breadcrumb"><a href="#/home">Home</a> / ${catName ? `<a href="#/shop?category=${encodeURIComponent(p.category)}">${escapeHtml(catName)}</a> / ` : `<a href="#/shop">Shop</a> / `}<span>${p.name}</span></div>
    <div class="pd-grid">
      <div class="pd-gallery-container">
        <div class="pd-media ${tintClass(p)}" id="pdMainMedia">
          ${allImages.length ? `<img class="pd-media-bg" src="${allImages[0]}" alt="" aria-hidden="true" loading="eager" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'"><img id="pdMainImage" class="pd-media-main" src="${allImages[0]}" alt="${(p.name||'').replace(/"/g,'&quot;')}" loading="eager" onload="detectProductImageOrientation(this)" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">` : productMedia(p)}
        </div>
        ${allImages.length > 1 ? `
        <div class="pd-gallery-strip" id="pdGalleryStrip">
          ${allImages.map((imgUrl, idx) => `
            <button type="button" class="pd-gallery-thumb ${idx === 0 ? 'active' : ''}" onclick="selectGalleryThumb(this)" aria-label="View product image ${idx+1}">
              <img src="${imgUrl}" alt="${(p.name||'').replace(/"/g,'&quot;')} view ${idx+1}" loading="lazy" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">
            </button>
          `).join('')}
        </div>
        ` : ""}
      </div>

      <div class="pd-info">
        ${catName ? `<span class="p-cat">${escapeHtml(catName)}</span>` : ""}
        <h1>${p.name}</h1>
        <div class="pd-price" id="pdPriceBlock">
          <span class="now" id="pdNowPrice">${fmt(initialCalc.unitPrice)}</span>
          ${initialMrp ? `<span class="was">${fmt(initialMrp)}</span>` : ""}
          ${off ? `<span class="off">${off}% off</span>` : ""}
        </div>

        ${oos ? `
        <div class="oos-notice">${icon("package")}<span>Currently out of stock${p.restockNote?` — ${p.restockNote}`:""}. <a href="${contactHref("Hi, please notify me when \""+p.name+"\" is back in stock.")}" target="_blank" rel="noopener">Message us to be notified</a>.</span></div>` : `
        <div class="qty-row">
          <div class="qty-control" aria-label="Quantity selector">
            <button type="button" onclick="pdQty(-1, '${p.id}')" aria-label="Decrease quantity">–</button><span id="pdQtyVal">${minQty}</span><button type="button" onclick="pdQty(1, '${p.id}')" aria-label="Increase quantity">+</button>
          </div>
          <span class="pd-stock-notice" id="pdStockNotice">
            ${isInitialSizeOos ? `<span style="color:#8A6A28;font-weight:600">Selected size (${escapeHtml(pdSizeValue)}) is out of stock</span>` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;flex-shrink:0"><polyline points="20 6 9 17 4 12"/></svg>
            <span>In stock &amp; ready to ship</span>`}
          </span>
        </div>`}

        ${sizes.length ? `
        <div class="pd-size-field">
          <div class="pd-size-header-row">
            <span class="pd-size-label">Available Sizes:</span>
            <span id="pdSelectedSizeLabel" style="font-size:12px;color:var(--maroon);font-weight:600">${pdSizeValue ? `Selected: ${escapeHtml(pdSizeValue)}` : ""}</span>
          </div>
          <div class="pd-size-scroll-wrap">
            <div class="pd-size-options" id="pdSizeOptionsTrack">
              ${sizes.map(size=>{
                const isOos = (Array.isArray(p.outOfStockSizes) && p.outOfStockSizes.includes(size)) ||
                              (Array.isArray(p.sizePricing) && p.sizePricing.some(sp => sp.size === size && sp.outOfStock)) ||
                              (p.sizeOutOfStock && p.sizeOutOfStock[size]);
                const isSelected = size === pdSizeValue;
                if(isOos){
                  return `<button type="button" class="pd-size-option oos" disabled title="${escapeHtml(size)} is out of stock" aria-disabled="true">
                    <span class="pd-size-name">${escapeHtml(size)}</span>
                  </button>`;
                }
                return `<button type="button" class="pd-size-option ${isSelected ? 'active' : ''}" onclick="selectProductSize(this, '${String(size).replace(/'/g,"\\'")}', '${p.id}')">
                  <span class="pd-size-name">${escapeHtml(size)}</span>
                </button>`;
              }).join("")}
            </div>
          </div>
        </div>` : ""}

        <div class="pd-actions">
          <button class="btn pd-add-btn" id="pdAddBtn" ${(oos || isInitialSizeOos) ? "disabled" : `onclick="pdAddToCart('${p.id}')"`}>${icon("cart")} ${(oos || isInitialSizeOos) ? "Out of stock" : "Add to cart"}</button>
          <button class="btn btn-primary" id="pdBuyBtn" ${(oos || isInitialSizeOos) ? "disabled" : `onclick="pdBuyNow('${p.id}')"`}>Buy now</button>
          <button class="icon-btn wish-action ${inWish?'active':''}" data-wish="${p.id}" onclick="toggleWishlist('${p.id}')" aria-label="${inWish?'Remove from wishlist':'Save to wishlist'}" title="${inWish?'Remove from wishlist':'Save to wishlist'}">${icon(inWish?"heartFill":"heart")}<span>${inWish?"Saved":"Wishlist"}</span></button>
        </div>

        ${(!SITE.hideShippingTimeline) ? `
        <div class="pd-shipping-accordion-wrap">
          <button type="button" class="pd-shipping-accordion-head" onclick="toggleShippingTimeline(this)" aria-expanded="false">
            ${shippingIconSvg ? `<span class="pd-shipping-accordion-icon">${shippingIconSvg}</span>` : ""}
            <span class="pd-shipping-accordion-title">${renderRichText(SITE.shippingTimelineTitle || "Shipping &amp; Timeline")}</span>
            <span class="pd-shipping-chevron">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><polyline points="6 9 12 15 18 9"/></svg>
            </span>
          </button>
          <div class="pd-shipping-accordion-body" style="display:none">
            <div class="pd-shipping-accordion-inner">
              ${renderRichText(SITE.shippingTimelineBody || `
                <p><strong>Fast Pan-India Delivery:</strong> Orders are hand-packed with multi-layer bubble wrap and dispatched via trusted courier partners (Bluedart, Delhivery, DTDC).</p>
                <p><strong>Karnataka / South India:</strong> Delivered within 2–4 business days.</p>
                <p><strong>Rest of India:</strong> Delivered within 4–7 business days.</p>
                <p><strong>Live Tracking:</strong> Tracking link and SMS/WhatsApp updates shared as soon as dispatched.</p>
              `)}
            </div>
          </div>
        </div>
        ` : ""}

        ${p.desc ? `
        <div class="pd-desc-block" style="margin:16px 0 14px">
          <div class="pd-desc">${renderRichText(cleanProductDescription(p.desc))}</div>
        </div>` : ""}

        ${assurances.length ? `
        <div class="pd-assurance-card">
          ${assurances.map((item, aIdx) => {
            let aIcon = "";
            if(item.image){
              aIcon = `<img src="${item.image}" alt="${escapeHtml(item.title||'')}" style="width:19px;height:19px;object-fit:contain;display:block">`;
            } else if(item.icon && typeof icon === "function" && icon(item.icon)){
              aIcon = icon(item.icon);
            }
            return `
            <div class="pd-assurance-item">
              ${aIcon ? `<span class="pd-assurance-icon">${aIcon}</span>` : ""}
              <div><strong>${renderRichText(item.title || "")}</strong><span>${renderRichText(item.subtitle || "")}</span></div>
            </div>`;
          }).join("")}
        </div>` : ""}

        <div class="pd-secondary-actions">
          <button class="share-product-btn" onclick="shareProduct('${p.id}')">${icon("share")} <span>Share product</span></button>
        </div>
        ${p.customizable === true ? `
          <div class="pd-custom-available-tag" style="margin-top:12px">
            <span class="badge-star">✦</span>
            <div><strong>Customization Available</strong> — You can enter custom names, event tags, ribbon colors or notes during checkout.</div>
          </div>
        ` : ""}
      </div>
    </div>

    ${(!SITE.hideFrequentlyPaired && related.length)? `
    <section class="section pd-related-section" style="padding-top:40px;clear:both;width:100%;position:relative;z-index:5">
      <div class="section-head"><div><h2>${renderRichText(SITE.frequentlyPairedHeading || "Frequently Paired With")}</h2><p>${renderRichText(SITE.frequentlyPairedSub || "More frames to go with it")}</p></div></div>
      <div class="product-grid">${related.map(p=>productCard(p, true)).join("")}</div>
    </section>` : ""}
  </div>`;
}

function selectGalleryImage(thumbEl, imgUrl){
  const mainImg = document.getElementById("pdMainImage");
  const bgImg = document.querySelector("#pdMainMedia .pd-media-bg");
  if(mainImg){
    mainImg.style.opacity = "0.35";
    mainImg.style.transition = "opacity 0.18s ease";
    setTimeout(() => {
      mainImg.src = imgUrl;
      if(bgImg) bgImg.src = imgUrl;
      mainImg.style.opacity = "1";
      detectProductImageOrientation(mainImg);
    }, 120);
  }
  document.querySelectorAll("#pdGalleryStrip .pd-gallery-thumb").forEach(t => t.classList.remove("active"));
  if(thumbEl) thumbEl.classList.add("active");
}
window.selectGalleryImage = selectGalleryImage;

function selectGalleryThumb(thumbEl){
  if(!thumbEl) return;
  const img = thumbEl.querySelector('img');
  if(!img || !img.src) return;
  selectGalleryImage(thumbEl, img.src);
}
window.selectGalleryThumb = selectGalleryThumb;

function toggleShippingTimeline(btn){
  const wrap = btn.closest(".pd-shipping-accordion-wrap");
  if(!wrap) return;
  const body = wrap.querySelector(".pd-shipping-accordion-body");
  const isExpanded = btn.getAttribute("aria-expanded") === "true";

  if(isExpanded){
    btn.setAttribute("aria-expanded", "false");
    wrap.classList.remove("open");
    if(body) body.style.display = "none";
  } else {
    btn.setAttribute("aria-expanded", "true");
    wrap.classList.add("open");
    if(body) body.style.display = "block";
  }
}
window.toggleShippingTimeline = toggleShippingTimeline;

let pdQtyValue = 1;
let pdSizeValue = "";

function setPdQty(qty, productId){
  const p = findProduct(productId);
  const minQty = Math.max(1, Number(p?.minQuantity) || 1);
  pdQtyValue = Math.max(minQty, qty);
  updatePdQtyDisplay(productId);
}

function pdQty(delta, productId){
  const p = findProduct(productId);
  const minQty = Math.max(1, Number(p?.minQuantity) || 1);
  if(delta < 0 && pdQtyValue <= minQty){
    toast(`Minimum purchase quantity for this product is ${minQty}`, "info");
    return;
  }
  pdQtyValue = Math.max(minQty, pdQtyValue + delta);
  updatePdQtyDisplay(productId);
}

function updatePdQtyDisplay(productId){
  const el = document.getElementById("pdQtyVal");
  if(el) el.textContent = pdQtyValue;
  const stickyEl = document.getElementById("stickyQtyVal");
  if(stickyEl) stickyEl.textContent = pdQtyValue;

  const p = findProduct(productId);
  if(!p) return;

  const currentUnitPrice = pdSizeValue ? getProductPrice(p, pdSizeValue) : Number(p.price || 0);
  const currentMrp = pdSizeValue ? getProductMrp(p, pdSizeValue) : (p.mrp ? Number(p.mrp) : null);
  const calc = getLinePrice(currentUnitPrice, pdQtyValue);

  // Update main price display (shows clean unit price without bulky total)
  const priceEl = document.getElementById("pdNowPrice");
  if(priceEl){
    priceEl.textContent = fmt(calc.unitPrice);
  }

  // Dynamically update MRP and discount % tag
  const priceBlock = document.getElementById("pdPriceBlock");
  if(priceBlock){
    let wasEl = priceBlock.querySelector(".was");
    let offEl = priceBlock.querySelector(".off");
    if(currentMrp && currentMrp > calc.unitPrice){
      const newOff = Math.round((1 - calc.unitPrice / currentMrp) * 100);
      if(wasEl){
        wasEl.textContent = fmt(currentMrp);
        wasEl.style.display = "";
      }
      if(offEl){
        offEl.textContent = `${newOff}% off`;
        offEl.style.display = "";
      }
    } else if(currentMrp){
      if(wasEl){
        wasEl.textContent = fmt(currentMrp);
        wasEl.style.display = "";
      }
      if(offEl) offEl.style.display = "none";
    } else {
      if(wasEl) wasEl.style.display = "none";
      if(offEl) offEl.style.display = "none";
    }
  }

  // Update stock button state if size is out of stock
  const isSizeOos = pdSizeValue && (
    (Array.isArray(p.outOfStockSizes) && p.outOfStockSizes.includes(pdSizeValue)) ||
    (Array.isArray(p.sizePricing) && p.sizePricing.some(sp => sp.size === pdSizeValue && sp.outOfStock)) ||
    (p.sizeOutOfStock && p.sizeOutOfStock[pdSizeValue])
  );
  const addBtn = document.getElementById("pdAddBtn");
  const buyBtn = document.getElementById("pdBuyBtn");
  const stockNotice = document.getElementById("pdStockNotice");
  if(isSizeOos){
    if(addBtn){ addBtn.disabled = true; addBtn.innerHTML = `<span>Out of stock</span>`; }
    if(buyBtn){ buyBtn.disabled = true; }
    if(stockNotice){ stockNotice.innerHTML = `<span style="color:#8A6A28;font-weight:600">Selected size (${pdSizeValue}) is out of stock</span>`; }
  } else if(!p.outOfStock){
    if(addBtn){ addBtn.disabled = false; addBtn.innerHTML = `${icon("cart")} Add to cart`; }
    if(buyBtn){ buyBtn.disabled = false; }
    if(stockNotice){ stockNotice.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;flex-shrink:0"><polyline points="20 6 9 17 4 12"/></svg><span>In stock &amp; ready to ship</span>`; }
  }
}

function checkPincodeDelivery(){
  const input = document.getElementById("pincodeInput");
  const status = document.getElementById("pincodeStatus");
  if(!input || !status) return;
  const pin = input.value.trim();
  const zone = calculateShippingZone(pin);
  if(!zone.valid){
    status.className = "pincode-status error show";
    status.innerHTML = icon("alertTriangle") + ` ${zone.error || "Please enter a valid 6-digit Indian postal PIN code."}`;
    return;
  }
  status.className = "pincode-status success show";
  status.innerHTML = icon("check") + ` <strong>Delivery available to ${pin} (${zone.zoneName}):</strong> Dispatched within 2 business days · Shipping: ${fmt(zone.charge)}.`;
}

function applySort(val){
  const { path, params } = parseRoute();
  params.set("sort", val);
  go(`${path}?${params.toString()}`);
}
function applyBudgetFilter(val){
  const { path, params } = parseRoute();
  params.delete("maxPrice");
  params.delete("minPrice");
  if(val && val.startsWith("max:")){
    params.set("maxPrice", val.replace("max:",""));
  } else if(val && val.startsWith("min:")){
    params.set("minPrice", val.replace("min:",""));
  }
  go(`${path}?${params.toString()}`);
}
function selectProductSize(button, size, productId){
  if(button && (button.classList.contains("oos") || button.disabled)) return;
  const labelEl = document.getElementById("pdSelectedSizeLabel");
  pdSizeValue = size;
  document.querySelectorAll(".pd-size-option").forEach(option=>option.classList.toggle("active", option===button));
  if(labelEl) labelEl.textContent = size ? `Selected: ${size}` : "";
  if(button && button.scrollIntoView){
    button.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }
  if(productId) updatePdQtyDisplay(productId);
}

function initSizeSwipeTrack(){
  const track = document.getElementById("pdSizeOptionsTrack");
  if(!track || track.dataset.swipeBound) return;
  track.dataset.swipeBound = "1";
  let isDown = false;
  let startX = 0;
  let scrollLeft = 0;

  track.addEventListener("mousedown", (e) => {
    isDown = true;
    startX = e.pageX - track.offsetLeft;
    scrollLeft = track.scrollLeft;
  });
  window.addEventListener("mouseup", () => { isDown = false; });
  track.addEventListener("mousemove", (e) => {
    if(!isDown) return;
    e.preventDefault();
    const x = e.pageX - track.offsetLeft;
    const walk = (x - startX) * 1.5;
    track.scrollLeft = scrollLeft - walk;
  });
}

function scrollSizeTrack(dir){
  const track = document.getElementById("pdSizeOptionsTrack");
  if(!track) return;
  track.scrollBy({ left: dir * 180, behavior: "smooth" });
}
window.scrollSizeTrack = scrollSizeTrack;
function pdAddToCart(id){
  const p = findProduct(id);
  const minQty = Math.max(1, Number(p?.minQuantity) || 1);
  const sizes = Array.isArray(p?.sizes) ? p.sizes.filter(Boolean) : [];
  if(sizes.length > 0 && !pdSizeValue){
    pdSizeValue = sizes[0];
  }
  if(pdSizeValue && (
    (Array.isArray(p?.outOfStockSizes) && p.outOfStockSizes.includes(pdSizeValue)) ||
    (Array.isArray(p?.sizePricing) && p.sizePricing.some(sp => sp.size === pdSizeValue && sp.outOfStock))
  )){
    toast(`Size "${pdSizeValue}" is currently out of stock.`, "alert");
    return;
  }
  const chosenSize = pdSizeValue || "";
  if(pdQtyValue < minQty) pdQtyValue = minQty;
  addToCart(id, pdQtyValue, "", chosenSize);
  const addBtn = document.getElementById("pdAddBtn");
  if(addBtn){
    addBtn.classList.add("active");
    setTimeout(() => addBtn.classList.remove("active"), 1200);
  }
  pdQtyValue = minQty;
  const el = document.getElementById("pdQtyVal");
  if(el) el.textContent = minQty;
  if(p) updatePdQtyDisplay(id);
}
function pdBuyNow(id){
  const p = findProduct(id);
  const minQty = Math.max(1, Number(p?.minQuantity) || 1);
  const sizes = Array.isArray(p?.sizes) ? p.sizes.filter(Boolean) : [];
  if(sizes.length > 0 && !pdSizeValue){
    pdSizeValue = sizes[0];
  }
  if(pdSizeValue && (
    (Array.isArray(p?.outOfStockSizes) && p.outOfStockSizes.includes(pdSizeValue)) ||
    (Array.isArray(p?.sizePricing) && p.sizePricing.some(sp => sp.size === pdSizeValue && sp.outOfStock))
  )){
    toast(`Size "${pdSizeValue}" is currently out of stock.`, "alert");
    return;
  }
  const chosenSize = pdSizeValue || "";
  if(pdQtyValue < minQty) pdQtyValue = minQty;
  const buyItem = { id, qty: Math.max(minQty, pdQtyValue || 1), size: chosenSize, note: "" };

  Store.buyNowItem = buyItem;
  pdQtyValue = minQty;
  go("checkout");
}
function shareProduct(id){
  const p = findProduct(id);
  if(!p) return;
  const url = `${location.href.split("#")[0]}#/product?id=${encodeURIComponent(id)}`;
  const shareData = { title:p.name, text:`${p.name} - AJ Smiles For Miles`, url };
  if(navigator.share){ navigator.share(shareData).catch(()=>{}); return; }
  navigator.clipboard?.writeText(url).then(()=>toast("Product link copied","share"), ()=>toast("Copy this product link from your browser","share"));
}

/* customize modal */
function openCustomizeModal(id){
  const p = findProduct(id);
  showModal(`
    <button class="modal-close" onclick="closeModal()">${icon("close")}</button>
    <div class="text-left">
      <h3>Customize “${p.name}”</h3>
      <p style="color:var(--ink-soft);font-size:13.5px;margin-bottom:14px">Tell us what you'd like changed — names, initials, colours, a message tag, ribbon colour, anything.</p>
      <div class="field">
        <label>Your customization notes</label>
        <textarea id="customizeText" rows="4" placeholder="e.g. Add 'Aarav's Naming Ceremony' tag in gold, pink ribbon instead of red"></textarea>
      </div>
      <button class="btn btn-primary btn-block" onclick="submitCustomize('${p.id}')">Add customized item to bag</button>
    </div>
  `);
}
function submitCustomize(id){
  const text = document.getElementById("customizeText").value.trim();
  if(!text){ toast("Please add a note first","edit"); return; }
  addToCart(id, pdQtyValue||1, text);
  pdQtyValue=1;
  closeModal();
  const note = document.getElementById("pdCustomNote");
  if(note) note.innerHTML = `<div class="customize-note">${icon("edit")} Saved note: "${text}"</div>`;
}
function saveCustomizationRequest(productId, note, order){ /* demo: customization notes are kept on the order itself */ }

function openCheckoutCustomize(index){
  const line = Store.cart[index];
  const p = line && findProduct(line.id);
  if(!p) return;
  showModal(`
    <button class="modal-close" onclick="closeModal()">${icon("close")}</button>
    <div class="text-left">
      <h3>Customize “${p.name}”</h3>
      <p style="color:var(--ink-soft);font-size:13.5px;margin-bottom:14px">Tell us the names, colours, message tag, ribbon or other details you would like.</p>
      <div class="field">
        <label>Your customization notes</label>
        <textarea id="checkoutCustomizeText" rows="4" placeholder="e.g. Add a gold name tag for Aarav's ceremony">${(line.note||"").replace(/</g,"&lt;")}</textarea>
      </div>
      <button class="btn btn-primary btn-block" onclick="saveCheckoutCustomize(${index})">Save customization</button>
    </div>
  `);
}
function saveCheckoutCustomize(index){
  const text = document.getElementById("checkoutCustomizeText").value.trim();
  if(!text){ toast("Please add a customization note first","edit"); return; }
  const cart = Store.cart;
  if(!cart[index]) return;
  cart[index].note = text;
  Store.cart = cart;
  closeModal();
  render();
  toast("Customization added to your order", "checkCircle");
}

function removeFromCheckoutSummary(index){
  if(Store.buyNowItem){
    Store.buyNowItem = null;
    go("shop");
    toast("Item removed from order", "checkCircle");
    return;
  }
  removeFromCart(index);
  render();
  toast("Item removed from order", "checkCircle");
}
window.removeFromCheckoutSummary = removeFromCheckoutSummary;

/* =========================================================
   VIEW: WISHLIST
   ========================================================= */
function viewWishlist(){
  const items = Store.wishlist.map(findProduct).filter(Boolean);
  return `
  <section class="page-hero container"><h1>Your wishlist</h1><p>Saved for later — move them to your cart whenever you're ready.</p></section>
  <section class="section container">
    ${items.length ? `<div class="product-grid">${items.map(p=>productCard(p, true)).join("")}</div>` :
    `<div class="empty-state">${icon("heart")}<p>Nothing saved yet.</p><a href="#/shop" class="btn btn-outline btn-sm">Browse gifts</a></div>`}
  </section>`;
}

function openBulkInquiryModal(initialProductName = ""){
  showModal(`
    <button class="modal-close" onclick="closeModal()">${icon("close")}</button>
    <div class="text-left" style="max-height:80vh; overflow-y:auto; padding-right:4px;">
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px; color:var(--maroon-dark);">
        ${icon("bulk")}
        <span style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em;">Bulk &amp; Event Concierge</span>
      </div>
      <h3 style="font-family:var(--font-display); font-size:22px; margin-bottom:6px;">Custom Event Gifting Quote</h3>
      <p style="color:var(--ink-soft); font-size:13.5px; margin-bottom:16px; line-height:1.5;">
        Planning a wedding, housewarming, or celebration? Get wholesale pricing, custom gift packaging, and personalised name tags.
      </p>

      <form id="bulkInquiryForm" class="account-form" onsubmit="submitBulkInquiry(event, '${(initialProductName||'').replace(/'/g,"\\'")}')">
        <div class="form-row">
          <div class="field">
            <label>Your Name *</label>
            <input name="name" required placeholder="Full name">
          </div>
          <div class="field">
            <label>WhatsApp / Mobile Number *</label>
            <input name="phone" type="tel" required pattern="[6-9][0-9]{9}" placeholder="10-digit mobile number">
          </div>
        </div>

        <div class="form-row">
          <div class="field">
            <label>Occasion / Event *</label>
            <select name="eventType" required>
              <option value="Wedding">Wedding / Reception</option>
              <option value="Housewarming">Housewarming (Gruhapravesam)</option>
              <option value="Baby Shower">Baby Shower / Naming</option>
              <option value="Festive / Pooja">Festive / Pooja Celebration</option>
              <option value="Upanayanam">Upanayanam / Thread Ceremony</option>
              <option value="Birthday / Anniversary">Birthday / Anniversary</option>
              <option value="Corporate">Corporate / Executive Gifting</option>
              <option value="Other">Other Celebration</option>
            </select>
          </div>
          <div class="field">
            <label>Approximate Quantity *</label>
            <select name="quantity" required>
              <option value="25-49">25 – 49 pieces (Bulk packaging)</option>
              <option value="50-99" selected>50 – 99 pieces (5% discount)</option>
              <option value="100-249">100 – 249 pieces (10% discount)</option>
              <option value="250-499">250 – 499 pieces (15% discount)</option>
              <option value="500+">500+ pieces (Custom wholesale quote)</option>
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="field">
            <label>Event Date</label>
            <input name="eventDate" type="date">
          </div>
          <div class="field">
            <label>Budget per Gift</label>
            <select name="budget">
              <option value="Under Rs 150">Under Rs 150</option>
              <option value="Rs 150 - Rs 300" selected>Rs 150 – Rs 300</option>
              <option value="Rs 300 - Rs 500">Rs 300 – Rs 500</option>
              <option value="Rs 500 - Rs 1000">Rs 500 – Rs 1,000</option>
              <option value="Rs 1000+">Rs 1,000+ (Premium Sets)</option>
              <option value="Flexible">Flexible / Recommend best</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>City &amp; State</label>
          <input name="location" placeholder="e.g. Chennai, Tamil Nadu">
        </div>

        <div class="field">
          <label>Gift of Interest / Specific Requests</label>
          <textarea name="notes" rows="3" placeholder="Tell us if you want specific products, custom message tags, potli bags, or color themes...">${initialProductName ? `Interested in: ${initialProductName}` : ""}</textarea>
        </div>

        <button class="btn btn-primary btn-block" type="submit" style="display:flex; align-items:center; justify-content:center; gap:8px;">
          ${icon(contactIconName())} Submit &amp; Chat with Gifting Specialist
        </button>
      </form>
    </div>
  `);
}

function submitBulkInquiry(e, initialProductName){
  e.preventDefault();
  const form = e.target;
  const data = new FormData(form);
  const name = (data.get("name")||"").trim();
  const phone = (data.get("phone")||"").trim();
  const eventType = data.get("eventType")||"Event";
  const quantity = data.get("quantity")||"50+";
  const eventDate = data.get("eventDate")||"";
  const budget = data.get("budget")||"Flexible";
  const location = (data.get("location")||"").trim();
  const notes = (data.get("notes")||"").trim();

  if(!/^[6-9]\d{9}$/.test(phone)){
    toast("Please enter a valid 10-digit mobile number", "phone");
    return;
  }

  const inquirySummary = `Bulk Inquiry: ${eventType} (${quantity} pcs, Budget: ${budget})${location ? ` in ${location}` : ""}${eventDate ? `, Date: ${eventDate}` : ""}. Notes: ${notes || "None"}`;

  // Pre-fill contact message
  const waMsg = `Hi AJ Smiles For Miles! 👋\n\nI'm inquiring about a bulk/event gifting order:\n• Name: ${name}\n• Phone: ${phone}\n• Event: ${eventType}\n• Estimated Quantity: ${quantity}\n• Budget per Gift: ${budget}\n• Event Date: ${eventDate || "Flexible"}\n• Location: ${location || "Not specified"}\n• Preferences / Item: ${notes || initialProductName || "General curation"}\n\nCould you please share recommendations, bulk pricing, and custom packaging options?`;

  closeModal();

  // Show thank you modal
  showModal(`
    <div class="success-badge">${icon("checkCircle")}</div>
    <h3>Bulk Inquiry Received!</h3>
    <p style="color:var(--ink-soft); font-size:14px; margin-bottom:16px;">
      Thank you, <b>${name}</b>! We've recorded your inquiry for <b>${quantity}</b> gifts for your <b>${eventType}</b>.
    </p>
    <p style="font-size:13.5px; color:var(--ink); margin-bottom:20px;">
      Our gifting specialists will contact you shortly (<b>+91 ${phone}</b>) with catalogue recommendations and bulk quotes.
    </p>
    <div class="modal-actions" style="flex-direction:column; gap:8px;">
      <a class="btn btn-primary btn-block" href="${contactHref(waMsg)}" target="_blank" rel="noopener" style="display:flex; align-items:center; justify-content:center; gap:8px;">
        ${icon(contactIconName())} Message Us Now
      </a>
      <button class="btn btn-outline btn-block" onclick="closeModal()">Back to Store</button>
    </div>
  `, { confetti: true });
}

/* =========================================================
   CART DRAWER
   ========================================================= */
function renderCartDrawer(){
  const cart = Store.cart;
  const totals = cartTotals();
  const body = document.getElementById("cartItems");
  const foot = document.getElementById("cartFoot");
  if(!cart.length){
    body.innerHTML = `<div class="cart-empty">${icon("cart")}<p>Your cart is empty.</p><a href="#/shop" class="btn btn-outline btn-sm" onclick="closeCart()">Start shopping</a></div>`;
    foot.innerHTML = "";
    return;
  }

  const linesHtml = cart.map((l,idx)=>{
    const p = findProduct(l.id); if(!p) return "";
    const unitPrice = getProductPrice(p, l.size);
    const calc = getLinePrice(unitPrice, l.qty);
    return `
    <div class="cart-line">
      <a href="#/product?id=${p.id}" class="thumb ${tintClass(p)}" onclick="closeCart()" style="display:block;cursor:pointer">${productMedia(p)}</a>
      <div class="info">
        <h5><a href="#/product?id=${p.id}" onclick="closeCart()" style="color:inherit;text-decoration:none">${p.name}</a></h5>
        ${l.size?`<div class="cust">Size: ${l.size} · ${fmt(unitPrice)}</div>`:""}
        ${l.note?`<div class="cust">Customized: ${l.note}</div>`:""}
        ${calc.discountPercent > 0 ? `<div class="cart-bulk-pill">${icon("percent")} ${calc.discountPercent}% bulk discount applied (Saved ${fmt(calc.savings)})</div>` : ""}
        <div class="row2">
          <div class="qty-control">
            <button onclick="changeQty(${idx},-1)">–</button><span>${l.qty}</span><button onclick="changeQty(${idx},1)">+</button>
          </div>
          <div style="text-align:right">
            ${calc.discountPercent > 0 ? `<s style="font-size:11.5px;color:var(--ink-soft);margin-right:4px">${fmt(unitPrice*l.qty)}</s>` : ""}
            <b style="color:var(--maroon-dark);font-family:var(--font-display)">${fmt(calc.totalPrice)}</b>
          </div>
        </div>
        <button class="remove" onclick="removeFromCart(${idx})">Remove</button>
      </div>
    </div>`;
  }).join("");

  body.innerHTML = linesHtml;

  const minOrder = Number(MIN_ORDER_AMOUNT) || 0;
  const shortfall = Math.max(0, minOrder - totals.subtotal);

  foot.innerHTML = `
    ${totals.totalSavings > 0 ? `
      <div class="subtotal" style="color:var(--gold-dark);font-size:13.5px;font-weight:600;margin-bottom:6px">
        <span>${icon("percent")} Total Bulk Savings</span>
        <b>–${fmt(totals.totalSavings)}</b>
      </div>
    ` : ""}
    <div class="subtotal" style="margin-bottom:4px;font-size:15.5px">
      <span>Estimated total</span>
      <b style="color:var(--maroon-dark);font-family:var(--font-display);font-size:17px">${fmt(totals.subtotal)}</b>
    </div>
    ${shortfall > 0 ? `
      <div class="cart-tax-shipping-note" style="color:var(--maroon-dark);font-weight:600">
        ${icon("gift")} Add ${fmt(shortfall)} more to reach the minimum order of ${fmt(minOrder)}.
      </div>
    ` : `
      <div class="cart-tax-shipping-note">
        Taxes included. Discounts and shipping calculated at checkout.
      </div>
    `}
    <button type="button" class="btn btn-primary btn-block" ${shortfall > 0 ? "disabled style=\"opacity:.55;cursor:not-allowed\"" : ""} onclick="proceedToCheckoutFromCart()">${shortfall > 0 ? `Add ${fmt(shortfall)} more to check out` : `Check out · ${fmt(totals.subtotal)}`}</button>
  `;
}
function proceedToCheckoutFromCart(){
  const cart = Store.cart;
  if(!cart.length){
    toast("Your cart is empty", "cart");
    return;
  }
  const minOrder = Number(MIN_ORDER_AMOUNT) || 0;
  if(minOrder > 0 && cartTotals().subtotal < minOrder){
    toast(`Minimum order value is ${fmt(minOrder)} — add a bit more to your cart.`, "gift");
    return;
  }
  for(let i = 0; i < cart.length; i++){
    const line = cart[i];
    const p = findProduct(line.id);
    if(p && Array.isArray(p.sizes) && p.sizes.length > 0){
      if(!line.size || String(line.size).trim() === ""){
        line.size = p.sizes[0];
        Store.cart = cart;
      }
    }
  }

  Store.buyNowItem = null;
  closeCart();
  go("checkout");
}
function openCart(){
  renderCartDrawer();
  trackEvent("view_cart", { currency:"INR", value:cartTotals().total, items:Store.cart.map(line=>{ const product=findProduct(line.id); return { item_id:line.id, item_name:product?.name||line.id, price:Number(product?.price||0), quantity:line.qty }; }) });
  document.getElementById("cartDrawer").classList.add("open"); document.getElementById("scrim").classList.add("open");
}
function closeCart(){ document.getElementById("cartDrawer").classList.remove("open"); document.getElementById("scrim").classList.remove("open"); }

/* =========================================================
   SHIPPING & PINCODE CALCULATION
   ========================================================= */
function calculateShippingZone(pincode){
  const clean = String(pincode || "").replace(/\D/g, "");
  if(!/^[1-9]\d{5}$/.test(clean)){
    return { valid: false, error: "Please enter a valid 6-digit Indian pincode" };
  }
  const settings = (SITE && SITE.shippingSettings) || { metro: 0, southIndia: 0, northIndia: 0 };
  const prefix3 = clean.slice(0, 3);
  const prefix2 = clean.slice(0, 2);

  // 1. Bangalore Urban / Rural (560xxx)
  if(prefix3 === "560"){
    return {
      valid: true,
      pincode: clean,
      zoneKey: "bangalore",
      zoneName: "Metro Express (1–2 days)",
      shortName: "Metro Zone",
      charge: Number(settings.metro != null ? settings.metro : 0)
    };
  }

  // 2. South India:
  // - 50xxxx - 53xxxx: Telangana & Andhra Pradesh
  // - 561xxx - 569xxx, 57xxxx - 59xxxx: Rest of Karnataka
  // - 60xxxx - 64xxxx: Tamil Nadu & Puducherry
  // - 67xxxx - 69xxxx: Kerala & Lakshadweep
  const isSouth = (
    (prefix2 >= "50" && prefix2 <= "53") ||
    (prefix3 >= "561" && prefix3 <= "569") ||
    (prefix2 >= "57" && prefix2 <= "59") ||
    (prefix2 >= "60" && prefix2 <= "64") ||
    (prefix2 >= "67" && prefix2 <= "69")
  );

  if(isSouth){
    return {
      valid: true,
      pincode: clean,
      zoneKey: "southIndia",
      zoneName: "South India Express (2–3 days)",
      shortName: "South India",
      charge: Number(settings.southIndia != null ? settings.southIndia : 0)
    };
  }

  // 3. North & Rest of India (all other valid 6-digit Indian pincodes)
  return {
    valid: true,
    pincode: clean,
    zoneKey: "northIndia",
    zoneName: "Pan-India Express (3–5 days)",
    shortName: "Rest of India",
    charge: Number(settings.northIndia != null ? settings.northIndia : 0)
  };
}

const postalPincodeCache = new Map();
async function lookupPostalPincode(pincode){
  const clean = String(pincode || "").replace(/\D/g, "");
  if(!/^[1-9]\d{5}$/.test(clean)) return null;
  if(postalPincodeCache.has(clean)) return postalPincodeCache.get(clean);

  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${clean}`);
    if(!res.ok) return null;
    const data = await res.json();
    if(Array.isArray(data) && data[0]?.Status === "Success" && Array.isArray(data[0]?.PostOffice) && data[0].PostOffice.length > 0){
      const po = data[0].PostOffice[0];
      const result = {
        district: po.District || "",
        state: po.State || "",
        city: po.District || po.Name || "",
        name: po.Name || ""
      };
      postalPincodeCache.set(clean, result);
      return result;
    }
  } catch(err){
    console.warn("Postal pincode lookup note:", err.message);
  }
  return null;
}

/* =========================================================
   VIEW: CHECKOUT
   ========================================================= */
function viewCheckout(){
  let checkoutCtx = getCheckoutContext();
  if(checkoutCtx.items.some(line => !findProduct(line.id))){
    // a cart item whose product is not known (yet): wait for the live catalogue, or drop it once the catalogue has loaded
    if(!window.__productsReady){
      window.__checkoutWaiting = true;
      return `<section class="section container"><div class="empty-state">${icon("cart")}<p>Loading your order…</p></div></section>`;
    }
    pruneUnavailableItems();
    if(checkoutCtx.isBuyNow && !findProduct(Store.buyNowItem.id)) Store.buyNowItem = null;
    checkoutCtx = getCheckoutContext();
  }
  window.__checkoutWaiting = false;
  const items = checkoutCtx.items;
  const totals = checkoutCtx.totals;
  if(!items.length){
    return `<section class="section container"><div class="empty-state">${icon("cart")}<p>Your cart is empty — add something lovely first.</p><a href="#/shop" class="btn btn-outline btn-sm">Browse gifts</a></div></section>`;
  }

  const u = Store.user || {};
  const addr = u.address || {};
  const hasCustomizable = items.some(line => { const prod = findProduct(line.id); return prod && prod.customizable === true; });
  trackEvent("begin_checkout", { currency:"INR", value:totals.total, items:items.map(line=>{ const product=findProduct(line.id); return { item_id:line.id, item_name:product?.name||line.id, price:Number(product?.price||0), quantity:line.qty }; }) });

  return `
  <section class="page-hero container">
    <span class="account-kicker">SECURE CHECKOUT</span>
    <h1>${SITE.checkoutHeading}</h1>
    <p>${SITE.checkoutLead}</p>
    <div class="checkout-steps-bar">
      <div class="checkout-step-item"><span class="step-badge">1</span><span>Review Items</span></div>
      <div class="step-divider-line"></div>
      <div class="checkout-step-item"><span class="step-badge">2</span><span>Delivery Details</span></div>
      <div class="step-divider-line"></div>
      <div class="checkout-step-item active"><span class="step-badge">3</span><span>Place Order</span></div>
    </div>
  </section>
  <section class="section">
    <div class="container checkout-grid">
      <div class="form-card checkout-form-card">
        <div class="checkout-section-title">
          <span class="step-badge-inline">2</span>
          <h3>Delivery Address &amp; Contact</h3>
        </div>
        <form id="checkoutForm" novalidate onsubmit="event.preventDefault();">
          <div class="form-row checkout-name-phone-row">
            <div class="field" data-f="name"><label>Full name <span class="req-star">*</span></label><input type="text" name="name" value="${safeAboutText(u.name || '')}" placeholder="Your name"><span class="err-msg">Please enter your name</span></div>
            <div class="field" data-f="phone"><label>Phone number <span class="req-star">*</span></label><input type="tel" name="phone" value="${safeAboutText(u.phone || '')}" placeholder="10-digit mobile"><span class="err-msg">Enter a valid 10-digit number</span></div>
          </div>
          <div class="field" data-f="email"><label>Email</label><input type="email" name="email" value="${safeAboutText(u.email || '')}" placeholder="you@example.com"><span class="err-msg">Enter a valid email</span></div>
          <div class="field" data-f="address"><label>Address <span class="req-star">*</span></label><textarea name="address" rows="2" placeholder="House no, street, area">${safeAboutText(addr.line || '')}</textarea><span class="err-msg">Please enter your address</span></div>
          <div class="form-row checkout-city-state-row">
            <div class="field" data-f="city"><label>City <span class="req-star">*</span></label><input type="text" name="city" value="${safeAboutText(addr.city || '')}" placeholder="City"><span class="err-msg">Required</span></div>
            <div class="field" data-f="state"><label>State <span class="req-star">*</span></label><input type="text" name="state" value="${safeAboutText(addr.state || '')}" placeholder="State"><span class="err-msg">Required</span></div>
          </div>
          <div class="field" data-f="pincode">
            <label>Delivery Pincode <span class="req-star">*</span></label>
            <div style="display:flex;gap:8px;align-items:center">
              <input type="text" name="pincode" id="checkoutPincodeInput" value="${safeAboutText(addr.pincode || '')}" placeholder="6-digit pincode" maxlength="6" style="flex:1" autocomplete="postal-code">
              <button type="button" class="btn btn-outline btn-sm" id="checkShippingBtn" style="white-space:nowrap;padding:10px 14px;border-color:var(--maroon);color:var(--maroon);font-weight:600">Check Shipping</button>
            </div>
            <div id="pincodeDeliveryStatus" style="margin-top:6px;font-size:12px;line-height:1.4"></div>
            <span class="err-msg">Enter a valid 6-digit Indian pincode</span>
          </div>
          <div class="field" data-f="payment"><label>Payment method <span class="req-star">*</span></label>
            <div class="payment-options-grid" id="checkoutPaymentGrid">
              <label class="payment-option-card active" data-method="Online Payment">
                <input type="radio" name="paymentOption" value="Online Payment" checked>
                <div class="payment-option-content">
                  <div class="payment-option-header">
                    <div class="pay-main-head-wrap">
                      <span class="payment-option-title">Online Payment</span>
                      <span class="payment-sub-pill">UPI · Cards · NetBanking · Wallets</span>
                    </div>
                    <span class="payment-badge-rec">⚡ Instant &amp; Safe</span>
                  </div>
                  <div class="payment-subtext">Pay securely online with instant order confirmation:</div>

                  <div class="pay-showcase-container">
                    <!-- UPI Section -->
                    <div class="pay-showcase-group">
                      <div class="pay-group-header">
                        <span class="pay-group-dot"></span>
                        <span class="pay-group-title">UPI PAYMENT (TAP ANY LOGO TO PAY DIRECTLY)</span>
                      </div>
                      <div class="pay-logos-flex">
                        <!-- UPI Official Logo -->
                        <div class="pay-brand-badge upi-badge" role="button" tabindex="0" onclick="selectPaySubMethod('upi', this)" title="UPI - Unified Payments Interface">
                          <svg class="pay-svg-icon" viewBox="0 0 56 22" fill="none">
                            <path d="M12 3L4.5 11.5h6l-2.8 7.5 10.5-9.5H12l3.2-6.5h-5.2z" fill="#097939"/>
                            <path d="M17 3l-4.5 8.5h5.5l-2.8 7.5 9-9.5h-5.5l3.2-6.5h-4.9z" fill="#ED7524"/>
                            <text x="25" y="16.5" font-family="'Inter', Arial, sans-serif" font-weight="900" font-size="13" fill="#097939" letter-spacing="0.5">UPI</text>
                          </svg>
                        </div>
                        <!-- Google Pay Logo -->
                        <div class="pay-brand-badge gpay-badge" role="button" tabindex="0" onclick="selectPaySubMethod('gpay', this)" title="Google Pay (GPay) - Tap to Pay Directly">
                          <svg class="pay-svg-icon" viewBox="0 0 66 22" fill="none">
                            <path d="M10.2 4.6c1.3 0 2.5.5 3.4 1.3l2.5-2.5C14.6 2 12.5 1.4 10.2 1.4 5.8 1.4 2.1 4.5.8 8.6l3.1 2.4C4.7 7.5 7.2 4.6 10.2 4.6z" fill="#E53A45"/>
                            <path d="M4.6 12.2c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8L1.5 6.2C.8 7.5.4 8.9.4 10.4s.4 2.9 1.1 4.2l3.1-2.4z" fill="#FBBC05"/>
                            <path d="M10.2 16.2c-3 0-5.5-2.9-6.3-6.4L.8 12.2c1.3 4.1 5 7.2 9.4 7.2 2.4 0 4.4-.8 5.8-2.3l-2.8-2.2c-.8.5-1.8.8-3 .8z" fill="#34A853"/>
                            <path d="M19.9 10.4c0-.7-.1-1.4-.2-2h-9.5v3.8h5.5c-.3 1.4-1.1 2.6-2.3 3.4l2.8 2.2c2.1-1.9 3.7-4.8 3.7-7.4z" fill="#4285F4"/>
                            <text x="24" y="15.5" font-family="'Inter', Arial, sans-serif" font-weight="700" font-size="12" fill="#5F6368">Pay</text>
                          </svg>
                        </div>
                        <!-- PhonePe Logo -->
                        <div class="pay-brand-badge phonepe-badge" role="button" tabindex="0" onclick="selectPaySubMethod('phonepe', this)" title="PhonePe - Tap to Pay Directly">
                          <svg class="pay-svg-icon" viewBox="0 0 74 22" fill="none">
                            <circle cx="11" cy="11" r="10" fill="#5F259F"/>
                            <path d="M8.2 6.5v9h2.3v-3.1c.8.3 1.8.3 2.6 0 1.3-.5 2-1.6 2-2.8 0-1.7-1.2-2.8-3-2.8H8.2zm2.3 1.9h1.5c.8 0 1.3.4 1.3 1.2s-.5 1.2-1.3 1.2h-1.5V8.4z" fill="#FFFFFF"/>
                            <text x="26" y="15.5" font-family="'Inter', Arial, sans-serif" font-weight="800" font-size="11.5" fill="#5F259F">PhonePe</text>
                          </svg>
                        </div>
                        <!-- UPI Lite Logo -->
                        <div class="pay-brand-badge upilite-badge" role="button" tabindex="0" onclick="selectPaySubMethod('upilite', this)" title="UPI Lite - Instant Pinless Payments">
                          <svg class="pay-svg-icon" viewBox="0 0 70 22" fill="none">
                            <path d="M7 3.5L3 11h4.2l-2.2 7.5 7.5-8.5H7.5l3.2-5H7z" fill="#ED7524"/>
                            <text x="13.5" y="15.5" font-family="'Inter', sans-serif" font-weight="900" font-size="11" fill="#097939">UPI</text>
                            <rect x="36" y="4" width="32" height="14" rx="4" fill="#ED7524"/>
                            <text x="40" y="14.5" font-family="'Inter', sans-serif" font-weight="900" font-size="8.5" fill="#FFFFFF" letter-spacing="0.5">LITE</text>
                          </svg>
                        </div>
                        <!-- Paytm Logo -->
                        <div class="pay-brand-badge paytm-badge" role="button" tabindex="0" onclick="selectPaySubMethod('paytm', this)" title="Paytm UPI &amp; Wallet - Tap to Pay Directly">
                          <svg class="pay-svg-icon" viewBox="0 0 50 22" fill="none">
                            <text x="2" y="16" font-family="'Inter', Arial, sans-serif" font-weight="900" font-size="12.5" fill="#002E6E">pay</text>
                            <text x="24" y="16" font-family="'Inter', Arial, sans-serif" font-weight="900" font-size="12.5" fill="#00BAF2">tm</text>
                          </svg>
                        </div>
                      </div>
                    </div>

                    <!-- Cards & NetBanking Section -->
                    <div class="pay-showcase-group">
                      <div class="pay-group-header">
                        <span class="pay-group-dot"></span>
                        <span class="pay-group-title">CREDIT / DEBIT CARDS &amp; NETBANKING</span>
                      </div>
                      <div class="pay-logos-flex">
                        <!-- Card Payment Visual Badge -->
                        <div class="pay-brand-badge card-visual-badge" role="button" tabindex="0" onclick="selectPaySubMethod('card', this)" title="All Debit &amp; Credit Cards (Visa, Mastercard, RuPay, Maestro)">
                          <svg class="card-art-svg" viewBox="0 0 30 19" fill="none">
                            <rect x="0.5" y="0.5" width="29" height="18" rx="3" fill="#1E293B" stroke="#94A3B8" stroke-width="0.8"/>
                            <rect y="4.5" width="30" height="3" fill="#0F172A"/>
                            <rect x="3" y="11" width="5.5" height="4" rx="1" fill="#F59E0B"/>
                            <circle cx="18.5" cy="13" r="3" fill="#EB4853" opacity="0.95"/>
                            <circle cx="22.5" cy="13" r="3" fill="#F59E0B" opacity="0.95"/>
                          </svg>
                          <div class="card-visual-text">
                            <span class="card-title">Cards</span>
                            <span class="card-sub">Visa · Mastercard · RuPay</span>
                          </div>
                        </div>
                        <!-- NetBanking Badge -->
                        <div class="pay-brand-badge netbanking-visual-badge" role="button" tabindex="0" onclick="selectPaySubMethod('netbanking', this)" title="NetBanking &amp; Indian Banks">
                          <svg class="nb-art-svg" viewBox="0 0 16 16" fill="none" stroke="#475569" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M2.5 6h11M8 2l6 4H2l6-4zM3.5 6v6M6.5 6v6M9.5 6v6M12.5 6v6M1.5 14.5h13"/>
                          </svg>
                          <span class="nb-title">NetBanking (All Banks)</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </label>

              <label class="payment-option-card" data-method="Cash on Delivery">
                <input type="radio" name="paymentOption" value="Cash on Delivery">
                <div class="payment-option-content">
                  <div class="payment-option-header">
                    <div class="pay-main-head-wrap">
                      <span class="payment-option-title">Cash on Delivery</span>
                      <span class="payment-sub-pill">Pay when your gift arrives</span>
                    </div>
                    <span class="payment-badge-rec" style="background:var(--gold-tint);color:var(--gold-dark, #8a6a28)">💵 No advance payment</span>
                  </div>
                  <div class="payment-subtext">Keep the cash ready and pay our delivery partner directly when your order is handed to you.</div>
                </div>
              </label>

            </div>
            <input type="hidden" name="payment" value="Online Payment">
            <input type="hidden" id="preferredPaymentMethod" name="preferredPaymentMethod" value="">
          </div>

          <div class="checkout-section-title" style="margin-top:24px">
            <span class="step-badge-inline">3</span>
            <h3>Your Photos, Customization &amp; Order</h3>
          </div>

          <div class="order-extras">
            <div class="field order-photo-field">
              <label class="order-extras-label">📷 Upload your photo(s) <span class="opt">(Optional)</span></label>
              <p class="order-extras-hint">Add the photo(s) you want on your frame — up to ${orderPhotoMax()} images, 10&nbsp;MB each. Our team will see them with your order. You can also send them later on WhatsApp.</p>
              <div class="order-photo-grid" id="orderPhotoGrid"></div>
              <label class="btn btn-outline btn-sm order-photo-add" for="orderPhotoInput" id="orderPhotoAdd">+ Add photos</label>
              <input type="file" id="orderPhotoInput" accept="image/*" multiple hidden onchange="addOrderPhotos(this)">
              <div class="order-photo-msg" id="orderPhotoMsg" role="status" aria-live="polite"></div>
            </div>
            <div class="field checkout-customization-centered" data-f="customization">
              <label class="order-extras-label">✦ Customization request <span class="opt">(Optional)</span></label>
              <p class="order-extras-hint">Tell us what you want on your gift — names, a date, a caption, colours, frame size, or anything special.</p>
              <textarea name="customization" rows="3" maxlength="500" placeholder="e.g. Add 'Ananya &amp; Karthik · 14 Feb 2026' below the photo, gold border"></textarea>
            </div>
          </div>

          <div class="checkout-place-order-wrap">
            <button type="submit" class="btn btn-primary checkout-place-btn" id="checkoutPlaceBtn">🔒 Pay Online · ${fmt(totals.total)}</button>
            <span class="checkout-assurance-note">🔒 100% Safe Checkout · Pan-India Dispatch</span>
          </div>
        </form>
      </div>

      <div class="order-summary">
        <div class="checkout-section-title">
          <span class="step-badge-inline">1</span>
          <h3>Order Summary</h3>
        </div>
        ${items.map((l,index)=>{
          const p = findProduct(l.id);
          const unitPrice = getProductPrice(p, l.size);
          const calc = getLinePrice(unitPrice, l.qty);
          return `<div class="summary-line">
            <a href="#/product?id=${p.id}" class="thumb ${tintClass(p)}" style="display:flex;cursor:pointer;text-decoration:none" aria-label="${escapeHtml(p.name)}" title="${escapeHtml(p.name)}">${productMedia(p)}</a>
            <div class="info">
              <div><a href="#/product?id=${p.id}" class="summary-line-name" style="color:inherit;text-decoration:none;font-weight:600;cursor:pointer" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</a> <span style="font-weight:normal;color:var(--ink-soft)">× ${l.qty}</span></div>
              ${l.size?`<div class="cust" style="font-size:11.5px;color:var(--ink-soft)">Size: ${escapeHtml(l.size)} · ${fmt(unitPrice)} each</div>`:""}
              ${l.note?`<div class="cust" style="font-style:italic;color:var(--ink-soft);font-size:11.5px">Customization added</div>`:`${(p && p.customizable===true)?`<button type="button" class="summary-customize" onclick="openCheckoutCustomize(${index})">${icon("edit")} Customize</button>`:""}`}
            </div>
            <div class="summary-price-remove">
              <span class="summary-line-price">${fmt(calc.totalPrice)}</span>
              <button type="button" class="summary-remove-btn" onclick="removeFromCheckoutSummary(${index})" aria-label="Remove item" title="Remove item">&times;</button>
            </div>
          </div>`;
        }).join("")}
        <div class="coupon-box">
          <div class="coupon-row"><input id="couponInput" type="text" placeholder="Coupon code" maxlength="20" autocomplete="off" autocapitalize="characters" onkeydown="if(event.key==='Enter'){event.preventDefault();(window.__coupon?removeCoupon:applyCouponCode)()}"><button type="button" class="btn btn-outline btn-sm" id="couponBtn" onclick="applyCouponCode()">Apply</button></div>
          <div id="couponMsg" class="coupon-msg" role="status" aria-live="polite"></div>
        </div>
        <div class="summary-totals">
          <div><span>Subtotal</span><span id="checkoutSubtotal">${fmt(totals.subtotal)}</span></div>
          <div id="checkoutCouponRow" style="display:none;justify-content:space-between;color:#1C682A;font-size:13.5px;font-weight:600"><span id="checkoutCouponLabel">Coupon</span><span id="checkoutCouponAmt"></span></div>
          ${totals.totalSavings > 0 ? `<div style="color:var(--gold-dark);font-size:13px"><span>Bulk Savings</span><span>–${fmt(totals.totalSavings)}</span></div>` : ""}
          <div id="checkoutShippingRow" style="display:flex;justify-content:space-between;color:var(--ink);font-size:13.5px">
            <span id="checkoutShippingLabel">Shipping</span>
            <span id="checkoutShippingAmount" style="font-weight:600">Calculated via pincode</span>
          </div>
          <div class="grand"><span>Total</span><b id="checkoutGrandTotal">${fmt(totals.total)}</b></div>
        </div>
      </div>
    </div>
  </section>`;
}

function validateField(field, value){
  const rules = {
    name: v=>v.trim().length>1,
    phone: v=>/^[6-9]\d{9}$/.test(v.trim()),
    email: v=>v.trim()==="" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
    address: v=>v.trim().length>4,
    city: v=>v.trim().length>1,
    state: v=>v.trim().length>1,
    pincode: v=>/^\d{6}$/.test(v.trim()),
  };
  return rules[field] ? rules[field](value) : true;
}

/* =========================================================
   ORDER PHOTOS — customer photos are uploaded to Cloudinary (same unsigned preset the admin uses) as soon as they are
   chosen; only the resulting links are saved with the order, so the admin can see and download them.
   ========================================================= */
function orderPhotoMax(){ return 5; }   // function + var (not const/let): checkout can render before this part of the file has run
var _orderPhotos = [];            // { url, name } when uploaded, { up:true, pct, name } while uploading
function orderPhotosBusy(){ return (_orderPhotos || []).some(p => p.up); }
function orderPhotoThumb(url){
  return /res\.cloudinary\.com/.test(url) && url.includes("/upload/") ? url.replace("/upload/", "/upload/c_fill,w_200,h_200,f_auto,q_auto/") : url;
}
function drawOrderPhotos(){
  _orderPhotos = _orderPhotos || [];
  const grid = document.getElementById("orderPhotoGrid");
  if(!grid) return;
  grid.innerHTML = _orderPhotos.map((p, i) => p.up
    ? `<div class="op-item op-up"><span>${p.pct || 0}%</span></div>`
    : `<div class="op-item"><img src="${escapeHtml(orderPhotoThumb(p.url))}" alt="Your photo ${i + 1}"><button type="button" class="op-x" onclick="removeOrderPhoto(${i})" aria-label="Remove photo ${i + 1}">&times;</button></div>`).join("");
  const add = document.getElementById("orderPhotoAdd");
  if(add) add.style.display = _orderPhotos.length >= orderPhotoMax() ? "none" : "";
  const btn = document.getElementById("checkoutPlaceBtn");
  if(btn){   // lock Place Order only while photos upload (never re-enables a button the order flow disabled)
    if(orderPhotosBusy()){ btn.disabled = true; btn.dataset.photoLock = "1"; }
    else if(btn.dataset.photoLock){ btn.disabled = false; delete btn.dataset.photoLock; }
  }
}
function setOrderPhotoMsg(text, isError){
  const el = document.getElementById("orderPhotoMsg");
  if(el){ el.textContent = text || ""; el.classList.toggle("error", !!isError); }
}
function uploadOrderPhoto(file, onProgress){
  return new Promise((resolve, reject) => {
    const cl = window.AJ_CLOUDINARY;
    if(!cl || !cl.cloudName || !cl.uploadPreset) return reject(new Error("Photo upload isn't set up yet."));
    const fd = new FormData(), xhr = new XMLHttpRequest();
    fd.append("file", file);
    fd.append("upload_preset", cl.uploadPreset);
    xhr.open("POST", "https://api.cloudinary.com/v1_1/" + cl.cloudName + "/image/upload");
    xhr.upload.onprogress = e => { if(e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100)); };
    xhr.onload = () => {
      let r = {}; try { r = JSON.parse(xhr.responseText); } catch(e){}
      if(xhr.status >= 200 && xhr.status < 300 && r.secure_url) resolve(r.secure_url);
      else reject(new Error((r.error && r.error.message) || "Upload failed"));
    };
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.send(fd);
  });
}
window.addOrderPhotos = function(input){
  _orderPhotos = _orderPhotos || [];
  const files = Array.from(input.files || []);
  input.value = "";
  let problem = "";
  files.forEach(file => {
    if(_orderPhotos.length >= orderPhotoMax()){ problem = "You can add up to " + orderPhotoMax() + " photos."; return; }
    if(!/^image\//.test(file.type)){ problem = "Only image files (JPG, PNG, WEBP…) can be uploaded."; return; }
    if(file.size > (10 * 1024 * 1024)){ problem = (file.name || "A photo") + " is larger than 10 MB."; return; }
    const slot = { up: true, pct: 0, name: file.name || "photo" };
    _orderPhotos.push(slot);
    uploadOrderPhoto(file, pct => { slot.pct = pct; drawOrderPhotos(); }).then(url => {
      const i = _orderPhotos.indexOf(slot);
      if(i > -1) _orderPhotos[i] = { url, name: slot.name };
    }).catch(err => {
      const i = _orderPhotos.indexOf(slot);
      if(i > -1) _orderPhotos.splice(i, 1);
      setOrderPhotoMsg("Couldn't upload " + slot.name + " (" + ((err && err.message) || "error") + "). Please try again, or send it on " + contactLabel() + ".", true);
    }).then(() => drawOrderPhotos());
  });
  setOrderPhotoMsg(problem, !!problem);
  drawOrderPhotos();
};
window.removeOrderPhoto = function(i){
  _orderPhotos.splice(i, 1);
  setOrderPhotoMsg("");
  drawOrderPhotos();
};

function bindCheckoutForm(){
  const form = document.getElementById("checkoutForm");
  if(!form) return;

  drawOrderPhotos();
  updateCouponUI();
  const paymentCards = form.querySelectorAll(".payment-option-card");
  const hiddenPayment = form.elements ? form.elements["payment"] : form.querySelector('[name="payment"]');
  const placeBtn = form.querySelector("#checkoutPlaceBtn") || form.querySelector(".checkout-place-btn");
  const totals = getCheckoutContext().totals;

  let activeShipping = {
    valid: false,
    charge: 0,
    zoneKey: "",
    zoneName: "",
    shortName: ""
  };

  function getEffectiveGrandTotal(){
    return payableSubtotal(totals) + (activeShipping.valid ? activeShipping.charge : 0);
  }

  function updatePlaceButtonText(methodValue){
    if(!placeBtn) return;
    const currentTotal = getEffectiveGrandTotal();
    const val = (methodValue || (hiddenPayment ? hiddenPayment.value : "") || "").toLowerCase();
    if(val.includes("cash") || val.includes("delivery")){
      placeBtn.innerHTML = `Place Order · Pay on Delivery · ${fmt(currentTotal)}`;
    } else {
      placeBtn.innerHTML = `🔒 Pay Online · ${fmt(currentTotal)}`;
    }
  }

  window.__refreshCheckoutTotals = () => refreshShipping(false);
  async function refreshShipping(autoFillPostal = true){
    const pinInput = document.getElementById("checkoutPincodeInput") || (form.elements ? form.elements["pincode"] : form.querySelector('[name="pincode"]'));
    const statusEl = document.getElementById("pincodeDeliveryStatus");
    const shipLabel = document.getElementById("checkoutShippingLabel");
    const shipAmount = document.getElementById("checkoutShippingAmount");
    const grandTotalEl = document.getElementById("checkoutGrandTotal");
    const pinWrap = form.querySelector('[data-f="pincode"]');

    if(!pinInput) return;
    const val = pinInput.value.trim();

    if(!val){
      activeShipping = { valid: false, charge: 0, zoneKey: "", zoneName: "", shortName: "" };
      if(statusEl) statusEl.innerHTML = "";
      if(shipLabel) shipLabel.textContent = "Shipping";
      if(shipAmount) shipAmount.textContent = "Enter pincode";
      if(grandTotalEl) grandTotalEl.textContent = fmt(payableSubtotal(totals));
      updatePlaceButtonText();
      return;
    }

    const zone = calculateShippingZone(val);
    if(!zone.valid){
      activeShipping = { valid: false, charge: 0, zoneKey: "", zoneName: "", shortName: "" };
      if(statusEl){
        statusEl.innerHTML = `<span style="color:#8A6A28;display:inline-flex;align-items:center;gap:4px">⚠️ ${zone.error || 'Please enter a valid 6-digit Indian pincode'}</span>`;
      }
      if(shipLabel) shipLabel.textContent = "Shipping";
      if(shipAmount) shipAmount.textContent = "Invalid pincode";
      if(grandTotalEl) grandTotalEl.textContent = fmt(payableSubtotal(totals));
      updatePlaceButtonText();
      return;
    }

    activeShipping = {
      valid: true,
      charge: zone.charge,
      zoneKey: zone.zoneKey,
      zoneName: zone.zoneName,
      shortName: zone.shortName
    };

    if(pinWrap) pinWrap.classList.remove("error");
    if(shipLabel) shipLabel.textContent = "Shipping";
    if(shipAmount) shipAmount.textContent = zone.charge > 0 ? fmt(zone.charge) : "FREE";
    const grandTotal = payableSubtotal(totals) + zone.charge;
    if(grandTotalEl) grandTotalEl.textContent = fmt(grandTotal);
    updatePlaceButtonText();

    if(statusEl){
      statusEl.innerHTML = `<span style="color:#1C682A;background:#F0FDF4;border:1px solid #BBF7D0;padding:4px 8px;border-radius:6px;display:inline-block;font-weight:600">✓ Delivery available · Shipping: ${zone.charge > 0 ? fmt(zone.charge) : "FREE"}</span>`;
    }

    if(autoFillPostal){
      try {
        const info = await lookupPostalPincode(val);
        if(info){
          const cityInput = form.elements ? form.elements["city"] : form.querySelector('[name="city"]');
          const stateInput = form.elements ? form.elements["state"] : form.querySelector('[name="state"]');
          if(cityInput && (!cityInput.value.trim() || cityInput.dataset.autofilled === "true")){
            cityInput.value = info.district || info.city;
            cityInput.dataset.autofilled = "true";
            form.querySelector('[data-f="city"]')?.classList.remove("error");
          }
          if(stateInput && (!stateInput.value.trim() || stateInput.dataset.autofilled === "true")){
            stateInput.value = info.state;
            stateInput.dataset.autofilled = "true";
            form.querySelector('[data-f="state"]')?.classList.remove("error");
          }
          if(statusEl && (info.district || info.city)){
            statusEl.innerHTML = `<span style="color:#1C682A;background:#F0FDF4;border:1px solid #BBF7D0;padding:4px 8px;border-radius:6px;display:inline-block;font-weight:600">✓ Delivery to ${escapeHtml(info.district || info.city)}, ${escapeHtml(info.state)} · Shipping: ${fmt(zone.charge)}</span>`;
          }
        }
      } catch(err){}
    }
  }

  paymentCards.forEach(card=>{
    card.addEventListener("click", ()=>{
      paymentCards.forEach(c=>c.classList.remove("active"));
      card.classList.add("active");
      const radio = card.querySelector('input[type="radio"]');
      if(radio){
        radio.checked = true;
        if(hiddenPayment) hiddenPayment.value = radio.value;
        updatePlaceButtonText(radio.value);
      }
    });
  });

  const pinInput = document.getElementById("checkoutPincodeInput") || (form.elements ? form.elements["pincode"] : form.querySelector('[name="pincode"]'));
  const checkShippingBtn = document.getElementById("checkShippingBtn");

  if(pinInput){
    pinInput.addEventListener("input", ()=>{
      const clean = (pinInput.value || "").replace(/\D/g, "").slice(0, 6);
      pinInput.value = clean;
      if(clean.length === 6){
        refreshShipping(true);
      } else if(clean.length === 0){
        refreshShipping(false);
      }
    });
    pinInput.addEventListener("blur", ()=>{
      if((pinInput.value || "").trim().length === 6){
        refreshShipping(true);
      }
    });
  }

  if(checkShippingBtn){
    checkShippingBtn.addEventListener("click", ()=>{
      if(!pinInput || !(pinInput.value || "").trim()){
        toast("Please enter your 6-digit delivery pincode first", "mapPin");
        pinInput?.focus();
        return;
      }
      refreshShipping(true);
    });
  }

  // Pre-calculate if pincode is already present on initial render
  if(pinInput && (pinInput.value || "").trim().length === 6){
    refreshShipping(false);
  }

  ["name","phone","email","address","city","state","pincode"].forEach(f=>{
    const input = form.elements ? form.elements[f] : form.querySelector(`[name="${f}"]`);
    input?.addEventListener("blur", ()=>{
      const val = (input.value || "").trim();
      if(val){
        const curU = Store.user || {};
        const curAddr = curU.address || {};
        if(f === "name" || f === "phone" || f === "email"){
          curU[f] = val;
        } else {
          curAddr[f === "address" ? "line" : f] = val;
          const nameVal = (form.elements ? form.elements["name"]?.value : form.querySelector('[name="name"]')?.value) || curU.name || "";
          const phoneVal = (form.elements ? form.elements["phone"]?.value : form.querySelector('[name="phone"]')?.value) || curU.phone || "";
          curAddr.name = curAddr.name || nameVal.trim();
          curAddr.phone = curAddr.phone || phoneVal.trim();
          curU.address = curAddr;
        }
        Store.user = curU;
      }
    });
  });

  form.addEventListener("submit", e=>{
    e.preventDefault();
    if(orderPhotosBusy()){ toast("Your photos are still uploading — please wait a moment", "alert"); return; }
    let valid = true;
    const data = {};
    ["name","phone","email","address","city","state","pincode"].forEach(f=>{
      const input = form.elements ? form.elements[f] : form.querySelector(`[name="${f}"]`);
      const wrap = form.querySelector(`[data-f="${f}"]`);
      const val = (input?.value || "").trim();
      const ok = validateField(f, val);
      if(wrap) wrap.classList.toggle("error", !ok);
      if(!ok) valid = false;
      data[f] = val;
    });

    const pinVal = (data.pincode || "").replace(/\D/g, "");
    const zone = calculateShippingZone(pinVal);
    if(!zone.valid){
      const wrap = form.querySelector('[data-f="pincode"]');
      if(wrap) wrap.classList.add("error");
      valid = false;
      toast("Please enter a valid 6-digit Indian delivery pincode", "alert");
      pinInput?.focus();
      return;
    }

    data.shippingCharge = zone.charge;
    data.shippingZone = zone.zoneName;
    data.shippingZoneKey = zone.zoneKey;
    data.shippingShortName = zone.shortName;
    data.shippingGrandTotal = payableSubtotal(totals) + zone.charge;

    data.payment = (form.elements ? form.elements["payment"]?.value : form.querySelector('[name="payment"]')?.value) || (form.elements ? form.elements["paymentOption"]?.value : form.querySelector('[name="paymentOption"]')?.value) || "Online Payment";
    data.preferredPaymentMethod = ((form.elements ? form.elements["preferredPaymentMethod"]?.value : form.querySelector('[name="preferredPaymentMethod"]')?.value) || "").trim();
    data.customization = ((form.elements ? form.elements["customization"]?.value : form.querySelector('[name="customization"]')?.value) || "").trim();
    data.couponDiscount = couponOff(totals.subtotal);
    data.couponCode = data.couponDiscount > 0 && window.__coupon ? window.__coupon.code : "";
    data.photos = _orderPhotos.filter(p => !p.up).map(p => ({ url: p.url, name: p.name }));
    if(!valid){ toast("Please check the highlighted fields","edit"); return; }

    const isOnline = (data.payment || "").toLowerCase().includes("razorpay") || (data.payment || "").toLowerCase().includes("online");
    if(!isOnline){
      placeOrder(data);
      return;
    }

    startRazorpayCheckout(data, placeBtn);
  });
}

window.selectPaySubMethod = function(method, el){
  document.querySelectorAll(".pay-brand-badge").forEach(b => b.classList.remove("selected", "active"));
  if(el){
    el.classList.add("selected", "active");
  }
  const prefInput = document.getElementById("preferredPaymentMethod");
  if(prefInput) prefInput.value = method;

  const placeBtn = document.getElementById("checkoutPlaceBtn");
  const totals = getCheckoutContext().totals;
  const grandTotal = totals.total;

  let btnLabel = `🔒 Pay Online · ${fmt(grandTotal)}`;
  let appName = "Razorpay";
  if(method === "gpay") { btnLabel = `🔒 Pay with Google Pay · ${fmt(grandTotal)}`; appName = "Google Pay"; }
  else if(method === "phonepe") { btnLabel = `🔒 Pay with PhonePe · ${fmt(grandTotal)}`; appName = "PhonePe"; }
  else if(method === "paytm") { btnLabel = `🔒 Pay with Paytm · ${fmt(grandTotal)}`; appName = "Paytm"; }
  else if(method === "card") { btnLabel = `🔒 Pay with Card · ${fmt(grandTotal)}`; appName = "Cards"; }
  else if(method === "upi" || method === "upilite") { btnLabel = `🔒 Pay with UPI · ${fmt(grandTotal)}`; appName = "UPI"; }
  else if(method === "netbanking") { btnLabel = `🔒 Pay with NetBanking · ${fmt(grandTotal)}`; appName = "NetBanking"; }

  if(placeBtn) placeBtn.innerHTML = btnLabel;

  // If form details are already filled, submit directly
  const form = document.getElementById("checkoutForm");
  if(form){
    const nameVal = form.name?.value?.trim();
    const phoneVal = form.phone?.value?.trim();
    const addrVal = form.address?.value?.trim();
    const pinVal = form.pincode?.value?.trim();
    if(nameVal && phoneVal && phoneVal.length >= 10 && addrVal && pinVal && pinVal.length === 6){
      toast(`Opening ${appName}...`, "edit");
      form.requestSubmit();
    } else {
      const emptyField = !nameVal ? form.name : (!phoneVal || phoneVal.length < 10) ? form.phone : !addrVal ? form.address : form.pincode;
      if(emptyField){
        emptyField.focus();
        emptyField.scrollIntoView({ behavior: "smooth", block: "center" });
        toast(`Selected ${appName}. Please enter delivery details above to complete order.`, "edit");
      }
    }
  }
};

/* =========================================================
   RAZORPAY INTEGRATION HANDLER
   ========================================================= */
function isLocalDevHost(){
  return ["localhost","127.0.0.1",""].includes(location.hostname);
}

function showRazorpayFailure(data, orderId, placeBtn, totals, failure){
  const shippingCharge = Number(data.shippingCharge != null ? data.shippingCharge : 0);
  const grandTotal = payableSubtotal(totals) + shippingCharge;
  if(placeBtn){
    placeBtn.disabled = false;
    placeBtn.innerHTML = `🔒 Pay Online · ${fmt(grandTotal)}`;
  }
  const title = "We couldn't start online payment";
  showModal(`
    <div class="success-badge" style="background:#F3F8F7;color:#1F6B62">!</div>
    <h3 style="margin-top:12px">${title}</h3>
    <p style="color:var(--ink-soft);font-size:14px;line-height:1.55;margin-bottom:12px">
      No money has been charged. You can still place this order right now:
    </p>
    <div class="modal-actions" style="flex-direction:column;gap:8px">
      <button class="btn btn-primary" onclick="closeModal(); fallbackPlaceOrderViaUpi()">Confirm Order · Pay on Delivery</button>
      <button class="btn btn-outline" onclick="closeModal(); fallbackPlaceOrderViaWa()">Place Order via ${contactLabel()}</button>
    </div>
  `);
  window.fallbackPlaceOrderViaUpi = function(){
    data.payment = "Cash on Delivery";
    placeOrder(data, orderId);
  };
  window.fallbackPlaceOrderViaWa = function(){
    data.payment = hasWhatsApp() ? "Pay via WhatsApp" : "Pay via Instagram";
    placeOrder(data, orderId);
  };
}

/* =========================================================
   PAYMENT RECOVERY — a customer who paid but whose browser lost the page (tab crash, killed while in the UPI app)
   comes back: we ask Razorpay (through our server) whether that Razorpay order was really paid, and if so save the order.
   ========================================================= */
async function postJsonTry(endpoints, body){
  for(const ep of endpoints){
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
      const res = await fetch(ep, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
      clearTimeout(t);
      const j = await res.json().catch(() => null);
      if(res.ok && j) return j;
    } catch(e){ /* next address */ }
  }
  return null;
}
function orderAlreadySaved(id){
  return new Promise(resolve => {
    let done = false, stop = null;
    const finish = v => { if(done) return; done = true; try { if(stop) stop(); } catch(e){} resolve(v); };
    try { stop = window.AJ_CLOUD.watchOrderStatus(id, d => finish(!!d)); } catch(e){ finish(null); }
    setTimeout(() => finish(null), 8000);
  });
}
async function recoverPendingPayment(tries){
  tries = tries || 0;
  let p = null;
  try { p = JSON.parse(localStorage.getItem("aj_pending_pay") || "null"); } catch(e){}
  if(!p || !p.razorpayOrderId || !p.orderId) return;
  const age = Date.now() - (p.t || 0);
  if(age > 48 * 3600 * 1000){ try { localStorage.removeItem("aj_pending_pay"); } catch(e){} return; }
  if(window.__recovering || _orderInFlight) return;
  if(!window.__productsReady || !window.AJ_CLOUD){ if(tries < 20) setTimeout(() => recoverPendingPayment(tries + 1), 1500); return; }
  window.__recovering = true;
  try {
    const st = await postJsonTry(["/.netlify/functions/razorpay-order-status", "/api/razorpay-order-status"], { razorpay_order_id: p.razorpayOrderId });
    if(!st) return;                                                       // could not check right now: try again next time
    if(!st.paid){ if(age > 30 * 60 * 1000){ try { localStorage.removeItem("aj_pending_pay"); } catch(e){} } return; }
    const saved = await orderAlreadySaved(p.orderId);
    if(saved === null) return;
    if(saved){ try { localStorage.removeItem("aj_pending_pay"); } catch(e){} return; }
    const data = Object.assign({}, p.data, { payment: "Online Payment (Razorpay)", paymentStatus: "Paid", paymentId: st.payment.id, razorpayPaymentId: st.payment.id,
      razorpayOrderId: p.razorpayOrderId, razorpaySignature: "", razorpayVerified: true });
    window.__recoverCtx = { items: p.items, totals: checkoutItemsTotals(p.items) };
    window.__fixedCouponOff = Number(p.data && p.data.couponDiscount) || 0;
    toast("We found your payment — saving your order…", "edit");
    await placeOrder(data, p.orderId);
  } finally { window.__recovering = false; window.__fixedCouponOff = null; }
}
window.addEventListener("load", () => setTimeout(() => recoverPendingPayment(0), 2000));
document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible") recoverPendingPayment(0); });

/* Asks our server to check Razorpay's signature and payment status. Never blocks the order: the money has already been taken. */
async function verifyRazorpayPayment(response){
  if(!response || !response.razorpay_signature) return false;
  for(const ep of ["/.netlify/functions/verify-razorpay-payment", "/api/verify-razorpay-payment"]){
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
      const res = await fetch(ep, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal, body: JSON.stringify({
        razorpay_order_id: response.razorpay_order_id, razorpay_payment_id: response.razorpay_payment_id, razorpay_signature: response.razorpay_signature }) });
      clearTimeout(t);
      const j = await res.json().catch(() => null);
      if(res.ok && j) return j.verified === true;
    } catch(e){ /* try the next address */ }
  }
  return false;
}

async function startRazorpayCheckout(data, placeBtn){
  const totals = getCheckoutContext().totals;
  const shippingCharge = Number(data.shippingCharge != null ? data.shippingCharge : 0);
  const grandTotal = payableSubtotal(totals) + shippingCharge;
  let keyId = ((SITE && SITE.razorpayKeyId) || (typeof RAZORPAY_KEY_ID !== "undefined" && RAZORPAY_KEY_ID ? RAZORPAY_KEY_ID : "")).trim();
  if(keyId.startsWith("rzp_test_") && typeof RAZORPAY_KEY_ID !== "undefined" && RAZORPAY_KEY_ID && RAZORPAY_KEY_ID.startsWith("rzp_live_")){
    keyId = RAZORPAY_KEY_ID;
  }

  // Ensure Razorpay Checkout script is loaded
  if(typeof window.Razorpay === "undefined"){
    toast("Loading Razorpay SDK... please wait a moment.", "edit");
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => startRazorpayCheckout(data, placeBtn);
    script.onerror = () => {
      if(placeBtn){
        placeBtn.disabled = false;
        placeBtn.innerHTML = `🔒 Pay Online · ${fmt(grandTotal)}`;
      }
      toast("Unable to load Razorpay SDK. Please check your internet connection.", "alert");
    };
    document.body.appendChild(script);
    return;
  }

  const orderId = "AJ" + Date.now().toString().slice(-8);
  if(placeBtn){
    placeBtn.disabled = true;
    placeBtn.innerHTML = `<span>Connecting to Razorpay...</span>`;
  }

  // Request server-side Razorpay order (mandatory for Live Mode)
  let serverOrderId = null;
  let orderFailure = null; // set only when Razorpay / our server explicitly rejected the order
  const amountPaise = Math.round(grandTotal * 100);
  const endpoints = [
    "/.netlify/functions/create-razorpay-order",
    "/api/create-razorpay-order"
  ];
  for(const ep of endpoints){
    try {
      const res = await fetch(ep, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountPaise,
          receipt: orderId,
          coupon: data.couponCode || "",
          items: getCheckoutContext().items.map(l => ({ id: l.id, qty: l.qty, size: l.size || "" })),
          notes: {
            customerName: data.name,
            phone: data.phone,
            city: data.city || ""
          }
        })
      });
      let resJson = null;
      try { resJson = await res.json(); } catch(e){ resJson = null; }
      if(res.ok && resJson && resJson.id){
        serverOrderId = resJson.id;
        if(resJson.key_id) keyId = resJson.key_id;
        orderFailure = null;
        break;
      }
      if(resJson && resJson.error){
        const err = resJson.error;
        const errDesc = typeof err === "string" ? err : (err.description || err.reason || "Order could not be created");
        if(res.status === 500 && (errDesc.includes("Netlify") || errDesc.includes("environment variables"))){
          console.warn("Netlify Razorpay serverless function pending environment variables configuration.");
          orderFailure = {
            status: res.status,
            description: errDesc,
            keyUsed: resJson.key_id_used || ""
          };
        } else {
          orderFailure = {
            status: res.status,
            description: errDesc,
            keyUsed: resJson.key_id_used || ""
          };
          break;
        }
      }
    } catch(e){
      // endpoint unreachable - try the next one
    }
  }

  if(orderFailure){
    console.error("Razorpay order creation failed:", orderFailure);
    showRazorpayFailure(data, orderId, placeBtn, totals, orderFailure);
    return;
  }

  // Check if Razorpay Key ID is provided (either from server response or site config)
  if(!keyId || keyId.includes("YOUR_RAZORPAY") || keyId === "rzp_test_xxxxxxxxxxxx"){
    if(placeBtn){
      placeBtn.disabled = false;
      placeBtn.innerHTML = `🔒 Pay Online · ${fmt(grandTotal)}`;
    }
    showRazorpayFailure(data, orderId, placeBtn, totals, { description: "Online payment is not set up yet" });
    return;
  }
  if(!serverOrderId){
    console.warn("Order endpoint unreachable or running client mode - opening Razorpay checkout.");
  }

  const cleanPhone = data.phone.replace(/\D/g, "");
  const formattedPhone = cleanPhone.length === 10 ? "+91" + cleanPhone : data.phone;
  const preferredApp = data.preferredPaymentMethod || (document.getElementById("preferredPaymentMethod")?.value || "");

  // On phones, use UPI intent so tapping GPay / PhonePe / Paytm jumps straight into that app.
  const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
  const intentFlow = isMobileDevice ? { flows: ["intent"] } : {};
  let displayBlocks = {
    upi: {
      name: "Pay using UPI (Google Pay, PhonePe, Paytm, QR)",
      instruments: [{ method: "upi", ...intentFlow }]
    },
    other: {
      name: "Cards, Netbanking & Wallets",
      instruments: [
        { method: "card" },
        { method: "netbanking" },
        { method: "wallet" }
      ]
    }
  };
  let displaySequence = ["block.upi", "block.other"];

  if(preferredApp === "gpay" || preferredApp === "google_pay"){
    displayBlocks = {
      preferred: {
        name: "Google Pay (Direct Instant UPI)",
        instruments: [{ method: "upi", apps: ["google_pay"], ...intentFlow }]
      },
      upi: {
        name: "Other UPI Apps (PhonePe, Paytm, BHIM, QR)",
        instruments: [{ method: "upi", ...intentFlow }]
      },
      cards: {
        name: "Credit / Debit Cards & NetBanking",
        instruments: [{ method: "card" }, { method: "netbanking" }]
      }
    };
    displaySequence = ["block.preferred", "block.upi", "block.cards"];
  } else if(preferredApp === "phonepe"){
    displayBlocks = {
      preferred: {
        name: "PhonePe (Direct Instant UPI)",
        instruments: [{ method: "upi", apps: ["phonepe"], ...intentFlow }]
      },
      upi: {
        name: "Other UPI Apps (Google Pay, Paytm, BHIM, QR)",
        instruments: [{ method: "upi", ...intentFlow }]
      },
      cards: {
        name: "Credit / Debit Cards & NetBanking",
        instruments: [{ method: "card" }, { method: "netbanking" }]
      }
    };
    displaySequence = ["block.preferred", "block.upi", "block.cards"];
  } else if(preferredApp === "paytm"){
    displayBlocks = {
      preferred: {
        name: "Paytm (Direct Instant UPI)",
        instruments: [{ method: "upi", apps: ["paytm"], ...intentFlow }]
      },
      upi: {
        name: "Other UPI Apps (Google Pay, PhonePe, BHIM, QR)",
        instruments: [{ method: "upi", ...intentFlow }]
      },
      cards: {
        name: "Credit / Debit Cards & NetBanking",
        instruments: [{ method: "card" }, { method: "netbanking" }]
      }
    };
    displaySequence = ["block.preferred", "block.upi", "block.cards"];
  } else if(preferredApp === "card"){
    displayBlocks = {
      preferred: {
        name: "Credit & Debit Cards (Visa, Mastercard, RuPay)",
        instruments: [{ method: "card" }]
      },
      upi: {
        name: "UPI (Google Pay, PhonePe, Paytm, QR)",
        instruments: [{ method: "upi", ...intentFlow }]
      },
      other: {
        name: "NetBanking & Wallets",
        instruments: [{ method: "netbanking" }, { method: "wallet" }]
      }
    };
    displaySequence = ["block.preferred", "block.upi", "block.other"];
  }

  const rzpOptions = {
    key: keyId,
    amount: amountPaise,
    currency: "INR",
    name: "AJ Smiles For Miles",
    description: `Order #${orderId} - AJ Smiles For Miles · ${fmt(grandTotal)}`,
    image: "assets/logo.png",
    prefill: {
      name: data.name,
      email: data.email || "",
      contact: formattedPhone,
      method: (preferredApp === "card") ? "card" : (preferredApp ? "upi" : undefined)
    },
    notes: {
      orderId: orderId,
      deliveryAddress: `${data.address}, ${data.city}, ${data.state} - ${data.pincode}`,
      shippingZone: data.shippingZone || "",
      shippingCharge: `Rs ${shippingCharge}`,
      customization: data.customization || "None",
      preferredPaymentApp: preferredApp || "None"
    },
    theme: {
      color: "#1F6B62" // AJ Smiles For Miles brand accent
    },
    method: {
      upi: true,
      card: true,
      netbanking: true,
      wallet: true
    },
    config: {
      display: {
        blocks: displayBlocks,
        sequence: displaySequence,
        preferences: {
          show_default_blocks: true
        }
      }
    },
    handler: async function(response){
      // Payment succeeded in Razorpay Checkout (auto-captured by Razorpay). Check it on our server, then record the order.
      data.payment = "Online Payment (Razorpay)";
      data.paymentStatus = "Paid";
      data.paymentId = response.razorpay_payment_id || ("pay_" + Date.now());
      data.razorpayPaymentId = response.razorpay_payment_id || "";
      data.razorpayOrderId = response.razorpay_order_id || serverOrderId || "";
      data.razorpaySignature = response.razorpay_signature || "";
      if(placeBtn){ placeBtn.disabled = true; placeBtn.innerHTML = "Confirming your payment…"; }
      data.razorpayVerified = await verifyRazorpayPayment(response);
      placeOrder(data, orderId);
    },
    modal: {
      ondismiss: function(){
        toast("Payment cancelled. You can retry or choose another payment method.", "edit");
        if(placeBtn){
          placeBtn.disabled = false;
          placeBtn.innerHTML = `🔒 Pay Online · ${fmt(grandTotal)}`;
        }
      }
    }
  };

  if(serverOrderId){
    rzpOptions.order_id = serverOrderId;
  }

  if(serverOrderId){
    // If the phone loses this page while the UPI app is open (tab killed / crashed), the next visit finishes the order from this.
    try { localStorage.setItem("aj_pending_pay", JSON.stringify({ t: Date.now(), orderId: orderId, razorpayOrderId: serverOrderId, amountPaise: amountPaise, data: data, items: getCheckoutContext().items })); } catch(e){}
  }
  try {
    const rzp = new window.Razorpay(rzpOptions);
    rzp.on("payment.failed", function(response){
      console.error("Razorpay Payment Failure:", response.error);
      const reason = response.error?.description || response.error?.reason || "Transaction declined";
      toast(`Payment failed: ${reason}`, "alert");
      if(placeBtn){
        placeBtn.disabled = false;
        placeBtn.innerHTML = `🔒 Pay Online · ${fmt(grandTotal)}`;
      }
    });
    rzp.open();
  } catch(err){
    console.error("Razorpay checkout error:", err);
    toast("Could not open Razorpay checkout: " + err.message, "alert");
    if(placeBtn){
      placeBtn.disabled = false;
      placeBtn.innerHTML = `🔒 Pay Online · ${fmt(grandTotal)}`;
    }
  }
}

/* =========================================================
   PLACE ORDER
   ========================================================= */
let _orderInFlight = false, _orderRetryId = null, _orderAmbiguous = false;
function newOrderId(){ return "AJ" + Date.now().toString().slice(-8) + String(Math.floor(Math.random() * 100)).padStart(2, "0"); }

/* The document written to Firestore. Prices are captured per line at the moment of ordering;
   status / payment status always start as "Pending" — only an admin can change them. */
function buildCloudOrder(id, customer, orderItems, totals, shippingCharge, grandTotal){
  const str = v => String(v == null ? "" : v).trim();
  const items = orderItems.map(line => {
    const p = findProduct(line.id) || {};
    const qty = Math.max(1, Number(line.qty) || 1);
    const unit = Number(getProductPrice(p, line.size)) || 0;
    return { productId: str(line.id), name: str(p.name || line.name || line.id), size: str(line.size), qty, unitPrice: unit, lineTotal: unit * qty, note: str(line.note) };
  });
  const photos = (Array.isArray(customer.photos) ? customer.photos : [])
    .filter(p => p && /^https:\/\/res\.cloudinary\.com\//.test(String(p.url || ""))).slice(0, orderPhotoMax())
    .map(p => ({ url: String(p.url), name: str(p.name).slice(0, 80) }));
  const doc = {
    orderId: id,
    customer: { name: str(customer.name), phone: str(customer.phone).replace(/\D/g, ""), email: str(customer.email), address: str(customer.address), city: str(customer.city), state: str(customer.state), pincode: str(customer.pincode) },
    items,
    subtotal: Number(totals.subtotal) || 0,
    shippingCharge: Number(shippingCharge) || 0,
    shippingZone: str(customer.shippingZone),
    discount: (Number(totals.totalSavings) || 0) + (Number(customer.couponDiscount) || 0),
    total: Number(grandTotal) || 0,
    customization: str(customer.customization),
    payment: Object.assign({ method: str(customer.payment), app: str(customer.preferredPaymentMethod), reference: str(customer.paymentId || customer.razorpayPaymentId) },
      customer.couponCode && Number(customer.couponDiscount) > 0 ? { couponCode: str(customer.couponCode), couponDiscount: Number(customer.couponDiscount) } : {},
      customer.razorpayOrderId ? { gateway: "razorpay", razorpayOrderId: str(customer.razorpayOrderId), razorpayPaymentId: str(customer.razorpayPaymentId), razorpaySignature: str(customer.razorpaySignature), serverVerified: customer.razorpayVerified === true, autoCapture: true } : {}),
    paymentStatus: "Pending",
    status: "Pending",
    stockDeducted: false,
    history: [{ kind: "order", value: "Pending", at: new Date().toISOString(), by: "customer" }]
  };
  if(photos.length) doc.photos = photos;     // only present when photos were uploaded
  return doc;
}

async function placeOrder(customer, existingId){
  if(_orderInFlight) return;
  const checkoutCtx = getCheckoutContext();
  const orderItems = checkoutCtx.items;
  const totals = checkoutCtx.totals;

  for(const line of orderItems){
    const prod = findProduct(line.id);
    if(!prod || prod.outOfStock){
      toast(`${prod ? prod.name : "An item in your cart"} is no longer available. Please remove it to continue.`, "alert");
      return;
    }
    if(Number(prod.stock) > 0 && Number(line.qty) > Number(prod.stock)){
      toast(`Only ${prod.stock} of ${prod.name} left in stock. Please reduce the quantity.`, "alert");
      return;
    }
  }
  const shippingCharge = Number(customer.shippingCharge != null ? customer.shippingCharge : 0);
  const grandTotal = payableSubtotal(totals) + shippingCharge;
  const orderTotals = {
    ...totals,
    subtotal: totals.subtotal,
    shipping: shippingCharge,
    totalSavings: totals.totalSavings,
    total: grandTotal,
    count: totals.count
  };
  const id = existingId || _orderRetryId || newOrderId();
  _orderRetryId = id;
  const isPaid = (customer.paymentStatus === "Paid") || Boolean(customer.paymentId);
  const trackDefaults = (typeof getEffectiveTrackingDefaults === "function")
    ? getEffectiveTrackingDefaults(SITE?.shippingSettings)
    : {
        courier: (SITE?.shippingSettings?.courier) || "Trusted courier partner",
        estimatedDelivery: (SITE?.shippingSettings?.estimatedDelivery) || "2-7 Business Days Approx",
        dispatchHub: (SITE?.shippingSettings?.dispatchHub) || "Chennai, Tamil Nadu",
        shippingMode: (SITE?.shippingSettings?.shippingMode) || "Express Courier Delivery"
      };
  const order = {
    id,
    customer,
    items: orderItems,
    totals: orderTotals,
    shippingAddress: customer.address || "",
    shippingPincode: customer.pincode || "",
    shippingCity: customer.city || "",
    shippingState: customer.state || "",
    shippingZone: customer.shippingZone || "",
    shippingCharge: shippingCharge,
    subtotal: totals.subtotal,
    discount: totals.totalSavings || 0,
    total: grandTotal,
    customization: customer.customization || "",
    photos: Array.isArray(customer.photos) ? customer.photos : [],
    courier: trackDefaults.courier,
    estimatedDelivery: trackDefaults.estimatedDelivery,
    dispatchHub: trackDefaults.dispatchHub,
    shippingMode: trackDefaults.shippingMode,
    status: "Placed",
    paymentStatus: isPaid ? "Paid" : "Pending",
    paymentId: customer.paymentId || customer.razorpayPaymentId || "",
    confirmed: false,
    createdAt: new Date().toISOString(),
  };
  /* Save to Firestore first. The cart is only cleared and "order placed" only shown once the server has accepted it. */
  const placeBtn = document.getElementById("checkoutPlaceBtn");
  const prevLabel = placeBtn ? placeBtn.innerHTML : "";
  _orderInFlight = true;
  if(placeBtn){ placeBtn.disabled = true; placeBtn.innerHTML = "Placing your order…"; }
  try {
    if(!window.AJ_CLOUD) throw Object.assign(new Error("Order service not loaded"), { code: "unavailable" });
    const cloudDoc = buildCloudOrder(id, customer, orderItems, totals, shippingCharge, grandTotal);
    try {
      await window.AJ_CLOUD.saveOrder(cloudDoc);
    } catch(firstErr){
      // The server's order rules may not know the top-level "photos" field yet: retry once with the photo links inside the customer details instead (the admin reads both places).
      if(!(firstErr && firstErr.code === "permission-denied" && cloudDoc.photos && cloudDoc.photos.length)) throw firstErr;
      const alt = Object.assign({}, cloudDoc, { customer: Object.assign({}, cloudDoc.customer, { photos: cloudDoc.photos }) });
      delete alt.photos;
      await window.AJ_CLOUD.saveOrder(alt);
    }
    _orderAmbiguous = false;
  } catch(err){
    const code = (err && err.code) || "";
    const networkish = ["unavailable", "deadline-exceeded", "cancelled"].includes(code);
    if(code === "permission-denied" && _orderAmbiguous){
      _orderAmbiguous = false; // an earlier attempt with this same order number most likely went through
    } else {
      _orderAmbiguous = networkish;
      _orderInFlight = false;
      if(placeBtn){ placeBtn.disabled = false; placeBtn.innerHTML = prevLabel; }
      console.error("Order save failed:", err);
      if(customer.paymentId && customer.razorpayOrderId){
        window.__paidOrderRetry = () => { closeModal(); placeOrder(customer, id); };
        showModal(`
          <div class="success-badge" style="background:#FEF3C7;color:#92400E">!</div>
          <h3 style="margin-top:12px">Payment received — saving your order</h3>
          <p style="color:var(--ink-soft);font-size:14px;line-height:1.55;margin-bottom:14px">Your payment (<b>${escapeHtml(customer.paymentId)}</b>) went through, but we couldn't save the order yet. <b>Please don't pay again.</b> Tap "Try again" — or message us on ${contactLabel()} with this payment ID and we'll confirm it for you.</p>
          <div class="modal-actions" style="flex-direction:column;gap:8px">
            <button class="btn btn-primary" onclick="window.__paidOrderRetry()">Try again</button>
            <a class="btn btn-outline" href="${contactHref("Hi! I paid online (payment ID " + customer.paymentId + ", order " + id + ") but the website could not save my order.")}" target="_blank" rel="noopener">Message us on ${contactLabel()}</a>
          </div>`);
        return;
      }
      try { const d = buildCloudOrder(id, customer, orderItems, totals, shippingCharge, grandTotal); console.error("Order save failed - code:", err && err.code, "| fields sent:", Object.keys(d).join(", "), "| photos:", (d.photos || []).length, "| customization length:", d.customization.length, "| phone digits:", d.customer.phone.length); } catch(e){}
      showModal(`
        <div class="success-badge" style="background:#FEE2E2;color:#B91C1C">!</div>
        <h3 style="margin-top:12px">We couldn't place your order</h3>
        <p style="color:var(--ink-soft);font-size:14px;line-height:1.55;margin-bottom:14px">${networkish
          ? "We couldn't reach our server. Please check your internet connection and tap Place Order again — your cart is safe and you won't be charged twice."
          : "Something went wrong while saving your order. Nothing has been charged. Please try again, or message us on " + contactLabel() + " and we'll place it for you."}</p>
        <div class="modal-actions" style="flex-direction:column;gap:8px">
          <button class="btn btn-primary" onclick="closeModal()">OK</button>
          <a class="btn btn-outline" href="${contactHref("Hi! I tried to place an order on the website but it didn't go through.")}" target="_blank" rel="noopener">Message us on ${contactLabel()}</a>
        </div>`);
      return;
    }
  }
  _orderInFlight = false;
  _orderRetryId = null;
  _orderPhotos = [];
  window.__coupon = null;
  try { localStorage.removeItem("aj_pending_pay"); } catch(e){}

  trackEvent("purchase", { transaction_id:id, currency:"INR", value:grandTotal, items:orderItems.map(line=>{ const product=findProduct(line.id); return { item_id:line.id, item_name:product?.name||line.id, price:Number(product?.price||0), quantity:line.qty }; }) });
  const orders = Store.orders; orders.unshift(order); Store.orders = orders;
  if(checkoutCtx.recovered){
    window.__recoverCtx = null;            // a recovered order never touches whatever is in the cart now
  } else if(checkoutCtx.isBuyNow){
    Store.buyNowItem = null;
  } else {
    Store.cart = [];
  }

  // Automatically save address into customer account for subsequent checkouts and #/account view
  const prevU = Store.user || {};
  Store.user = {
    ...prevU,
    name: customer.name || prevU.name,
    phone: customer.phone || prevU.phone,
    email: customer.email || prevU.email,
    address: {
      name: customer.name,
      line: customer.address,
      city: customer.city,
      state: customer.state,
      pincode: customer.pincode,
      phone: customer.phone
    }
  };

  try {
    orderItems.filter(line=>line && line.note).forEach(line=>saveCustomizationRequest(line.id, line.note, order));
  } catch(e){
    console.warn("Could not save customization request:", e);
  }
  showOrderSuccess(order);
}
window.navigateToTrackOrder = function(orderId){
  closeModal();
  const id = orderId ? String(orderId).trim() : "";
  const target = id ? `#/track?id=${encodeURIComponent(id)}` : "#/track";
  location.hash = target;
  const cur = parseRoute();
  if(cur.path === "track" && (!id || cur.params?.get("id") === id)){
    render();
  }
};

window.navigateToHome = function(){
  closeModal();
  location.hash = "#/";
  const cur = parseRoute();
  if(cur.path === "home"){
    render();
  }
};

function showOrderSuccess(order){
  const isPaid = order.paymentStatus === "Paid" || Boolean(order.paymentId);
  const payLabel = (order.customer?.payment || "").toLowerCase();
  const isWhatsAppPay = payLabel.includes("whatsapp") || payLabel.includes("instagram");

  const lines = (order.items || []).map(l=>{
    const p = findProduct(l.id);
    return `• ${p ? p.name : l.id} x${l.qty}${l.note ? ` (custom: ${l.note})` : ''}`;
  }).join("%0A");
  const customNote = (order.customization ? `\nCustomization: ${order.customization}` : "") + (order.photos && order.photos.length ? `\nPhotos uploaded with this order: ${order.photos.length}` : "");
  const totalAmountStr = fmt(order.total || order.totals?.total);
  const waMsg = `Hi AJ Smiles For Miles! 👋\n\nI want to pay ${totalAmountStr} for Order #${order.id}.\n\n📦 Items Ordered:\n${lines.replace(/%0A/g, "\n")}\n\n💰 Total Amount to Pay: ${totalAmountStr}\n👤 Customer: ${order.customer.name}\n📞 Phone: ${order.customer.phone}\n📍 Delivery Address: ${order.customer.address + ", " + order.customer.city + ", " + order.customer.state + " - " + order.customer.pincode}${customNote}\n\nPlease share your UPI ID / QR code so I can pay ${totalAmountStr} right now!`;
  const waUrl = contactHref(waMsg);

  if(isWhatsAppPay){
    try { window.open(waUrl, "_blank"); } catch(e){}

    showModal(`
      <div class="success-badge" style="background:#DCFCE7;color:#15803D">${icon(contactIconName())}</div>
      <h3>Order placed! Pay on ${contactLabel()}</h3>
      <p style="color:var(--ink-soft)">Thank you, ${order.customer.name.split(" ")[0]} — your order is reserved. Please pay <b>${totalAmountStr}</b> via ${contactLabel()} to finalize your dispatch.</p>
      <div class="order-id-chip">Order ${order.id}</div>
      <div style="background:#FAF8F6;border:1px solid #E5E7EB;border-radius:10px;padding:12px 16px;margin:12px 0 16px;text-align:center">
        <span style="font-size:12px;color:var(--ink-soft);display:block;text-transform:uppercase;letter-spacing:0.5px">Total to pay on ${contactLabel()}</span>
        <b style="font-size:22px;color:var(--maroon-dark);font-family:var(--font-display)">${totalAmountStr}</b>
      </div>
      <div class="modal-actions" style="flex-direction:column;gap:10px">
        <a class="btn btn-primary btn-block" href="${waUrl}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:700">
          ${icon(contactIconName())} Open ${contactLabel()} to Pay ${totalAmountStr}
        </a>
        <button class="btn btn-outline btn-block" onclick="window.navigateToTrackOrder('${order.id}')" style="display:flex;align-items:center;justify-content:center;gap:8px">
          ${icon("package")} Track Order
        </button>
        <button class="btn btn-outline btn-block" onclick="window.navigateToHome()" style="display:flex;align-items:center;justify-content:center;gap:8px">
          ${icon("gift")} Continue Shopping
        </button>
      </div>
    `, {confetti:true});
    sendConfirmationEmail(order);
    return;
  }

  const paymentBadge = isPaid
    ? `<div class="payment-badge-paid" style="margin-top:6px;font-size:12.5px;padding:5px 14px;border-radius:20px;display:inline-flex;align-items:center;gap:6px;background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0"><span>✓</span> <b>Paid Online (${totalAmountStr})</b></div>`
    : `<div class="payment-badge-cod" style="margin-top:6px;font-size:12.5px;padding:5px 14px;border-radius:20px;display:inline-flex;align-items:center;gap:6px;background:#FFFBEB;color:#92400E;border:1px solid #FDE68A"><span>💳</span> <b>Payment:</b> ${safeAboutText(order.customer?.payment || 'Pending Payment')} (${totalAmountStr})</div>`;

  const emailNote = order.customer?.email
    ? `<div>${icon("check")}<span>Confirmation details sent to <b>${safeAboutText(order.customer.email)}</b></span></div>`
    : `<div>${icon("mail")}<span>Order updates will be sent to WhatsApp at <b>+91 ${safeAboutText(order.customer?.phone || '')}</b></span></div>`;

  const track = (typeof getOrderTrackingDetails === "function")
    ? getOrderTrackingDetails(order, SITE?.shippingSettings)
    : {
        courier: order.courier || "Trusted courier partner",
        estimatedDelivery: order.estimatedDelivery || "2-7 Business Days Approx",
        dispatchHub: order.dispatchHub || "Chennai, Tamil Nadu",
        shippingMode: order.shippingMode || "Express Courier Delivery"
      };

  showModal(`
    <div class="success-badge" style="background:#ECFDF5;color:#059669;width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;box-shadow:0 0 0 6px #F0FDF4">
      <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
    </div>
    <h3 style="font-size:22px;color:var(--maroon-dark);margin:0 0 6px;font-family:var(--font-display)">${isPaid ? 'Payment Successful!' : 'Order Placed Successfully!'}</h3>
    <p style="color:var(--ink-soft);font-size:14px;line-height:1.5;margin:0 0 14px">
      Thank you, <b>${safeAboutText((order.customer?.name || "Customer").split(" ")[0])}</b>! Your order has been placed and confirmed.
    </p>
    <div class="order-id-chip" style="font-size:14px;padding:6px 14px;background:#FAF5EE;color:var(--maroon-dark);border:1px solid #E8D3A3;border-radius:20px;display:inline-block;font-weight:700;margin-bottom:10px">
      Order #${order.id}
    </div>
    <div style="display:flex;justify-content:center;margin-bottom:14px">${paymentBadge}</div>
    <div class="notify-list" style="background:#FAF8F6;border:1px solid #F3EDE5;border-radius:10px;padding:12px 14px;margin-bottom:18px;text-align:left;font-size:13px;color:var(--ink);display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;align-items:flex-start;gap:8px">
        <span style="color:#059669;margin-top:2px">${icon("checkCircle")}</span>
        <span>Our team will review your specifications and send dispatch updates to WhatsApp at <b>+91 ${safeAboutText(order.customer?.phone || '')}</b>.</span>
      </div>
      <div style="display:flex;align-items:flex-start;gap:8px">
        <span style="color:#C69A4A;margin-top:2px">${icon("truck")}</span>
        <span>Estimated Delivery: <b>${safeAboutText(track.estimatedDelivery)}</b> via <b>${safeAboutText(track.courier)}</b>.</span>
      </div>
      ${emailNote}
    </div>
    <div class="modal-actions" style="display:flex;flex-direction:column;gap:10px">
      <button type="button" class="btn btn-primary btn-block" onclick="window.navigateToTrackOrder('${order.id}')" style="display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:700;padding:12px 18px;border-radius:10px;cursor:pointer">
        ${icon("package")} Track Order
      </button>
      <button type="button" class="btn btn-outline btn-block" onclick="window.navigateToHome()" style="display:flex;align-items:center;justify-content:center;gap:8px;font-size:14.5px;font-weight:600;padding:11px 18px;border-radius:10px;cursor:pointer">
        ${icon("gift")} Continue Shopping
      </button>
    </div>
  `, {confetti:true});

  sendConfirmationEmail(order);
}

function notifyShopWhatsApp(orderId){
  const order = (Store.orders || []).find(o=>o && o.id===orderId);
  if(!order) return;
  const items = Array.isArray(order.items) ? order.items : [];
  const lines = items.map(l=>{
    const p = findProduct(l.id) || { name: l.name || "Gift item" };
    return `• ${p.name} x${l.qty || 1}${l.note?` (custom: ${l.note})`:""}`;
  }).join("\n");
  const customNote = order.customization ? `\nCustomization Request: ${order.customization}` : "";
  const isPaid = order.paymentStatus === "Paid" || Boolean(order.paymentId);
  const paymentText = isPaid
    ? `PAID Online`
    : (order.customer?.payment || "Online Payment");
  const shippingInfo = order.shippingCharge ? `\nShipping: ${fmt(order.shippingCharge)}` : '';
  const customer = order.customer || {};
  const subtotalStr = fmt(order.subtotal ?? order.totals?.subtotal ?? 0);
  const totalStr = fmt(order.total ?? order.totals?.total ?? 0);
  const msg = `New order ${order.id}\n${lines}\nSubtotal: ${subtotalStr}${shippingInfo}\nTotal: ${totalStr}\nPayment: ${paymentText}\n\nName: ${customer.name || ''}\nPhone: ${customer.phone || ''}\nAddress: ${customer.address || ''}, ${customer.city || ''}, ${customer.state || ''} - ${customer.pincode || ''}${customNote}`;
  window.open(contactHref(msg), "_blank");
}

/* Real email sending via EmailJS if configured; otherwise a clear simulation. */
function sendConfirmationEmail(order){
  if(!order || !order.customer?.email) return;
  if(window.emailjs && EMAILJS_PUBLIC_KEY && EMAILJS_SERVICE_ID && EMAILJS_TEMPLATE_ID){
    emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      to_email: order.customer.email,
      to_name: order.customer.name,
      order_id: order.id,
      order_total: fmt(order.totals?.total ?? order.total ?? 0),
    }, EMAILJS_PUBLIC_KEY).catch(()=> console.warn("EmailJS not fully configured yet."));
  } else {
    console.info(`[Simulated email] Order ${order.id} confirmation would be sent to ${order.customer.email}. Add your EmailJS keys in js/app.js to send real emails.`);
  }
}

/* =========================================================
   MODAL + CONFETTI
   ========================================================= */
function showModal(html, opts={}){
  let overlay = document.getElementById("modalOverlay");
  const box = overlay.querySelector(".modal-box");
  box.innerHTML = html;
  if(opts.wide || opts.maxWidth){
    box.style.maxWidth = opts.maxWidth || "530px";
  } else {
    box.style.maxWidth = "";
  }
  overlay.classList.add("open");
  if(opts.confetti) fireConfetti();
}
function closeModal(){
  const overlay = document.getElementById("modalOverlay");
  overlay.classList.remove("open");
  const box = overlay.querySelector(".modal-box");
  if(box) box.style.maxWidth = "";
}

function openSignInModal(onSuccess){
  const user = Store.user;
  showModal(`
    <button class="modal-close" onclick="closeModal()">${icon("close")}</button>
    <div class="account-modal-icon">${icon("user")}</div>
    <h3>Sign in to AJ Smiles For Miles</h3>
    <p class="modal-copy">Save your details for a smoother gifting experience.</p>
    <form id="accountForm" class="account-form">
      <div class="field"><label for="accountName">Your Name <span class="req-star">*</span></label><input id="accountName" name="name" required value="${safeAboutText(user?.name||"")}" placeholder="Your full name" autocomplete="name"></div>
      <div class="field"><label for="accountEmail">Email Address</label><input id="accountEmail" name="email" type="email" value="${safeAboutText(user?.email||"")}" placeholder="you@example.com" autocomplete="email"></div>
      <div class="field"><label for="accountPhone">Mobile Phone Number <span class="req-star">*</span></label><input id="accountPhone" name="phone" type="tel" required pattern="[6-9][0-9]{9}" value="${safeAboutText(user?.phone||"")}" placeholder="10-digit mobile number" autocomplete="tel"></div>
      <button class="btn btn-primary btn-block" type="submit">Sign in</button>
    </form>
    ${user ? `<button class="account-signout" onclick="signOut()">Sign out</button>` : ""}
  `);
  document.getElementById("accountForm").addEventListener("submit", e=>{
    e.preventDefault();
    const data = new FormData(e.target);
    const name = (data.get("name") || "").trim();
    const email = (data.get("email") || "").trim();
    const phone = (data.get("phone") || "").trim();
    if(!name){
      toast("Please enter your name", "user");
      return;
    }
    if(!/^[6-9]\d{9}$/.test(phone)){
      toast("Enter a valid 10-digit phone number", "phone");
      return;
    }
    const prev = Store.user || {};
    Store.user = { ...prev, name, email, phone };
    closeModal();
    toast(`Welcome, ${name.split(" ")[0]}!`, "checkCircle");
    if(typeof onSuccess === "function"){
      onSuccess();
    } else {
      if(parseRoute().path === "account") render();
    }
  });
}
function openAccountModal(onSuccess){
  openSignInModal(onSuccess);
}
window.openSignInModal = openSignInModal;
window.openEntranceLoginModal = openSignInModal;

function signOut(){ Store.user = null; closeModal(); toast("Signed out", "user"); }

function viewAccount(){
  const user = Store.user;
  if(!user){
    return `
    <section class="account-page section">
      <div class="container account-gate-wrap">
        <div class="account-login-card">
          <div class="account-gate-icon">${icon("user")}</div>
          <p class="account-kicker">YOUR AJ SMILES ACCOUNT</p>
          <h1>Sign in to AJ Smiles For Miles</h1>
          <p class="account-sub">Enter your name and mobile number to access your orders, saved delivery addresses, and gifting wishlist.</p>
          
          <form id="accountInlineForm" class="account-form" onsubmit="handleAccountPageLogin(event)">
            <div class="field">
              <label for="accInlineName">Your Full Name <span class="req-star">*</span></label>
              <input type="text" id="accInlineName" name="name" required placeholder="e.g. Priya Sharma" autocomplete="name">
            </div>
            
            <div class="field">
              <label for="accInlineEmail">Email Address</label>
              <input type="email" id="accInlineEmail" name="email" placeholder="you@example.com" autocomplete="email">
            </div>
            
            <div class="field">
              <label for="accInlinePhone">Mobile Phone Number <span class="req-star">*</span></label>
              <div class="phone-input-wrap">
                <span class="phone-prefix">+91</span>
                <input type="tel" id="accInlinePhone" name="phone" required pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit mobile" autocomplete="tel">
              </div>
            </div>
            
            <button type="submit" class="btn btn-primary btn-block" style="margin-top:12px;padding:12px">Sign In / Continue</button>
          </form>

          <div class="account-perks-row">
            <div>${icon("truck")}<span>Fast Checkout</span></div>
            <div>${icon("package")}<span>Order Tracking</span></div>
            <div>${icon("heart")}<span>Saved Wishlist</span></div>
          </div>
        </div>
      </div>
    </section>`;
  }

  const orders = Store.orders || [];
  const address = user.address;
  const firstName = (user.name || "Customer").trim().split(" ")[0];
  const hasAddress = address && (address.line || address.city);

  return `
  <section class="account-page section">
    <div class="container">
      <div class="account-welcome">
        <div><p class="account-kicker">MY ACCOUNT</p><h1>Hey, ${firstName}</h1><p>Welcome back to your AJ Smiles For Miles gifting space.</p></div>
        <button class="btn btn-outline btn-sm" onclick="signOutFromAccount()">Sign out</button>
      </div>
      <div class="account-layout">
        <div class="account-header-card">
          <div class="account-user-profile-row">
            <div class="account-side-mark">${icon("user")}</div>
            <div class="account-user-meta">
              <strong>${user.name}</strong>
              <span>${user.email || 'Email not provided'}</span>
            </div>
          </div>
          <div class="account-overview-section">
            <h2 class="account-overview-heading">Account overview</h2>
            <div class="account-overview-pills">
              <a class="btn btn-outline btn-sm account-overview-btn" href="#/track">
                ${icon("package")} <span>My orders</span>
              </a>
              <a class="btn btn-outline btn-sm account-overview-btn" href="#/wishlist">
                ${icon("heart")} <span>My wishlist</span>
              </a>
            </div>
          </div>
        </div>
        <div class="account-content">
          <div class="account-cards-row">
            <div class="account-card-block">
              <div class="account-section-heading"><div><h2>Profile details</h2><p>Your saved contact information.</p></div><button class="text-action" onclick="openAccountModal()">Edit profile</button></div>
              <div class="account-info-grid">
                <div><span>Full name</span><b>${user.name}</b></div>
                <div><span>Email</span><b>${user.email || '—'}</b></div>
                <div><span>Phone</span><b>${user.phone ? `+91 ${user.phone}` : '—'}</b></div>
              </div>
            </div>

            <div class="account-card-block">
              <div class="account-section-heading"><div><h2>Saved address</h2><p>Use it for faster checkout.</p></div><button class="text-action" onclick="openAddressModal()">${hasAddress ? "Edit address" : "Add address"}</button></div>
              <div class="account-address-card">
                ${hasAddress ? `<div><b>${address.name || user.name}</b><p>${address.line ? `${address.line}, ` : ""}${address.city ? `${address.city}, ` : ""}${address.state ? `${address.state} ` : ""}${address.pincode ? `- ${address.pincode}` : ""}</p><span>${address.phone || user.phone ? `+91 ${address.phone || user.phone}` : ""}</span></div><span class="saved-label">Saved</span>` : `<div class="address-empty">${icon("mapPin")}<span>No saved address yet</span></div>`}
              </div>
            </div>
          </div>

          <div class="account-section-heading"><div><h2>Orders</h2><p>${orders.length ? `You have ${orders.length} saved order${orders.length===1?'':'s'}.` : "Your recent orders will appear here."}</p></div><a class="text-action" href="#/track">View orders</a></div>
          <div class="account-order-card">
            ${orders.length ? `<div class="account-order-icon">${icon("package")}</div><div><b>Order ${safeAboutText(orders[0]?.id || '')}</b><span>${safeAboutText(orders[0]?.status || 'Placed')} · ${fmt(orders[0]?.totals?.total ?? orders[0]?.total ?? 0)}</span></div><a class="btn btn-outline btn-sm" href="#/track?id=${encodeURIComponent(orders[0]?.id || '')}">Track order</a>` : `<div class="address-empty">${icon("cart")}<span>No orders yet. <a href="#/shop">Start shopping</a></span></div>`}
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

function handleAccountPageLogin(event){
  event.preventDefault();
  const form = event.target;
  const name = (form.name?.value || "").trim();
  const email = (form.email?.value || "").trim();
  const phone = (form.phone?.value || "").trim();

  if(!name){
    toast("Please enter your name", "user");
    return;
  }
  if(phone && !/^[6-9]\d{9}$/.test(phone)){
    toast("Enter a valid 10-digit mobile number", "phone");
    return;
  }

  const prevUser = Store.user || {};
  Store.user = {
    ...prevUser,
    name,
    email: email || prevUser.email || "",
    phone: phone || prevUser.phone || "",
    address: prevUser.address || null
  };

  toast(`Welcome to AJ Smiles For Miles, ${name.split(" ")[0]}!`, "checkCircle");
  render();
}
window.handleAccountPageLogin = handleAccountPageLogin;

function signOutFromAccount(){ Store.user = null; render(); toast("Signed out", "user"); }

function openAddressModal(){
  const user = Store.user;
  const address = user.address || {};
  showModal(`
    <button class="modal-close" onclick="closeModal()">${icon("close")}</button>
    <div class="text-left"><h3>${address.line ? "Edit address" : "Add address"}</h3><p class="modal-copy">Keep your delivery details ready for checkout.</p>
    <form id="addressForm" class="account-form">
      <div class="field"><label>Recipient name</label><input name="name" required value="${address.name||user.name}" placeholder="Full name"></div>
      <div class="field"><label>Address</label><textarea name="line" rows="3" required placeholder="House no, street, area">${address.line||""}</textarea></div>
      <div class="form-row"><div class="field"><label>City</label><input name="city" required value="${address.city||""}" placeholder="City"></div><div class="field"><label>State</label><input name="state" required value="${address.state||""}" placeholder="State"></div></div>
      <div class="field"><label>Pincode</label><input name="pincode" required pattern="[0-9]{6}" value="${address.pincode||""}" placeholder="6-digit pincode"></div>
      <button class="btn btn-primary btn-block" type="submit">Save address</button>
    </form></div>`);
  document.getElementById("addressForm").addEventListener("submit", e=>{
    e.preventDefault();
    const data = new FormData(e.target);
    const pincode = data.get("pincode").trim();
    if(!/^\d{6}$/.test(pincode)){ toast("Enter a valid 6-digit pincode", "mapPin"); return; }
    const updated = {...Store.user, address:{name:data.get("name").trim(), line:data.get("line").trim(), city:data.get("city").trim(), state:data.get("state").trim(), pincode}};
    Store.user = updated;
    closeModal(); render(); toast("Address saved", "checkCircle");
  });
}

function fireConfetti(){
  if(window.confetti){
    const colors = ["#C69A4A","#1F6B62","#E9D3A3","#819F99","#ffffff"];
    confetti({ particleCount:120, spread:80, origin:{y:0.5}, colors, zIndex:1150 });
    setTimeout(()=> confetti({ particleCount:70, spread:100, origin:{y:0.5}, colors, zIndex:1150 }), 300);
  }
}

/* =========================================================
   VIEW: TRACK ORDER
   ========================================================= */
function formatOrderDate(rawDate){
  if(!rawDate) return "Recently";
  try {
    if(typeof rawDate.toDate === "function"){
      return rawDate.toDate().toLocaleDateString("en-IN", { day:'numeric', month:'short', year:'numeric' });
    }
    if(typeof rawDate === "object" && rawDate.seconds){
      return new Date(rawDate.seconds * 1000).toLocaleDateString("en-IN", { day:'numeric', month:'short', year:'numeric' });
    }
    const d = new Date(rawDate);
    if(isNaN(d.getTime())) return "Recently";
    return d.toLocaleDateString("en-IN", { day:'numeric', month:'short', year:'numeric' });
  } catch(e){
    return "Recently";
  }
}

function viewTrack(idParam){
  const orders = Array.isArray(Store.orders) ? Store.orders : [];
  const cleanId = (idParam || "").trim();
  const order = cleanId ? orders.find(o => String(o?.id || "").trim().toLowerCase() === cleanId.toLowerCase()) : null;

  let contentHtml = "";

  if(cleanId){
    if(order){
      contentHtml = renderTrackDetails(order);
    } else if(_remoteStatus[cleanId.toUpperCase()]){
      contentHtml = renderRemoteTrack(cleanId.toUpperCase(), _remoteStatus[cleanId.toUpperCase()]);
    } else {
      contentHtml = `
      <div id="trackOrderLoadingBox" class="empty-state" style="max-width:540px;margin:30px auto;text-align:center;background:#fff;border:1px solid var(--line);border-radius:16px;padding:32px 24px">
        <div class="loader" style="margin:0 auto 16px;width:34px;height:34px;border:3px solid var(--cream-dark);border-top-color:var(--maroon);border-radius:50%;animation:spin 0.8s linear infinite"></div>
        <p style="font-weight:600;font-size:16px;color:var(--ink);margin-bottom:6px">Locating order #${safeAboutText(cleanId)}...</p>
        <p style="font-size:13px;color:var(--ink-soft)">Fetching your shipment status.</p>
        <div id="trackNotFoundNotice" style="display:none;margin-top:20px">
          <p style="color:#8A6A28;font-size:14px;line-height:1.5">No matching order found for "<b>${safeAboutText(cleanId)}</b>". Please check your Order ID and try again.</p>
          <div style="display:flex;gap:12px;justify-content:center;margin-top:18px;flex-wrap:wrap">
            <a href="${contactHref("Hi AJ Smiles For Miles, I have an enquiry regarding Order " + cleanId)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">${icon(contactIconName())} ${contactLabel()} Support</a>
            <a href="#/track" class="btn btn-outline btn-sm">View my orders</a>
          </div>
        </div>
      </div>`;
    }
  } else {
    contentHtml = orders.length ? renderOrderSections(orders) : `
      <div class="empty-state">
        ${icon("package")}
        <p>No orders yet. Your past orders will appear here after your first purchase.</p>
        <a href="#/shop" class="btn btn-outline btn-sm">Start shopping</a>
      </div>`;
  }

  return `
  <section class="page-hero container">
    <h1>${cleanId ? "Track your order" : "My orders"}</h1>
    <p>${cleanId ? "Follow your celebration gifts from packing to doorstep delivery." : "See your active orders and everything already delivered."}</p>
  </section>
  <section class="section container">
    ${contentHtml}
  </section>`;
}

function getHelpCenterData(){
  const defaults = (typeof DEFAULT_HELP_PAGE !== "undefined") ? DEFAULT_HELP_PAGE : {
    eyebrow: "AJ SMILES SUPPORT",
    heading: "How can we help?",
    subheading: "Find quick answers about your orders, payments, delivery timelines and custom gifts.",
    topics: (typeof DEFAULT_HELP_TOPICS !== "undefined") ? DEFAULT_HELP_TOPICS : [
      { id: "topic_1", icon: "package", image: "", key: "track", title: "Track my order", copy: "Find delivery updates and order status." },
      { id: "topic_2", icon: "truck", image: "", key: "delivery", title: "Delivery & Dispatch", copy: "Information about dispatch times and regional delivery timelines." },
      { id: "topic_3", icon: "checkCircle", image: "", key: "payments", title: "Payments and checkout", copy: "Learn about payment, checkout and order confirmation." },
      { id: "topic_4", icon: "edit", image: "", key: "customisation", title: "Customisation", copy: "Understand how to add personal notes to your gifts." }
    ],
    questionsTitle: "Popular questions",
    questionsSubtitle: "Quick answers for common questions.",
    questions: (typeof DEFAULT_FAQ_QUESTIONS !== "undefined") ? DEFAULT_FAQ_QUESTIONS : [],
    contactTitle: "Still need help?",
    contactSubtitle: "Our team can help with your order or event requirements.",
    contactBtnText: "Chat with us"
  };

  const hc = SITE && SITE.helpCenter ? SITE.helpCenter : null;
  if(!hc || typeof hc !== "object") return defaults;

  return {
    eyebrow: hc.eyebrow ?? defaults.eyebrow,
    heading: hc.heading ?? defaults.heading,
    subheading: hc.subheading ?? defaults.subheading,
    topics: (Array.isArray(hc.topics) && hc.topics.length) ? hc.topics : defaults.topics,
    questionsTitle: hc.questionsTitle ?? defaults.questionsTitle,
    questionsSubtitle: hc.questionsSubtitle ?? defaults.questionsSubtitle,
    questions: (Array.isArray(hc.questions) && hc.questions.length) ? hc.questions : defaults.questions,
    contactTitle: hc.contactTitle ?? defaults.contactTitle,
    contactSubtitle: hc.contactSubtitle ?? defaults.contactSubtitle,
    contactBtnText: hc.contactBtnText ?? defaults.contactBtnText,
    contactWhatsapp: hc.contactWhatsapp ?? ""
  };
}

function jumpToHelpFaq(key, e){
  if(e){
    e.preventDefault();
    e.stopPropagation();
  }
  const cleanKey = String(key || "").trim().toLowerCase();
  if(!cleanKey) return;

  // 1. Try exact element ID match
  let target = document.getElementById("help-" + cleanKey);

  // 2. Fallback: match by data-topic or partial key match
  if(!target){
    const allDetails = document.querySelectorAll("#help-faq details");
    for(const d of allDetails){
      const dTopic = (d.getAttribute("data-topic") || "").toLowerCase();
      const dId = (d.id || "").replace(/^help-/, "").toLowerCase();
      if(dTopic === cleanKey || dId === cleanKey || (dTopic && cleanKey.includes(dTopic)) || (dId && cleanKey.includes(dId))){
        target = d;
        break;
      }
    }
  }

  if(target){
    target.open = true;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.classList.remove("help-faq-highlight");
    void target.offsetWidth; // Force reflow to re-trigger pulse animation on repeated clicks
    target.classList.add("help-faq-highlight");
    setTimeout(() => target.classList.remove("help-faq-highlight"), 1600);
    try {
      history.replaceState(null, "", `#/help?topic=${encodeURIComponent(cleanKey)}`);
    } catch(err){}
  } else {
    const faqSec = document.getElementById("help-faq");
    if(faqSec) faqSec.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function viewHelp(params){
  const topic = (params?.get("topic") || "").trim().toLowerCase();
  const hc = getHelpCenterData();
  const topics = hc.topics || [];
  const questions = hc.questions || [];

  const waHref = contactHref("Hi AJ Smiles For Miles, I need help with my order.");
  const btnText = hc.contactBtnText || `Chat with us on ${contactLabel()}`;

  return `
  <section class="page-hero container help-hero">
    <p class="account-kicker">${renderRichText(hc.eyebrow || "AJ SMILES SUPPORT")}</p>
    <h1>${renderRichText(hc.heading || "How can we help?")}</h1>
    <p>${renderRichText(hc.subheading || "")}</p>
  </section>
  <section class="section help-section">
    <div class="container">
      <div class="help-topic-grid">
        ${topics.map(t => {
          const title = t.title || "";
          const copy = t.copy || "";
          const key = t.key || t.id || "";
          return `
          <div class="help-topic" onclick="jumpToHelpFaq('${escapeHtml(key)}', event)" onkeydown="if(event.key==='Enter'||event.key===' '){jumpToHelpFaq('${escapeHtml(key)}', event);}" role="button" tabindex="0" aria-label="Learn about ${escapeHtml(title)}">
            <span class="help-topic-icon">
              ${t.image ? `<img src="${escapeHtml(t.image)}" alt="" class="help-topic-custom-img">` : icon((t.icon && t.icon !== "blank") ? t.icon : "help")}
            </span>
            <span class="help-topic-copy">
              <b>${renderRichText(title)}</b>
              ${copy ? `<small>${renderRichText(copy)}</small>` : ""}
            </span>
          </div>`;
        }).join("")}
      </div>
      <div class="help-faq" id="help-faq">
        <div class="section-head">
          <div>
            <h2>${renderRichText(hc.questionsTitle || "Popular questions")}</h2>
            ${hc.questionsSubtitle ? `<p>${renderRichText(hc.questionsSubtitle)}</p>` : ""}
          </div>
        </div>
        ${questions.map((q, idx) => {
          const qKey = (q.topic || q.id || `q_${idx}`).toLowerCase();
          const isOpen = topic && (topic === qKey || (q.topic && topic === q.topic.toLowerCase()) || (q.id && topic === q.id.toLowerCase()));
          return `
          <details id="help-${escapeHtml(qKey)}" data-topic="${escapeHtml(qKey)}" ${isOpen ? "open" : ""}>
            <summary>${renderRichText(q.question || "")}</summary>
            <div class="help-faq-answer">${renderRichText(q.answer || "")}</div>
          </details>`;
        }).join("")}
      </div>
      <div class="help-contact">
        <div>
          <h3>${renderRichText(hc.contactTitle || "Still need help?")}</h3>
          <p>${renderRichText(hc.contactSubtitle || "Our team can help with your order or event requirements.")}</p>
        </div>
        <a class="btn btn-primary" href="${waHref}" target="_blank" rel="noopener">${icon(contactIconName())} ${escapeHtml(btnText)}</a>
      </div>
    </div>
  </section>`;
}

/* =========================================================
   MARKDOWN PARSER & POLICY VIEWER
   ========================================================= */
function renderMarkdownToHtml(md){
  if(!md) return "";
  let text = String(md)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Headers
  text = text.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  text = text.replace(/^## (.*$)/gim, '<h2>$1</h2>');
  text = text.replace(/^# (.*$)/gim, '<h1>$1</h1>');

  // Bold & Italic
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');

  // Convert list items cleanly by line
  const lines = text.split("\n");
  let inList = false;
  const out = [];

  for(let i = 0; i < lines.length; i++){
    let trimmed = lines[i].trim();
    if(trimmed.startsWith("- ") || trimmed.startsWith("* ")){
      if(!inList){
        out.push('<ul class="policy-bullet-list">');
        inList = true;
      }
      out.push(`<li>${trimmed.slice(2).trim()}</li>`);
    } else {
      if(inList){
        out.push('</ul>');
        inList = false;
      }
      out.push(lines[i]);
    }
  }
  if(inList) out.push('</ul>');

  // Paragraph grouping
  const joined = out.join("\n");
  const blocks = joined.split(/\n{2,}/);
  return blocks.map(b => {
    b = b.trim();
    if(!b) return "";
    if(/^<(h[1-6]|ul|ol|blockquote)/i.test(b)) return b;
    return `<p>${b.replace(/\n/g, '<br>')}</p>`;
  }).filter(Boolean).join("\n");
}

function viewPolicy(params){
  let policyKey = params?.get("p") || "terms";
  if(policyKey === "returns" || policyKey === "refunds"){
    window.location.hash = "#/policy?p=shipping";
    return "";
  }
  const policies = (SITE && SITE.policies && Object.keys(SITE.policies).length) ? SITE.policies : DEFAULT_POLICIES;
  let current = policies[policyKey] || policies.terms || {
    title: "AJ Smiles For Miles Policy",
    subtitle: "Customer guidelines and service terms.",
    lastUpdated: "Updated September 2026",
    content: "Policy terms are currently being updated."
  };

  return `
  <section class="section policy-page-section">
    <div class="container policy-container">
      <div class="breadcrumb">
        <a href="#/home">Home</a> / <span>Policies</span> / <span>${safeAboutText(current.title)}</span>
      </div>

      <div class="policy-header">
        <h1>${safeAboutText(current.title)}</h1>
        <div class="policy-meta">${renderRichText(current.subtitle || "")} ${current.lastUpdated ? `· <span>${safeAboutText(current.lastUpdated)}</span>` : ""}</div>
      </div>

      <div class="policy-prose-content">
        ${renderRichText(current.content)}
      </div>

      <div class="policy-footer-note">
        ${(() => {
          const link = `<a href="${contactHref("Hi AJ Smiles For Miles, I have a question regarding " + current.title)}" target="_blank" rel="noopener" style="white-space:nowrap">${contactLabel()}</a>`;
          return `<p>Have questions about our policies? Contact our team directly on ${link}${SHOP_EMAIL ? ` or email <a href="mailto:${SHOP_EMAIL}">${SHOP_EMAIL}</a>` : ""}.</p>`;
        })()}
      </div>
    </div>
  </section>
  `;
}

function renderOrderSections(orders){
  const safeOrders = Array.isArray(orders) ? orders : [];
  const isClosed = order => order && (order.status === "Delivered" || order.status === "Cancelled");
  const active = safeOrders.filter(order => order && !isClosed(order));
  const delivered = safeOrders.filter(order => isClosed(order));
  return `<div class="order-sections">${renderOrderGroup("Active orders", "Your current orders are on their way.", active, "No active orders right now.")}${renderOrderGroup("Delivered orders", "Delivered or cancelled orders.", delivered, "No delivered orders yet.")}</div>`;
}

function renderOrderGroup(title, copy, orders, emptyCopy){
  const list = Array.isArray(orders) ? orders : [];
  return `<section class="past-orders"><div class="past-orders-heading"><div><h2>${title}</h2><p>${copy}</p></div><span>${list.length} order${list.length===1?'':'s'}</span></div>${list.length ? list.map(order => {
    if(!order) return "";
    const items = Array.isArray(order.items) ? order.items : [];
    const firstItem = items[0] || {};
    const prod = findProduct(firstItem.id) || { name: firstItem.name || "Celebration Gift", icon: "gift" };
    const totalQty = items.reduce((sum, item) => sum + (Number(item?.qty) || 1), 0);
    const totalAmount = order.totals?.total ?? order.total ?? 0;
    const dateStr = formatOrderDate(order.createdAt);
    return `
    <div class="past-order-row">
      <div class="past-order-product"><div class="past-order-thumb ${tintClass(prod)}">${productMedia(prod)}</div><div><b>Order ${safeAboutText(order.id || 'N/A')}</b><span>${items.length} product${items.length===1?'':'s'} · ${dateStr}</span></div></div>
      <div><span>${totalQty} item(s)</span><strong>${fmt(totalAmount)}</strong></div>
      <span class="order-status-label">${safeAboutText(order.status || 'Placed')}</span>
      <a class="btn btn-outline btn-sm track-order-action-btn" href="#/track?id=${encodeURIComponent(order.id || '')}">${(order.status === "Delivered" || order.status === "Cancelled") ? "View order" : "Track order"}</a>
    </div>`;
  }).join("") : `<div class="order-group-empty">${icon(title === "Active orders" ? "truck" : "package")}<span>${emptyCopy}</span></div>`}</section>`;
}

function renderRemoteTrack(id, d){
  const label = ORDER_STATUS_LABEL[d.status] || "Placed";
  const stepOf = { Placed: 0, Processing: 1, Confirmed: 1, Shipped: 2, Delivered: 3 };
  const cancelled = d.status === "Cancelled";
  const idx = stepOf[label] != null ? stepOf[label] : 0;
  const stepIcons = ["package", "checkCircle", "truck", "gift"];
  const note = cancelled ? "This order has been cancelled. If this is a surprise, please contact us."
    : label === "Delivered" ? "Your package has been delivered. Thank you for choosing AJ Smiles For Miles!"
    : label === "Shipped" ? "Your package has been dispatched and is on its way."
    : (idx >= 1 ? "Your order is confirmed and being prepared." : "We have received your order and our team is reviewing it.");
  return `
  <div class="track-page-container">
    <div style="margin-bottom:18px"><a href="#/track" class="text-action" style="display:inline-flex;align-items:center;gap:6px;font-size:13.5px;color:var(--maroon);font-weight:600">${icon("chevronLeft")} Back to all orders</a></div>
    <div class="track-card">
      <div class="track-header-row">
        <div>
          <div style="font-size:11.5px;text-transform:uppercase;letter-spacing:1px;color:var(--gold-dark);font-weight:700;margin-bottom:2px">Order Tracking</div>
          <h3 style="margin:0 0 4px;font-size:22px">Order #${safeAboutText(id)}</h3>
          <p class="track-header-sub">${d.createdAt ? "Placed on " + formatOrderDate(d.createdAt) : "Latest status"}</p>
        </div>
        <div><span class="track-badge ${label === "Delivered" ? "delivered" : ""}">${icon(label === "Delivered" ? "gift" : "checkCircle")} ${safeAboutText(cancelled ? "Cancelled" : label)}</span></div>
      </div>
      <div class="track-meta-grid">
        <div class="track-meta-item"><small>Payment</small><div style="margin-top:2px"><strong>${safeAboutText(d.paymentStatus || "Pending")}</strong></div></div>
        <div class="track-meta-item"><small>Total Amount</small><strong style="color:var(--maroon)">${fmt(d.total)}</strong></div>
      </div>
      ${cancelled ? "" : `<div style="margin-top:24px"><div class="status-steps">${STATUS_STEPS.map((s, i) => `
        <div class="status-step ${i < idx ? "done" : ""} ${i === idx ? "current" : ""}"><div class="dot">${icon(i <= idx ? "check" : stepIcons[i])}</div><p>${s}</p></div>`).join("")}</div></div>`}
      <div class="confirm-note ${idx >= 1 && !cancelled ? "is-confirmed" : ""}">${icon(idx >= 1 && !cancelled ? "checkCircle" : "phone")}<div><strong>${safeAboutText(cancelled ? "Order cancelled" : label)}</strong><div>${safeAboutText(note)}</div></div></div>
      <p style="margin-top:16px;font-size:12.5px;color:var(--ink-soft)">Full order details are shown on the device used to place the order.</p>
    </div>
  </div>`;
}

function renderTrackDetails(order){
  if(!order) return "";
  try {
    const normalizeStatus = (st) => {
      if(!st) return "Placed";
      const s = String(st).toLowerCase();
      if(s.includes("deliver")) return "Delivered";
      if(s.includes("couri") || s.includes("ship") || s.includes("out for") || s.includes("transit")) return "Couried";
      if(s.includes("confirm") || s.includes("pack") || s.includes("process")) return "Confirmed";
      return "Placed";
    };
    const normalizedStatus = normalizeStatus(order.status);
    const currentStepIdx = STATUS_STEPS.indexOf(normalizedStatus) >= 0 ? STATUS_STEPS.indexOf(normalizedStatus) : 0;
    const stepIcons = ["package", "checkCircle", "truck", "gift"];
    const items = Array.isArray(order.items) ? order.items :
                  Array.isArray(order.orderItems) ? order.orderItems :
                  Array.isArray(order.cart) ? order.cart : [];
    const totalItems = items.reduce((s, l) => s + (Number(l?.qty) || 1), 0);
    const formattedDate = formatOrderDate(order.createdAt || order.date || order.timestamp);
    const grandTotal = order.totals?.total ?? order.total ?? order.grandTotal ?? order.amount ?? 0;
    const customer = order.customer || order.shipping || {};
    const track = (typeof getOrderTrackingDetails === "function")
      ? getOrderTrackingDetails(order, SITE?.shippingSettings)
      : {
          courier: order.courier || "Trusted courier partner",
          estimatedDelivery: order.estimatedDelivery || "2-7 Business Days Approx",
          dispatchHub: order.dispatchHub || "Chennai, Tamil Nadu",
          shippingMode: order.shippingMode || "Express Courier Delivery"
        };

    return `
    <div class="track-page-container">
      <div style="margin-bottom:18px">
        <a href="#/track" class="text-action" style="display:inline-flex;align-items:center;gap:6px;font-size:13.5px;color:var(--maroon);font-weight:600">
          ${icon("chevronLeft")} Back to all orders
        </a>
      </div>

      <div class="track-card">
        <div class="track-header-row">
          <div>
            <div style="font-size:11.5px;text-transform:uppercase;letter-spacing:1px;color:var(--gold-dark);font-weight:700;margin-bottom:2px">Order Tracking</div>
            <h3 style="margin:0 0 4px;font-size:22px">Order #${safeAboutText(order.id || 'N/A')}</h3>
            <p class="track-header-sub">Placed on ${formattedDate} · ${totalItems} item(s)</p>
          </div>
          <div>
            <span class="track-badge ${normalizedStatus === 'Delivered' ? 'delivered' : ''}">
              ${icon(normalizedStatus === 'Delivered' ? 'gift' : normalizedStatus === 'Couried' ? 'truck' : 'checkCircle')} ${safeAboutText(order.status || normalizedStatus)}
            </span>
          </div>
        </div>

        <div class="track-meta-grid">
          <div class="track-meta-item">
            <small>Payment Mode &amp; Status</small>
            <div style="margin-top:2px">
              <strong>${safeAboutText(customer.payment || order.paymentMode || 'Paid Online')}</strong>
              ${(order.paymentStatus === 'Paid' || order.paymentId) ? `
                <div style="margin-top:3px"><span class="payment-badge-paid" style="font-size:10.5px">✓ Paid Online</span></div>
              ` : `
                <div style="margin-top:3px"><span class="payment-badge-cod" style="font-size:10.5px">Pending Payment</span></div>
              `}
            </div>
          </div>
          <div class="track-meta-item">
            <small>Total Amount</small>
            <strong style="color:var(--maroon)">${fmt(grandTotal)}</strong>
          </div>
          <div class="track-meta-item">
            <small>Estimated Delivery</small>
            <strong>${safeAboutText(normalizedStatus === 'Delivered' ? 'Delivered' : track.estimatedDelivery)}</strong>
          </div>
          <div class="track-meta-item">
            <small>Courier Partner</small>
            <strong>${safeAboutText(track.courier)}</strong>
          </div>
        </div>

        <!-- Stepper timeline -->
        <div style="margin-top:24px">
          <div class="status-steps">
            ${STATUS_STEPS.map((s, i) => `
              <div class="status-step ${i < currentStepIdx ? 'done' : ''} ${i === currentStepIdx ? 'current' : ''}">
                <div class="dot">${icon(i <= currentStepIdx ? "check" : stepIcons[i])}</div>
                <p>${s}</p>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="confirm-note ${order.confirmed ? 'is-confirmed' : ''}">
          ${icon(order.confirmed ? "checkCircle" : "phone")}
          <div>
            <strong>${order.status === 'Cancelled' ? 'Order Cancelled' : normalizedStatus === 'Delivered' ? 'Order Delivered' : normalizedStatus === 'Couried' ? 'Dispatched & Handed to Courier' : order.confirmed ? 'Order Confirmed by AJ Smiles For Miles' : 'Order Placed & In Review'}</strong>
            <div>${safeAboutText(order.statusNote || (normalizedStatus === 'Delivered' ? 'Your package has been safely delivered to your doorstep. Thank you for choosing AJ Smiles For Miles!' : normalizedStatus === 'Couried' ? 'Your package has been dispatched with ' + track.courier + ' and is in transit.' : order.confirmed ? 'Your gifts and customization specifications have been verified. Courier dispatch updates will be sent to your WhatsApp.' : 'Our customer care team is verifying your order. You will receive an update on +91 ' + (customer.phone || "") + " once confirmed."))}</div>
          </div>
        </div>

        ${order.customization ? `
          <div style="margin-top:20px;background:#FAF5EE;border:1px dashed rgba(198,154,74,.6);padding:14px 18px;border-radius:10px">
            <strong style="color:var(--maroon-dark);display:block;margin-bottom:4px;font-size:13.5px">Gift Customization Request:</strong>
            <span style="font-size:13px;color:var(--ink);line-height:1.45">“${safeAboutText(order.customization)}”</span>
          </div>
        ` : ''}

        ${Array.isArray(order.photos) && order.photos.length ? `
          <div style="margin-top:14px">
            <strong style="color:var(--maroon-dark);display:block;margin-bottom:8px;font-size:13.5px">Photos you uploaded:</strong>
            <div class="order-photo-grid">${order.photos.filter(p => p && /^https:\/\/res\.cloudinary\.com\//.test(String(p.url || ""))).map((p, i) => `<a class="op-item" href="${escapeHtml(p.url)}" target="_blank" rel="noopener"><img src="${escapeHtml(orderPhotoThumb(p.url))}" alt="Your photo ${i + 1}" loading="lazy"></a>`).join("")}</div>
          </div>
        ` : ''}

        <div class="track-grid-2">
          <div class="track-box">
            <h4>${icon("mapPin")} Delivery Address</h4>
            <p style="font-weight:600;color:var(--ink);margin-bottom:6px">${safeAboutText(customer.name || 'Customer')}</p>
            <p>${safeAboutText(customer.address || order.shippingAddress || '')}, ${safeAboutText(customer.city || order.shippingCity || '')}, ${safeAboutText(customer.state || order.shippingState || '')} - ${safeAboutText(customer.pincode || order.shippingPincode || '')}</p>
            ${(customer.phone || order.phone) ? `
              <div class="track-info-line">
                <span style="display:inline-flex;width:15px;height:15px;color:var(--maroon);flex-shrink:0">${icon("phone")}</span>
                <span>+91 ${safeAboutText(customer.phone || order.phone)}</span>
              </div>
            ` : ''}
            ${customer.email ? `
              <div class="track-info-line">
                <span style="display:inline-flex;width:15px;height:15px;color:var(--maroon);flex-shrink:0">${icon("mail")}</span>
                <span>${safeAboutText(customer.email)}</span>
              </div>
            ` : ''}
          </div>

          <div class="track-box">
            <h4>${icon("package")} Shipment Information</h4>
            <p>Courier Partner: <strong>${safeAboutText(track.courier)}</strong></p>
            ${order.trackingNumber ? `<p>Tracking / AWB: <strong style="color:var(--maroon-dark)">${safeAboutText(order.trackingNumber)}</strong></p>` : ''}
            <p>Shipping Mode: <strong>${safeAboutText(track.shippingMode)}</strong></p>
            <p>Dispatched From: <strong>${safeAboutText(track.dispatchHub)}</strong></p>
          </div>
        </div>

        <div style="margin-top:28px;border-top:1px solid var(--line);padding-top:20px">
          <h4 style="font-size:16px;color:var(--maroon-dark);margin-bottom:14px;font-family:var(--font-display)">Items in this order</h4>
          <div class="ordered-products">
            ${items.map(line => {
              if(!line) return "";
              const product = findProduct(line.id) || {
                name: line.name || line.title || "Celebration Gift",
                price: Number(line.price) || 0,
                image: line.image || "assets/logo.png",
                icon: "gift"
              };
              const lineQty = Number(line.qty) || 1;
              const linePrice = Number(line.price) || Number(product.price) || 0;
              return `
                <div class="ordered-product">
                  <div class="ordered-product-image ${tintClass(product)}">${productMedia(product)}</div>
                  <div class="ordered-product-info">
                    <b>${safeAboutText(product.name)}</b>
                    <span>Quantity: ${lineQty}${line.size ? ` · Size: ${safeAboutText(line.size)}` : ''}</span>
                    ${line.note ? `<em style="color:var(--gold-dark)">Customisation: “${safeAboutText(line.note)}”</em>` : ''}
                  </div>
                  <strong style="color:var(--ink)">${fmt(linePrice * lineQty)}</strong>
                </div>
              `;
            }).join("")}
          </div>

          <div style="margin-top:16px;padding:14px 18px;background:#FAF5EE;border-radius:10px;display:flex;justify-content:space-between;align-items:center">
            <span style="font-size:14px;color:var(--ink-soft)">Order Grand Total</span>
            <b style="font-size:18px;color:var(--maroon-dark)">${fmt(grandTotal)}</b>
          </div>
        </div>

        <div class="track-actions-bar">
          <a class="btn btn-primary btn-sm" href="${contactHref("Hi AJ Smiles For Miles, I have an enquiry regarding my Order " + (order.id || ""))}" target="_blank" rel="noopener">
            ${icon(contactIconName())} ${contactLabel()} Support
          </a>
          <a class="btn btn-outline btn-sm" href="#/shop">
            ${icon("gift")} Continue Shopping
          </a>
        </div>
      </div>
    </div>`;
  } catch(err) {
    console.error("renderTrackDetails error:", err);
    return `
    <div class="track-card" style="max-width:880px;margin:20px auto;padding:26px">
      <div style="margin-bottom:14px">
        <a href="#/track" class="text-action" style="display:inline-flex;align-items:center;gap:6px;font-size:13.5px;color:var(--maroon);font-weight:600">
          ${icon("chevronLeft")} Back to all orders
        </a>
      </div>
      <h3 style="font-size:22px;color:var(--maroon-dark);margin:0 0 6px">Order #${safeAboutText(order.id || '')}</h3>
      <p style="color:var(--ink-soft);font-size:14px;margin-bottom:16px">Status: <strong style="color:var(--maroon)">${safeAboutText(order.status || 'Placed')}</strong></p>
      <div class="track-actions-bar">
        <a class="btn btn-primary btn-sm" href="${contactHref("Hi AJ Smiles For Miles, I have an enquiry regarding my Order " + (order.id || ""))}" target="_blank" rel="noopener">
          ${icon(contactIconName())} ${contactLabel()} Support
        </a>
        <a class="btn btn-outline btn-sm" href="#/shop">
          ${icon("gift")} Continue Shopping
        </a>
      </div>
    </div>`;
  }
}

function renderOrderItems(order){
  return renderTrackDetails(order);
}

function doTrack(){
  const el = document.getElementById("trackInput");
  const val = (el ? el.value : "").trim();
  if(!val){
    toast("Please enter your Order ID", "edit");
    if(el) el.focus();
    return;
  }
  go("track?id=" + encodeURIComponent(val));
}
window.doTrack = doTrack;

function renderTrackerCard(order){
  return "";
}

/* ---------- live order status (Firestore orderStatus/<order number>) ---------- */

/* Copies the admin's real status onto the customer's saved order. Returns true if anything changed. */
function applyRemoteStatus(id, d){
  const orders = Store.orders;
  const o = orders.find(x => String(x && x.id || "").toLowerCase() === String(id).toLowerCase());
  if(!o || !d) return false;
  const label = ORDER_STATUS_LABEL[d.status] || o.status;
  // an online (Razorpay) payment the customer made on this device stays Paid even before the admin has touched the record
  const pay = (d.paymentStatus === "Paid" || (o.paymentStatus === "Paid" && /^pay_/.test(String(o.paymentId || "")))) ? "Paid" : (d.paymentStatus || "Pending");
  const next = {
    status: label,
    paymentStatus: pay,
    confirmed: d.status !== "Pending" && d.status !== "Cancelled",
    statusNote: d.status === "Cancelled" ? "This order has been cancelled. If you didn't expect this, please contact us and we'll help straight away." : "",
    paymentRef: o.paymentRef || o.paymentId || "",
    paymentId: pay === "Paid" ? (o.paymentId || o.paymentRef || "verified") : ""
  };
  const changed = Object.keys(next).some(k => (o[k] === undefined ? "" : o[k]) !== next[k]);
  if(!changed) return false;
  Object.assign(o, next);
  Store.orders = orders;
  return true;
}

function stopTrackSync(){
  Object.keys(_trackUnsubs).forEach(id => { try { _trackUnsubs[id](); } catch(e){} });
  _trackUnsubs = {};
}

function startTrackSync(idParam){
  if(!window.AJ_CLOUD || !window.AJ_CLOUD.watchOrderStatus) return;   // cloud.js not ready yet — onCloudReady() calls this again
  const want = [];
  const asked = (idParam || "").trim();
  if(asked) want.push(asked.toUpperCase());
  else (Store.orders || []).filter(o => o && o.id && o.status !== "Delivered" && o.status !== "Cancelled").slice(0, 8).forEach(o => want.push(String(o.id).toUpperCase()));
  Object.keys(_trackUnsubs).forEach(id => { if(want.indexOf(id) === -1){ try { _trackUnsubs[id](); } catch(e){} delete _trackUnsubs[id]; } });
  want.forEach(id => {
    if(_trackUnsubs[id]) return;
    _trackUnsubs[id] = window.AJ_CLOUD.watchOrderStatus(id, function(d){
      if(!d) return;
      let changed = applyRemoteStatus(id, d);
      const local = (Store.orders || []).some(x => String(x && x.id || "").toUpperCase() === id);
      if(!local){
        const prev = _remoteStatus[id];
        if(!prev || prev.status !== d.status || prev.paymentStatus !== d.paymentStatus){ _remoteStatus[id] = d; changed = true; }
      }
      if(changed && parseRoute().path === "track") render({ soft: true });
    });
  });
}
window.onCloudReady = function(){ if(parseRoute().path === "track") startTrackSync(parseRoute().params.get("id")); };
function syncOrderLocal(id){ startTrackSync(id); }

/* =========================================================
   GLOBAL UI: header, drawers, loader
   ========================================================= */
function bindGlobalUI(){
  document.getElementById("cartBtn").addEventListener("click", openCart);
  document.getElementById("cartClose").addEventListener("click", closeCart);
  document.getElementById("scrim").addEventListener("click", ()=>{ closeCart(); closeMobileNav(); });
  document.getElementById("topMenuToggle").addEventListener("click", openMobileNav);
  document.getElementById("hamburger")?.addEventListener("click", openMobileNav);
  document.getElementById("mobileNavClose").addEventListener("click", closeMobileNav);
  document.getElementById("mobileNav")?.addEventListener("click", e=>{
    if(e.target.closest("a, button:not(#mobileNavClose)")){
      closeMobileNav();
    }
  });
  document.getElementById("searchToggle").addEventListener("click", ()=>{
    document.getElementById("searchPanel").classList.toggle("open");
  });
  document.getElementById("accountToggle").addEventListener("click", ()=>{
    go("account");
  });
  document.getElementById("modalOverlay").addEventListener("click", e=>{
    if(e.target.id==="modalOverlay") closeModal();
  });
  document.getElementById("searchInput").addEventListener("keydown", e=>{
    if(e.key==="Enter" && e.target.value.trim()){
      const searchTerm = e.target.value.trim();
      trackEvent("search", { search_term:searchTerm });
      go("shop?q="+encodeURIComponent(searchTerm));
      document.getElementById("searchPanel").classList.remove("open");
    }
  });

  // Mobile touch card zoom in / zoom out feedback
  document.addEventListener("touchstart", e => {
    const card = e.target.closest(".product-card, .cat-square-card, .cat-showcase-card, .occasion-card, .budget-strip-card");
    if(!card) return;
    card.classList.add("card-touch-active");
  }, { passive: true });

  document.addEventListener("touchend", e => {
    const card = e.target.closest(".product-card, .cat-square-card, .cat-showcase-card, .occasion-card, .budget-strip-card") || document.querySelector(".card-touch-active");
    if(card){
      setTimeout(() => card.classList.remove("card-touch-active"), 320);
    }
  }, { passive: true });

  document.addEventListener("touchcancel", () => {
    document.querySelectorAll(".card-touch-active").forEach(c => c.classList.remove("card-touch-active"));
  }, { passive: true });
}
function openMobileNav(){ document.getElementById("mobileNav").classList.add("open"); document.getElementById("scrim").classList.add("open"); }
function closeMobileNav(){ document.getElementById("mobileNav")?.classList.remove("open"); if(!document.getElementById("cartDrawer")?.classList.contains("open")) document.getElementById("scrim")?.classList.remove("open"); }

/* delegate: sort select + checkout form bind after each render */
function afterRender(path, params){
  if((path==="help" || path==="faq") && params?.get("topic")){
    const t = params.get("topic").toLowerCase();
    const el = document.getElementById("help-"+t) || document.getElementById("help-"+params.get("topic"));
    el?.scrollIntoView({ behavior:"smooth", block:"center" });
  }
  if(path==="home") initPressSlider();
  if(path==="checkout") bindCheckoutForm();
  if(path==="track"){
    startTrackSync(params?.get("id"));
    if(params?.get("id")){
      setTimeout(()=>{
        const notFound = document.getElementById("trackNotFoundNotice");
        const loader = document.querySelector("#trackOrderLoadingBox .loader");
        if(notFound && loader){
          loader.style.display = "none";
          notFound.style.display = "block";
        }
      }, 3500);
    }
  } else {
    stopTrackSync();
  }
  if(path==="home" || path==="undefined" || !path){
    const field = document.getElementById("heroSparkles");
    if(field) mountSparkles(field);
    initHeroCarousel();
  }
  if(path==="shop"){
    const activeChip = document.querySelector(".filter-scroll .chip.active");
    if(activeChip){
      activeChip.scrollIntoView({ behavior:"smooth", inline:"center", block:"nearest" });
    }
  }
  if(path==="product") initSizeSwipeTrack();
  bindFilterDrag();
  bindProductCardShine();
  mountRevealEffects();
  checkAllImagesForLandscape();
}

function initHeroCarousel(){
  if(window._heroCarouselTimer){
    clearInterval(window._heroCarouselTimer);
    window._heroCarouselTimer = null;
  }
  const wrapper = document.getElementById("heroCarouselWrapper");
  if(!wrapper) return;

  const slides = Array.from(wrapper.querySelectorAll(".hero-carousel-slide"));
  if(!slides.length) return;

  const dots = Array.from(wrapper.querySelectorAll(".hero-dot"));
  const prevBtn = document.getElementById("heroPrevBtn");
  const nextBtn = document.getElementById("heroNextBtn");
  let currentIndex = 0;

  function showSlide(idx){
    if(idx < 0) idx = slides.length - 1;
    if(idx >= slides.length) idx = 0;
    currentIndex = idx;

    slides.forEach((slide, i) => {
      const isActive = i === currentIndex;
      slide.classList.toggle("active", isActive);
      slide.setAttribute("aria-hidden", !isActive);
      if(isActive){
        const sparkles = slide.querySelector(".hero-slide-sparkles");
        if(sparkles && !sparkles.dataset.mounted){
          mountSparkles(sparkles);
          sparkles.dataset.mounted = "true";
        }
      }
    });

    dots.forEach((dot, i) => {
      dot.classList.toggle("active", i === currentIndex);
      dot.setAttribute("aria-selected", i === currentIndex);
    });
  }

  function nextSlide(){ showSlide(currentIndex + 1); }
  function prevSlide(){ showSlide(currentIndex - 1); }

  // Auto-slide timing (configurable 3-5 seconds, default 4)
  let autoTimer = null;
  const rawInterval = Number(SITE.heroAutoSlideSeconds);
  const slideDurationMs = (rawInterval && rawInterval >= 2 && rawInterval <= 10 ? rawInterval : 4) * 1000;

  function startAuto(){
    stopAuto();
    if(slides.length > 1){
      autoTimer = setInterval(nextSlide, slideDurationMs);
      window._heroCarouselTimer = autoTimer;
    }
  }

  function stopAuto(){
    if(autoTimer){
      clearInterval(autoTimer);
      autoTimer = null;
    }
    if(window._heroCarouselTimer){
      clearInterval(window._heroCarouselTimer);
      window._heroCarouselTimer = null;
    }
  }

  // Desktop hover pause
  wrapper.addEventListener("mouseenter", stopAuto);
  wrapper.addEventListener("mouseleave", startAuto);

  // Arrow navigation
  prevBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    prevSlide();
    stopAuto();
    startAuto();
  });
  nextBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    nextSlide();
    stopAuto();
    startAuto();
  });

  // Dots navigation
  dots.forEach((dot, i) => {
    dot.addEventListener("click", (e) => {
      e.preventDefault();
      showSlide(i);
      stopAuto();
      startAuto();
    });
  });

  // Keyboard navigation when focused
  wrapper.addEventListener("keydown", (e) => {
    if(e.key === "ArrowLeft") { e.preventDefault(); prevSlide(); stopAuto(); startAuto(); }
    else if(e.key === "ArrowRight") { e.preventDefault(); nextSlide(); stopAuto(); startAuto(); }
  });

  // Touch & Mobile swipe navigation
  let startX = 0;
  let startY = 0;
  let moveX = 0;
  let moveY = 0;
  let isSwiping = false;

  wrapper.addEventListener("touchstart", (e) => {
    if(!e.touches || !e.touches[0]) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    moveX = startX;
    moveY = startY;
    isSwiping = true;
    stopAuto();
  }, { passive: true });

  wrapper.addEventListener("touchmove", (e) => {
    if(!isSwiping || !e.touches || !e.touches[0]) return;
    moveX = e.touches[0].clientX;
    moveY = e.touches[0].clientY;
  }, { passive: true });

  wrapper.addEventListener("touchend", () => {
    if(!isSwiping) return;
    isSwiping = false;
    const diffX = moveX - startX;
    const diffY = moveY - startY;
    if(Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY)){
      if(diffX < 0) nextSlide();
      else prevSlide();
    }
    startAuto();
  }, { passive: true });

  // Desktop Pointer / Mouse drag swipe navigation
  let isPointerDrag = false;
  wrapper.addEventListener("pointerdown", (e) => {
    if(e.pointerType === "touch") return; // Touch handled by touchstart
    if(e.button !== 0) return; // Left click only
    isPointerDrag = true;
    startX = e.clientX;
    startY = e.clientY;
    moveX = startX;
    moveY = startY;
    stopAuto();
  });

  wrapper.addEventListener("pointermove", (e) => {
    if(!isPointerDrag) return;
    moveX = e.clientX;
    moveY = e.clientY;
  });

  const handlePointerEnd = () => {
    if(!isPointerDrag) return;
    isPointerDrag = false;
    const diffX = moveX - startX;
    const diffY = moveY - startY;
    if(Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)){
      if(diffX < 0) nextSlide();
      else prevSlide();
    }
    startAuto();
  };
  wrapper.addEventListener("pointerup", handlePointerEnd);
  wrapper.addEventListener("pointercancel", handlePointerEnd);

  // Handle visibility change (pause when tab hidden)
  if(!window._heroVisibilityHandler){
    window._heroVisibilityHandler = () => {
      if(document.hidden) stopAuto();
      else startAuto();
    };
    document.addEventListener("visibilitychange", window._heroVisibilityHandler);
  }

  // Display initial slide & kick off auto-play
  showSlide(0);
  startAuto();
}

function bindProductCardShine(){
  document.querySelectorAll(".product-card").forEach(card=>{
    if(card.dataset.shineBound) return;
    card.dataset.shineBound = "true";
    const trigger = ()=>{
      card.classList.remove("shine-active");
      void card.offsetWidth;
      card.classList.add("shine-active");
      clearTimeout(card._shineTimer);
      card._shineTimer = setTimeout(()=>card.classList.remove("shine-active"), 800);
    };
    card.addEventListener("pointerenter", trigger);
    card.addEventListener("pointerdown", trigger);
    card.addEventListener("focusin", trigger);
  });
}

function bindFilterDrag(){
  document.querySelectorAll(".filter-scroll").forEach(rail=>{
    if(rail.dataset.dragBound) return;
    rail.dataset.dragBound = "true";
    let isDown = false;
    let hasMoved = false;
    let startX = 0;
    let startScroll = 0;
    rail.addEventListener("pointerdown", e=>{
      if(e.pointerType === "touch") return;
      isDown = true;
      hasMoved = false;
      startX = e.clientX;
      startScroll = rail.scrollLeft;
    });
    rail.addEventListener("pointermove", e=>{
      if(!isDown) return;
      const dx = e.clientX - startX;
      if(Math.abs(dx) > 6){
        hasMoved = true;
        if(!rail.hasPointerCapture(e.pointerId)){
          rail.setPointerCapture(e.pointerId);
        }
        rail.scrollLeft = startScroll - dx;
      }
    });
    const stopDrag = e=>{
      if(!isDown) return;
      isDown = false;
      if(rail.hasPointerCapture(e.pointerId)){
        rail.releasePointerCapture(e.pointerId);
      }
    };
    rail.addEventListener("pointerup", stopDrag);
    rail.addEventListener("pointercancel", stopDrag);
    rail.addEventListener("click", e=>{
      if(hasMoved){
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  });
}

function mountRevealEffects(){
  const { path } = parseRoute();
  if(path === "track"){
    document.querySelectorAll("#app .reveal").forEach(el => el.classList.remove("reveal"));
    return;
  }
  const elements = document.querySelectorAll("#app > *, #app .section, #app .page-hero, #app .cat-card, #app .product-card, #app .promo-band, #app .trust-strip, #app .pd-grid, #app .form-card, #app .order-summary, #app .tracker-card, footer");
  elements.forEach((el, index)=>{
    el.classList.add("reveal");
    el.style.setProperty("--reveal-delay", `${Math.min(index % 6, 5) * 70}ms`);
  });
  if(!window.IntersectionObserver){ elements.forEach(el=>el.classList.add("is-visible")); return; }
  const observer = new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){ entry.target.classList.add("is-visible"); observer.unobserve(entry.target); }
    });
  }, {threshold:.12});
  elements.forEach(el=>observer.observe(el));
}

/* =========================================================
   FLIPKART-STYLE ENTRANCE LOGIN MODAL
   ========================================================= */
let fkLoginIsEmail = false;

function initEntranceLoginPopup(){
  const closeBtn = document.getElementById("fkCloseBtn");
  const overlay = document.getElementById("entranceLoginOverlay");
  if(!overlay) return;

  closeBtn?.addEventListener("click", closeEntranceLoginModal);
  overlay.addEventListener("click", e => {
    if(e.target === overlay) closeEntranceLoginModal();
  });
}

let entranceLoginSuccessCallback = null;

function openEntranceLoginModal(callback){
  if(typeof callback === "function"){
    entranceLoginSuccessCallback = callback;
  }
  const overlay = document.getElementById("entranceLoginOverlay");
  if(overlay) {
    overlay.classList.add("open");
    const u = Store.user;
    if(u){
      const nameEl = document.getElementById("fkNameInput");
      const emailEl = document.getElementById("fkEmailInput");
      const phoneEl = document.getElementById("fkPhoneInput");
      if(nameEl && !nameEl.value) nameEl.value = u.name || "";
      if(emailEl && !emailEl.value) emailEl.value = u.email || "";
      if(phoneEl && !phoneEl.value) phoneEl.value = u.phone || "";
    }
    setTimeout(()=>{
      const first = document.getElementById("fkNameInput") || document.getElementById("fkPhoneInput");
      if(first) first.focus();
    }, 120);
  }
}

function closeEntranceLoginModal(){
  const overlay = document.getElementById("entranceLoginOverlay");
  if(overlay) overlay.classList.remove("open");
  entranceLoginSuccessCallback = null;
  sessionStorage.setItem("aj_login_popup_dismissed", "1");
}

function toggleEntranceLoginMode(){
  // All fields (name, email, phone) are now directly present
}

function handleEntranceLogin(){
  const name = (document.getElementById("fkNameInput")?.value || "").trim();
  const email = (document.getElementById("fkEmailInput")?.value || "").trim();
  const phone = (document.getElementById("fkPhoneInput")?.value || "").trim();

  if(!name){
    toast("Please enter your name", "user");
    document.getElementById("fkNameInput")?.focus();
    return;
  }
  if(!email || !email.includes("@") || !email.includes(".")){
    toast("Please enter a valid email address", "mail");
    document.getElementById("fkEmailInput")?.focus();
    return;
  }
  if(!/^[6-9]\d{9}$/.test(phone)){
    toast("Please enter a valid 10-digit mobile number", "phone");
    document.getElementById("fkPhoneInput")?.focus();
    return;
  }

  const prevUser = Store.user || {};
  Store.user = { ...prevUser, name, email, phone };
  closeEntranceLoginModal();
  toast(`Welcome to AJ Smiles For Miles, ${name.split(" ")[0]}!`, "checkCircle");

  if(typeof entranceLoginSuccessCallback === "function"){
    const cb = entranceLoginSuccessCallback;
    entranceLoginSuccessCallback = null;
    cb();
  } else if(typeof render === "function"){
    render();
  }
}

/* =========================================================
   CUSTOMER FEEDBACK & RATE US MODAL (#rateFeedbackModal)
   ========================================================= */
let currentRateStars = 0;

function openRateUsModal(){
  currentRateStars = 0; // Default: unselected / 0 stars

  let defName = Store.user?.name || "";
  let defContact = Store.user?.phone || Store.user?.email || "";
  let defCity = Store.user?.address?.city || "";
  let defProduct = "";

  // Auto-detect from recent orders if available
  if(Array.isArray(Store.orders) && Store.orders.length){
    for(const ord of Store.orders){
      if(!defName && ord.customer?.name) defName = ord.customer.name;
      if(!defContact && (ord.customer?.phone || ord.customer?.email)) {
        defContact = ord.customer.phone || ord.customer.email;
      }
      if(!defCity && (ord.customer?.city || ord.shipping?.city)){
        defCity = ord.customer.city || ord.shipping.city;
      }
      if(!defProduct && Array.isArray(ord.items) && ord.items.length){
        const firstItem = ord.items[0];
        const pObj = (Store.products || []).find(x => x.id === firstItem.id);
        defProduct = pObj?.name || firstItem.name || "";
      }
      if(defName && defContact && defCity && defProduct) break;
    }
  }

  // Fallback to local storage if user not logged in
  try {
    if(!defName || !defContact || !defCity || !defProduct){
      const savedOrders = JSON.parse(localStorage.getItem("aj_orders") || "[]");
      for(const ord of savedOrders){
        if(!defName && ord.customer?.name) defName = ord.customer.name;
        if(!defContact && (ord.customer?.phone || ord.customer?.email)){
          defContact = ord.customer.phone || ord.customer.email;
        }
        if(!defCity && (ord.customer?.city || ord.shipping?.city)){
          defCity = ord.customer.city || ord.shipping.city;
        }
        if(!defProduct && Array.isArray(ord.items) && ord.items.length){
          const firstItem = ord.items[0];
          const pObj = (Store.products || []).find(x => x.id === firstItem.id);
          defProduct = pObj?.name || firstItem.name || "";
        }
        if(defName && defContact && defCity && defProduct) break;
      }
    }
  } catch(e){}

  showModal(`
    <button type="button" class="modal-close" onclick="closeModal()" aria-label="Close dialog" style="top:10px;right:10px;z-index:30">&times;</button>
    <div class="rate-modal-wrap" id="rateFeedbackModal">
      <div class="rate-modal-head" style="text-align:center;margin-bottom:14px;padding:0 36px">
        <h3 style="margin:0;font-family:'Playfair Display',Georgia,serif;font-size:22px;color:#323232;font-weight:600">Rate Us &amp; Share Feedback</h3>
        <p class="rate-modal-sub" style="margin:4px 0 0;font-size:12.5px;color:#6B7280">Helps other families discover memorable gifting!</p>
      </div>

      <div class="rate-stars-section" style="text-align:center;margin-bottom:16px">
        <div class="rate-stars-title" style="font-size:13.5px;font-weight:600;color:#1F2937;margin-bottom:8px">Tap to Rate (1 to 5 Stars):</div>
        <div class="star-picker" id="rateStarPicker" style="display:inline-flex;align-items:center;justify-content:center;gap:8px">
          ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="star-btn" onclick="setRatingStars(${n})" data-rating="${n}" aria-label="${n} star" style="background:none;border:none;font-size:28px;cursor:pointer;color:#D1D5DB;transition:all 0.18s ease;padding:2px;line-height:1">★</button>`).join("")}
        </div>
        <div id="rateStarsLabel" class="rate-stars-label" style="font-size:12.5px;font-weight:600;color:var(--maroon);margin-top:6px">Tap a star to rate (1 to 5)</div>
      </div>

      <form id="rateUsForm" class="account-form rate-form-fields" onsubmit="submitRateUsFeedback(event)">
        <div class="rate-fields-row">
          <div class="field">
            <label style="text-align:left;display:block">Customer Full Name <span class="req-star">*</span></label>
            <input type="text" id="rateNameInput" required placeholder="e.g. Priya Raman" value="${escapeHtml(defName)}" style="text-align:left">
          </div>
          <div class="field">
            <label style="text-align:left;display:block">Contact no <span class="req-star">*</span></label>
            <input type="text" id="rateContactInput" required placeholder="e.g. 9876543210" value="${escapeHtml(defContact)}" style="text-align:left">
          </div>
        </div>
        <div class="field">
          <label style="text-align:left;display:block">City <span class="req-star">*</span></label>
          <input type="text" id="rateCityInput" required placeholder="e.g. Coimbatore" value="${escapeHtml(defCity)}" style="text-align:left">
        </div>
        <div class="field">
          <label style="text-align:left;display:block">Purchased Product or Category <span class="req-star">*</span></label>
          <input type="text" id="rateProductInput" required placeholder="e.g. Brass Diya Set, Housewarming Favors" value="${escapeHtml(defProduct)}" style="text-align:left">
        </div>
        <div class="field">
          <label style="text-align:left;display:block">Review Title <span class="req-star">*</span></label>
          <input type="text" id="rateTitleInput" required placeholder="e.g. Exquisite Quality &amp; Timely Delivery" style="text-align:left">
        </div>
        <div class="field">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <label style="text-align:left;display:block;margin:0">Add Comments <span class="req-star">*</span></label>
            <span id="rateCommentWordCount" style="font-size:11.5px;color:#6B7280;font-weight:600">0 / 200 words</span>
          </div>
          <textarea id="rateCommentInput" rows="3" required placeholder="Tell us how the gifts were received and how your experience was (maximum 200 words)..." style="text-align:left" oninput="handleRateCommentInput(this)"></textarea>
          <small style="font-size:11px;color:#9CA3AF;margin-top:3px;display:block;text-align:left">Maximum 200 words so all customer review cards align on the same level.</small>
        </div>
        <button type="submit" class="btn btn-primary btn-block rate-submit-btn" style="background:#174A44;border-color:#174A44;border-radius:999px;font-weight:700">
          Submit Review &amp; Feedback
        </button>
      </form>
    </div>
  `, { wide: true });
}

window.handleRateCommentInput = function(textarea){
  if(!textarea) return;
  const val = textarea.value || "";
  const words = val.trim() ? val.trim().split(/\s+/) : [];
  const countEl = document.getElementById("rateCommentWordCount");
  if(words.length > 200){
    textarea.value = words.slice(0, 200).join(" ");
    if(countEl){
      countEl.textContent = "200 / 200 words (Max reached)";
      countEl.style.color = "#8A6A28";
    }
  } else {
    if(countEl){
      countEl.textContent = `${words.length} / 200 words`;
      countEl.style.color = words.length >= 190 ? "#8A6A28" : (words.length >= 160 ? "#D97706" : "#6B7280");
    }
  }
};

function setRatingStars(n){
  if(currentRateStars === n){
    currentRateStars = 0; // Toggle off / unfill!
  } else {
    currentRateStars = n; // Fills 1..n
  }
  const labels = {
    0: "Tap a star to rate (1 to 5)",
    1: "1 / 5 · Needs Improvement",
    2: "2 / 5 · Fair",
    3: "3 / 5 · Good",
    4: "4 / 5 · Very Good",
    5: "5 / 5 · Excellent"
  };
  const labelEl = document.getElementById("rateStarsLabel");
  if(labelEl) labelEl.textContent = labels[currentRateStars] || (currentRateStars + " / 5");
  document.querySelectorAll("#rateStarPicker .star-btn").forEach(btn => {
    const r = Number(btn.getAttribute("data-rating"));
    const isFilled = currentRateStars > 0 && r <= currentRateStars;
    btn.classList.toggle("active", isFilled);
    btn.style.color = isFilled ? "#C8102E" : "#D8CFCF";
    btn.style.transform = isFilled ? "scale(1.15)" : "scale(1)";
  });
}

function submitRateUsFeedback(e){
  if(e) e.preventDefault();
  if(currentRateStars <= 0){
    toast("Please tap a star to give your rating (1 to 5)", "star");
    return;
  }
  const name = (document.getElementById("rateNameInput")?.value || "").trim();
  const contact = (document.getElementById("rateContactInput")?.value || "").trim();
  const city = (document.getElementById("rateCityInput")?.value || "").trim();
  const product = (document.getElementById("rateProductInput")?.value || "").trim();
  const title = (document.getElementById("rateTitleInput")?.value || "").trim();
  const comment = (document.getElementById("rateCommentInput")?.value || "").trim();

  if(!name){
    toast("Please enter your name", "user");
    return;
  }
  if(!contact){
    toast("Please enter your contact number", "phone");
    return;
  }
  if(!city){
    toast("Please enter your city", "mapPin");
    return;
  }
  if(!product){
    toast("Please enter the purchased product or category", "tag");
    return;
  }
  if(!comment){
    toast("Please enter your comments", "edit");
    return;
  }

  const commentWords = comment.split(/\s+/);
  if(commentWords.length > 200){
    toast("Please limit your comments to maximum 200 words", "alertTriangle");
    return;
  }

  const sanitizedComment = limitReviewWords(comment, 200);
  const loc = [city, product].filter(Boolean).join(" · ") || city || product;

  const feedbackItem = {
    name,
    contact,
    phone: !contact.includes("@") ? contact : "",
    email: contact.includes("@") ? contact : "",
    city,
    product,
    occasion: product,
    location: loc,
    stars: currentRateStars,
    title: title || "Customer Feedback",
    comment: sanitizedComment,
    reviewed: false,
    featured: false,
    createdAt: new Date().toISOString()
  };

  // 2. Also save to localStorage fallback
  try {
    const saved = JSON.parse(localStorage.getItem("aj_customer_feedback") || "[]");
    saved.unshift({ id: "fb_" + Date.now(), ...feedbackItem });
    localStorage.setItem("aj_customer_feedback", JSON.stringify(saved));
  } catch(err){}

  closeModal();

  // Trigger celebration confetti
  if(typeof confetti === "function"){
    try {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    } catch(err){}
  }

  toast("Thank you! Your feedback has been shared with our team.", "checkCircle");
}

window.openEntranceLoginModal = openEntranceLoginModal;
window.closeEntranceLoginModal = closeEntranceLoginModal;
window.toggleEntranceLoginMode = toggleEntranceLoginMode;
window.handleEntranceLogin = handleEntranceLogin;
window.proceedToCheckoutFromCart = proceedToCheckoutFromCart;
window.openRateUsModal = openRateUsModal;
window.setRatingStars = setRatingStars;
window.submitRateUsFeedback = submitRateUsFeedback;

/* =========================================================
   LIVE SOCIAL PROOF NOTIFICATION (GENUINE PURCHASES ONLY)
   - Only displays when actively browsing products (#/shop, #/product, or scrolled to products on #/home)
   - Never on entrance, never on checkout, cart, account, policy, about
   - Uses genuine completed orders from this browser's saved orders
   - If no genuine orders exist, remains hidden
   - Privacy-safe format: Someone from [City] purchased "[Product]" · [Time]
   ========================================================= */
var genuineSocialProofOrders = [];
var socialProofTimer = null;
var socialProofDismissed = false;
var socialProofInitialized = false;

function fetchGenuineOrdersForSocialProof(){
  try { genuineSocialProofOrders = (Store.orders || []).filter(o => o && Array.isArray(o.items) && o.items.length); } catch(e){}
}

function isUserBrowsingProducts(){
  const hash = window.location.hash || "#/home";
  // Strict check: NEVER show on cart, checkout, account, policy, about, faq, help, admin
  if(hash.includes("/cart") || hash.includes("/checkout") || hash.includes("/account") ||
     hash.includes("/policy") || hash.includes("/about") || hash.includes("/help") ||
     hash.includes("/faq") || hash.includes("/admin")){
    return false;
  }
  // Explicit product browsing routes
  if(hash.startsWith("#/shop") || hash.startsWith("#/product")){
    return true;
  }
  // On home page: only when scrolled into products or categories
  if(hash === "#/home" || hash === "" || hash === "#/"){
    return window.scrollY > 380;
  }
  return false;
}

function formatRelativeTime(dateStr){
  if(!dateStr) return "recently";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  if(isNaN(diffMs) || diffMs < 0) return "recently";
  const mins = Math.floor(diffMs / 60000);
  if(mins < 2) return "Just now";
  if(mins < 60) return `${mins} minutes ago`;
  const hours = Math.floor(mins / 60);
  if(hours === 1) return "1 hour ago";
  if(hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if(days === 1) return "Yesterday";
  if(days < 30) return `${days} days ago`;
  return "recently";
}

function initSocialProofNotifications(){
  fetchGenuineOrdersForSocialProof();
  if(socialProofInitialized) return;
  socialProofInitialized = true;

  // Listen to route changes
  window.addEventListener("hashchange", checkAndTriggerSocialProof);
  // Listen to scroll on homepage
  window.addEventListener("scroll", () => {
    const hash = window.location.hash || "#/home";
    if(hash === "#/home" || hash === "" || hash === "#/"){
      checkAndTriggerSocialProof();
    }
  }, { passive: true });

  // Initial check after user starts browsing
  setTimeout(checkAndTriggerSocialProof, 12000);
}

function checkAndTriggerSocialProof(){
  if(!isUserBrowsingProducts()){
    hideSocialProof();
    clearTimeout(socialProofTimer);
    socialProofTimer = null;
    return;
  }
  if(!socialProofTimer && !socialProofDismissed){
    socialProofTimer = setTimeout(showNextSocialProof, 8000);
  }
}

function showNextSocialProof(){
  if(socialProofDismissed || !isUserBrowsingProducts()){
    clearTimeout(socialProofTimer);
    socialProofTimer = null;
    return;
  }

  // Must have genuine completed orders; no fake purchases!
  if(!genuineSocialProofOrders || !genuineSocialProofOrders.length){
    return;
  }

  let mount = document.getElementById("socialProofMount");
  if(!mount){
    mount = document.createElement("div");
    mount.id = "socialProofMount";
    mount.className = "social-proof-container";
    document.body.appendChild(mount);
  }

  const order = genuineSocialProofOrders[Math.floor(Math.random() * genuineSocialProofOrders.length)];
  if(!order || !Array.isArray(order.items) || !order.items.length) return;

  const item = order.items[Math.floor(Math.random() * order.items.length)];
  const product = findProduct(item.id) || {
    id: item.id || "",
    name: item.name || "Handcrafted Favor Set",
    image: item.image || "assets/logo.png"
  };

  const rawCity = order.shippingCity || order.customer?.city || "Bangalore";
  const city = rawCity.split(",")[0].trim() || "Bangalore";
  const timeStr = formatRelativeTime(order.createdAt);

  mount.innerHTML = `
    <div class="social-proof-toast" onclick="handleSocialProofClick('${product.id}', event)">
      <button type="button" class="sp-close-btn" onclick="dismissSocialProof(event)" aria-label="Close notification" title="Close">&times;</button>
      <div class="sp-thumb">
        <img src="${product.image || IMG_FALLBACK}" alt="${escapeHtml(product.name)}" onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">
      </div>
      <div class="sp-content">
        <div class="sp-buyer">Someone from <strong>${escapeHtml(city)}</strong> purchased</div>
        <div class="sp-prod">“${escapeHtml(product.name)}”</div>
        <div class="sp-time">
          <span class="sp-dot"></span>
          <span>Verified Order · ${timeStr}</span>
        </div>
      </div>
    </div>
  `;

  const card = mount.querySelector(".social-proof-toast");
  if(card){
    requestAnimationFrame(()=>{
      card.classList.add("visible");
    });
  }

  clearTimeout(socialProofTimer);
  socialProofTimer = setTimeout(()=>{
    hideSocialProof();
    if(isUserBrowsingProducts() && !socialProofDismissed){
      const nextDelay = 22000 + Math.random() * 8000; // 22-30s interval
      socialProofTimer = setTimeout(showNextSocialProof, nextDelay);
    }
  }, 6000); // 6s duration
}

function hideSocialProof(){
  const mount = document.getElementById("socialProofMount");
  if(!mount) return;
  const card = mount.querySelector(".social-proof-toast");
  if(card){
    card.classList.remove("visible");
    setTimeout(()=>{ if(!card.classList.contains("visible")) card.remove(); }, 400);
  }
}

function dismissSocialProof(e){
  if(e && e.stopPropagation) e.stopPropagation();
  hideSocialProof();
  socialProofDismissed = true;
  clearTimeout(socialProofTimer);
  setTimeout(()=>{ socialProofDismissed = false; }, 300000); // 5 min quiet period
}

function handleSocialProofClick(productId, e){
  if(e && e.target && e.target.classList.contains("sp-close-btn")) return;
  hideSocialProof();
  if(productId) window.location.hash = `#/product?id=${productId}`;
}

window.dismissSocialProof = dismissSocialProof;
window.handleSocialProofClick = handleSocialProofClick;
window.initSocialProofNotifications = initSocialProofNotifications;
