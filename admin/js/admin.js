/* admin app — router + pages. Every number and list comes from Firestore (see fb.js). */
(function(){
  "use strict";
  var $ = A.$, $$ = A.$$, esc = A.esc, inr = A.inr, I = A.icons;
  var DAY = 864e5, ORDER_LIMIT = 1000;
  var ORDER_STATUSES = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled"];
  var PAY_STATUSES = ["Pending", "Paid", "Failed", "Refunded"];
  var STATUS_COLOR = { Pending: "#E9A81C", Confirmed: "#3b63e6", Processing: "#0b8fb3", Shipped: "#7a4be0", Delivered: "#16A06B", Cancelled: "#C8102E" };
  var NAV = [["dashboard", "Dashboard"], ["products", "Products"], ["orders", "Orders"], ["customers", "Customers"], ["categories", "Categories"], ["coupons", "Coupons"], ["analytics", "Analytics"]];

  /* live data, filled by Firestore listeners */
  var S = { products: [], orders: [], cats: [], coupons: [], loaded: { products: false, orders: false, cats: false }, err: {} };
  var ST = { products: { q: "", cat: "", avail: "" }, orders: { q: "", status: "", pay: "" }, customers: { q: "" }, analytics: { days: 30 }, dash: { days: 14 } };
  var act = {}, current = "dashboard", params = {}, unsubs = [], authed = false, adminName = "Admin", pf = { images: [], busy: 0 }, cf = { image: "", busy: 0 };

  /* ---------- helpers ---------- */
  function badge(s){ return '<span class="badge b-' + esc(s) + '">' + esc(s) + '</span>'; }
  function slug(s){ return String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function num(v){ var n = parseFloat(v); return isNaN(n) ? 0 : n; }
  function sum(a, f){ return a.reduce(function(s, x){ return s + f(x); }, 0); }
  function field(label, name, val, o){
    o = o || {};
    var t = o.type || "text", inner;
    if(t === "textarea") inner = '<textarea name="' + name + '" ' + (o.req ? "required" : "") + ' placeholder="' + esc(o.ph || "") + '">' + esc(val) + '</textarea>';
    else if(t === "select") inner = '<select name="' + name + '">' + o.options.map(function(x){ var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? " selected" : "") + '>' + esc(l) + '</option>'; }).join("") + '</select>';
    else inner = '<input type="' + t + '" name="' + name + '" value="' + esc(val == null ? "" : val) + '" ' + (o.req ? "required" : "") + (o.min != null ? ' min="' + o.min + '"' : "") + (o.max != null ? ' max="' + o.max + '"' : "") + (o.step ? ' step="' + o.step + '"' : "") + ' placeholder="' + esc(o.ph || "") + '">';
    return '<div class="field' + (o.full ? " full" : "") + '"><label>' + esc(label) + '</label>' + inner + (o.hint ? '<small>' + esc(o.hint) + '</small>' : "") + '</div>';
  }
  function check(label, name, on){ return '<label class="check"><input type="checkbox" name="' + name + '"' + (on ? " checked" : "") + '> ' + esc(label) + '</label>'; }
  function orderDate(o){ return o.createdAt || new Date().toISOString(); }
  function pMap(){ var m = {}; S.products.forEach(function(p){ m[p.id] = p; }); return m; }
  function pimg(p){ var i = p && p.images && p.images[0]; return i ? (i.url || i) : ""; }
  function thumb(url, size){
    if(!url || url.indexOf("res.cloudinary.com") < 0 || url.indexOf("/upload/") < 0) return url;
    return url.replace("/upload/", "/upload/c_fill,w_" + size + ",h_" + size + ",f_auto,q_auto/");
  }
  function pthumb(p){ var u = pimg(p); return A.img(u ? thumb(u, 120) : ""); }
  function availOf(p){ return p.availability || (p.active === false ? "hidden" : "available"); }
  function isOut(p){ return availOf(p) === "outofstock" || (Number(p.stock) || 0) <= 0; }
  function sizePrice(p, size){
    var s = (p.sizes || []).filter(function(x){ return x.size === size; })[0];
    return s ? Number(s.price) : Number(p.price);
  }
  function notice(msg, warn){ return '<div class="notice' + (warn ? " warn" : "") + '">' + esc(msg) + '</div>'; }
  function dailyRevenue(orders, days){
    var vals = [], labels = [], now = new Date(); now.setHours(0, 0, 0, 0);
    var valid = orders.filter(function(o){ return o.status !== "Cancelled"; });
    for(var i = days - 1; i >= 0; i--){
      var s = +now - i * DAY, e = s + DAY;
      vals.push(sum(valid.filter(function(o){ var t = +new Date(orderDate(o)); return t >= s && t < e; }), function(o){ return Number(o.total) || 0; }));
      labels.push(new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" }));
    }
    return { vals: vals, labels: labels };
  }
  function topProducts(orders, limit){
    var map = {};
    orders.filter(function(o){ return o.status !== "Cancelled"; }).forEach(function(o){
      (o.items || []).forEach(function(it){
        var k = it.productId || it.name; var e = map[k] || (map[k] = { id: it.productId, name: it.name, sold: 0, revenue: 0 });
        e.sold += Number(it.qty) || 0; e.revenue += Number(it.lineTotal) || 0;
      });
    });
    return Object.keys(map).map(function(k){ return map[k]; }).sort(function(a, b){ return b.sold - a.sold; }).slice(0, limit);
  }
  function loadingOrError(key, cols){
    if(S.err[key]) return '<tr><td colspan="' + cols + '">' + notice(S.err[key]) + '</td></tr>';
    if(!S.loaded[key]) return '<tr><td colspan="' + cols + '" class="skeleton">Loading…</td></tr>';
    return "";
  }

  /* ---------- live data ---------- */
  function startData(){
    stopData();
    function bad(k){ return function(e){ console.error(k, e); S.err[k] = A.errMsg(e); S.loaded[k] = true; changed(); }; }
    unsubs.push(FB.col("products").watch(function(l){ S.products = l; S.loaded.products = true; S.err.products = null; changed(); }, bad("products")));
    unsubs.push(FB.col("categories").watch(function(l){ S.cats = l.sort(function(a, b){ return (a.order || 0) - (b.order || 0); }); S.loaded.cats = true; S.err.cats = null; changed(); }, bad("cats")));
    unsubs.push(FB.col("coupons").watch(function(l){ S.coupons = l; changed(); }, function(e){ S.err.coupons = e; changed(); }));
    unsubs.push(FB.col("orders").watch(function(l){ S.orders = l; S.loaded.orders = true; S.err.orders = null; changed(); }, bad("orders"), { orderBy: ["createdAt", "desc"], limit: ORDER_LIMIT }));
  }
  function stopData(){
    unsubs.forEach(function(u){ u(); }); unsubs = [];
    S.products = []; S.orders = []; S.cats = []; S.loaded = { products: false, orders: false, cats: false }; S.err = {};
  }
  var tick = 0;
  function changed(){ clearTimeout(tick); tick = setTimeout(function(){ var p = PAGES[current]; if(p && p.draw) p.draw(); }, 60); }

  /* =====================================================
     DASHBOARD
     ===================================================== */
  function dashHtml(){
    var qa = [["products?add=1", "Add New Product", I.plus], ["orders?status=Pending", "Review Pending Orders", I.orders], ["orders", "View All Orders", I.cart], ["categories", "Manage Categories", I.categories], ["analytics", "Open Analytics", I.analytics]]
      .map(function(q){ return '<a href="#/' + q[0] + '"><span class="qi">' + q[2] + '</span>' + q[1] + I.chev.replace('class="ico"', 'class="ico chev"') + '</a>'; }).join("");
    return '<div class="layout"><div class="stack">' +
      '<div id="dNotice"></div><div class="stats five" id="dStats"></div>' +
      '<div class="grid-2"><div class="card"><div class="card-head"><h3>Sales Overview</h3><select id="dRange" style="width:auto"><option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30">Last 30 days</option></select></div><div class="chart" id="dChart"></div><p class="muted" id="dChartNote" style="margin-top:8px"></p></div>' +
      '<div class="card"><div class="card-head"><h3>Order Status</h3></div><div id="dDonut"></div></div></div>' +
      '<div class="grid-2b"><div class="card"><div class="card-head"><h3>Recent Orders</h3><a class="link" href="#/orders">View All</a></div><div class="table-wrap"><table class="rt"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th></tr></thead><tbody id="dRecent"></tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><h3>Top Selling Products</h3><a class="link" href="#/analytics">Details</a></div><div id="dTop"></div></div></div></div>' +
      '<div class="rail"><div class="card"><div class="card-head"><h3>Quick Actions</h3></div><div class="qa">' + qa + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>Inventory</h3><a class="link" href="#/products">Manage</a></div><div id="dInv"></div></div></div></div>';
  }
  function dashMount(){
    var sel = $("#dRange"); sel.value = String(ST.dash.days);
    sel.addEventListener("change", function(){ ST.dash.days = +sel.value; dashDraw(); });
  }
  function dashDraw(){
    if(!$("#dStats")) return;
    var errs = ["products", "orders"].filter(function(k){ return S.err[k]; }).map(function(k){ return S.err[k]; });
    $("#dNotice").innerHTML = errs.length ? notice(errs[0]) : "";
    var o = S.orders, valid = o.filter(function(x){ return x.status !== "Cancelled"; });
    var rev = sum(valid, function(x){ return Number(x.total) || 0; });
    var paid = sum(valid.filter(function(x){ return payOf(x) === "Paid"; }), function(x){ return Number(x.total) || 0; });
    var pending = o.filter(function(x){ return x.status === "Pending"; }).length;
    var done = o.filter(function(x){ return x.status === "Delivered"; }).length;
    var week = o.filter(function(x){ return +new Date(orderDate(x)) >= Date.now() - 7 * DAY; }).length;
    var visible = S.products.filter(function(p){ return availOf(p) !== "hidden"; }).length;
    var lo = S.loaded.orders, lp = S.loaded.products;
    function stat(cls, ic, label, val, sub){ return '<div class="stat ' + cls + '"><div class="bubble">' + ic + '</div><div><small>' + label + '</small><b>' + val + '</b><small class="sub">' + sub + '</small></div></div>'; }
    $("#dStats").innerHTML =
      stat("t-orange", I.products, "Total Products", lp ? S.products.length : "…", lp ? visible + " visible in store" : "") +
      stat("t-blue", I.box, "Total Orders", lo ? o.length : "…", lo ? week + " in the last 7 days" : "") +
      stat("t-purple", I.orders, "Pending Orders", lo ? pending : "…", "Waiting for confirmation") +
      stat("t-green", I.check, "Completed Orders", lo ? done : "…", "Delivered") +
      stat("t-blue", I.rupee, "Revenue", lo ? inr(rev) : "…", lo ? inr(paid) + " paid · excludes cancelled" : "");

    var r = dailyRevenue(o, ST.dash.days);
    $("#dChart").innerHTML = A.lineChart(r.vals, r.labels, $("#dChart").clientWidth);
    var inRange = valid.filter(function(x){ return +new Date(orderDate(x)) >= Date.now() - ST.dash.days * DAY; });
    $("#dChartNote").textContent = !lo ? "Loading orders…" : (o.length ? inr(sum(inRange, function(x){ return Number(x.total) || 0; })) + " from " + inRange.length + " order" + (inRange.length === 1 ? "" : "s") + " in the last " + ST.dash.days + " days." : "No orders yet — sales will appear here as soon as customers check out.");

    var counts = {}; ORDER_STATUSES.forEach(function(s){ counts[s] = 0; });
    o.forEach(function(x){ if(counts[x.status] != null) counts[x.status]++; });
    var segs = ORDER_STATUSES.map(function(s){ return { label: s, value: counts[s], color: STATUS_COLOR[s] }; });
    $("#dDonut").innerHTML = '<div class="donut-wrap">' + A.donut(segs, String(o.length), "Total Orders") + '<div class="legend">' + segs.map(function(s){ return '<div><i style="background:' + s.color + '"></i><span>' + s.label + '</span><b>' + s.value + '</b><em>' + (o.length ? Math.round(s.value / o.length * 100) + "%" : "0%") + '</em></div>'; }).join("") + '</div></div>';

    $("#dRecent").innerHTML = loadingOrError("orders", 5) || o.slice(0, 6).map(function(x){
      var c = x.customer || {};
      return '<tr class="row-click" data-act="viewOrder" data-id="' + esc(x.id) + '"><td><b>#' + esc(x.id) + '</b></td><td>' + esc(c.name) + '</td><td class="muted">' + A.dateTime(orderDate(x)) + '</td><td>' + inr(x.total) + '</td><td>' + badge(x.status) + '</td></tr>';
    }).join("") || '<tr><td colspan="5" class="empty">No orders yet.</td></tr>';

    var pm = pMap(), tops = topProducts(o, 5), mx = tops.length ? tops[0].sold : 1;
    $("#dTop").innerHTML = tops.map(function(t){ var p = pm[t.id]; return '<div class="top-item">' + pthumb(p) + '<div class="grow"><b>' + esc(t.name) + '</b><small>' + t.sold + ' sold · ' + inr(t.revenue) + '</small><div class="progress"><i style="width:' + Math.round(t.sold / mx * 100) + '%"></i></div></div></div>'; }).join("") || '<p class="empty">' + (lo ? "No sales yet." : "Loading…") + '</p>';

    var shown = S.products.filter(function(p){ return availOf(p) !== "hidden"; });
    var out = shown.filter(isOut), low = shown.filter(function(p){ var s = Number(p.stock) || 0; return s > 0 && s <= 5 && !isOut(p); });
    var watch = out.concat(low).slice(0, 6);
    $("#dInv").innerHTML = '<div class="legend" style="margin-bottom:10px"><div><i style="background:#16A06B"></i><span>Healthy</span><b>' + (shown.length - out.length - low.length) + '</b></div><div><i style="background:#E9A81C"></i><span>Low stock (≤ 5)</span><b>' + low.length + '</b></div><div><i style="background:#C8102E"></i><span>Out of stock</span><b>' + out.length + '</b></div></div>' +
      (watch.length ? watch.map(function(p){ return '<div class="top-item">' + pthumb(p) + '<div class="grow"><b>' + esc(p.name) + '</b><small>' + (isOut(p) ? "Out of stock" : (Number(p.stock) || 0) + " left") + '</small></div><button class="btn sm" data-act="editProduct" data-id="' + esc(p.id) + '">Restock</button></div>'; }).join("") : '<p class="empty">' + (lp ? (S.products.length ? "All products are well stocked." : "No products yet.") : "Loading…") + '</p>');
  }

  /* =====================================================
     PRODUCTS
     ===================================================== */
  /* An order paid through Razorpay (payment checked by our server at checkout) shows as Paid straight away. */
  function payOf(o){
    var s = o.paymentStatus || "Pending", p = o.payment || {};
    if(s === "Pending" && p.gateway === "razorpay" && p.serverVerified === true && /^pay_[A-Za-z0-9]+$/.test(String(p.razorpayPaymentId || ""))) return "Paid";
    return s;
  }
  function productsHtml(){
    return '<div class="card"><div class="toolbar"><input type="search" id="pq" class="grow" placeholder="Search products…" value="' + esc(ST.products.q) + '">' +
      '<select id="pcat"><option value="">All categories</option></select>' +
      '<select id="pav"><option value="">Any availability</option><option value="available">Available</option><option value="outofstock">Out of stock</option><option value="hidden">Hidden</option></select>' +
      '<button class="btn primary" data-act="addProduct">+ Add Product</button></div><p class="muted" id="pcount" style="margin-bottom:10px"></p>' +
      '<div class="table-wrap"><table class="rt"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Availability</th><th class="right">Actions</th></tr></thead><tbody id="pbody"></tbody></table></div></div>';
  }
  function productsMount(){
    $("#pav").value = ST.products.avail;
    if(params.add){ delete params.add; act.addProduct(); }
  }
  function productsDraw(){
    var body = $("#pbody"); if(!body) return;
    var sig = S.cats.map(function(c){ return c.id + c.name; }).join("|"), sel = $("#pcat");
    if(sel.dataset.sig !== sig){
      sel.dataset.sig = sig;
      sel.innerHTML = '<option value="">All categories</option>' + S.cats.map(function(c){ return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join("");
      sel.value = ST.products.cat;
    }
    var gate = loadingOrError("products", 6); if(gate){ body.innerHTML = gate; return; }
    var cm = {}; S.cats.forEach(function(c){ cm[c.id] = c.name; });
    var q = ST.products.q.toLowerCase().trim(), cat = ST.products.cat, av = ST.products.avail;
    var list = S.products.filter(function(p){
      return (!q || (p.name || "").toLowerCase().indexOf(q) > -1) && (!cat || p.category === cat) && (!av || (av === "outofstock" ? isOut(p) && availOf(p) !== "hidden" : availOf(p) === av));
    }).sort(function(a, b){ return new Date(b.createdAt || 0) - new Date(a.createdAt || 0); });
    $("#pcount").textContent = list.length + " of " + S.products.length + " products";
    body.innerHTML = list.map(function(p){
      var stock = Number(p.stock) || 0, a = availOf(p), n = (p.images && p.images.length) || 0;
      var disc = p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
      return '<tr><td><div class="cell-prod">' + pthumb(p) + '<div><b>' + esc(p.name) + '</b><div class="muted">' + ((p.sizes && p.sizes.length) ? p.sizes.length + " sizes" : "Single size") + ' · ' + n + ' photo' + (n === 1 ? "" : "s") + '</div></div></div></td><td>' + esc(cm[p.category] || p.category || "—") + '</td>' +
        '<td><b>' + inr(p.price) + '</b>' + (disc ? ' <s class="muted">' + inr(p.mrp) + '</s> <span class="badge b-Paid">' + disc + '% off</span>' : "") + '</td>' +
        '<td>' + stock + (stock === 0 ? "" : (stock <= 5 ? ' <span class="badge b-low">Low</span>' : "")) + '</td>' +
        '<td>' + (a === "hidden" ? badge("hidden") : (isOut(p) ? '<span class="badge b-Cancelled">Out of stock</span>' : '<span class="badge b-Paid">Available</span>')) + '</td>' +
        '<td><div class="actions"><button class="icon-btn" title="Edit" data-act="editProduct" data-id="' + esc(p.id) + '">' + I.edit + '</button><button class="icon-btn" title="Duplicate" aria-label="Duplicate" data-act="duplicateProduct" data-id="' + esc(p.id) + '">' + I.copy + '</button><button class="icon-btn danger" title="Delete" data-act="delProduct" data-id="' + esc(p.id) + '">' + I.trash + '</button></div></td></tr>';
    }).join("") || '<tr><td colspan="6" class="empty">' + (S.products.length ? "No products match your filters." : "No products yet — click “+ Add Product” to add your first one.") + '</td></tr>';
  }

  function drawPfImgs(){
    var el = $("#pfImgs"); if(!el) return;
    el.innerHTML = pf.images.map(function(im, i){
      if(im.up) return '<div class="pimg up">' + im.pct + '%</div>';
      return '<div class="pimg"><img src="' + esc(thumb(im.url, 160)) + '" alt="">' + (i === 0 ? '<span class="cover">COVER</span>' : '<button type="button" class="mk" data-act="pfCover" data-i="' + i + '">Make cover</button>') + '<button type="button" class="x" data-act="pfRemoveImg" data-i="' + i + '" aria-label="Remove photo">✕</button></div>';
    }).join("") || '<span class="muted">No photos yet</span>';
  }
  function pfUpload(files){
    Array.prototype.forEach.call(files, function(file){
      var slot = { up: true, pct: 0 }; pf.images.push(slot); pf.busy++; drawPfImgs();
      FB.uploadImage(file, function(p){ slot.pct = p; drawPfImgs(); }).then(function(r){
        var i = pf.images.indexOf(slot); if(i > -1) pf.images[i] = r;
      }).catch(function(e){
        var i = pf.images.indexOf(slot); if(i > -1) pf.images.splice(i, 1); A.toast(A.errMsg(e), true);
      }).then(function(){ pf.busy--; drawPfImgs(); });
    });
  }
  function sizeRow(s){
    s = s || {};
    return '<div class="size-row"><input type="text" name="sz" value="' + esc(s.size || "") + '" placeholder="Size, e.g. 8 × 10 in"><input type="number" min="0" name="sp" value="' + esc(s.price || "") + '" placeholder="Price ₹"><input type="number" min="0" name="sm" value="' + esc(s.mrp || "") + '" placeholder="MRP ₹"><button type="button" class="icon-btn danger" data-act="pfRemoveSize" title="Remove size">✕</button></div>';
  }
  function syncPrice(form, from){
    var mrp = num(form.mrp.value), disc = Math.min(95, Math.max(0, num(form.discount.value))), price = num(form.price.value);
    if(from === "price"){ form.discount.value = mrp > 0 && price > 0 && price < mrp ? Math.round((1 - price / mrp) * 100) : 0; }
    else if(mrp > 0){ form.price.value = Math.round(mrp * (1 - disc / 100)); }
  }

  function productForm(p, opts){
    p = p || {};
    var dup = !!(opts && opts.dup);
    pf = { images: (p.images || []).map(function(i){ return typeof i === "string" ? { url: i } : i; }), busy: 0 };
    var cats = S.cats, avail = p.id ? availOf(p) : "available";
    var disc = p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
    A.modal({ title: p.id ? "Edit Product" : (dup ? "Duplicate Product" : "Add New Product"), form: true, submit: p.id ? "Save Changes" : "Add Product", focus: false,
      body: (dup ? '<p class="muted" style="margin-bottom:12px">Copied from “' + esc(opts.from) + '”. Change whatever is different (name, photos, price, stock…) and press Add Product — the original is not touched.</p>' : "") + '<div class="form-grid">' + field("Product name", "name", p.name, { req: 1, full: 1 }) +
        field("Category", "category", p.category || (cats[0] && cats[0].id), { type: "select", options: cats.length ? cats.map(function(c){ return [c.id, c.name]; }) : [["", "No categories yet"]] }) +
        field("Availability", "availability", avail, { type: "select", options: [["available", "Available"], ["outofstock", "Out of stock"], ["hidden", "Hidden from store"]] }) +
        field("MRP / original price (₹)", "mrp", p.mrp, { type: "number", min: 0, step: "any" }) + field("Discount (%)", "discount", disc, { type: "number", min: 0, max: 95 }) +
        field("Selling price (₹)", "price", p.price, { type: "number", min: 0, step: "any", hint: "Auto-calculated from MRP and discount — you can also type it directly. With sizes, each size has its own price below." }) +
        field("Stock quantity", "stock", p.stock != null ? p.stock : 0, { type: "number", min: 0 }) +
        '<div class="field full"><label>Photos</label><div class="img-grid" id="pfImgs"></div><div><label class="btn sm" for="pfFile" style="cursor:pointer">+ Upload photos</label><input type="file" id="pfFile" accept="image/*" multiple hidden></div><small>Uploaded to Cloudinary. The first photo is the cover shown in the store.</small></div>' +
        '<div class="field full"><label>Sizes &amp; prices (optional)</label><div id="pfSizes">' + (p.sizes || []).map(sizeRow).join("") + '</div><div><button type="button" class="btn sm" data-act="pfAddSize">+ Add size</button></div><small>Each size can have its own price; the store shows the lowest price on cards.</small></div>' +
        field("Description", "desc", p.desc, { type: "textarea", full: 1 }) +
        field("Tags (comma separated)", "tags", Array.isArray(p.tags) ? p.tags.join(", ") : (p.tags || "")) + field("Minimum order quantity", "minQuantity", p.minQuantity || 1, { type: "number", min: 1 }) +
        '<div class="field full"><div class="checks">' + check("Bestseller", "bestseller", p.bestseller) + check("New arrival", "isNew", p.isNew) + check("Customisable (names / photos)", "customizable", p.customizable) + '</div></div></div>',
      onSubmit: async function(v, form){
        if(pf.busy){ A.toast("Photos are still uploading — please wait a moment.", true); return false; }
        var sizes = $$(".size-row", form).map(function(r){
          return { size: r.querySelector("[name=sz]").value.trim(), price: num(r.querySelector("[name=sp]").value), mrp: num(r.querySelector("[name=sm]").value) };
        }).filter(function(s){ return s.size; });
        var price = num(v.price), mrp = num(v.mrp);
        if(sizes.length){
          sizes.forEach(function(s){ if(!s.price) s.price = price; });
          if(sizes.some(function(s){ return !(s.price > 0); })){ A.toast("Enter a price for every size.", true); return false; }
          sizes.forEach(function(s){ if(!s.mrp || s.mrp < s.price) s.mrp = s.price; });
          price = Math.min.apply(null, sizes.map(function(s){ return s.price; }));
        } else if(!(price > 0)){ A.toast("Enter a selling price.", true); return false; }
        if(!mrp || mrp < price) mrp = price;
        var name = v.name.trim(); if(!name){ A.toast("Enter a product name.", true); return false; }
        var rec = {
          name: name, category: v.category, price: price, mrp: mrp, discount: mrp > price ? Math.round((1 - price / mrp) * 100) : 0,
          desc: v.desc, stock: Math.max(0, Math.round(num(v.stock))), availability: v.availability, active: v.availability !== "hidden",
          tags: v.tags.split(",").map(function(t){ return t.trim(); }).filter(Boolean), minQuantity: Math.max(1, Math.round(num(v.minQuantity)) || 1),
          images: pf.images.filter(function(i){ return !i.up; }), sizes: sizes,
          bestseller: v.bestseller, isNew: v.isNew, customizable: v.customizable
        };
        if(p.id){ await FB.col("products").update(p.id, rec); A.toast("Product saved — live on the store"); }
        else { await FB.col("products").add(rec); A.toast("Product added — live on the store"); }
      } });
    drawPfImgs();
    var first = $("#modalRoot input[name=name]"); if(first){ first.focus(); if(dup) first.select(); }
  }
  /* =====================================================
     COUPONS
     ===================================================== */
  function couponsHtml(){
    return '<div class="card"><div class="toolbar"><div class="grow muted">Customers type the code in the checkout. A code works only while it is active and not expired.</div><button class="btn primary" data-act="addCoupon">+ Add Coupon</button></div>' +
      '<div class="table-wrap"><table class="rt"><thead><tr><th>Code</th><th>Discount</th><th>Minimum order</th><th>Expires</th><th>Used</th><th>Status</th><th class="right">Actions</th></tr></thead><tbody id="cpbody"></tbody></table></div></div>';
  }
  function couponLabel(c){ return c.type === "flat" ? inr(c.value) + " off" : (Number(c.value) || 0) + "% off" + (Number(c.maxDiscount) > 0 ? " (up to " + inr(c.maxDiscount) + ")" : ""); }
  function couponExpired(c){ return !!(c.expiresAt && String(c.expiresAt).slice(0, 10) < new Date().toISOString().slice(0, 10)); }
  function couponsDraw(){
    var body = $("#cpbody"); if(!body) return;
    if(S.err.coupons){ body.innerHTML = '<tr><td colspan="7" class="empty">Could not load coupons (' + esc(A.errMsg(S.err.coupons)) + '). Publish the latest Firestore rules and refresh.</td></tr>'; return; }
    var used = {}; S.orders.forEach(function(o){ var p = o.payment || {}; if(p.couponCode && o.status !== "Cancelled"){ used[p.couponCode] = (used[p.couponCode] || 0) + 1; } });
    var list = S.coupons.slice().sort(function(a, b){ return String(a.id).localeCompare(String(b.id)); });
    body.innerHTML = list.map(function(c){
      var st = c.active === false ? '<span class="badge b-Cancelled">Off</span>' : (couponExpired(c) ? '<span class="badge b-Cancelled">Expired</span>' : '<span class="badge b-Paid">Active</span>');
      return '<tr><td><b>' + esc(c.id) + '</b></td><td>' + esc(couponLabel(c)) + '</td><td>' + (Number(c.minOrder) > 0 ? inr(c.minOrder) : "—") + '</td><td>' + (c.expiresAt ? esc(String(c.expiresAt).slice(0, 10)) : "No expiry") + '</td><td>' + (used[c.id] || 0) + '</td><td>' + st + '</td>' +
        '<td><div class="actions"><button class="icon-btn" title="Edit" data-act="editCoupon" data-id="' + esc(c.id) + '">' + I.edit + '</button><button class="icon-btn danger" title="Delete" data-act="delCoupon" data-id="' + esc(c.id) + '">' + I.trash + '</button></div></td></tr>';
    }).join("") || '<tr><td colspan="7" class="empty">No coupons yet — click “+ Add Coupon”.</td></tr>';
  }
  function couponForm(c){
    c = c || {}; var isNew = !c.id;
    A.modal({ title: isNew ? "Add Coupon" : "Edit Coupon", form: true, submit: isNew ? "Add Coupon" : "Save Changes", focus: false,
      body: '<div class="form-grid">' +
        (isNew ? field("Coupon code", "code", "", { req: 1, hint: "Letters, numbers, - or _ (3–20). Customers type it at checkout." }) : '<div class="field"><label>Coupon code</label><div><b>' + esc(c.id) + '</b></div></div>') +
        field("Discount type", "type", c.type === "flat" ? "flat" : "percent", { type: "select", options: [["percent", "Percentage (%)"], ["flat", "Fixed amount (₹)"]] }) +
        field("Discount value", "value", c.value != null ? c.value : "", { type: "number", min: 1, step: "any", req: 1, hint: "% off, or ₹ off for a fixed amount." }) +
        field("Maximum discount (₹) — percentage only", "maxDiscount", c.maxDiscount || "", { type: "number", min: 0, hint: "Optional cap, e.g. 20% off up to ₹200." }) +
        field("Minimum order amount (₹)", "minOrder", c.minOrder || "", { type: "number", min: 0 }) +
        field("Expiry date", "expiresAt", c.expiresAt ? String(c.expiresAt).slice(0, 10) : "", { type: "date", hint: "Leave empty for no expiry." }) +
        '<div class="field full"><div class="checks">' + check("Active", "active", c.active !== false) + '</div></div></div>',
      onSubmit: async function(v){
        var code = isNew ? String(v.code || "").trim().toUpperCase() : c.id;
        if(!/^[A-Z0-9_-]{3,20}$/.test(code)){ A.toast("Code must be 3–20 letters, numbers, - or _.", true); return false; }
        if(isNew && S.coupons.some(function(x){ return x.id === code; })){ A.toast("That code already exists.", true); return false; }
        var type = v.type === "flat" ? "flat" : "percent", value = num(v.value);
        if(!(value > 0) || (type === "percent" && value > 100)){ A.toast(type === "percent" ? "Enter a percentage between 1 and 100." : "Enter an amount above 0.", true); return false; }
        var rec = { type: type, value: value, maxDiscount: type === "percent" ? Math.max(0, num(v.maxDiscount)) : 0, minOrder: Math.max(0, num(v.minOrder)), expiresAt: String(v.expiresAt || "").trim(), active: !!v.active };
        if(isNew){ rec.id = code; await FB.col("coupons").add(rec); A.toast("Coupon " + code + " added"); }
        else { await FB.col("coupons").update(c.id, rec); A.toast("Coupon saved"); }
      } });
  }
  act.addCoupon = function(){ couponForm(); };
  act.editCoupon = function(el){ var c = S.coupons.filter(function(x){ return x.id === el.dataset.id; })[0]; if(c) couponForm(c); };
  act.delCoupon = function(el){
    var c = S.coupons.filter(function(x){ return x.id === el.dataset.id; })[0]; if(!c) return;
    A.confirm('Delete the coupon "' + c.id + '"? Orders that already used it keep their discount.', async function(){ await FB.col("coupons").remove(c.id); A.toast("Coupon deleted"); });
  };

  function prodById(id){ return S.products.filter(function(x){ return x.id === id; })[0]; }
  act.addProduct = function(){ productForm(); };
  act.editProduct = function(el){ var p = prodById(el.dataset.id); if(p) productForm(p); };
  /* Duplicate: opens the "add product" form pre-filled with this product's details (same photos, sizes, price...). Nothing is saved until Add Product is pressed. */
  act.duplicateProduct = function(el){
    var p = prodById(el.dataset.id); if(!p) return;
    var copy = JSON.parse(JSON.stringify(p));
    delete copy.id; delete copy.createdAt; delete copy.updatedAt;
    copy.name = (p.name || "Product") + " (Copy)";
    productForm(copy, { dup: true, from: p.name });
  };
  act.delProduct = function(el){
    var p = prodById(el.dataset.id); if(!p) return;
    A.confirm('Delete "' + p.name + '" from the store? Existing orders keep their own copy of the item details. This cannot be undone.', async function(){ await FB.col("products").remove(p.id); A.toast("Product deleted"); });
  };
  act.togglePass = function(el){
    var inp = $("#lgPass"), show = inp.type === "password";
    inp.type = show ? "text" : "password";
    el.classList.toggle("on", show); el.setAttribute("aria-label", show ? "Hide password" : "Show password");
  };
  act.pfAddSize = function(){ $("#pfSizes").insertAdjacentHTML("beforeend", sizeRow()); };
  act.pfRemoveSize = function(el){ el.closest(".size-row").remove(); };
  act.pfRemoveImg = function(el){ pf.images.splice(+el.dataset.i, 1); drawPfImgs(); };
  act.pfCover = function(el){ var i = +el.dataset.i, im = pf.images.splice(i, 1)[0]; pf.images.unshift(im); drawPfImgs(); };

  /* =====================================================
     ORDERS
     ===================================================== */
  function ordersHtml(){
    return '<div class="card"><div class="toolbar"><input type="search" id="oq" class="grow" placeholder="Search order ID, name or phone…" value="' + esc(ST.orders.q) + '">' +
      '<select id="ost"><option value="">All statuses</option>' + ORDER_STATUSES.map(function(s){ return '<option>' + s + '</option>'; }).join("") + '</select>' +
      '<select id="opay"><option value="">All payments</option>' + PAY_STATUSES.map(function(s){ return '<option>' + s + '</option>'; }).join("") + '</select></div>' +
      '<p class="muted" id="ocount" style="margin-bottom:10px"></p>' +
      '<div class="table-wrap"><table class="rt"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th class="right">Actions</th></tr></thead><tbody id="obody"></tbody></table></div></div>';
  }
  function ordersMount(){
    if(params.status){ ST.orders.status = params.status; }
    $("#ost").value = ST.orders.status; $("#opay").value = ST.orders.pay;
  }
  function ordersDraw(){
    var body = $("#obody"); if(!body) return;
    var gate = loadingOrError("orders", 8); if(gate){ body.innerHTML = gate; return; }
    var q = ST.orders.q.toLowerCase().trim(), st = ST.orders.status, py = ST.orders.pay;
    var list = S.orders.filter(function(o){
      var c = o.customer || {}, hay = (o.id + " " + (c.name || "") + " " + (c.phone || "") + " " + (c.email || "")).toLowerCase();
      return (!q || hay.indexOf(q) > -1) && (!st || o.status === st) && (!py || payOf(o) === py);
    });
    $("#ocount").textContent = list.length + " of " + S.orders.length + " orders" + (S.orders.length >= ORDER_LIMIT ? " (showing the latest " + ORDER_LIMIT + ")" : "");
    body.innerHTML = list.slice(0, 200).map(function(o){
      var c = o.customer || {}, pm = (o.payment && o.payment.method) || "";
      var np = orderPhotos(o).length;
      return '<tr class="row-click" data-act="viewOrder" data-id="' + esc(o.id) + '"><td><b>#' + esc(o.id) + '</b>' + (np ? '<div class="muted">📷 ' + np + ' photo' + (np === 1 ? "" : "s") + '</div>' : "") + '</td><td>' + esc(c.name) + '<div class="muted">' + esc(c.phone) + '</div></td><td class="muted">' + A.dateTime(orderDate(o)) + '</td><td>' + sum(o.items || [], function(i){ return Number(i.qty) || 0; }) + '</td><td><b>' + inr(o.total) + '</b></td>' +
        '<td>' + badge(payOf(o)) + '<div class="muted">' + esc(pm) + '</div></td><td>' + badge(o.status) + '</td>' +
        '<td><div class="actions"><button class="btn sm" data-act="viewOrder" data-id="' + esc(o.id) + '">View</button></div></td></tr>';
    }).join("") || '<tr><td colspan="8" class="empty">' + (S.orders.length ? "No orders match your filters." : "No orders yet. Orders placed on your store appear here instantly.") + '</td></tr>';
  }

  /* Customer-uploaded photos. Orders are written by the public, so only real Cloudinary https links are ever turned into <img>/<a>. */
  function orderPhotos(o){
    return (Array.isArray(o.photos) ? o.photos : (o.customer && Array.isArray(o.customer.photos) ? o.customer.photos : [])).map(function(ph){ return typeof ph === "string" ? { url: ph } : ph; })
      .filter(function(ph){ return ph && /^https:\/\/res\.cloudinary\.com\//.test(String(ph.url || "")); }).slice(0, 10);
  }
  function photoName(o, i){ return String(o.id).replace(/[^A-Za-z0-9]/g, "") + "_photo" + (i + 1); }
  function downloadUrl(url, name){ return url.indexOf("/upload/") > -1 ? url.replace("/upload/", "/upload/fl_attachment:" + name + "/") : url; }
  act.dlAllPhotos = function(el){
    var o = S.orders.filter(function(x){ return x.id === el.dataset.id; })[0]; if(!o) return;
    orderPhotos(o).forEach(function(ph, i){
      setTimeout(function(){
        var a = document.createElement("a"); a.href = downloadUrl(ph.url, photoName(o, i)); a.rel = "noopener"; a.style.display = "none";
        document.body.appendChild(a); a.click(); a.remove();
      }, i * 700);
    });
  };
  /* "Your order has been shipped" email (EmailJS). Sent once, only when an order is moved to Shipped, and only if the customer gave an email. */
  async function sendShippedEmail(o, message){
    var cfg = window.AJ_EMAILJS || {}, c = o.customer || {}, to = String(c.email || "").trim();
    if(o.shippedEmailAt) return { skipped: "already" };
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { skipped: "noemail" };
    if(!window.emailjs || !cfg.publicKey || !cfg.serviceId || !cfg.shippedTemplateId) throw new Error("The email service is not set up.");
    var items = (o.items || []).map(function(i){ return i.name + (i.size ? " (" + i.size + ")" : "") + " × " + i.qty; }).join(", ");
    var addr = [c.address, c.city, c.state].filter(Boolean).join(", ") + (c.pincode ? " - " + c.pincode : "");
    await window.emailjs.send(cfg.serviceId, cfg.shippedTemplateId, {
      to_email: to, email: to, customer_name: c.name || "there", order_id: o.id, items: items, order_total: inr(o.total), delivery_address: addr,
      track_url: String(cfg.siteUrl || "").replace(/\/$/, "") + "/#/track?id=" + encodeURIComponent(o.id),
      custom_message: String(message || cfg.defaultMessage || "").trim() || cfg.defaultMessage || "",
      whatsapp_url: cfg.whatsappUrl || "", shop_phone: cfg.shopPhone || "", shop_email: cfg.shopEmail || ""
    }, cfg.publicKey);
    await FB.col("orders").update(o.id, { shippedEmailAt: new Date().toISOString(), shippedEmailTo: to });
    return { sent: true, to: to };
  }
  act.viewOrder = function(el){
    var o = S.orders.filter(function(x){ return x.id === el.dataset.id; })[0];
    if(!o){ A.toast("Order not found", true); return; }
    var c = o.customer || {}, pm = pMap(), flags = [];
    var calc = sum(o.items || [], function(i){ return Number(i.lineTotal) || 0; });
    if(Math.abs(calc + (Number(o.shippingCharge) || 0) - (Number((o.payment || {}).couponDiscount) || 0) - (Number(o.total) || 0)) > 1) flags.push("The order total (" + inr(o.total) + ") does not match its items + shipping (" + inr(calc + (Number(o.shippingCharge) || 0)) + "). Check before confirming.");
    var rows = (o.items || []).map(function(i){
      var p = pm[i.productId], cur = p ? sizePrice(p, i.size) : null, diff = cur != null && Math.abs(cur - Number(i.unitPrice)) > 0.5;
      if(diff) flags.push('"' + i.name + '" was ordered at ' + inr(i.unitPrice) + " but the catalogue price is now " + inr(cur) + ".");
      return '<tr><td><div class="cell-prod">' + pthumb(p) + '<div><b>' + esc(i.name) + '</b>' + (i.size ? '<div class="muted">' + esc(i.size) + '</div>' : "") + (i.note ? '<div class="muted">Note: ' + esc(i.note) + '</div>' : "") + (!p ? '<span class="flag">product removed</span>' : "") + '</div></div></td><td>' + i.qty + '</td><td>' + inr(i.unitPrice) + '</td><td class="right">' + inr(i.lineTotal) + '</td></tr>';
    }).join("");
    var hist = (o.history || []).slice().reverse().map(function(h){ return '<div><b>' + esc(h.kind === "payment" ? "Payment → " : "Order → ") + esc(h.value) + '</b> · ' + A.dateTime(h.at) + ' · ' + esc(h.by || "") + '</div>'; }).join("");
    var wa = String(c.phone || "").replace(/\D/g, ""); if(wa.length === 10) wa = "91" + wa;
    var pay = o.payment || {};
    var photos = orderPhotos(o);
    var photoHtml = photos.length ? '<div class="section-title">Customer photos (' + photos.length + ')</div><div class="order-photos">' + photos.map(function(ph, i){
      var nm = photoName(o, i);
      return '<div class="ophoto"><a href="' + esc(ph.url) + '" target="_blank" rel="noopener" title="Open full size"><img src="' + esc(thumb(ph.url, 360)) + '" alt="Customer photo ' + (i + 1) + '" loading="lazy"></a>' +
        '<a class="btn sm" href="' + esc(downloadUrl(ph.url, nm)) + '" rel="noopener">⬇ Download</a></div>';
    }).join("") + '</div>' + (photos.length > 1 ? '<button type="button" class="btn sm" data-act="dlAllPhotos" data-id="' + esc(o.id) + '" style="margin-top:10px">⬇ Download all ' + photos.length + ' photos</button>' : "") : "";
    A.modal({ title: "Order #" + o.id, form: true, submit: "Save changes", focus: false,
      body: (flags.length ? '<div class="notice warn">' + flags.map(esc).join("<br>") + '</div>' : "") +
        '<dl class="kv"><dt>Placed</dt><dd>' + A.dateTime(orderDate(o)) + '</dd><dt>Customer</dt><dd>' + esc(c.name) + '</dd><dt>Phone</dt><dd><a class="link" href="tel:+' + esc(wa) + '">' + esc(c.phone) + '</a> · <a class="link" target="_blank" rel="noopener" href="https://wa.me/' + esc(wa) + '">WhatsApp</a></dd>' +
        (c.email ? '<dt>Email</dt><dd><a class="link" href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a></dd>' : "") +
        '<dt>Delivery address</dt><dd>' + esc(c.address) + ', ' + esc(c.city) + ', ' + esc(c.state) + ' – ' + esc(c.pincode) + '</dd>' +
        '<dt>Payment method</dt><dd>' + esc(pay.method || "—") + (pay.razorpayPaymentId && /^pay_[A-Za-z0-9]+$/.test(pay.razorpayPaymentId)
          ? '<div class="muted">Razorpay (auto-captured) · <a class="link" target="_blank" rel="noopener" href="https://dashboard.razorpay.com/app/payments/' + esc(pay.razorpayPaymentId) + '">' + esc(pay.razorpayPaymentId) + '</a></div>'
          : (pay.reference ? '<div class="muted">Reference given by customer: ' + esc(pay.reference) + '</div>' : "")) + '</dd>' +
        (pay.couponCode ? '<dt>Coupon</dt><dd>' + esc(pay.couponCode) + ' (−' + inr(pay.couponDiscount) + ')</dd>' : "") +
        (o.customization ? '<dt>Customer instructions</dt><dd class="cust-note">' + esc(o.customization) + '</dd>' : "") +
        '<dt>Stock</dt><dd>' + (o.stockDeducted ? "Deducted from inventory" : "Not deducted yet (deducted when confirmed)") + '</dd></dl>' +
        photoHtml + '<div class="section-title">Items</div><div class="table-wrap"><table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th class="right">Amount</th></tr></thead><tbody>' + rows +
        '<tr><td colspan="3" class="right muted">Subtotal</td><td class="right">' + inr(o.subtotal) + '</td></tr><tr><td colspan="3" class="right muted">Shipping</td><td class="right">' + inr(o.shippingCharge) + '</td></tr>' +
        ((o.payment || {}).couponDiscount ? '<tr><td colspan="3" class="right muted">Coupon (' + esc(o.payment.couponCode) + ')</td><td class="right">−' + inr(o.payment.couponDiscount) + '</td></tr>' : "") + '<tr><td colspan="3" class="right"><b>Total</b></td><td class="right"><b>' + inr(o.total) + '</b></td></tr></tbody></table></div>' +
        '<div class="section-title">Update</div><div class="form-grid">' +
        field("Order status", "status", o.status, { type: "select", options: ORDER_STATUSES, hint: "Confirming deducts stock once; cancelling a confirmed order returns it." }) +
        field("Payment status", "paymentStatus", payOf(o), { type: "select", options: PAY_STATUSES }) +
        field("Message to customer (emailed when you mark the order Shipped)", "shipMsg", (window.AJ_EMAILJS && window.AJ_EMAILJS.defaultMessage) || "", { type: "textarea", full: 1 }) + '</div>' +
        (hist ? '<div class="section-title">History</div><div class="hist">' + hist + '</div>' : ""),
      onSubmit: async function(v){
        var sChanged = v.status !== o.status, pChanged = v.paymentStatus !== (o.paymentStatus || "Pending");
        if(!sChanged && !pChanged){ A.toast("Nothing was changed."); return false; }
        var msgs = [];
        if(sChanged){
          var r = await FB.setOrderStatus(o.id, v.status, adminName);
          msgs.push("Order marked " + v.status + (r.deducted ? " — stock deducted" : "") + (r.restored ? " — stock returned" : ""));
          (r.warnings || []).forEach(function(w){ A.toast(w, true); });
          if(v.status === "Shipped"){
            try {
              var em = await sendShippedEmail(o, v.shipMsg);
              if(em.sent) msgs.push("Shipping email sent to " + em.to);
              else if(em.skipped === "already") msgs.push("Shipping email was already sent earlier");
              else msgs.push("No customer email on this order, so no email was sent");
            } catch(e){ A.toast("Marked Shipped, but the email could not be sent: " + ((e && (e.text || e.message)) || "unknown error"), true); }
          }
        }
        if(pChanged){ await FB.setPaymentStatus(o.id, v.paymentStatus, adminName); msgs.push("Payment marked " + v.paymentStatus); }
        A.toast(msgs.join(" · "));
      } });
  };

  /* =====================================================
     CUSTOMERS (built from real order records)
     ===================================================== */
  function customersFromOrders(){
    var map = {};
    S.orders.forEach(function(o){
      var c = o.customer || {}, key = String(c.phone || c.email || o.id).toLowerCase();
      var e = map[key] || (map[key] = { key: key, name: c.name, phone: c.phone, email: c.email, city: c.city, orders: [], spent: 0, last: null });
      e.orders.push(o);
      if(o.status !== "Cancelled") e.spent += Number(o.total) || 0;
      if(!e.last || new Date(orderDate(o)) > new Date(e.last)){ e.last = orderDate(o); e.name = c.name || e.name; e.email = c.email || e.email; e.city = c.city || e.city; }
    });
    return Object.keys(map).map(function(k){ return map[k]; }).sort(function(a, b){ return new Date(b.last) - new Date(a.last); });
  }
  function customersHtml(){
    return '<div class="card"><div class="toolbar"><input type="search" id="cq" class="grow" placeholder="Search name, phone or city…" value="' + esc(ST.customers.q) + '"></div>' +
      '<p class="muted" style="margin-bottom:10px">Customers appear here automatically from the orders they place.</p>' +
      '<div class="table-wrap"><table class="rt"><thead><tr><th>Customer</th><th>Phone</th><th>City</th><th>Orders</th><th>Total spent</th><th>Last order</th><th class="right">Actions</th></tr></thead><tbody id="cbody"></tbody></table></div></div>';
  }
  function customersDraw(){
    var body = $("#cbody"); if(!body) return;
    var gate = loadingOrError("orders", 7); if(gate){ body.innerHTML = gate; return; }
    var q = ST.customers.q.toLowerCase().trim();
    var list = customersFromOrders().filter(function(c){ return !q || (c.name + " " + c.phone + " " + c.email + " " + c.city).toLowerCase().indexOf(q) > -1; });
    body.innerHTML = list.map(function(c){
      return '<tr class="row-click" data-act="viewCustomer" data-key="' + esc(c.key) + '"><td><b>' + esc(c.name) + '</b><div class="muted">' + esc(c.email) + '</div></td><td>' + esc(c.phone) + '</td><td>' + esc(c.city) + '</td><td>' + c.orders.length + '</td><td>' + inr(c.spent) + '</td><td class="muted">' + A.date(c.last) + '</td><td><div class="actions"><button class="btn sm" data-act="viewCustomer" data-key="' + esc(c.key) + '">View</button></div></td></tr>';
    }).join("") || '<tr><td colspan="7" class="empty">' + (S.orders.length ? "No customers match your search." : "No customers yet — they appear after their first order.") + '</td></tr>';
  }
  act.viewCustomer = function(el){
    var c = customersFromOrders().filter(function(x){ return x.key === el.dataset.key; })[0]; if(!c) return;
    A.modal({ title: c.name || "Customer", footer: false,
      body: '<dl class="kv"><dt>Phone</dt><dd>' + esc(c.phone) + '</dd><dt>Email</dt><dd>' + esc(c.email || "—") + '</dd><dt>City</dt><dd>' + esc(c.city || "—") + '</dd><dt>Orders</dt><dd>' + c.orders.length + '</dd><dt>Total spent</dt><dd>' + inr(c.spent) + ' <span class="muted">(excludes cancelled)</span></dd></dl>' +
        '<div class="section-title">Order history</div><div class="table-wrap"><table class="rt"><thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>' +
        c.orders.map(function(o){ return '<tr class="row-click" data-act="viewOrder" data-id="' + esc(o.id) + '"><td>#' + esc(o.id) + '</td><td>' + A.date(orderDate(o)) + '</td><td>' + inr(o.total) + '</td><td>' + badge(payOf(o)) + '</td><td>' + badge(o.status) + '</td></tr>'; }).join("") + '</tbody></table></div>' });
  };

  /* =====================================================
     CATEGORIES
     ===================================================== */
  function categoriesHtml(){ return '<div class="card"><div class="toolbar"><div class="grow muted">Shown on the storefront under “Shop by frame style”.</div><button class="btn primary" data-act="addCategory">+ Add Category</button></div><div id="catGrid" class="cards"></div></div>'; }
  function categoriesDraw(){
    var g = $("#catGrid"); if(!g) return;
    if(S.err.cats){ g.innerHTML = notice(S.err.cats); return; }
    if(!S.loaded.cats){ g.innerHTML = '<p class="skeleton">Loading…</p>'; return; }
    g.innerHTML = S.cats.map(function(c){
      var n = S.products.filter(function(p){ return p.category === c.id; }).length;
      return '<div class="media-card">' + A.img(c.image ? thumb(c.image, 400) : "", "") + '<div class="body"><div style="display:flex;justify-content:space-between;gap:8px"><b>' + esc(c.name) + '</b>' + badge(c.active === false ? "inactive" : "active") + '</div><div class="muted">' + n + ' product' + (n === 1 ? "" : "s") + '</div><p class="muted">' + esc(c.blurb) + '</p></div>' +
        '<div class="foot"><button class="btn sm" data-act="editCategory" data-id="' + esc(c.id) + '">Edit</button><button class="btn sm danger" data-act="delCategory" data-id="' + esc(c.id) + '">Delete</button></div></div>';
    }).join("") || '<p class="empty">No categories yet.</p>';
  }
  function drawCfImg(){
    var el = $("#cfImg"); if(!el) return;
    el.innerHTML = cf.busy ? '<div class="pimg up">…</div>' : (cf.image ? '<div class="pimg"><img src="' + esc(thumb(cf.image, 160)) + '" alt=""><button type="button" class="x" data-act="cfRemoveImg" aria-label="Remove">✕</button></div>' : '<span class="muted">No image</span>');
  }
  function categoryForm(c){
    c = c || {}; cf = { image: c.image || "", busy: 0 };
    A.modal({ title: c.id ? "Edit Category" : "Add Category", form: true, submit: c.id ? "Save Changes" : "Add Category",
      body: '<div class="form-grid">' + field("Name", "name", c.name, { req: 1 }) + field("Display order", "order", c.order || (S.cats.length + 1), { type: "number", min: 1 }) +
        '<div class="field full"><label>Image</label><div class="img-grid" id="cfImg"></div><div><label class="btn sm" for="cfFile" style="cursor:pointer">+ Upload image</label><input type="file" id="cfFile" accept="image/*" hidden></div></div>' +
        field("Short description", "blurb", c.blurb, { type: "textarea", full: 1 }) + '<div class="field full">' + check("Show on the store", "active", c.id ? c.active !== false : true) + '</div></div>',
      onSubmit: async function(v){
        if(cf.busy){ A.toast("Image is still uploading.", true); return false; }
        var rec = { name: v.name.trim(), order: Math.round(num(v.order)) || 1, image: cf.image, blurb: v.blurb, active: v.active };
        if(!rec.name){ A.toast("Enter a category name.", true); return false; }
        if(c.id) await FB.col("categories").update(c.id, rec);
        else {
          rec.id = slug(rec.name); if(!rec.id){ A.toast("Enter a valid category name.", true); return false; }
          if(S.cats.some(function(x){ return x.id === rec.id; })){ A.toast("A category with this name already exists.", true); return false; }
          await FB.col("categories").add(rec);
        }
        A.toast("Category saved");
      } });
    drawCfImg();
  }
  act.addCategory = function(){ categoryForm(); };
  act.editCategory = function(el){ var c = S.cats.filter(function(x){ return x.id === el.dataset.id; })[0]; if(c) categoryForm(c); };
  act.cfRemoveImg = function(){ cf.image = ""; drawCfImg(); };
  act.delCategory = function(el){
    var c = S.cats.filter(function(x){ return x.id === el.dataset.id; })[0]; if(!c) return;
    var n = S.products.filter(function(p){ return p.category === c.id; }).length;
    if(n){ A.toast(n + " product" + (n === 1 ? " uses" : "s use") + " this category. Move them to another category first.", true); return; }
    A.confirm('Delete the category "' + c.name + '"?', async function(){ await FB.col("categories").remove(c.id); A.toast("Category deleted"); });
  };

  /* =====================================================
     ANALYTICS (all from real orders)
     ===================================================== */
  function analyticsHtml(){
    return '<div class="stack"><div id="anNotice"></div><div class="toolbar" style="margin:0"><span class="grow"></span><select id="anDays" style="width:auto"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></div>' +
      '<div class="stats" id="anKpi"></div><div class="card"><div class="card-head"><h3>Revenue trend</h3></div><div class="chart" id="anChart"></div></div>' +
      '<div class="grid-2"><div class="card"><div class="card-head"><h3>Sales by category</h3></div><div id="anCat"></div></div><div class="card"><div class="card-head"><h3>Payment methods</h3></div><div id="anPay"></div><div class="card-head" style="margin-top:22px"><h3>Top cities</h3></div><div id="anCity"></div></div></div>' +
      '<div class="card"><div class="card-head"><h3>Best sellers</h3></div><div id="anTop"></div></div></div>';
  }
  function analyticsMount(){ var s = $("#anDays"); s.value = String(ST.analytics.days); s.addEventListener("change", function(){ ST.analytics.days = +s.value; analyticsDraw(); }); }
  function analyticsDraw(){
    if(!$("#anKpi")) return;
    $("#anNotice").innerHTML = S.err.orders ? notice(S.err.orders) : "";
    var days = ST.analytics.days, since = Date.now() - days * DAY;
    var inRange = S.orders.filter(function(o){ return +new Date(orderDate(o)) >= since; });
    var valid = inRange.filter(function(o){ return o.status !== "Cancelled"; });
    var rev = sum(valid, function(o){ return Number(o.total) || 0; }), aov = valid.length ? Math.round(rev / valid.length) : 0;
    var cancelRate = inRange.length ? Math.round((inRange.length - valid.length) / inRange.length * 100) : 0;
    function kpi(cls, ic, l, v){ return '<div class="stat ' + cls + '"><div class="bubble">' + ic + '</div><div><small>' + l + '</small><b>' + v + '</b></div></div>'; }
    $("#anKpi").innerHTML = kpi("t-green", I.rupee, "Revenue", inr(rev)) + kpi("t-blue", I.box, "Orders", inRange.length) + kpi("t-orange", I.analytics, "Avg. order value", inr(aov)) + kpi("t-purple", I.orders, "Cancelled", cancelRate + "%");
    var r = dailyRevenue(S.orders, days); $("#anChart").innerHTML = A.lineChart(r.vals, r.labels, $("#anChart").clientWidth);
    var pm = pMap(), cn = {}; S.cats.forEach(function(c){ cn[c.id] = c.name; });
    function tally(fn){ var m = {}; valid.forEach(function(o){ fn(o, m); }); return Object.keys(m).map(function(k){ return { label: k, value: m[k] }; }).sort(function(a, b){ return b.value - a.value; }); }
    function bars(arr, money){ if(!arr.length) return '<p class="empty">No data in this period.</p>'; var mx = arr[0].value; return '<div class="bars">' + arr.map(function(x){ return '<div class="bar-row"><div class="bar-top"><span>' + esc(x.label) + '</span><span>' + (money ? inr(x.value) : x.value) + '</span></div><div class="progress"><i style="width:' + Math.round(x.value / mx * 100) + '%"></i></div></div>'; }).join("") + '</div>'; }
    $("#anCat").innerHTML = bars(tally(function(o, m){ (o.items || []).forEach(function(i){ var p = pm[i.productId], n = (p && cn[p.category]) || "Other"; m[n] = (m[n] || 0) + (Number(i.lineTotal) || 0); }); }), true);
    $("#anPay").innerHTML = bars(tally(function(o, m){ var k = (o.payment && o.payment.method) || "Unknown"; m[k] = (m[k] || 0) + 1; }));
    $("#anCity").innerHTML = bars(tally(function(o, m){ var k = (o.customer && o.customer.city) || "Unknown"; m[k] = (m[k] || 0) + 1; }).slice(0, 6));
    var tops = topProducts(valid, 6), mx = tops.length ? tops[0].sold : 1;
    $("#anTop").innerHTML = tops.map(function(t){ return '<div class="top-item">' + pthumb(pm[t.id]) + '<div class="grow"><b>' + esc(t.name) + '</b><small>' + t.sold + ' sold · ' + inr(t.revenue) + '</small><div class="progress"><i style="width:' + Math.round(t.sold / mx * 100) + '%"></i></div></div></div>'; }).join("") || '<p class="empty">No sales in this period.</p>';
  }

  /* =====================================================
     ROUTER + SHELL
     ===================================================== */
  var PAGES = {
    dashboard: { title: function(n){ return "Welcome back, " + n + "! 👋"; }, sub: "Here's what's happening with your store right now.", html: dashHtml, mount: dashMount, draw: dashDraw },
    products: { title: "Products", sub: "Add, edit and manage what customers see in your store.", html: productsHtml, mount: productsMount, draw: productsDraw },
    orders: { title: "Orders", sub: "Every order placed on your website, live.", html: ordersHtml, mount: ordersMount, draw: ordersDraw },
    customers: { title: "Customers", sub: "Built from real orders.", html: customersHtml, draw: customersDraw },
    categories: { title: "Categories", sub: "Organise your frames into collections.", html: categoriesHtml, draw: categoriesDraw },
    coupons: { title: "Coupons", sub: "Discount codes customers can enter at checkout.", html: couponsHtml, draw: couponsDraw },
    analytics: { title: "Analytics", sub: "Sales and performance from your real orders.", html: analyticsHtml, mount: analyticsMount, draw: analyticsDraw }
  };

  function paintUser(){ $("#who").textContent = adminName; $("#avatar").textContent = adminName.charAt(0).toUpperCase(); }
  function parseHash(){
    var h = (location.hash || "#/dashboard").replace(/^#\/?/, ""), parts = h.split("?"), p = {};
    (parts[1] || "").split("&").forEach(function(kv){ if(kv){ var a = kv.split("="); p[a[0]] = decodeURIComponent(a[1] || "1"); } });
    return { route: PAGES[parts[0]] ? parts[0] : "dashboard", params: p };
  }
  function render(route, p){
    current = route; params = p || {};
    var page = PAGES[route];
    $$("#nav a").forEach(function(a){ a.classList.toggle("active", a.dataset.route === route); });
    $("#pageTitle").textContent = typeof page.title === "function" ? page.title(adminName) : page.title;
    $("#pageSub").textContent = page.sub;
    var now = new Date();
    $("#today").textContent = now.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
    $("#updated").textContent = "Live · " + now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
    $("#view").innerHTML = page.html();
    try { if(page.mount) page.mount(); page.draw(); } catch(err){ console.error(err); $("#view").innerHTML = '<div class="card">' + notice("Something went wrong loading this page. Please refresh.") + '</div>'; }
    closeNav();
  }
  function route(){ if(!authed) return; var r = parseHash(); window.scrollTo(0, 0); render(r.route, r.params); }
  function closeNav(){ $("#sidebar").classList.remove("open"); $("#scrim").classList.remove("open"); }

  document.addEventListener("click", function(e){
    var t = e.target.closest("[data-act]"); if(!t) return;
    var name = t.dataset.act;
    if(name === "closeModal") return A.closeModal();
    if(act[name]) act[name](t, e);
  });
  document.addEventListener("input", function(e){
    var t = e.target, id = t.id, v = t.value;
    if(id === "pq"){ ST.products.q = v; productsDraw(); }
    else if(id === "oq"){ ST.orders.q = v; ordersDraw(); }
    else if(id === "cq"){ ST.customers.q = v; customersDraw(); }
    else if(t.form && t.form.id === "modalForm" && (t.name === "mrp" || t.name === "discount")){ syncPrice(t.form, "mrp"); }
    else if(t.form && t.form.id === "modalForm" && t.name === "price"){ syncPrice(t.form, "price"); }
  });
  document.addEventListener("change", function(e){
    var t = e.target, id = t.id, v = t.value;
    if(id === "pfFile"){ pfUpload(t.files); t.value = ""; return; }
    if(id === "cfFile"){
      var file = t.files[0]; t.value = ""; if(!file) return;
      cf.busy++; drawCfImg();
      FB.uploadImage(file).then(function(r){ cf.image = r.url; }).catch(function(err){ A.toast(A.errMsg(err), true); }).then(function(){ cf.busy--; drawCfImg(); });
      return;
    }
    if(id === "pcat"){ ST.products.cat = v; productsDraw(); }
    else if(id === "pav"){ ST.products.avail = v; productsDraw(); }
    else if(id === "ost"){ ST.orders.status = v; ordersDraw(); }
    else if(id === "opay"){ ST.orders.pay = v; ordersDraw(); }
  });
  /* label stacked table cells whenever the page or a modal changes; redraw charts when the screen width changes (rotate / resize) */
  var labelTick = 0;
  new MutationObserver(function(){ cancelAnimationFrame(labelTick); labelTick = requestAnimationFrame(function(){ A.labelTables(); }); }).observe(document.body, { childList: true, subtree: true });
  var lastW = window.innerWidth, resizeTick = 0;
  window.addEventListener("resize", function(){
    clearTimeout(resizeTick);
    resizeTick = setTimeout(function(){
      if(window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      var p = PAGES[current]; if(authed && p && p.draw && (current === "dashboard" || current === "analytics")) p.draw();
    }, 200);
  });
  $("#menuBtn").addEventListener("click", function(){ $("#sidebar").classList.add("open"); $("#scrim").classList.add("open"); });
  $("#scrim").addEventListener("click", closeNav);
  window.addEventListener("hashchange", route);
  $("#nav").innerHTML = NAV.map(function(n){ return '<a href="#/' + n[0] + '" data-route="' + n[0] + '">' + (I[n[0]] || I.discounts) + '<span>' + n[1] + '</span></a>'; }).join("");

  /* ---------- sign in / out ---------- */
  function authMsg(err){
    var c = (err && err.code) || "";
    if(/invalid-credential|wrong-password|user-not-found|invalid-email|missing-password/.test(c)) return "Incorrect email or password.";
    if(c === "auth/too-many-requests") return "Too many attempts. Please wait a few minutes and try again.";
    if(c === "auth/operation-not-allowed") return "Email/password sign-in isn't enabled in Firebase yet.";
    if(c === "auth/network-request-failed") return "Can't reach Firebase. Check your internet connection.";
    return (err && err.message) || "Sign in failed.";
  }
  function showLogin(msg){
    authed = false; stopData(); A.closeModal();
    $("#login").classList.remove("hidden"); $("#appShell").classList.add("hidden");
    $("#loginErr").textContent = msg || "";
  }
  $("#loginForm").addEventListener("submit", function(e){
    e.preventDefault();
    var b = $("#loginBtn"), er = $("#loginErr"); er.textContent = ""; b.disabled = true; b.firstElementChild.textContent = "Signing in…";
    FB.signIn($("#lgEmail").value.trim(), $("#lgPass").value).catch(function(err){ er.textContent = authMsg(err); })
      .then(function(){ b.disabled = false; b.firstElementChild.textContent = "Sign in"; });
  });
  if(window.AJ_STOREFRONT_URL){ $("#storeLink").href = window.AJ_STOREFRONT_URL; } else { $("#storeLinkWrap").remove(); }
  $("#signOut").addEventListener("click", function(e){ e.preventDefault(); FB.signOut(); });

  var lastDenied = "";
  FB.onAuth(function(user, err){
    if(err){ showLogin("Couldn't load Firebase. Check your internet connection and refresh."); return; }
    if(!user){ showLogin(lastDenied); lastDenied = ""; return; }
    FB.checkAdmin(user.uid).then(function(r){
      if(!r.ok){
        var proj = (window.AJ_FIREBASE_CONFIG || {}).projectId;
        lastDenied = !r.exists
          ? "This account is not an authorised administrator. No document found at admins/" + user.uid + " in Firebase project " + proj + ". Create it there with a string field role = admin."
          : "Found admins/" + user.uid + ", but its role is " + JSON.stringify(r.role === undefined ? null : r.role) + ". It must be the text: admin";
        FB.signOut(); return;
      }
      authed = true;
      adminName = user.displayName || String(user.email || "Admin").split("@")[0];
      adminName = adminName.charAt(0).toUpperCase() + adminName.slice(1);
      $("#login").classList.add("hidden"); $("#appShell").classList.remove("hidden");
      paintUser();
      startData();
      FB.col("categories").list().then(function(l){
        if(l.length || !window.AJ_DEFAULT_CATEGORIES) return;
        return Promise.all(window.AJ_DEFAULT_CATEGORIES.map(function(c, i){ return FB.col("categories").add({ id: c.id, name: c.name, blurb: c.blurb || "", image: c.image || "", active: true, order: i + 1 }); }));
      }).catch(function(e){ console.warn(e); });
      route();
    }).catch(function(e){
      lastDenied = A.errMsg(e) + " (Could not verify admin access.)"; FB.signOut();
    });
  });
})();
