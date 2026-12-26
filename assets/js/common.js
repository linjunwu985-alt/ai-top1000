/* AI1000 Gallery — shared runtime: theme, segmented controls, nav, search, scroll ruler, cards */
(function () {
  "use strict";

  var AI = (window.AI = window.AI || {});
  var docEl = document.documentElement;
  var THEME_KEY = "ai1000_theme";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ------------------------------------------------------------ utilities */
  AI.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  AI.partShort = { A: "网站", B: "GitHub", C: "模型", D: "Demo" };
  AI.partLabel = {
    A: "AI 产品与网站",
    B: "GitHub 开源项目",
    C: "Hugging Face 热门模型",
    D: "Hugging Face 在线 Demo",
  };

  AI.param = function (name) {
    try {
      return new URLSearchParams(location.search).get(name);
    } catch (e) {
      return null;
    }
  };

  AI.fmtNum = function (n) {
    return Number(n || 0).toLocaleString("en-US");
  };

  AI.pad = function (n, len) {
    return String(n).padStart(len || 3, "0");
  };

  /* ------------------------------------------------------------ theme */
  function readThemePref() {
    try {
      return localStorage.getItem(THEME_KEY) || "dark";
    } catch (e) {
      return "dark";
    }
  }

  function systemDark() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function resolveTheme(pref) {
    if (pref === "system") return systemDark() ? "dark" : "light";
    return pref === "light" ? "light" : "dark";
  }

  AI.themePref = function () {
    return docEl.getAttribute("data-theme-pref") || readThemePref();
  };

  AI.resolvedTheme = function () {
    return docEl.getAttribute("data-v2-theme") || "dark";
  };

  AI.setTheme = function (pref, persist) {
    if (["system", "light", "dark"].indexOf(pref) < 0) pref = "dark";
    if (persist !== false) {
      try {
        localStorage.setItem(THEME_KEY, pref);
      } catch (e) {
        /* storage may be unavailable */
      }
    }
    var resolved = resolveTheme(pref);
    docEl.setAttribute("data-theme-pref", pref);
    docEl.setAttribute("data-v2-theme", resolved);
    document.querySelectorAll("[data-theme-control]").forEach(function (el) {
      if (el._select) el._select(pref, true);
    });
    window.dispatchEvent(new CustomEvent("ai-theme-change", { detail: { pref: pref, resolved: resolved } }));
  };

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
    if (AI.themePref() === "system") AI.setTheme("system", false);
  });

  /* ------------------------------------------------------------ segmented control */
  AI.initSegmented = function (el, onChange) {
    if (!el) return null;
    var indicator = el.querySelector(".v2-segmented__indicator");
    var buttons = Array.prototype.slice.call(el.querySelectorAll(".v2-segmented__btn"));

    function place() {
      var active = el.querySelector('.v2-segmented__btn[data-selected="true"]') || buttons[0];
      if (!active || !indicator) return;
      indicator.style.width = active.offsetWidth + "px";
      indicator.style.height = active.offsetHeight + "px";
      indicator.style.transform = "translate3d(" + active.offsetLeft + "px, " + active.offsetTop + "px, 0)";
      el.setAttribute("data-ready", "true");
    }

    function select(value, silent) {
      value = String(value);
      buttons.forEach(function (b) {
        b.setAttribute("data-selected", b.getAttribute("data-value") === value ? "true" : "false");
      });
      el.setAttribute("data-value", value);
      place();
      if (!silent && onChange) onChange(value);
    }

    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-value");
        select(v);
        b.blur();
      });
    });

    if ("ResizeObserver" in window) new ResizeObserver(place).observe(el);
    window.addEventListener("resize", place, { passive: true });
    requestAnimationFrame(place);

    el._select = select;
    el._place = place;
    var initial = el.getAttribute("data-value") || (el.querySelector('[data-selected="true"]') || {}).getAttribute("data-value");
    if (initial) select(initial, true);
    return { select: select, place: place };
  };

  /* ------------------------------------------------------------ data */
  var dataPromise = null;
  AI.loadData = function () {
    if (dataPromise) return dataPromise;
    dataPromise = fetch("data/items.json")
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (d) {
        AI.data = d;
        AI.byId = new Map(d.items.map(function (it) { return [it.id, it]; }));
        AI.suggest = [1, 9, 26, 435, 599, 851, 945, 140, 193].map(function (id) { return AI.byId.get(id); }).filter(Boolean);
        return d;
      });
    return dataPromise;
  };

  AI.search = function (q, limit) {
    if (!AI.data) return [];
    var tokens = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    var out = [];
    for (var i = 0; i < AI.data.items.length; i++) {
      var it = AI.data.items[i];
      var name = it.name.toLowerCase();
      var desc = it.desc.toLowerCase();
      var rest = (it.domain + " " + it.section + " " + it.sub + " " + (it.region || "") + " " + AI.partShort[it.part]).toLowerCase();
      var score = 0;
      var ok = true;
      for (var j = 0; j < tokens.length; j++) {
        var t = tokens[j];
        if (name === t) score += 100;
        else if (name.indexOf(t) === 0) score += 80;
        else if (name.indexOf(t) >= 0) score += 60;
        else if (desc.indexOf(t) >= 0) score += 30;
        else if (rest.indexOf(t) >= 0) score += 16;
        else { ok = false; break; }
      }
      if (ok) out.push([score + Math.min(20, Math.log10((it.heatNum || 0) + 1) * 3), it]);
    }
    out.sort(function (a, b) { return b[0] - a[0] || a[1].id - b[1].id; });
    return out.slice(0, limit || 40).map(function (x) { return x[1]; });
  };

  function highlight(text, query) {
    var tokens = String(query || "").trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) return AI.esc(text);
    var re = new RegExp("(" + tokens.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", "ig");
    return String(text).split(re).map(function (part, i) {
      return i % 2 === 1 ? "<mark>" + AI.esc(part) + "</mark>" : AI.esc(part);
    }).join("");
  }

  /* ------------------------------------------------------------ card renderer */
  AI.card = function (it) {
    var href = "item.html?id=" + it.id;
    var media;
    if (it.isShot) {
      media = '<img class="g-img" src="' + AI.esc(it.imgSmall || it.img) + '" srcset="' +
        AI.esc(it.imgSmall || it.img) + " 400w, " + AI.esc(it.img) + ' 800w" sizes="(max-width: 720px) 92vw, (max-width: 1180px) 44vw, 280px" alt="" loading="lazy" decoding="async">';
    } else {
      var logo;
      if (it.logo) {
        logo = '<span class="g-card__logo"><img src="' + AI.esc(it.logo) + '" alt="" loading="lazy" decoding="async"></span>';
      } else {
        var ch = (it.name.replace(/^[^A-Za-z0-9\u4e00-\u9fa5]+/, "").charAt(0) || "A").toUpperCase();
        logo = '<span class="g-card__logo"><span>' + AI.esc(ch) + "</span></span>";
      }
      media = '<img class="g-img" src="' + AI.esc(it.cover) + '" alt="" loading="lazy" decoding="async">' + logo;
    }
    var subline = it.section + (it.sub && it.sub !== it.section ? " · " + it.sub : "");
    var foot = it.region
      ? '<span class="g-chip g-chip--region">' + AI.esc(it.region) + "</span>"
      : '<span class="g-chip">' + AI.esc(it.source) + "</span>";
    var heat = it.heat ? '<span class="g-card__heat">' + AI.esc(it.heat) + "</span>" : "";
    return (
      '<a class="g-card" href="' + href + '" aria-label="' + AI.esc(it.name) + '">' +
      '<div class="g-card__media' + (it.isShot ? "" : " g-card__media--cover") + '">' + media +
      '<span class="g-card__badge"><i style="--dot:' + it.toneHex + '"></i>' + AI.partShort[it.part] + "</span>" +
      heat +
      "</div>" +
      '<div class="g-card__body">' +
      '<div class="g-card__eyebrow"><span class="g-dot" style="--dot:' + it.toneHex + '"></span><span>' + AI.esc(subline) + "</span></div>" +
      '<h3 title="' + AI.esc(it.name) + '">' + AI.esc(it.name) + "</h3>" +
      "<p>" + AI.esc(it.desc) + "</p>" +
      '<div class="g-card__foot">' + foot + '<span class="g-card__go">查看 <span aria-hidden="true">→</span></span></div>' +
      "</div></a>"
    );
  };

  AI.featuredCard = function (it, index, lead) {
    var art = it.isShot
      ? '<img class="v2-art-img" src="' + AI.esc(it.img) + '" alt="" loading="' + (lead ? "eager" : "lazy") + '" decoding="async">'
      : '<img class="v2-art-img" src="' + AI.esc(it.cover) + '" alt="" loading="lazy" decoding="async">';
    var cls = "v2-blog-featured__card" + (lead ? " v2-blog-featured__card--lead" : "");
    return (
      '<a class="' + cls + '" href="item.html?id=' + it.id + '" style="--tone-dot:' + it.toneHex + '">' +
      '<span class="v2-blog-featured__art" aria-hidden="true">' + art + '<span class="v2-blog-featured__scrim"></span></span>' +
      '<div class="v2-blog-featured__top">' +
      '<span class="v2-blog-featured__kicker"><i class="v2-blog-featured__dot" aria-hidden="true"></i><span>' + AI.esc(AI.partLabel[it.part]) + "</span></span>" +
      '<span class="v2-blog-featured__idx">' + String(index + 1).padStart(2, "0") + "</span>" +
      "</div>" +
      '<div class="v2-blog-featured__body"><h2>' + AI.esc(it.name) + "</h2>" +
      '<p class="v2-blog-featured__desc">' + AI.esc(it.desc) + "</p></div>" +
      '<div class="v2-blog-featured__foot"><span>' + AI.esc(it.section) + (it.region ? " · " + AI.esc(it.region) : "") + "</span>" +
      '<span class="v2-blog-featured__arrow" aria-hidden="true">查看详情 →</span></div>' +
      "</a>"
    );
  };

  /* ------------------------------------------------------------ rolling numbers */
  AI.buildRolling = function (el) {
    if (el._built) return;
    el._built = true;
    var value = el.getAttribute("data-value") || el.textContent.trim();
    var reduced = reduceMotion.matches;
    el.innerHTML = "";
    var sr = document.createElement("span");
    sr.className = "v2-sr-only";
    sr.textContent = value;
    el.appendChild(sr);
    var visual = document.createElement("span");
    visual.className = "v2-rolling-number__visual";
    visual.setAttribute("aria-hidden", "true");
    var digitIdx = 0;
    Array.from(value).forEach(function (ch) {
      if (ch >= "0" && ch <= "9") {
        var target = parseInt(ch, 10);
        var delay = digitIdx * 100;
        digitIdx += 1;
        var digit = document.createElement("span");
        digit.className = "v2-rolling-number__digit";
        digit.style.setProperty("--digit-position", reduced ? target : 0);
        digit.style.setProperty("--roll-delay", delay + "ms");
        digit.style.setProperty("--roll-duration", "980ms");
        var track = document.createElement("span");
        track.className = "v2-rolling-number__track";
        for (var n = 0; n <= target; n++) {
          var s = document.createElement("span");
          s.textContent = n;
          track.appendChild(s);
        }
        digit.appendChild(track);
        visual.appendChild(digit);
      } else {
        var st = document.createElement("span");
        st.className = "v2-rolling-number__static";
        st.textContent = ch;
        visual.appendChild(st);
      }
    });
    el.appendChild(visual);
    if (reduced) return;
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) {
        el.querySelectorAll(".v2-rolling-number__digit").forEach(function (d) {
          d.style.setProperty("--digit-position", d.querySelectorAll(".v2-rolling-number__track > span").length - 1);
        });
        io.disconnect();
      }
    }, { threshold: 0.25 });
    io.observe(el);
  };

  /* ------------------------------------------------------------ scroll ruler */
  function initScrollIndicator() {
    var host = document.querySelector(".v2-scroll-indicator");
    if (!host) return;
    var track = host.querySelector(".v2-scroll-indicator__track");
    var pct = host.querySelector(".v2-scroll-indicator__pct");
    var COUNT = 25;
    var marks = [];
    track.innerHTML = "";
    for (var i = 0; i < COUNT; i++) {
      var m = document.createElement("span");
      m.className = "v2-scroll-indicator__mark";
      track.appendChild(m);
      marks.push(m);
    }
    var progress = 0;
    var hoverIdx = null;
    var dragging = false;
    var raf = 0;

    function renderMarks() {
      var activeIdx = progress * (COUNT - 1);
      for (var k = 0; k < COUNT; k++) {
        var d = Math.abs(k - activeIdx);
        var fa = Math.exp(-(d * d) / 2.8);
        var fh = hoverIdx !== null ? Math.exp(-Math.pow(k - hoverIdx, 2) / 3.4) * 0.52 : 0;
        var c = Math.min(1, Math.max(fa, fh));
        marks[k].style.setProperty("--mark-scale", (0.26 + 0.74 * c).toFixed(4));
        marks[k].style.setProperty("--mark-opacity", (0.22 + 0.78 * c).toFixed(4));
        marks[k].classList.toggle("is-active", d < 0.85);
      }
      var percent = Math.round(progress * 100);
      pct.textContent = percent + "%";
      track.setAttribute("aria-valuenow", String(percent));
      host.style.setProperty("--v2-scroll-progress", progress);
    }

    function sync() {
      raf = 0;
      var doc = document.documentElement;
      var max = Math.max(0, doc.scrollHeight - window.innerHeight);
      host.setAttribute("data-visible", max > 140 ? "true" : "false");
      progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      renderMarks();
    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(sync);
    }

    function ratioFromY(clientY) {
      var r = track.getBoundingClientRect();
      if (r.height <= 0) return 0;
      return Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    }

    function scrollToRatio(ratio) {
      var max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: ratio * max, behavior: "auto" });
    }

    track.addEventListener("pointerdown", function (e) {
      dragging = true;
      try { track.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      var r = ratioFromY(e.clientY);
      hoverIdx = r * (COUNT - 1);
      host.setAttribute("data-interactive", "true");
      scrollToRatio(r);
    });
    track.addEventListener("pointermove", function (e) {
      var r = ratioFromY(e.clientY);
      hoverIdx = r * (COUNT - 1);
      host.setAttribute("data-interactive", "true");
      renderMarks();
      if (dragging) scrollToRatio(r);
    });
    function endDrag() {
      dragging = false;
    }
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);
    track.addEventListener("pointerleave", function () {
      if (!dragging) {
        hoverIdx = null;
        host.setAttribute("data-interactive", "false");
        renderMarks();
      }
    });
    track.addEventListener("keydown", function (e) {
      var step = 0.08;
      var max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        window.scrollTo({ top: Math.min(1, progress + step) * max, behavior: "smooth" });
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        window.scrollTo({ top: Math.max(0, progress - step) * max, behavior: "smooth" });
      } else if (e.key === "Home") {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (e.key === "End") {
        e.preventDefault();
        window.scrollTo({ top: max, behavior: "smooth" });
      }
    });

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    if ("ResizeObserver" in window) new ResizeObserver(schedule).observe(document.body);
    sync();
  }

  /* ------------------------------------------------------------ floating actions */
  function initFloating() {
    var topBtn = document.getElementById("floatTop");
    var searchBtn = document.getElementById("floatSearch");
    if (searchBtn) {
      searchBtn.addEventListener("click", function () { AI.openSearch(); });
    }
    if (!topBtn) return;
    var ring = topBtn.querySelector("circle");
    var radius = 21;
    var circumference = 2 * Math.PI * radius;
    if (ring) {
      ring.setAttribute("stroke-dasharray", String(circumference));
    }
    var raf = 0;
    function sync() {
      raf = 0;
      var y = window.scrollY;
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      topBtn.setAttribute("data-visible", y > 280 ? "true" : "false");
      var ratio = Math.min(1, Math.max(0, y / max));
      if (ring) ring.setAttribute("stroke-dashoffset", String(circumference * (1 - ratio)));
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(sync); }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    topBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
    });
    sync();
  }

  /* ------------------------------------------------------------ header: nav, mega, drawer */
  function initNav() {
    var header = document.getElementById("siteHeader");
    if (!header) return;
    var isHome = !!document.querySelector(".v2-hero");
    var mega = document.getElementById("navMega");
    var backdrop = document.getElementById("megaBackdrop");
    var trigger = document.getElementById("megaTrigger");
    var menu = header.querySelector(".v2-nav__menu");
    var pill = header.querySelector(".v2-nav__hover-pill");
    var drawer = document.getElementById("navDrawer");
    var drawerBackdrop = document.getElementById("drawerBackdrop");
    var mobileToggle = document.getElementById("mobileToggle");
    var drawerClose = document.getElementById("drawerClose");
    var closeTimer = null;
    var hoveredAt = null;

    function syncTone() {
      header.classList.toggle("v2-nav--scrolled", window.scrollY > 14);
      if (!isHome) {
        header.classList.remove("v2-nav--over-dark");
        header.removeAttribute("data-dark-ruler");
        return;
      }
      var hero = document.querySelector(".v2-hero");
      if (!hero || AI.resolvedTheme() !== "dark") {
        header.classList.remove("v2-nav--over-dark");
        header.removeAttribute("data-dark-ruler");
        return;
      }
      var horizon = hero.getBoundingClientRect().bottom - (window.innerWidth <= 640 ? 120 : 160);
      header.classList.toggle("v2-nav--over-dark", horizon > 36);
      if (horizon > window.innerHeight / 2) header.setAttribute("data-dark-ruler", "");
      else header.removeAttribute("data-dark-ruler");
    }

    function setMega(open) {
      if (!mega || !trigger) return;
      mega.setAttribute("data-open", open ? "true" : "false");
      mega.setAttribute("aria-hidden", open ? "false" : "true");
      if (backdrop) {
        backdrop.setAttribute("data-open", open ? "true" : "false");
        backdrop.setAttribute("aria-hidden", open ? "false" : "true");
      }
      trigger.setAttribute("aria-expanded", open ? "true" : "false");
      header.classList.toggle("v2-nav--dropdown-open", open);
      var chev = trigger.querySelector(".v2-nav__chevron");
      if (chev) chev.classList.toggle("is-open", open);
      mega.querySelectorAll("[tabindex]").forEach(function (el) {
        el.setAttribute("tabindex", open ? "0" : "-1");
      });
    }

    function openMega(viaHover) {
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      if (viaHover && mega.getAttribute("data-open") !== "true") hoveredAt = Date.now();
      if (!viaHover) hoveredAt = null;
      setMega(true);
    }

    function scheduleCloseMega() {
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = setTimeout(function () {
        setMega(false);
        hoveredAt = null;
        closeTimer = null;
      }, 150);
    }

    if (trigger && mega) {
      setMega(false);
      trigger.addEventListener("pointerenter", function (e) {
        if (e.pointerType === "mouse") openMega(true);
      });
      trigger.addEventListener("click", function (e) {
        var open = mega.getAttribute("data-open") === "true";
        if (!open) {
          openMega(false);
          return;
        }
        if (e.detail > 0 && hoveredAt !== null && Date.now() - hoveredAt < 650) {
          hoveredAt = null;
          return;
        }
        setMega(false);
      });
      mega.addEventListener("pointerenter", function (e) {
        if (e.pointerType === "mouse" && closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      });
      mega.addEventListener("pointerleave", function (e) {
        if (e.pointerType === "mouse") scheduleCloseMega();
      });
      if (backdrop) backdrop.addEventListener("click", function () { setMega(false); });
      header.addEventListener("pointerleave", function (e) {
        if (e.pointerType !== "mouse") return;
        if (pill) pill.setAttribute("data-visible", "false");
        if (mega.getAttribute("data-open") === "true") scheduleCloseMega();
      });
      mega.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () { setMega(false); });
      });
    }

    if (menu && pill) {
      function movePill(target) {
        var c = menu.getBoundingClientRect();
        var t = target.getBoundingClientRect();
        pill.style.transform = "translate3d(" + (t.left - c.left) + "px, 0, 0)";
        pill.style.width = t.width + "px";
        pill.setAttribute("data-visible", "true");
      }
      menu.querySelectorAll(".v2-nav__item").forEach(function (item) {
        item.addEventListener("pointerenter", function (e) {
          if (e.pointerType === "mouse") movePill(item);
        });
        item.addEventListener("focus", function () { movePill(item); });
        item.addEventListener("pointerleave", function (e) {
          if (e.pointerType === "mouse") pill.setAttribute("data-visible", "false");
        });
      });
    }

    function setDrawer(open) {
      if (!drawer) return;
      drawer.setAttribute("data-open", open ? "true" : "false");
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
      if (drawerBackdrop) {
        drawerBackdrop.setAttribute("data-open", open ? "true" : "false");
        drawerBackdrop.setAttribute("aria-hidden", open ? "false" : "true");
      }
      document.body.style.overflow = open ? "hidden" : "";
    }
    if (mobileToggle) mobileToggle.addEventListener("click", function () { setDrawer(true); });
    if (drawerClose) drawerClose.addEventListener("click", function () { setDrawer(false); });
    if (drawerBackdrop) drawerBackdrop.addEventListener("click", function () { setDrawer(false); });
    if (drawer) {
      drawer.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () { setDrawer(false); });
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        setMega(false);
        setDrawer(false);
      }
    });

    var toneRaf = 0;
    function syncToneSchedule() {
      if (!toneRaf) toneRaf = requestAnimationFrame(function () { toneRaf = 0; syncTone(); });
    }
    window.addEventListener("scroll", syncToneSchedule, { passive: true });
    window.addEventListener("resize", syncToneSchedule, { passive: true });
    window.addEventListener("ai-theme-change", function () { syncTone(); if (AI.heroEngine && AI.heroEngine.setTheme) AI.heroEngine.setTheme(AI.resolvedTheme() === "dark"); });
    syncTone();
  }

  /* ------------------------------------------------------------ search modal */
  var searchState = { open: false, active: 0, results: [], mode: "suggest" };
  var searchEls = {};

  function renderSearch() {
    var list = searchEls.results;
    var query = searchEls.input.value.trim();
    var html = "";
    if (!query) {
      searchState.mode = "suggest";
      searchState.results = (AI.suggest || []).slice(0, 8);
      searchEls.footCount.textContent = "热门推荐";
    } else {
      searchState.mode = "query";
      searchState.results = AI.search(query, 36);
      searchEls.footCount.textContent = searchState.results.length ? "共 " + searchState.results.length + " 条结果" : "0 条结果";
    }
    var items = searchState.results;
    if (!items.length) {
      html = '<div class="search-empty">未找到与 “' + AI.esc(query) + '” 相关的内容<br><span style="font-size:12px">试试更短的关键词，例如：搜索、视频、模型、Demo、教程</span></div>';
    } else {
      items.forEach(function (it, idx) {
        var title = highlight(it.name, query);
        var sub = highlight(it.desc, query);
        html += '<a class="search-result-item' + (idx === searchState.active ? " is-active" : "") + '" href="item.html?id=' + it.id + '" data-idx="' + idx + '">' +
          '<div class="search-result-top"><span class="badge badge-neutral">' + AI.partShort[it.part] + "</span>" +
          '<span class="search-result-title">' + title + "</span>" +
          '<span class="search-result-go" aria-hidden="true">↵</span></div>' +
          '<div class="search-result-sub">' + AI.esc(it.section) + (it.region ? " · " + it.region : "") + " · " + sub + "</div></a>";
      });
    }
    list.innerHTML = html;
    list.querySelectorAll(".search-result-item").forEach(function (a) {
      a.addEventListener("mouseenter", function () {
        searchState.active = parseInt(a.getAttribute("data-idx"), 10) || 0;
        list.querySelectorAll(".search-result-item").forEach(function (x, i) {
          x.classList.toggle("is-active", i === searchState.active);
        });
      });
      a.addEventListener("click", function () { closeSearch(); });
    });
  }

  function moveActive(delta) {
    var n = searchState.results.length;
    if (!n) return;
    searchState.active = (searchState.active + delta + n) % n;
    var nodes = searchEls.results.querySelectorAll(".search-result-item");
    nodes.forEach(function (x, i) {
      x.classList.toggle("is-active", i === searchState.active);
    });
    var el = nodes[searchState.active];
    if (el) el.scrollIntoView({ block: "nearest" });
  }

  function openSearch() {
    if (!searchEls.modal) return;
    searchState.open = true;
    searchState.active = 0;
    searchEls.modal.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () {
      searchEls.input.focus();
      searchEls.input.select();
    });
    if (AI.data) {
      renderSearch();
    } else {
      searchEls.results.innerHTML = '<div class="search-empty">正在加载搜索索引…</div>';
      AI.loadData().then(function () {
        if (searchState.open) renderSearch();
      }).catch(function () {
        searchEls.results.innerHTML = '<div class="search-empty">搜索暂时不可用，请刷新页面重试。</div>';
      });
    }
  }

  function closeSearch() {
    if (!searchEls.modal) return;
    searchState.open = false;
    searchEls.modal.hidden = true;
    document.body.style.overflow = "";
  }

  AI.openSearch = openSearch;
  AI.closeSearch = closeSearch;

  function initSearch() {
    searchEls.modal = document.getElementById("searchModal");
    if (!searchEls.modal) return;
    searchEls.input = document.getElementById("searchInput");
    searchEls.results = document.getElementById("searchResults");
    searchEls.footCount = document.getElementById("searchFootCount");
    var composing = false;

    searchEls.input.addEventListener("input", function () {
      searchState.active = 0;
      renderSearch();
    });
    searchEls.input.addEventListener("compositionstart", function () { composing = true; });
    searchEls.input.addEventListener("compositionend", function () { composing = false; renderSearch(); });
    searchEls.input.addEventListener("keydown", function (e) {
      if (e.isComposing || composing || e.keyCode === 229) return;
      if (e.key === "ArrowDown") { e.preventDefault(); moveActive(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); moveActive(-1); }
      else if (e.key === "Enter") {
        var hit = searchState.results[searchState.active];
        if (hit) { e.preventDefault(); closeSearch(); location.href = "item.html?id=" + hit.id; }
      } else if (e.key === "Escape") { e.preventDefault(); closeSearch(); }
    });
    searchEls.modal.addEventListener("click", function (e) {
      if (e.target === searchEls.modal) closeSearch();
    });
    var clearBtn = document.getElementById("searchClear");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        searchEls.input.value = "";
        searchState.active = 0;
        renderSearch();
        searchEls.input.focus();
      });
    }
    var escBtn = document.getElementById("searchEsc");
    if (escBtn) escBtn.addEventListener("click", closeSearch);

    document.addEventListener("keydown", function (e) {
      if (e.isComposing) return;
      var key = (e.key || "").toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === "k") {
        e.preventDefault();
        if (searchState.open) closeSearch();
        else openSearch();
      } else if (e.key === "Escape" && searchState.open) {
        closeSearch();
      }
    });
    document.querySelectorAll("[data-search-open]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.preventDefault(); openSearch(); });
    });
  }

  /* ------------------------------------------------------------ reveal on scroll */
  function initReveal() {
    var els = document.querySelectorAll(".v2-reveal");
    if (!els.length) return;
    if (reduceMotion.matches || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -36px 0px" });
    els.forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("is-visible");
      else io.observe(el);
    });
  }

  /* ------------------------------------------------------------ boot */
  function boot() {
    /* theme controls (footer + drawer) */
    document.querySelectorAll("[data-theme-control]").forEach(function (el) {
      AI.initSegmented(el, function (value) { AI.setTheme(value, true); });
    });
    AI.setTheme(AI.themePref(), false);

    initNav();
    initSearch();
    initScrollIndicator();
    initFloating();
    initReveal();

    document.querySelectorAll(".v2-rolling-number[data-value]").forEach(function (el) {
      AI.buildRolling(el);
    });

    /* copy buttons */
    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("[data-copy-text]");
      if (!btn) return;
      var text = btn.getAttribute("data-copy-text");
      var done = function () {
        var old = btn.getAttribute("data-copy-label") || btn.textContent;
        btn.setAttribute("data-copy-label", old);
        btn.textContent = "已复制 ✓";
        setTimeout(function () { btn.textContent = old; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
      } else {
        fallbackCopy(text);
        done();
      }
    });
    function fallbackCopy(text) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (err) { /* noop */ }
      document.body.removeChild(ta);
    }

    /* glow-follow cards (product cards) */
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      document.querySelectorAll(".v2-product-card, .v2-statistics__grid--glow").forEach(function (el) {
        el.addEventListener("pointermove", function (e) {
          var r = el.getBoundingClientRect();
          el.style.setProperty("--glow-x", (e.clientX - r.left) + "px");
          el.style.setProperty("--glow-y", (e.clientY - r.top) + "px");
        });
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
