/* AI1000 Gallery — explore page: filters, search, sorting, paging, URL state */
(function () {
  "use strict";
  var AI = window.AI;
  var PAGE = 48;

  var state = {
    part: "",
    section: "",
    region: "",
    q: "",
    sort: "curated",
    shown: PAGE
  };

  var els = {};
  var filtered = [];
  var sectionsByPart = {};
  var partsMeta = [];

  function readUrl() {
    var p = AI.param("part");
    state.part = p && ["A", "B", "C", "D"].indexOf(p.toUpperCase()) >= 0 ? p.toUpperCase() : "";
    state.section = AI.param("section") || "";
    state.region = AI.param("region") || "";
    state.q = AI.param("q") || "";
    var s = AI.param("sort") || "";
    state.sort = ["curated", "heat", "name"].indexOf(s) >= 0 ? s : "curated";
  }

  function writeUrl() {
    var q = new URLSearchParams();
    if (state.part) q.set("part", state.part);
    if (state.section) q.set("section", state.section);
    if (state.region) q.set("region", state.region);
    if (state.q) q.set("q", state.q);
    if (state.sort !== "curated") q.set("sort", state.sort);
    var qs = q.toString();
    history.replaceState(null, "", "explore.html" + (qs ? "?" + qs : ""));
  }

  function applyState() {
    if (els.input && els.input.value !== state.q) els.input.value = state.q;
    if (els.clear) els.clear.style.display = (els.input && els.input.value) ? "" : "none";
    if (els.sortControl && els.sortControl._select) els.sortControl._select(state.sort, true);
    renderSidebar();
    renderMobileChips();
    renderRegion();
    compute();
    renderList();
    writeUrl();
  }

  /* ---------------------------------------------------------- sidebar */
  function sidebarItem(label, count, active, onClick, title) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "v2-blog-sidebar__item" + (active ? " is-active" : "");
    b.innerHTML = '<span class="v2-blog-sidebar__indicator" aria-hidden="true"></span>' +
      '<span class="v2-blog-sidebar__label"></span>' +
      '<span class="v2-blog-sidebar__count"></span>';
    b.querySelector(".v2-blog-sidebar__label").textContent = label;
    b.querySelector(".v2-blog-sidebar__count").textContent = count;
    if (title) b.title = title;
    b.addEventListener("click", onClick);
    return b;
  }

  function renderSidebar() {
    if (!els.sidebar) return;
    var d = AI.data;
    els.sidebar.innerHTML = "";

    var group1 = document.createElement("div");
    group1.className = "ai-side-group";
    var t1 = document.createElement("h3");
    t1.className = "ai-side-title";
    t1.textContent = "部分";
    group1.appendChild(t1);
    group1.appendChild(sidebarItem("全部条目", d.stats.total, state.part === "", function () {
      state.part = ""; state.section = ""; state.region = ""; state.shown = PAGE; applyState();
    }));
    partsMeta.forEach(function (p) {
      group1.appendChild(sidebarItem(p.label || p.name, p.count, state.part === p.key, function () {
        state.part = p.key; state.section = ""; state.region = ""; state.shown = PAGE; applyState();
      }));
    });
    els.sidebar.appendChild(group1);

    var group2 = document.createElement("div");
    group2.className = "ai-side-group";
    var t2 = document.createElement("h3");
    t2.className = "ai-side-title";
    if (state.part) {
      t2.textContent = "分类 · " + AI.partShort[state.part];
      group2.appendChild(t2);
      var list = sectionsByPart[state.part] || [];
      group2.appendChild(sidebarItem("全部分类", (partsMeta.find(function (p) { return p.key === state.part; }) || {}).count || 0, state.section === "", function () {
        state.section = ""; state.shown = PAGE; applyState();
      }));
      list.forEach(function (s) {
        group2.appendChild(sidebarItem(s.title, s.count, state.section === s.title, function () {
          state.section = s.title; state.shown = PAGE; applyState();
        }, s.title));
      });
    } else {
      t2.textContent = "分类";
      group2.appendChild(t2);
      var hint = document.createElement("p");
      hint.className = "ai-side-hint";
      hint.textContent = "先选一个部分，这里会列出它的全部分类。例如「AI 产品与网站」下的对话助手、图像与设计、视频与数字人。";
      group2.appendChild(hint);
    }
    els.sidebar.appendChild(group2);
  }

  function renderMobileChips() {
    if (!els.chips) return;
    els.chips.innerHTML = "";
    if (!state.part) {
      els.chips.style.display = "none";
      return;
    }
    els.chips.style.display = "";
    var list = sectionsByPart[state.part] || [];
    var all = document.createElement("button");
    all.type = "button";
    all.textContent = "全部";
    all.className = state.section === "" ? "is-active" : "";
    all.addEventListener("click", function () { state.section = ""; state.shown = PAGE; applyState(); });
    els.chips.appendChild(all);
    list.forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = s.title + " " + s.count;
      b.className = state.section === s.title ? "is-active" : "";
      b.addEventListener("click", function () { state.section = s.title; state.shown = PAGE; applyState(); });
      els.chips.appendChild(b);
    });
  }

  /* ---------------------------------------------------------- region chips (websites only) */
  function renderRegion() {
    if (!els.regionRow) return;
    var show = state.part === "A";
    els.regionRow.hidden = !show;
    els.regionRow.querySelectorAll("[data-region]").forEach(function (b) {
      b.classList.toggle("is-active", (b.getAttribute("data-region") || "") === state.region);
    });
  }

  /* ---------------------------------------------------------- filter + sort */
  function compute() {
    var items = AI.data.items;
    var qTokens = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    filtered = items.filter(function (it) {
      if (state.part && it.part !== state.part) return false;
      if (state.section && it.section !== state.section) return false;
      if (state.part === "A" && state.region && it.region !== state.region) return false;
      if (qTokens.length) {
        var hay = (it.name + " " + it.desc + " " + it.domain + " " + it.section + " " + it.sub + " " + (it.region || "")).toLowerCase();
        for (var i = 0; i < qTokens.length; i++) if (hay.indexOf(qTokens[i]) < 0) return false;
      }
      return true;
    });
    if (state.sort === "heat") {
      filtered = filtered.slice().sort(function (a, b) { return (b.heatNum || 0) - (a.heatNum || 0) || a.id - b.id; });
    } else if (state.sort === "name") {
      filtered = filtered.slice().sort(function (a, b) { return a.name.localeCompare(b.name, "zh-Hans-CN"); });
    }
  }

  function renderList() {
    var total = filtered.length;
    if (els.count) els.count.textContent = total === AI.data.stats.total ? "共 " + total + " 件" : "筛出 " + total + " 件 / 共 " + AI.data.stats.total + " 件";

    if (!total) {
      els.grid.innerHTML = '<div class="ai-empty" style="grid-column:1/-1"><strong>没有符合条件的条目</strong>换个关键词，或者把筛选条件放宽一点。<div class="ai-search-empty-actions" style="margin-top:16px"><button type="button" class="v2-btn v2-btn--ghost v2-btn--capsule" id="resetFilters">重置全部筛选</button></div></div>';
      els.more.hidden = true;
      var rf = document.getElementById("resetFilters");
      if (rf) rf.addEventListener("click", resetAll);
      return;
    }

    var slice = filtered.slice(0, state.shown);
    var html = "";
    for (var i = 0; i < slice.length; i++) html += AI.card(slice[i]);
    els.grid.innerHTML = html;

    var rest = total - slice.length;
    if (rest > 0) {
      els.more.hidden = false;
      els.moreBtn.textContent = "加载更多（还有 " + rest + " 件）";
      els.moreCount.textContent = "已显示 " + slice.length + " / " + total;
    } else {
      els.more.hidden = true;
    }
  }

  function resetAll() {
    state.part = "";
    state.section = "";
    state.region = "";
    state.q = "";
    state.sort = "curated";
    state.shown = PAGE;
    if (els.input) els.input.value = "";
    applyState();
  }

  /* ---------------------------------------------------------- boot */
  function wire() {
    var sortEl = document.getElementById("sortControl");
    if (sortEl) {
      AI.initSegmented(sortEl, function (value) {
        state.sort = value; state.shown = PAGE; applyState();
      });
      els.sortControl = sortEl;
    }

    els.input = document.getElementById("exploreSearch");
    els.clear = document.getElementById("exploreClear");
    els.grid = document.getElementById("exploreGrid");
    els.more = document.getElementById("exploreMore");
    els.moreBtn = document.getElementById("exploreMoreBtn");
    els.moreCount = document.getElementById("exploreMoreCount");
    els.count = document.getElementById("exploreCount");
    els.sidebar = document.getElementById("exploreSidebar");
    els.chips = document.getElementById("exploreChips");
    els.regionRow = document.getElementById("exploreRegion");

    if (els.input) {
      var t = 0;
      els.input.addEventListener("input", function () {
        if (els.clear) els.clear.style.display = els.input.value ? "" : "none";
        clearTimeout(t);
        t = setTimeout(function () {
          state.q = els.input.value.trim();
          state.shown = PAGE;
          applyState();
        }, 120);
      });
      els.input.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && els.input.value) {
          els.input.value = "";
          state.q = "";
          state.shown = PAGE;
          applyState();
        }
      });
    }
    if (els.clear) {
      els.clear.addEventListener("click", function () {
        els.input.value = "";
        state.q = "";
        state.shown = PAGE;
        applyState();
        els.input.focus();
      });
    }
    if (els.moreBtn) {
      els.moreBtn.addEventListener("click", function () {
        state.shown += PAGE;
        renderList();
      });
    }
    if (els.regionRow) {
      els.regionRow.querySelectorAll("[data-region]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.region = b.getAttribute("data-region") || "";
          state.shown = PAGE;
          applyState();
        });
      });
    }

    /* skeleton before data */
    if (els.grid) {
      var sk = "";
      for (var i = 0; i < 8; i++) sk += '<div class="g-skel" aria-hidden="true"></div>';
      els.grid.innerHTML = sk;
    }
  }

  function boot() {
    readUrl();
    wire();
    AI.loadData().then(function (d) {
      partsMeta = d.parts;
      d.sections.forEach(function (s) {
        (sectionsByPart[s.part] = sectionsByPart[s.part] || []).push(s);
      });
      applyState();
    }).catch(function () {
      if (els.grid) els.grid.innerHTML = '<div class="ai-empty" style="grid-column:1/-1"><strong>数据加载失败</strong>请刷新页面重试。</div>';
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
