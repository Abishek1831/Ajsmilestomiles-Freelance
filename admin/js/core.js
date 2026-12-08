/* admin helpers: formatting, icons, charts, modal, toast */
(function(){
  "use strict";
  var A = window.A = {};

  A.$ = function(s, r){ return (r || document).querySelector(s); };
  A.$$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  A.esc = function(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  A.inr = function(n){ return "₹" + Number(n || 0).toLocaleString("en-IN"); };
  A.date = function(d){ return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); };
  A.dateTime = function(d){ var x = new Date(d); return A.date(x) + ", " + x.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }); };
  A.ago = function(d){
    var s = Math.max(1, Math.floor((Date.now() - new Date(d)) / 1000));
    if(s < 3600) return Math.max(1, Math.floor(s / 60)) + " min ago";
    if(s < 86400){ var h = Math.floor(s / 3600); return h + (h === 1 ? " hour ago" : " hours ago"); }
    var dd = Math.floor(s / 86400); return dd + (dd === 1 ? " day ago" : " days ago");
  };
  A.fallbackImg = "assets/logo-mark.png";
  A.img = function(src, cls){ return '<img class="' + (cls || "thumb") + '" src="' + A.esc(src || A.fallbackImg) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'' + A.fallbackImg + '\'">'; };

  var P = function(d, extra){ return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + '>' + d + '</svg>'; };
  A.icons = {
    dashboard: P('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
    products: P('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5L12 12l8-4.5M12 12v9"/>'),
    orders: P('<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'),
    customers: P('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.5-3.6 2.8-5.5 6-5.5s5.5 1.9 6 5.5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.8c1.7.7 2.7 2.4 3 5.2"/>'),
    categories: P('<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/>'),
    discounts: P('<path d="M12 3.5l2.2 1.6 2.7-.2 1 2.5 2.3 1.5-.8 2.6.8 2.6-2.3 1.5-1 2.5-2.7-.2L12 20.5l-2.2-1.6-2.7.2-1-2.5-2.3-1.5.8-2.6-.8-2.6 2.3-1.5 1-2.5 2.7.2z"/><path d="M9.5 14.5l5-5"/><circle cx="9.7" cy="9.8" r=".6" fill="currentColor"/><circle cx="14.3" cy="14.2" r=".6" fill="currentColor"/>'),
    analytics: P('<path d="M4 20V4M4 20h16"/><rect x="7.5" y="11" width="2.6" height="6" rx=".6"/><rect x="12" y="7.5" width="2.6" height="9.5" rx=".6"/><rect x="16.5" y="13" width="2.6" height="4" rx=".6"/>'),
    plus: P('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
    chev: P('<path d="M9 6l6 6-6 6"/>', ' style="width:16px;height:16px"'),
    edit: P('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
    copy: P('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>'),
    trash: P('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>'),
    eye: P('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
    cart: P('<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/>'),
    rupee: P('<path d="M7 5h10M7 9.5h10M7 5c5 0 7 1.5 7 4.5S12 14 7 14l7 6"/>'),
    box: P('<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18v-3H3zM12 6v14M12 6c-1-3-5-3-5 0M12 6c1-3 5-3 5 0"/>'),
    check: P('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    star: P('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z"/>'),
    percent: P('<path d="M18 6L6 18"/><circle cx="7.5" cy="7.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>'),
    pencil: P('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
    user: P('<circle cx="12" cy="8" r="3.5"/><path d="M4.5 21c.7-4 3.2-6 7.5-6s6.8 2 7.5 6"/>')
  };

  /* ---------- charts ---------- */
  A.lineChart = function(values, labels, width){
    var W = Math.max(280, Math.round(width || 600)), H = W < 460 ? 200 : 230, L = 40, R = 14, T = 14, B = 30;
    var max = Math.max.apply(null, values.concat([1]));
    var step = max <= 5000 ? 1000 : max <= 20000 ? 5000 : max <= 60000 ? 10000 : 25000;
    var top = Math.ceil(max / step) * step || step;
    var iw = W - L - R, ih = H - T - B, n = values.length;
    var x = function(i){ return L + (n === 1 ? iw / 2 : i * iw / (n - 1)); };
    var y = function(v){ return T + ih - (v / top) * ih; };
    var g = "", k;
    for(k = 0; k <= top; k += step){
      g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(k) + '" y2="' + y(k) + '" stroke="#edf0f7"/><text x="' + (L - 8) + '" y="' + (y(k) + 4) + '" text-anchor="end" font-size="11" fill="#8a93ad">' + (k >= 1000 ? (k / 1000) + "k" : k) + '</text>';
    }
    var pts = values.map(function(v, i){ return x(i) + "," + y(v); });
    var area = "M" + x(0) + "," + y(0) + " L" + pts.join(" L") + " L" + x(n - 1) + "," + y(0) + " Z";
    var every = Math.max(1, Math.ceil(n / Math.max(3, Math.floor(iw / 58))));
    var xl = labels.map(function(l, i){ return (n - 1 - i) % every === 0 ? '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#8a93ad">' + A.esc(l) + '</text>' : ""; }).join("");
    var dots = n <= 14 ? values.map(function(v, i){ return '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3.6" fill="#fff" stroke="#C8102E" stroke-width="2"><title>' + A.esc(labels[i]) + ": " + A.inr(v) + '</title></circle>'; }).join("") : "";
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sales chart"><defs><linearGradient id="lg1" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#C8102E" stop-opacity=".22"/><stop offset="1" stop-color="#C8102E" stop-opacity="0"/></linearGradient></defs>' + g +
      '<path d="' + area + '" fill="url(#lg1)"/><polyline points="' + pts.join(" ") + '" fill="none" stroke="#C8102E" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' + dots + xl + '</svg>';
  };

  /* Mobile "card" tables: copies each column heading onto its cells so a stacked row still reads clearly. */
  A.labelTables = function(root){
    A.$$("table.rt", root || document).forEach(function(t){
      var heads = A.$$("thead th", t).map(function(h){ return h.textContent.trim(); });
      A.$$("tbody tr", t).forEach(function(tr){
        A.$$("td", tr).forEach(function(td, i){
          if(td.hasAttribute("colspan") || !heads[i]) return;
          td.setAttribute("data-label", heads[i]);
          if(!td.dataset.w){ // group the cell's content so it stays together when the row is stacked on a phone
            td.dataset.w = "1";
            var w = document.createElement("div"); w.className = "cv";
            while(td.firstChild) w.appendChild(td.firstChild);
            td.appendChild(w);
          }
        });
      });
    });
  };

  A.donut = function(segs, centerTop, centerSub){
    var r = 58, c = 2 * Math.PI * r, total = segs.reduce(function(s, x){ return s + x.value; }, 0) || 1, off = 0, out = "";
    segs.forEach(function(s){
      var len = s.value / total * c;
      out += '<circle cx="80" cy="80" r="' + r + '" fill="none" stroke="' + s.color + '" stroke-width="22" stroke-dasharray="' + len + " " + (c - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 80 80)"/>';
      off += len;
    });
    return '<svg class="donut" viewBox="0 0 160 160" role="img" aria-label="Order status">' + out +
      '<text x="80" y="80" text-anchor="middle" font-size="26" font-weight="800" fill="#161c2e">' + A.esc(centerTop) + '</text><text x="80" y="98" text-anchor="middle" font-size="11" fill="#6b7490">' + A.esc(centerSub) + '</text></svg>';
  };

  /* ---------- toast / modal ---------- */
  A.toast = function(msg, err){
    var el = document.createElement("div");
    el.className = "toast" + (err ? " err" : "");
    el.textContent = msg;
    A.$("#toasts").appendChild(el);
    setTimeout(function(){ el.remove(); }, 2800);
  };

  A.errMsg = function(err){
    var c = (err && err.code) || "", m = (err && err.message) || "";
    if(c === "permission-denied" || /permission/i.test(m)) return "Permission denied. Publish the Firestore rules (firestore.rules) and sign in with the admin account.";
    if(c === "unavailable" || /network|offline/i.test(m)) return "Can't reach Firebase. Check your internet connection.";
    return m || "Something went wrong. Please try again.";
  };

  A.closeModal = function(){ A.$("#modalRoot").innerHTML = ""; document.removeEventListener("keydown", escClose); };
  function escClose(e){ if(e.key === "Escape") A.closeModal(); }
  A.modal = function(opts){
    var root = A.$("#modalRoot");
    root.innerHTML = '<div class="overlay" data-overlay><div class="modal ' + (opts.size || "") + '" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + A.esc(opts.title) + '</h3><button class="icon-btn" data-act="closeModal" aria-label="Close">✕</button></div>' +
      (opts.form ? '<form id="modalForm" novalidate>' : "") + '<div class="modal-body">' + opts.body + '</div>' +
      (opts.footer === false ? "" : '<div class="modal-foot"><button type="button" class="btn" data-act="closeModal">Cancel</button>' + (opts.submit ? '<button class="btn primary" ' + (opts.form ? 'type="submit"' : 'type="button" data-act="modalSubmit"') + '>' + A.esc(opts.submit) + '</button>' : "") + '</div>') +
      (opts.form ? "</form>" : "") + '</div></div>';
    document.addEventListener("keydown", escClose);
    var form = A.$("#modalForm");
    if(form && opts.onSubmit){
      form.addEventListener("submit", function(e){
        e.preventDefault();
        var data = {};
        new FormData(form).forEach(function(v, k){ data[k] = v; });
        A.$$("input[type=checkbox]", form).forEach(function(c){ data[c.name] = c.checked; });
        var btn = A.$("button[type=submit]", form); if(btn) btn.disabled = true;
        Promise.resolve().then(function(){ return opts.onSubmit(data, form); }).then(function(res){ if(res !== false) A.closeModal(); else if(btn) btn.disabled = false; })
          .catch(function(err){ console.error(err); A.toast(A.errMsg(err), true); if(btn) btn.disabled = false; });
      });
    }
    var first = A.$("input:not([type=hidden]),select,textarea", root);
    if(first && opts.focus !== false) first.focus();
  };

  A.confirm = function(text, onYes, label){
    A.modal({ title: "Please confirm", size: "sm", body: '<p>' + A.esc(text) + '</p>', submit: label || "Delete", form: true,
      onSubmit: function(){ return Promise.resolve(onYes()).then(function(){ return true; }); } });
    var b = A.$("#modalForm .btn.primary"); if(b) b.classList.add("danger");
  };

  document.addEventListener("click", function(e){
    if(e.target.matches("[data-overlay]")) A.closeModal();
  });
})();
