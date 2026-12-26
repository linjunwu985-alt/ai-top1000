/* AI1000 Gallery — item detail page (item.html?id=N) */
(function () {
  "use strict";
  var AI = window.AI;

  var ACTION_LABEL = {
    A: "访问官网",
    B: "打开 GitHub 仓库",
    C: "打开模型页",
    D: "打开在线 Demo"
  };

  var CAPTION = {
    A: "官网首页截图 · 2026-12-26 实拍",
    B: "GitHub 官方仓库卡片",
    C: "Hugging Face 官方模型缩略图",
    D: "Hugging Face 官方 Demo 缩略图"
  };

  var NOTE = {
    A: "链接与截图均于 2026-12-26 实测：站点可访问；写着“有人机验证”的站点对脚本会返回 403，但浏览器可以正常打开。",
    B: "仓库地址与星标数来自 GitHub API（2026-12-26）。卡片图为 GitHub 官方生成的仓库社交预览图。",
    C: "模型页与点赞数来自 Hugging Face API（2026-12-26）。缩略图由 Hugging Face 官方生成。",
    D: "该 Space 在整理当日处于运行中状态，打开即可在线体验，无需本地部署。"
  };

  function pad(n) { return AI.pad(n, 3); }

  function stateHtml(main, code, title, text) {
    main.innerHTML =
      '<section class="ai-state"><div class="v2-section-inner">' +
      '<p class="ai-state-code">' + AI.esc(code) + "</p>" +
      "<h1>" + AI.esc(title) + "</h1>" +
      "<p>" + AI.esc(text) + "</p>" +
      '<div class="ai-state__actions">' +
      '<a class="v2-btn v2-btn--main v2-btn--lg v2-btn--capsule" href="explore.html">去逛逛画廊 <span class="v2-btn__arrow" aria-hidden="true">→</span></a>' +
      '<a class="v2-btn v2-btn--ghost v2-btn--lg v2-btn--capsule" href="index.html">回到首页</a>' +
      "</div></div></section>";
    document.title = title + " · AI1000";
  }

  function coverHtml(it) {
    if (it.isShot) {
      return (
        '<div class="ai-cover">' +
        '<img class="ai-cover__img" src="' + AI.esc(it.img) + '" alt="' + AI.esc(it.name) + ' 的预览图" decoding="async">' +
        '<span class="ai-cover__tag"><i style="width:6px;height:6px;border-radius:99px;background:' + it.toneHex + ';display:inline-block"></i>' + AI.partShort[it.part] + "</span>" +
        "</div>" +
        '<p class="ai-cover__caption">' + AI.esc(CAPTION[it.part]) + "</p>"
      );
    }
    var logo = it.logo
      ? '<span class="ai-cover__logo"><img src="' + AI.esc(it.logo) + '" alt="" decoding="async"></span>'
      : '<span class="ai-cover__logo"><span>' + AI.esc((it.name.replace(/^[^A-Za-z0-9\u4e00-\u9fa5]+/, "").charAt(0) || "A").toUpperCase()) + "</span></span>";
    return (
      '<div class="ai-cover ai-cover--cover">' +
      '<img class="ai-cover__img" src="' + AI.esc(it.cover) + '" alt="" decoding="async">' + logo +
      '<span class="ai-cover__tag"><i style="width:6px;height:6px;border-radius:99px;background:' + it.toneHex + ';display:inline-block"></i>' + AI.partShort[it.part] + "</span>" +
      "</div>" +
      '<p class="ai-cover__caption">几何封面 · 由分类色调生成</p>'
    );
  }

  function relatedFor(it) {
    var d = AI.data;
    var same = d.items.filter(function (x) { return x.id !== it.id && x.section === it.section && x.part === it.part; });
    same.sort(function (a, b) { return (b.heatNum || 0) - (a.heatNum || 0) || a.id - b.id; });
    var out = same.slice(0, 8);
    if (out.length < 8) {
      var used = new Set(out.map(function (x) { return x.id; }));
      used.add(it.id);
      var others = d.items.filter(function (x) { return !used.has(x.id) && x.part === it.part; });
      others.sort(function (a, b) { return (b.heatNum || 0) - (a.heatNum || 0) || a.id - b.id; });
      out = out.concat(others.slice(0, 8 - out.length));
    }
    return out;
  }

  function render(main, it) {
    var d = AI.data;
    var statusCls = it.status.indexOf("人机") >= 0 ? "ai-tag--prot" : "ai-tag--ok";
    var tags =
      (it.region ? '<span class="ai-tag"><b>' + AI.esc(it.region) + "</b></span>" : "") +
      (it.heat ? '<span class="ai-tag">热度 <b>' + AI.esc(it.heat) + "</b></span>" : "") +
      '<span class="ai-tag ' + statusCls + '">' + AI.esc(it.status) + "</span>" +
      '<span class="ai-tag">No.<b>' + pad(it.id) + "</b></span>";

    var facts =
      "<div><dt>收录编号</dt><dd>No." + pad(it.id) + " / 1000</dd></div>" +
      "<div><dt>大类</dt><dd>" + AI.esc(it.partName) + "</dd></div>" +
      "<div><dt>分类</dt><dd>" + AI.esc(it.section) + (it.sub && it.sub !== it.section ? " · " + AI.esc(it.sub) : "") + "</dd></div>" +
      "<div><dt>来源</dt><dd>" + AI.esc(it.source) + "</dd></div>" +
      (it.region ? "<div><dt>地区</dt><dd>" + AI.esc(it.region) + "</dd></div>" : "") +
      (it.heat ? "<div><dt>热度</dt><dd>" + AI.esc(it.heat) + "</dd></div>" : "") +
      "<div><dt>链接状态</dt><dd>" + AI.esc(it.status) + "</dd></div>" +
      '<div><dt>链接</dt><dd><a href="' + AI.esc(it.url) + '" target="_blank" rel="noopener noreferrer">' + AI.esc(it.domain) + "</a></dd></div>";

    var related = relatedFor(it);
    var prev = AI.byId.get(it.id - 1);
    var next = AI.byId.get(it.id + 1);

    var pager = "";
    if (prev || next) {
      pager = '<nav class="ai-pager" aria-label="上一件与下一件">';
      pager += prev
        ? '<a class="prev" href="item.html?id=' + prev.id + '"><span>← 上一件 · No.' + pad(prev.id) + "</span><strong>" + AI.esc(prev.name) + "</strong><em>" + AI.esc(prev.section) + "</em></a>"
        : "<span></span>";
      pager += next
        ? '<a class="next" href="item.html?id=' + next.id + '"><span>下一件 · No.' + pad(next.id) + " →</span><strong>" + AI.esc(next.name) + "</strong><em>" + AI.esc(next.section) + "</em></a>"
        : "<span></span>";
      pager += "</nav>";
    }

    main.innerHTML =
      '<section class="ai-item-top"><div class="v2-section-inner">' +
      '<nav class="ai-crumb" aria-label="面包屑"><a href="index.html">首页</a><span class="sep">/</span>' +
      '<a href="explore.html">画廊</a><span class="sep">/</span>' +
      '<a href="explore.html?part=' + it.part + "&section=" + encodeURIComponent(it.section) + '">' + AI.esc(it.section) + "</a>" +
      '<span class="sep">/</span><span>' + AI.esc(it.name) + "</span></nav>" +
      coverHtml(it) +
      '<div class="ai-item-head">' +
      "<div>" +
      '<p class="ai-item-kicker"><i style="--dot:' + it.toneHex + '"></i>' + AI.esc(it.section) + (it.sub && it.sub !== it.section ? " · " + AI.esc(it.sub) : "") + "</p>" +
      "<h1>" + AI.esc(it.name) + "</h1>" +
      '<p class="ai-item-lead">' + AI.esc(it.desc) + "</p>" +
      '<div class="ai-item-actions">' +
      '<a class="v2-btn v2-btn--main v2-btn--lg v2-btn--capsule" href="' + AI.esc(it.url) + '" target="_blank" rel="noopener noreferrer"><span>' + ACTION_LABEL[it.part] + '</span><span class="ai-btn-ext" aria-hidden="true">↗</span></a>' +
      '<button type="button" class="v2-btn v2-btn--ghost v2-btn--lg v2-btn--capsule" data-copy-text="' + AI.esc(location.href) + '">复制页面链接</button>' +
      "</div>" +
      '<div class="ai-item-tags">' + tags + "</div>" +
      "</div>" +
      '<aside class="ai-facts"><h2>快速信息</h2><dl>' + facts + "</dl></aside>" +
      "</div></div></section>" +
      '<section class="ai-item-body"><div class="v2-section-inner">' +
      '<div class="ai-block"><h2>关于这件作品</h2><p>' + AI.esc(it.desc) + "</p><p>" + AI.esc(NOTE[it.part]) + "</p></div>" +
      (related.length
        ? '<div class="ai-block"><h2>同分类的其它作品</h2><div class="ai-grid">' + related.map(AI.card).join("") + "</div></div>"
        : "") +
      pager +
      "</div></section>";

    document.title = it.name + " · AI1000 全球 AI 精品画廊";
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", it.name + "：" + it.desc + "（" + it.partName + " · " + it.section + "）");

    /* swap related grid to 4 columns on wide screens via inline class hook */
    var grids = main.querySelectorAll(".ai-block .ai-grid");
    grids.forEach(function (g) { g.classList.add("ai-grid--preview"); });
  }

  function boot() {
    var main = document.getElementById("itemMain");
    if (!main) return;
    var raw = AI.param("id");
    var id = raw ? parseInt(raw, 10) : NaN;
    if (!raw || isNaN(id) || id < 1 || id > 1000) {
      stateHtml(main, "404", "没有找到这件作品", "链接里的编号无效或缺失。画廊里的 1000 件作品都从 1 到 1000 编号，回去挑一件看看吧。");
      return;
    }
    main.innerHTML =
      '<section class="ai-item-top"><div class="v2-section-inner">' +
      '<div class="g-skel" style="height:420px;border-radius:24px"></div>' +
      "</div></section>";
    AI.loadData().then(function () {
      var it = AI.byId.get(id);
      if (!it) {
        stateHtml(main, "404", "没有找到这件作品", "编号 No." + AI.pad(id, 3) + " 不在这一期清单里。");
        return;
      }
      render(main, it);
      window.scrollTo(0, 0);
    }).catch(function () {
      stateHtml(main, "出错了", "数据加载失败", "请刷新页面重试。");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
