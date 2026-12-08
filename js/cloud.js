/* =========================================================
   AJ SMILES FOR MILES — live catalogue (Firebase Firestore)

   1. Instantly paints the last-known products/categories from localStorage.
   2. After the page is up, opens a real-time Firestore listener, so anything
      added / edited / removed in /admin shows up here within a second —
      no reload needed.
   Also exposes AJ_CLOUD.saveOrder() so checkout can write orders to Firestore.
   The Firebase SDK is loaded lazily so it never delays first paint.
   ========================================================= */
(function(){
  "use strict";
  var P_KEY = "aj_products_cache_v1", C_KEY = "aj_categories_cache_v1";

  function optimize(url, w){
    if(!url || url.indexOf("res.cloudinary.com") < 0 || url.indexOf("/upload/") < 0) return url;
    if(/\/upload\/[^/]*(f_auto|q_auto|w_\d+)/.test(url)) return url;
    return url.replace("/upload/", "/upload/f_auto,q_auto,w_" + (w || 1000) + "/");
  }
  function toList(v){ return Array.isArray(v) ? v : String(v || "").split(",").map(function(t){ return t.trim(); }).filter(Boolean); }
  function millis(v){ return v && typeof v.toMillis === "function" ? v.toMillis() : (v ? +new Date(v) : 0); }

  function mapProduct(id, d){
    var imgs = (Array.isArray(d.images) ? d.images : []).map(function(i){ return typeof i === "string" ? i : (i && i.url); }).filter(Boolean).map(function(u){ return optimize(u, 1000); });
    var sizes = (Array.isArray(d.sizes) ? d.sizes : []).filter(function(s){ return s && s.size; });
    var tags = toList(d.tags);
    if(d.bestseller && tags.indexOf("bestseller") < 0) tags.push("bestseller");
    if(d.isNew && tags.indexOf("new") < 0) tags.push("new");
    var price = Number(d.price) || 0, mrp = Number(d.mrp) || price;
    var stock = Math.max(0, Number(d.stock) || 0);
    var p = {
      id: id, category: d.category || "", name: d.name || "Untitled", price: price, mrp: mrp, desc: d.desc || "",
      image: imgs[0] || "", images: imgs, tags: tags, tint: "gold",
      featuredBestseller: !!d.bestseller, featuredNew: !!d.isNew,
      stock: stock, outOfStock: d.availability === "outofstock" || stock <= 0, customizable: !!d.customizable,
      minQuantity: Math.max(1, Number(d.minQuantity) || 1), _t: millis(d.createdAt)
    };
    if(sizes.length){
      p.sizes = sizes.map(function(s){ return s.size; });
      p.sizePricing = sizes.map(function(s){ var sp = Number(s.price) || price; return { size: s.size, price: sp, mrp: Number(s.mrp) || sp }; });
      p.price = Math.min.apply(null, p.sizePricing.map(function(s){ return s.price; }));
      p.mrp = Math.max(p.mrp, p.price);
    }
    return p;
  }
  function mapCategory(id, d){
    return { id: id, name: d.name || id, tag: d.name || id, icon: "image", image: d.image || "", blurb: d.blurb || "", order: Number(d.order) || 0 };
  }

  function readCache(key){ try { var v = JSON.parse(localStorage.getItem(key) || "null"); return Array.isArray(v) ? v : null; } catch(e){ return null; } }
  function writeCache(key, v){ try { localStorage.setItem(key, JSON.stringify(v)); } catch(e){} }

  /* ---- 1. instant paint from cache ---- */
  var cachedP = readCache(P_KEY);
  if(cachedP && typeof PRODUCTS !== "undefined"){ PRODUCTS.splice.apply(PRODUCTS, [0, PRODUCTS.length].concat(cachedP)); }
  var cachedC = readCache(C_KEY);
  if(cachedC && cachedC.length && typeof SITE !== "undefined"){ SITE.categories = cachedC; }

  /* ---- 2. live listeners ---- */
  var sigP = JSON.stringify(cachedP || []), sigC = JSON.stringify(cachedC || []);
  var prevById = {};
  (cachedP || []).forEach(function(p){ prevById[p.id] = JSON.stringify(p); });

  function onProducts(snap){
    var list = [];
    snap.forEach(function(doc){
      var d = doc.data();
      if(d.active === false || d.availability === "hidden") return;
      list.push(mapProduct(doc.id, d));
    });
    list.sort(function(a, b){ return b._t - a._t; });
    var sig = JSON.stringify(list), firstLoad = !window.__productsReady;
    window.__productsReady = true;
    if(sig === sigP){ if(firstLoad && window.pruneUnavailableItems) window.pruneUnavailableItems(); if(firstLoad && window.__checkoutWaiting && window.refreshProductViews) window.refreshProductViews([]); return; }
    var changed = [], nowById = {};
    list.forEach(function(p){ var s = JSON.stringify(p); nowById[p.id] = s; if(prevById[p.id] !== s) changed.push(p.id); });
    Object.keys(prevById).forEach(function(id){ if(!(id in nowById)) changed.push(id); });
    prevById = nowById; sigP = sig;
    PRODUCTS.splice.apply(PRODUCTS, [0, PRODUCTS.length].concat(list));
    writeCache(P_KEY, list);
    if(window.pruneUnavailableItems) window.pruneUnavailableItems();
    if(window.refreshProductViews) window.refreshProductViews(changed);
  }

  function onCategories(snap){
    var list = [];
    snap.forEach(function(doc){ var d = doc.data(); if(d.active === false) return; list.push(mapCategory(doc.id, d)); });
    list.sort(function(a, b){ return a.order - b.order; });
    if(!snap.size) return; // nothing saved yet: keep the built-in categories
    var sig = JSON.stringify(list);
    if(sig === sigC) return;
    sigC = sig; SITE.categories = list; writeCache(C_KEY, list);
    if(window.refreshProductViews) window.refreshProductViews();
  }

  var initP = null;
  function init(){
    if(!initP){
      var base = window.AJ_FIREBASE_SDK;
      initP = Promise.all([import(base + "firebase-app.js"), import(base + "firebase-firestore.js")]).then(function(m){
        var app = m[0].initializeApp(window.AJ_FIREBASE_CONFIG), fs = m[1];
        return { fs: fs, db: fs.getFirestore(app) };
      });
      initP.catch(function(){ initP = null; });
    }
    return initP;
  }

  function start(){
    init().then(function(c){
      c.fs.onSnapshot(c.fs.collection(c.db, "products"), onProducts, function(err){ console.warn("[AJ] products listener:", err && err.code || err); });
      c.fs.onSnapshot(c.fs.collection(c.db, "categories"), onCategories, function(err){ console.warn("[AJ] categories listener:", err && err.code || err); });
    }).catch(function(err){ console.warn("[AJ] Firebase unavailable, showing saved catalogue.", err); });
  }

  /* Writes one order document (id = order number, so a repeat of the same order can never be created twice).
     createdAt is stamped by the server. Rejects with the Firestore error code on failure. */
  function saveOrder(order){
    var write = init().then(function(c){
      var data = Object.assign({}, order, { createdAt: c.fs.serverTimestamp() });
      return c.fs.setDoc(c.fs.doc(c.db, "orders", order.orderId), data).then(function(){
        // public tracking record (status only) — best effort; the admin panel re-creates it on the first status change if this fails
        return c.fs.setDoc(c.fs.doc(c.db, "orderStatus", order.orderId), { status: "Pending", paymentStatus: "Pending", total: Number(order.total) || 0, createdAt: c.fs.serverTimestamp(), updatedAt: c.fs.serverTimestamp() }).catch(function(e){ console.warn("[AJ] tracking record not saved:", e && e.code); });
      });
    });
    var timeout = new Promise(function(_, reject){ setTimeout(function(){ var e = new Error("The order is taking too long to save."); e.code = "deadline-exceeded"; reject(e); }, 25000); });
    return Promise.race([write, timeout]);
  }
  /* Live status of one order. cb(data) with { status, paymentStatus, total, createdAt }, or cb(null) if it doesn't exist.
     Returns a function that stops listening. */
  function watchOrderStatus(orderId, cb){
    var stop = null, dead = false;
    init().then(function(c){
      if(dead) return;
      stop = c.fs.onSnapshot(c.fs.doc(c.db, "orderStatus", String(orderId)), function(snap){
        if(!snap.exists()) return cb(null);
        var d = snap.data(), iso = function(v){ return v && v.toDate ? v.toDate().toISOString() : (v || ""); };
        cb({ status: d.status, paymentStatus: d.paymentStatus, total: d.total, createdAt: iso(d.createdAt), updatedAt: iso(d.updatedAt) });
      }, function(err){ console.warn("[AJ] order status listener:", err && err.code || err); cb(null); });
    }).catch(function(){ cb(null); });
    return function(){ dead = true; if(stop) stop(); };
  }
  /* One coupon by its code (the code is the document id). Resolves to its data, or null if it does not exist. */
  function getCoupon(code){
    return init().then(function(c){
      return c.fs.getDoc(c.fs.doc(c.db, "coupons", String(code))).then(function(s){ return s.exists() ? s.data() : null; });
    });
  }
  window.AJ_CLOUD = { saveOrder: saveOrder, watchOrderStatus: watchOrderStatus, getCoupon: getCoupon };
  if(typeof window.onCloudReady === "function") window.onCloudReady();

  function boot(){ (window.requestIdleCallback || function(f){ setTimeout(f, 150); })(start, { timeout: 1500 }); }
  if(document.readyState === "complete") boot(); else window.addEventListener("load", boot);
})();
