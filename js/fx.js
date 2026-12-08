/* =========================================================
   AJ SMILES FOR MILES — light visual effects layer
   Purely cosmetic: scroll progress, floating header state,
   tap ripple, pointer-driven light on cards, gentle hero parallax.
   Nothing here touches cart / checkout / routing logic.
   ========================================================= */
(function(){
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var doc = document.documentElement;

  /* ---------- scroll progress + header state (one rAF-throttled listener) ---------- */
  var bar = document.getElementById("scrollProgress");
  var header = document.querySelector("header.site-header");
  var ticking = false;
  function onScroll(){
    if(ticking) return;
    ticking = true;
    requestAnimationFrame(function(){
      var y = window.pageYOffset || doc.scrollTop || 0;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      if(bar) bar.style.transform = "scaleX(" + Math.min(1, y / max).toFixed(4) + ")";
      if(header) header.classList.toggle("is-scrolled", y > 24);
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();

  /* ---------- ripple feedback on clickable elements ---------- */
  var RIPPLE_SEL = ".btn, .hero-spotlight-btn-primary, .hero-spotlight-btn-secondary, .icon-btn, .chip, .drawer-nav-item, .rate-us-strip-btn, .bulk-link";
  if(!reduce){
    document.addEventListener("pointerdown", function(e){
      var el = e.target.closest && e.target.closest(RIPPLE_SEL);
      if(!el || el.disabled) return;
      var r = el.getBoundingClientRect();
      var size = Math.max(r.width, r.height) * 1.6;
      var dot = document.createElement("span");
      dot.className = "fx-ripple";
      dot.style.width = dot.style.height = size + "px";
      dot.style.left = (e.clientX - r.left - size / 2) + "px";
      dot.style.top = (e.clientY - r.top - size / 2) + "px";
      if(getComputedStyle(el).position === "static") el.style.position = "relative";
      el.appendChild(dot);
      setTimeout(function(){ if(dot.parentNode) dot.parentNode.removeChild(dot); }, 650);
    }, { passive: true });
  }

  /* ---------- pointer light on product / category / review cards (desktop only) ---------- */
  if(fine && !reduce){
    document.addEventListener("pointermove", function(e){
      var card = e.target.closest && e.target.closest(".product-card, .royal-cat-card, .process-step, .review-card");
      if(!card) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", (e.clientX - r.left) + "px");
      card.style.setProperty("--my", (e.clientY - r.top) + "px");
    }, { passive: true });
  }

  /* ---------- gentle hero parallax (desktop pointer only) ---------- */
  if(fine && !reduce){
    var raf = 0, px = 0, py = 0;
    document.addEventListener("pointermove", function(e){
      var stage = document.getElementById("heroStage");
      if(!stage) return;
      px = (e.clientX / window.innerWidth - 0.5);
      py = (e.clientY / window.innerHeight - 0.5);
      if(raf) return;
      raf = requestAnimationFrame(function(){
        raf = 0;
        stage.style.setProperty("--px", px.toFixed(3));
        stage.style.setProperty("--py", py.toFixed(3));
      });
    }, { passive: true });
  }

  /* ---------- keep the mobile subnav's active pill in view ---------- */
  window.addEventListener("hashchange", function(){
    setTimeout(function(){
      var a = document.querySelector(".mobile-subnav-track a.active");
      if(a && a.scrollIntoView) a.scrollIntoView({ inline: "center", block: "nearest", behavior: reduce ? "auto" : "smooth" });
    }, 80);
  });
})();
