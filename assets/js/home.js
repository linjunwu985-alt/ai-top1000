/* AI1000 Gallery — home page lists (featured picks, gallery preview, live demos) */
(function () {
  "use strict";
  var AI = window.AI;

  var FEATURED_IDS = [1, 435, 945];
  var PREVIEW_IDS = [1, 9, 38, 67, 107, 140, 26, 279, 599, 515, 852, 941];
  var DEMO_IDS = [941, 945, 946, 942, 981, 948];

  function pick(ids) {
    return ids.map(function (id) { return AI.byId.get(id); }).filter(Boolean);
  }

  function skeleton(container, n) {
    if (!container) return;
    var html = "";
    for (var i = 0; i < n; i++) html += '<div class="g-skel" aria-hidden="true"></div>';
    container.innerHTML = html;
  }

  function initKeyword() {
    var btn = document.getElementById("heroKeyword");
    if (!btn) return;
    var spans = Array.prototype.slice.call(btn.querySelectorAll("span[data-word]"));
    if (spans.length < 2) return;
    var index = 0;
    var timer = 0;
    var hovered = false;
    var focused = false;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    function show(next) {
      var prev = index;
      index = (next + spans.length) % spans.length;
      spans.forEach(function (s, i) {
        s.setAttribute("data-position", i === index ? "current" : i === prev ? "out" : "next");
        s.setAttribute("aria-hidden", i === index ? "false" : "true");
      });
      btn.setAttribute("aria-label", "切换关键词，当前为" + spans[index].textContent);
    }

    function schedule() {
      clearTimeout(timer);
      if (hovered || focused || reduced.matches || document.hidden) return;
      timer = setTimeout(function () {
        show(index + 1);
        schedule();
      }, 2700);
    }

    btn.addEventListener("click", function () {
      show(index + 1);
      schedule();
    });
    btn.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "mouse") {
        hovered = true;
        schedule();
      }
    });
    btn.addEventListener("pointerleave", function () {
      hovered = false;
      schedule();
    });
    btn.addEventListener("focus", function () {
      focused = btn.matches(":focus-visible");
      schedule();
    });
    btn.addEventListener("blur", function () {
      focused = false;
      schedule();
    });
    document.addEventListener("visibilitychange", schedule);
    if (reduced.addEventListener) reduced.addEventListener("change", schedule);
    schedule();
  }

  function boot() {
    initKeyword();
    var featuredEl = document.getElementById("featuredGrid");
    var galleryEl = document.getElementById("homeGallery");
    var demoEl = document.getElementById("homeDemos");
    skeleton(galleryEl, 8);
    skeleton(demoEl, 3);

    AI.loadData().then(function () {
      if (featuredEl) {
        featuredEl.innerHTML = pick(FEATURED_IDS).map(function (it, i) {
          return AI.featuredCard(it, i, i === 0);
        }).join("");
      }
      if (galleryEl) {
        galleryEl.innerHTML = pick(PREVIEW_IDS).map(AI.card).join("");
      }
      if (demoEl) {
        demoEl.innerHTML = pick(DEMO_IDS).map(AI.card).join("");
      }
    }).catch(function () {
      [galleryEl, demoEl].forEach(function (el) {
        if (el) el.innerHTML = '<div class="ai-empty" style="grid-column:1/-1"><strong>数据加载失败</strong>请刷新页面重试，或直接打开画廊页。</div>';
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
