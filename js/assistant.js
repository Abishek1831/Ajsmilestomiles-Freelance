/* =========================================================
   AJ SMILES FOR MILES — AI gift assistant (storefront widget)

   Talks to the Netlify Function at /api/assistant. The function reads the real catalogue and returns real
   products; this file only draws the chat and wires "View" / "Add to cart" into the existing storefront
   (hash routes + addToCart from app.js). Chat history lives in memory only — nothing is saved.
   ========================================================= */
(function(){
  "use strict";
  if(window.__ajAssistantLoaded) return;
  window.__ajAssistantLoaded = true;

  var ENDPOINT = window.AJ_ASSISTANT_ENDPOINT || "/api/assistant";
  var MAX_INPUT = 300, MAX_TURNS = 8, MIN_GAP_MS = 900, TIMEOUT_MS = 20000;
  var FALLBACK_IMG = "assets/logo-mark.png";
  var CHIPS = [
    "Gift under ₹500",
    "Anniversary gift for my wife",
    "Birthday gift for a friend",
    "அம்மாவுக்கு பரிசு வேண்டும்",
    "Friend birthday ku gift venum"
  ];

  var history = [];            // [{role:"user"|"assistant", text}] — memory only
  var busy = false, lastSend = 0, opened = false, greeted = false;
  var el = {};

  /* ---------- tiny helpers ---------- */
  function h(tag, cls, text){
    var n = document.createElement(tag);
    if(cls) n.className = cls;
    if(text != null) n.textContent = text;
    return n;
  }
  function svg(path, extra){
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "1.9"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = path; return s;
  }
  var ICON_CHAT = '<path d="M12 3.2l1.7 4.1 4.1 1.7-4.1 1.7L12 14.8l-1.7-4.1L6.2 9l4.1-1.7z"/><path d="M18.5 14.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/><path d="M5.5 15.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/>';
  var ICON_SEND = '<path d="M4 12l16-8-5.5 16-3-6.5z"/><path d="M11.5 13.5L20 4"/>';
  function inr(n){ return "₹" + Number(n || 0).toLocaleString("en-IN"); }
  function scrollDown(){ el.body.scrollTop = el.body.scrollHeight; }
  function contact(msg){
    return typeof window.contactHref === "function" ? window.contactHref(msg) : "";
  }

  /* ---------- UI ---------- */
  function build(){
    var launcher = h("button", "aja-launcher");
    launcher.type = "button";
    launcher.setAttribute("aria-label", "Open gift assistant");
    launcher.setAttribute("aria-expanded", "false");
    launcher.appendChild(svg(ICON_CHAT));
    launcher.appendChild(h("span", "aja-label", "Gift Assistant"));
    launcher.appendChild(h("span", "aja-dot"));
    el.launcher = launcher;

    var panel = h("section", "aja-panel");
    panel.id = "ajaPanel"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Gift assistant");

    var head = h("header", "aja-head");
    var logo = document.createElement("img"); logo.src = "assets/logo-mark.png"; logo.alt = "";
    var t = h("div"); t.appendChild(h("b", null, "Gift Assistant")); t.appendChild(h("small", null, "Ask in English, தமிழ் or Tanglish"));
    var close = h("button", "aja-close", "×"); close.type = "button"; close.setAttribute("aria-label", "Close assistant");
    head.appendChild(logo); head.appendChild(t); head.appendChild(close);

    var body = h("div", "aja-body");
    body.setAttribute("aria-live", "polite"); body.setAttribute("aria-relevant", "additions");

    var chips = h("div", "aja-chips");
    CHIPS.forEach(function(c){
      var b = h("button", "aja-chip", c); b.type = "button";
      b.addEventListener("click", function(){ send(c); });
      chips.appendChild(b);
    });

    var form = h("form", "aja-form");
    var ta = document.createElement("textarea");
    ta.rows = 1; ta.maxLength = MAX_INPUT; ta.placeholder = "Type your message…"; ta.setAttribute("aria-label", "Your message");
    var sendBtn = h("button", "aja-send"); sendBtn.type = "submit"; sendBtn.setAttribute("aria-label", "Send");
    sendBtn.appendChild(svg(ICON_SEND));
    form.appendChild(ta); form.appendChild(sendBtn);

    var foot = h("p", "aja-foot", "Suggestions come only from products in our store.");

    panel.appendChild(head); panel.appendChild(body); panel.appendChild(chips); panel.appendChild(form); panel.appendChild(foot);
    document.body.appendChild(launcher); document.body.appendChild(panel);
    Object.assign(el, { panel: panel, body: body, chips: chips, form: form, input: ta, send: sendBtn, close: close });

    launcher.addEventListener("click", open);
    close.addEventListener("click", closePanel);
    form.addEventListener("submit", function(e){
      e.preventDefault();
      var v = ta.value.trim();
      if(!v || !canSend()) return;           // keep what the customer typed instead of silently dropping it
      ta.value = ""; autosize(); send(v);
    });
    ta.addEventListener("keydown", function(e){
      if(e.key === "Enter" && !e.shiftKey && !e.isComposing){ e.preventDefault(); form.requestSubmit(); }
    });
    ta.addEventListener("input", autosize);
    document.addEventListener("keydown", function(e){ if(e.key === "Escape" && opened) closePanel(); });
  }
  function autosize(){ el.input.style.height = "auto"; el.input.style.height = Math.min(96, el.input.scrollHeight) + "px"; }

  function open(){
    if(opened) return;
    opened = true;
    el.panel.hidden = false;
    el.launcher.setAttribute("aria-expanded", "true");
    document.body.classList.add("aja-open");
    if(!greeted){
      greeted = true;
      bot("Hi! 👋 I'm your gift helper. Tell me who the gift is for, the occasion and your budget — in English, தமிழ் or Tanglish — and I'll pick from what we have in the store.");
    }
    setTimeout(function(){ el.input.focus(); }, 60);
  }
  function closePanel(){
    if(!opened) return;
    opened = false;
    el.panel.hidden = true;
    el.launcher.setAttribute("aria-expanded", "false");
    document.body.classList.remove("aja-open");
    el.launcher.focus();
  }

  /* ---------- messages ---------- */
  function bot(text, isErr){
    var m = h("div", "aja-msg bot" + (isErr ? " err" : ""), text);
    el.body.appendChild(m); scrollDown(); return m;
  }
  function user(text){
    var m = h("div", "aja-msg user", text);
    el.body.appendChild(m); scrollDown(); return m;
  }
  function typing(on){
    var t = el.body.querySelector(".aja-typing");
    if(on && !t){
      t = h("div", "aja-typing"); t.setAttribute("aria-label", "Assistant is typing");
      t.appendChild(h("i")); t.appendChild(h("i")); t.appendChild(h("i"));
      el.body.appendChild(t); scrollDown();
    } else if(!on && t){ t.remove(); }
  }
  function whatsappButton(text){
    var href = contact(text || "Hi! I need help choosing a gift.");
    if(!href) return;
    var wrap = h("div", "aja-cta");
    var a = h("a", "aja-btn solid", "Chat with us on WhatsApp");
    a.href = href; a.target = "_blank"; a.rel = "noopener";
    wrap.appendChild(a); el.body.appendChild(wrap); scrollDown();
  }

  /* action buttons for shop questions (directions, WhatsApp, call, email, FAQs) — only safe link types are drawn */
  function renderLinks(links){
    var wrap = h("div", "aja-cta aja-links");
    var n = 0;
    (links || []).slice(0, 3).forEach(function(l){
      var href = l && typeof l.href === "string" ? l.href : "";
      if(!/^(https:\/\/|tel:|mailto:|#\/)/.test(href)) return;
      var a = h("a", "aja-btn " + (n ? "ghost" : "solid"), String(l.label || "Open").slice(0, 30));
      a.href = href;
      if(/^https:\/\//.test(href)){ a.target = "_blank"; a.rel = "noopener"; }
      else if(href.charAt(0) === "#"){ a.addEventListener("click", function(){ if(window.innerWidth <= 600) closePanel(); }); }
      wrap.appendChild(a); n++;
    });
    if(n){ el.body.appendChild(wrap); scrollDown(); }
    return n;
  }

  /* ---------- product cards ---------- */
  function liveProduct(id){
    try { return typeof window.findProduct === "function" ? window.findProduct(id) : null; } catch(e){ return null; }
  }
  function renderCards(products){
    var wrap = h("div", "aja-cards");
    var shown = 0;
    products.forEach(function(p){
      var live = liveProduct(p.id);
      // the storefront already listens to Firestore live: if the item is gone or sold out, don't show it
      if(window.__productsReady && !live) return;
      if(live && live.outOfStock) return;
      var price = live ? live.price : p.price, mrp = live ? live.mrp : p.mrp;
      var name = live ? live.name : p.name;
      var off = mrp > price ? Math.round((1 - price / mrp) * 100) : 0;

      var card = h("div", "aja-card");
      var img = document.createElement("img");
      img.src = p.image || (live && live.image) || FALLBACK_IMG; img.alt = name; img.loading = "lazy";
      img.onerror = function(){ img.onerror = null; img.src = FALLBACK_IMG; };
      var info = h("div");
      info.appendChild(h("h4", null, name));
      var meta = h("div", "aja-meta");
      meta.appendChild(h("span", "aja-price", (p.hasSizes ? "From " : "") + inr(price)));
      if(off){ meta.appendChild(h("span", "aja-mrp", inr(mrp))); meta.appendChild(h("span", "aja-off", off + "% off")); }
      info.appendChild(meta);
      if(p.category) info.appendChild(h("div", "aja-tag", p.category));
      if(p.lowStock) info.appendChild(h("div", "aja-low", "Only a few left"));

      var actions = h("div", "aja-actions");
      var view = h("a", "aja-btn ghost", "View");
      view.href = p.link;
      view.addEventListener("click", function(){ if(window.innerWidth <= 600) closePanel(); });
      actions.appendChild(view);

      var simple = !p.hasSizes && !p.customizable;
      var add = h("button", "aja-btn solid", simple ? "Add to cart" : "Choose options");
      add.type = "button";
      add.addEventListener("click", function(){
        if(!simple || typeof window.addToCart !== "function"){
          location.hash = p.link;
          if(window.innerWidth <= 600) closePanel();
          return;
        }
        window.addToCart(p.id, p.minQuantity || 1);   // existing cart: enforces minimum quantity, toasts, updates badge
        add.textContent = "Added ✓"; add.classList.add("done"); add.disabled = true;
        setTimeout(function(){ add.textContent = "Add to cart"; add.classList.remove("done"); add.disabled = false; }, 2200);
      });
      actions.appendChild(add);
      info.appendChild(actions);
      card.appendChild(img); card.appendChild(info);
      wrap.appendChild(card); shown++;
    });
    if(shown){ el.body.appendChild(wrap); scrollDown(); }
    return shown;
  }

  /* ---------- sending ---------- */
  function setBusy(on){
    busy = on; el.send.disabled = on; el.input.setAttribute("aria-busy", on ? "true" : "false");
  }
  function friendly(status, data){
    if(status === 429) return "You're sending messages quickly — please wait a few seconds and try again.";
    if(status === 413 || (status === 400)) return "That message couldn't be processed. Please shorten it and try again.";
    if(status === 503) return "I can't load our products right now. Please try again in a moment.";
    return "Sorry, something went wrong on my side. Please try again, or message us on WhatsApp.";
  }
  function canSend(){ return !busy && Date.now() - lastSend >= MIN_GAP_MS; }
  function send(raw){
    var text = String(raw || "").replace(/\s+/g, " ").trim().slice(0, MAX_INPUT);
    if(!text || !canSend()) return;
    lastSend = Date.now();
    if(!opened) open();

    user(text);
    history.push({ role: "user", text: text });
    if(history.length > MAX_TURNS) history = history.slice(-MAX_TURNS);
    el.chips.style.display = "none";
    setBusy(true); typing(true);

    var ctl = new AbortController(), timer = setTimeout(function(){ ctl.abort(); }, TIMEOUT_MS);
    fetch(ENDPOINT, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal,
      body: JSON.stringify({ messages: history.map(function(m){ return { role: m.role, text: m.text.slice(0, 300) }; }) })
    }).then(function(res){
      return res.json().catch(function(){ return null; }).then(function(data){ return { status: res.status, data: data }; });
    }).then(function(r){
      typing(false);
      if(r.status !== 200 || !r.data || !r.data.ok){
        bot(friendly(r.status, r.data), true);
        if(r.status >= 500 || r.status === 503) whatsappButton(text);
        history.pop();                                  // don't keep a turn that got no answer
        return;
      }
      var d = r.data;
      bot(d.reply);
      history.push({ role: "assistant", text: d.reply });
      if(history.length > MAX_TURNS) history = history.slice(-MAX_TURNS);
      var linked = renderLinks(d.links);
      var shown = renderCards(d.products || []);
      if(!shown && (d.products || []).length){
        bot("Those items just sold out or were removed — tell me what you're looking for and I'll check again.");
      }
      if(!shown && !linked && !(d.products || []).length && /whatsapp/i.test(d.reply)) whatsappButton(text);
    }).catch(function(err){
      typing(false);
      var offline = !navigator.onLine;
      bot(offline ? "You seem to be offline. Please check your connection and try again."
        : (err && err.name === "AbortError" ? "That took too long. Please try again." : "I can't reach the assistant right now. You can still browse the store, or message us on WhatsApp."), true);
      whatsappButton(text);
      history.pop();
    }).then(function(){
      clearTimeout(timer); setBusy(false);
      if(opened) el.input.focus();
    });
  }

  function init(){ build(); }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
