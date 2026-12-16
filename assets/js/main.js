/* DestroCorp - shared interaction for the static site:
   dark default + light opt-in toggle, mobile nav, consent manager and
   in-page policy contents. First-party only. Inline SVG icons (no icon CDN). */
(function () {
  "use strict";

  /* ---- Theme (dark default, light opt-in) ---- */
  var THEME_KEY = "dc-theme";
  var root = document.documentElement;
  function syncThemeIcons() {
    var dark = root.classList.contains("dark");
    document.querySelectorAll(".ic-sun").forEach(function (el) { el.style.display = dark ? "none" : ""; });
    document.querySelectorAll(".ic-moon").forEach(function (el) { el.style.display = dark ? "" : "none"; });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#071018" : "#f4f1e9");
    var btn = document.getElementById("themeToggle");
    if (btn) {
      var label = dark ? "Switch to light theme" : "Switch to dark theme";
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
    }
  }

  /* ---- Consent manager (unchanged behaviour) ---- */
  var KEY = "destrocorp-consent-v1";
  var COOKIE = "destrocorp_consent_v1";
  var COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

  function readCookie(name) {
    var prefix = name + "=";
    var parts = String(document.cookie || "").split(";");
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i].replace(/^\s+/, "");
      if (part.indexOf(prefix) === 0) {
        try { return decodeURIComponent(part.slice(prefix.length)); } catch (e) { return ""; }
      }
    }
    return "";
  }

  function writeCookie(name, value) {
    var host = location.hostname || "";
    var domain = (host === "destrocorp.com" || host.slice(-14) === ".destrocorp.com")
      ? "; Domain=.destrocorp.com" : "";
    document.cookie = name + "=" + encodeURIComponent(value) +
      "; Path=/; Max-Age=" + COOKIE_MAX_AGE + "; SameSite=Lax" + domain +
      (location.protocol === "https:" ? "; Secure" : "");
  }

  function read() {
    try {
      var stored = JSON.parse(localStorage.getItem(KEY) || "null");
      if (stored && typeof stored === "object") return stored;
    } catch (e) { /* storage blocked; fall through to the cookie */ }
    var raw = readCookie(COOKIE);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  function write(v) {
    var text = JSON.stringify(v);
    try { localStorage.setItem(KEY, text); } catch (e) { /* private mode */ }
    try { writeCookie(COOKIE, text); } catch (e) { /* cookies blocked */ }
  }
  var dnt = (navigator.doNotTrack === "1" || window.doNotTrack === "1" ||
             navigator.globalPrivacyControl === true);
  function current() {
    var c = read();
    if (!c) return { necessary: true, preferences: false, analytics: false, marketing: false, decided: false, dnt: dnt };
    c.decided = true; c.dnt = dnt;
    if (dnt) { c.analytics = false; c.marketing = false; }
    return c;
  }
  function applyBanner() {
    var box = document.getElementById("consent");
    if (!box) return;
    var c = current();
    box.classList.toggle("show", !c.decided);
    var p = document.getElementById("c-pref"), a = document.getElementById("c-an"), m = document.getElementById("c-mkt");
    if (p) p.checked = !!c.preferences;
    if (a) a.checked = !!c.analytics && !dnt;
    if (m) m.checked = !!c.marketing && !dnt;
    if (dnt) {
      var note = document.getElementById("c-dnt");
      if (note) note.hidden = false;
    }
  }
  function decide(prefs, analytics, marketing) {
    if (dnt) { analytics = false; marketing = false; }
    write({ necessary: true, preferences: !!prefs, analytics: !!analytics,
            marketing: !!marketing, decided: true, ts: new Date().toISOString() });
    applyBanner();
  }

  /* ---- In-page table of contents for policy pages (progressive) ---- */
  function buildDocToc() {
    var toc = document.getElementById("docToc");
    var doc = document.querySelector(".legal-doc");
    if (!toc || !doc) return;
    var headings = doc.querySelectorAll("h2");
    if (!headings.length) {
      var card = toc.closest(".doc-toc-card");
      if (card) card.hidden = true;
      return;
    }
    var links = [];
    headings.forEach(function (h, index) {
      if (!h.id) {
        var base = (h.textContent || "section").toLowerCase()
          .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        if (!base) base = "section";
        var id = base, n = 2;
        while (document.getElementById(id)) { id = base + "-" + n; n++; }
        h.id = id;
      }
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = "#" + h.id;
      a.textContent = h.textContent.replace(/\s+/g, " ").trim();
      li.appendChild(a);
      toc.appendChild(li);
      links.push(a);
    });

    function setActive(id) {
      links.forEach(function (a) {
        var on = a.getAttribute("href") === "#" + id;
        a.classList.toggle("is-active", on);
        if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
      });
    }

    if ("IntersectionObserver" in window) {
      var seen = {};
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) seen[entry.target.id] = true;
        });
        var currentId = null;
        headings.forEach(function (h) {
          var rect = h.getBoundingClientRect();
          if (rect.top <= 140) currentId = h.id;
        });
        if (!currentId) {
          for (var i = 0; i < headings.length; i++) {
            if (seen[headings[i].id]) { currentId = headings[i].id; break; }
          }
        }
        if (currentId) setActive(currentId);
      }, { rootMargin: "-90px 0px -70% 0px", threshold: 0 });
      headings.forEach(function (h) { spy.observe(h); });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    /* theme */
    syncThemeIcons();
    var themeBtn = document.getElementById("themeToggle");
    if (themeBtn) themeBtn.addEventListener("click", function () {
      root.classList.toggle("dark");
      try { localStorage.setItem(THEME_KEY, root.classList.contains("dark") ? "dark" : "light"); } catch (e) {}
      syncThemeIcons();
    });

    /* header state on scroll */
    var header = document.querySelector(".site-header");
    if (header) {
      var onScroll = function () {
        header.classList.toggle("is-scrolled", window.scrollY > 8);
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    /* mobile nav - supports both .topnav and the product-page #primary-nav markup */
    function wireNav(toggleSel, navSel) {
      var toggle = document.querySelector(toggleSel), nav = document.querySelector(navSel);
      if (!toggle || !nav) return;
      function setOpen(open, returnFocus) {
        nav.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        var label = open ? "Close menu" : "Open menu";
        toggle.setAttribute("aria-label", label);
        toggle.setAttribute("title", label);
        if (!open && returnFocus) toggle.focus();
      }
      toggle.setAttribute("aria-label", "Open menu");
      toggle.setAttribute("title", "Open menu");
      toggle.addEventListener("click", function () {
        setOpen(!nav.classList.contains("open"));
      });
      nav.addEventListener("click", function (e) {
        if (e.target.closest("a")) setOpen(false);
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && nav.classList.contains("open")) setOpen(false, true);
      });
      document.addEventListener("click", function (e) {
        if (!nav.classList.contains("open")) return;
        if (e.target.closest(toggleSel) || e.target.closest(navSel)) return;
        setOpen(false);
      });
      window.addEventListener("resize", function () {
        if (window.innerWidth > 980 && nav.classList.contains("open")) setOpen(false);
      });
    }
    wireNav("#navToggle", "#topnav");
    wireNav(".nav-toggle", "#primary-nav");

    /* consent */
    applyBanner();
    var bAll = document.getElementById("c-accept");
    var bNec = document.getElementById("c-reject");
    var bSave = document.getElementById("c-save");
    if (bAll) bAll.addEventListener("click", function () { decide(true, true, false); });
    if (bNec) bNec.addEventListener("click", function () { decide(false, false, false); });
    if (bSave) bSave.addEventListener("click", function () {
      var p = document.getElementById("c-pref"), a = document.getElementById("c-an"), m = document.getElementById("c-mkt");
      decide(p && p.checked, a && a.checked, m && m.checked);
    });
    document.querySelectorAll("[data-open-consent]").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        ev.preventDefault();
        var box = document.getElementById("consent");
        if (box) {
          box.classList.add("show");
          box.setAttribute("tabindex", "-1");
          box.focus({ preventScroll: true });
          box.scrollIntoView({ block: "nearest" });
        }
      });
    });
    document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

    /* policy pages: build contents list from headings */
    buildDocToc();

    /* Respect reduced motion for animated counters. */
    var prefersReducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    /* count-up stats (kept for compatibility with older markup) */
    function countUp(el) {
      var target = parseInt(el.getAttribute("data-count"), 10);
      var suffix = el.getAttribute("data-suffix") || "";
      if (isNaN(target)) return;
      if (prefersReducedMotion) { el.textContent = target + suffix; return; }
      var t0 = null, dur = 1200;
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * e) + (p === 1 ? suffix : "");
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    var counters = document.querySelectorAll("[data-count]");
    if ("IntersectionObserver" in window && counters.length) {
      var cio = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { countUp(en.target); cio.unobserve(en.target); } });
      }, { threshold: 0.5 });
      counters.forEach(function (el) { cio.observe(el); });
    }

    /* reveal hook (no content is hidden by CSS; kept for older markup) */
    var els = document.querySelectorAll(".reveal");
    if (els.length) els.forEach(function (el) { el.classList.add("in"); });
  });
  window.DestroConsent = { current: current, decide: decide };
})();
