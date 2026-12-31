/* ============================================================================
 * ui-qai.js — 活盘 AI 问答抽屉（自定义 OpenAI 兼容接口 + 离线实时直解）
 * ============================================================================ */
(function () {
  "use strict";
  if (window.__QAI__) return;
  window.__QAI__ = 1;

  /* 开源版默认不内置任何私有云端凭证；可在「命盘」弹窗填入自己的 OpenAI 兼容接口 */
  var CLOUD = null;
  var IS_LOCAL = location.protocol === "file:";
  var O8 = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  var O12 = ["zi", "chou", "yin", "mao", "chen", "si", "wu", "wei", "shen", "you", "xu", "hai"];
  var DIR_MAP_CN = { 正东: "E", 东: "E", 东南: "SE", 正南: "S", 南: "S", 西南: "SW", 正西: "W", 西: "W", 西北: "NW", 正北: "N", 北: "N", 东北: "NE" };

  function customConf() {
    try {
      var c = JSON.parse(localStorage.getItem("qj:aiConfig") || "null");
      if (c && c.baseUrl && c.apiKey) return c;
    } catch (e) {}
    return null;
  }
  function activeMode() {
    var cc = customConf();
    if (cc) return { kind: "custom", label: cc.model || "自定义模型", conf: cc };
    if (CLOUD && CLOUD.endpoint && !IS_LOCAL) return { kind: "cloud", label: CLOUD.model || "云端模型", conf: CLOUD };
    return { kind: "local", label: "离线直解", conf: null };
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function mdLite(s) {
    return String(s || "").split(/\n+/).map(function (ln) {
      var t = ln.trim();
      if (!t) return "";
      var html = esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
      if (/^[-•·]\s*/.test(t)) return '<div class="qai-li">' + html.replace(/^[-•·]\s*/, "") + "</div>";
      return '<div class="qai-p">' + html + "</div>";
    }).join("");
  }

  function getBundle() {
    return (window.QJ_APP && window.QJ_APP.getCurrentBundle && window.QJ_APP.getCurrentBundle()) || null;
  }
  function getHex() {
    return (window.QJ_APP && window.QJ_APP.getActiveHex && window.QJ_APP.getActiveHex()) || null;
  }

  /* ---------- 生成喂给大模型的实时盘面摘要 ---------- */
  function buildLiveDigest() {
    var b = getBundle();
    if (!b || !b.chart) return "当前盘面未加载。";
    var m = b.meta || {}, c = b.chart, hd = (b.hub && b.hub.detail) || {};
    var lines = [];
    lines.push("日期：" + c.date + " " + (c.weekday || "") + "｜场景：" + (m.scene ? m.scene.name : "") + "｜模式：" + (m.mode === "now" ? "此刻实时(" + m.focusHourKey + ")" : "全天12局聚合"));
    var Sc = window.QJE && window.QJE.Scenes;
    var shaStr = "";
    if (m.almanac && m.almanac.sha) {
      var rawSha = m.almanac.sha;
      var shaCN = (window.QJE && window.QJE.Calendar && window.QJE.Calendar.DIR_CN && window.QJE.Calendar.DIR_CN[rawSha])
        || (Sc && Sc.DIR_CN && Sc.DIR_CN[rawSha]) || rawSha;
      shaStr = "｜煞" + shaCN;
    }
    lines.push("四柱：" + c.pillars + "｜日空：" + c.kong + "｜黄历：" + ((m.almanac && m.almanac.brief) || "—") + shaStr);
    lines.push("总纲：" + (hd.verdict || ""));
    if (m.natal && Array.isArray(m.natal.shenshaList) && m.natal.shenshaList.length) {
      lines.push("今日神煞：" + m.natal.shenshaList.map(function (s) { return s.name + "在" + s.zhi + "(" + s.dir + "/" + s.hourKey + ")"; }).join("；"));
    }
    if (m.natal && m.natal.ziwei && m.natal.ziwei.summary) {
      lines.push("紫微旁证：" + m.natal.ziwei.summary);
    }
    var qm = m.qimenNow;
    if (qm && qm.palaces) {
      var qp = [];
      for (var n = 1; n <= 9; n++) {
        var p = qm.palaces[n];
        if (!p || n === 5) continue;
        qp.push((p.shortName || p.name) + "(" + p.dir + "):" + p.door + "+" + p.deity + "+" + p.star + (p.isEmpty ? "[空]" : "") + (p.menPo ? "[迫]" : "") + (p.isHorse ? "[马]" : ""));
      }
      lines.push("当前时辰奇门八宫：" + qp.join(" / "));
    }
    lines.push("八方位评分：\n" + O8.map(function (k) {
      var d = b.dir[k]; if (!d) return "";
      return "  " + d.detail.name + " [" + d.detail.tag + " " + d.score + "]：" + d.detail.verdict;
    }).join("\n"));
    lines.push("十二时辰：\n" + O12.map(function (k) {
      var h = b.hour[k]; if (!h) return "";
      return "  " + h.detail.name + " [" + h.detail.tag + " " + h.score + "] 最佳方:" + (h.meta && h.meta.bestDir ? h.meta.bestDir : "");
    }).join("\n"));
    var hx = getHex();
    if (hx && window.QJE && window.QJE.Liuyao && window.QJE.Liuyao.formatForAI) {
      try { lines.push("当前锁定六爻卦：\n" + window.QJE.Liuyao.formatForAI(hx)); } catch (e) {}
    } else if (hx && hx.benGua) {
      lines.push("当前锁定六爻卦：" + hx.question + " → " + hx.benGua.name + (hx.bianGua ? " 变 " + hx.bianGua.name : "（安静）"));
    }
    return lines.join("\n");
  }

  function systemPrompt() {
    return "你是「双环活盘」的解盘搭子。说人话，短句，先给结论再给理由，最后一句落地提醒。"
      + "不堆术语，不用星号井号标题。涉及钱、感情、健康末尾补一句「民俗参考，不是决定」。"
      + "只依据下面这份实时算出的盘面作答，不另排盘、不编造不存在的神煞或空亡：\n\n" + buildLiveDigest();
  }

  /* ---------- 离线实时直解（按提问意图动态重排场景 + 结合实时/卦象/四派真实分歧） ---------- */
  function localSmartAnswer(q) {
    var baseB = getBundle();
    if (!baseB) return "盘面还没准备好，稍等一秒再问。";
    var Sc = window.QJE && window.QJE.Scenes;
    var Ly = window.QJE && window.QJE.Liuyao;
    var Nat = window.QJE && window.QJE.Natal;
    var text = String(q || "");
    var baseM = baseB.meta || {};
    var wantsNow = /现在|这会儿|马上|今晚|待会儿|此刻|等下|等会/.test(text);
    var inferredScene = (Sc && Sc.inferSceneFromText) ? Sc.inferSceneFromText(text) : null;
    if (!inferredScene) {
      if (/桃花|女生|约会|乐子|好玩|逛街|清吧/.test(text)) inferredScene = "peach";
      else if (/钱|财|合作|副业|客户|报价|签约/.test(text)) inferredScene = "money";
      else if (/跑|夜跑|晨跑|出行|散步/.test(text)) inferredScene = "run";
      else if (/安全|避坑|冲突|稳|风险|靠谱/.test(text)) inferredScene = "safe";
      else if (/旺自己|回血|充电|咖啡|独处|放松/.test(text)) inferredScene = "boost";
    }
    var targetScene = inferredScene || baseM.sceneId || "all";
    var targetMode = wantsNow ? "now" : (baseM.mode || "allday");
    var useRebuilt = Sc && Sc.buildDayView && (targetScene !== baseM.sceneId || targetMode !== baseM.mode);
    var b = baseB;
    if (useRebuilt) {
      var prof = Nat && Nat.getProfile ? Nat.getProfile() : null;
      var fh = baseM.focusHourKey || "si";
      b = Sc.buildDayView(baseM.dateStr, targetScene, targetMode, fh, prof, getHex());
    }
    var m = b.meta || {}, c = b.chart;
    var topD = b.dir[m.topDir], badD = b.dir[m.badDir], topH = b.hour[m.bestHour];
    var topHName = topH ? topH.detail.name.split(" · ")[0] : "";
    var scName = m.scene ? m.scene.name : "";
    var hx = getHex();
    var switchTip = (inferredScene && inferredScene !== baseM.sceneId)
      ? "（已自动按「" + scName + "」" + (targetMode === "now" ? "·此刻实时" : "") + "帮你重算）\n"
      : "";

    if (/卦|六爻|摇|刚才那/.test(text) && hx && hx.benGua) {
      var plain = "";
      if (Ly && typeof Ly.plainReading === "function") {
        try {
          var pr = Ly.plainReading(hx, targetScene);
          if (typeof pr === "string") plain = pr;
          else if (pr) {
            var pParts = [];
            if (pr.verdict || pr.headline || pr.tendency) pParts.push("判断：**" + (pr.verdict || pr.headline || pr.tendency) + "**");
            if (pr.why || pr.reason || pr.detail) pParts.push("白话原因：" + (pr.why || pr.reason || pr.detail));
            if (pr.action || pr.advice || pr.todo) pParts.push("当下动作：" + (pr.action || pr.advice || pr.todo));
            plain = pParts.join("\n");
          }
        } catch (e) {}
      }
      return switchTip + "你现在挂着的原盘是「" + hx.question + "」→ **" + hx.benGua.name + "**" + (hx.bianGua ? " 变 **" + hx.bianGua.name + "**" : "（六爻安静）") + "。\n"
        + (plain ? plain + "\n" : ("卦义：" + (hx.benGua.brief || "先稳住现状看动静") + "。\n"))
        + "配合今天盘面：按「" + scName + "」首选 **" + (Sc ? Sc.DIR_CN[m.topDir] : m.topDir) + "**，时段挑 **" + topHName + "**" + (m.earlierHigherNote || "") + "。原盘已锁定，别连着换问法重摇。";
    }

    var dirMatch = text.match(/东南|西南|东北|西北|正东|正南|正西|正北|东|南|西|北/);
    if (dirMatch) {
      var dk = DIR_MAP_CN[dirMatch[0]], dObj = b.dir[dk];
      if (dObj) {
        var altTxt = (dk !== m.topDir && topD)
          ? ("\n如果你想换个更顺的选择：推荐改走 **" + topD.detail.name + "**（" + topD.meta.mainDoor + "+" + topD.meta.mainDeity + "），去处参考：" + (topD.meta.venueShort || topD.meta.venue) + "。")
          : "";
        var lateTxt = m.allRemLate ? "（今晚剩下的时段偏晚，办完就收。）" : (m.earlierHigherNote || "");
        return switchTip + "**" + dObj.detail.name + "** 按「" + scName + "」" + (targetMode === "now" ? "（此刻实时）" : "") + "属【" + dObj.detail.tag + "】。\n"
          + "奇门主象：" + dObj.meta.mainDoor + " + " + dObj.meta.mainDeity + " + " + dObj.meta.mainStar + "。\n"
          + "去处参考：" + dObj.meta.venue + "。\n"
          + "要留意的：" + dObj.detail.warn + (lateTxt ? " " + lateTxt : "") + altTxt + "\n民俗参考，不是决定。";
      }
    }

    if (/四派|打架|矛盾|谁说了算/.test(text)) {
      var vs = (b.hub.detail.views || []).map(function (v) { return "- " + v.s + "（" + v.st + "）：" + v.t; }).join("\n");
      var dynDiff = (b.hub.detail && b.hub.detail.diff) ? ("\n**今天怎么取舍**：" + b.hub.detail.diff) : "";
      return switchTip + "今天四派各自口径如下：\n" + vs + dynDiff;
    }

    if (wantsNow || /几点|什么时候/.test(text)) {
      var nowH = b.hour[m.focusHourKey] || topH;
      var nowBestDirName = (Sc && nowH && nowH.meta && nowH.meta.bestDir) ? Sc.DIR_CN[nowH.meta.bestDir] : "";
      if (m.allRemLate) {
        return switchTip + "这会儿（**" + nowH.detail.name.split(" · ")[0] + "**）最顺的是 **" + nowBestDirName + "**；今晚剩下的时段偏晚，办完就收。"
          + (m.earlierHigherNote || "") + "\n"
          + "此刻避开：" + badD.detail.name + "（" + badD.detail.warn + "）\n民俗参考，不是决定。";
      }
      return switchTip + "按当前焦点 **" + nowH.detail.name + "** 看，最顺方位是 **" + nowBestDirName + "**。\n"
        + "接下来更顺的窗口是 **" + topHName + " · " + (Sc ? Sc.DIR_CN[m.topDir] : m.topDir) + "**" + (m.earlierHigherNote || "") + "，去处参考：" + topD.meta.venue + "。\n"
        + "避开：" + badD.detail.name + "（" + badD.detail.warn + "）\n民俗参考，不是决定。";
    }

    if (/复盘|准不准/.test(text)) {
      var lg = []; try { lg = JSON.parse(localStorage.getItem("qj:ledger:v1") || "[]"); } catch (e) {}
      if (!lg.length) return "复盘本里还没记录。点详情页右上角「记一笔」，攒 10 条就能看出哪一派对你的日常最准。";
      var hits = lg.filter(function (x) { return x.outcome === "hit"; }).length;
      return "你累计记了 " + lg.length + " 条复盘，顺手 " + hits + " 次。想看各派细分和导出备份，点顶栏「复盘本」。";
    }

    return switchTip + "按「" + scName + "」直给结论：**首选" + topD.detail.name + "**（" + topD.meta.mainDoor + "+" + topD.meta.mainDeity + "），时段挑 **" + topHName + "**" + (m.earlierHigherNote || "") + "。\n"
      + "去处风格：" + topD.meta.venue + "。\n"
      + "踩刹车：" + badD.detail.name + "（" + badD.detail.warn + "）\n"
      + "民俗参考，不是决定。";
  }

  window.__QAI_CORE__ = {
    CLOUD: CLOUD, activeMode: activeMode, customConf: customConf,
    esc: esc, mdLite: mdLite, buildLiveDigest: buildLiveDigest,
    systemPrompt: systemPrompt, localSmartAnswer: localSmartAnswer,
    getBundle: getBundle
  };
})();

(function () {
  "use strict";
  var C = window.__QAI_CORE__;
  if (!C) return;

  var els = {
    fab: document.getElementById("qaiFab"), panel: document.getElementById("qaiPanel"),
    sub: document.getElementById("qaiSub"), mdl: document.getElementById("qaiModel"),
    body: document.getElementById("qaiBody"), list: document.getElementById("qaiList"),
    jump: document.getElementById("qaiJump"), att: document.getElementById("qaiAtt"),
    imgBtn: document.getElementById("qaiImg"), input: document.getElementById("qaiInput"),
    send: document.getElementById("qaiSend"), file: document.getElementById("qaiFile"),
    tip: document.getElementById("qaiTip"), close: document.getElementById("qaiClose"),
    clear: document.getElementById("qaiClear")
  };
  if (!els.fab || !els.panel) return;

  var state = { key: "", msgs: [], busy: false, ac: null, pending: [], follow: false };
  var DB_NAME = "dualring-live-qai", DB_STORE = "chats";
  var dbp = null;
  function openDB() {
    if (typeof indexedDB === "undefined") return Promise.reject();
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains(DB_STORE)) r.result.createObjectStore(DB_STORE, { keyPath: "key" }); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function saveChat() {
    var rec = { key: state.key, updatedAt: Date.now(), msgs: state.msgs.slice(-40).map(function (m) {
      return { role: m.role, content: m.content, demo: !!m.demo };
    }) };
    openDB().then(function (db) {
      db.transaction(DB_STORE, "readwrite").objectStore(DB_STORE).put(rec);
    }).catch(function () {
      try { localStorage.setItem("qj:qai:" + state.key, JSON.stringify(rec)); } catch (e) {}
    });
  }
  function loadChat(key) {
    openDB().then(function (db) {
      var r = db.transaction(DB_STORE, "readonly").objectStore(DB_STORE).get(key);
      r.onsuccess = function () {
        if (state.key === key && r.result && Array.isArray(r.result.msgs)) { state.msgs = r.result.msgs; paint(); }
      };
    }).catch(function () {
      try {
        var o = JSON.parse(localStorage.getItem("qj:qai:" + key) || "null");
        if (state.key === key && o && Array.isArray(o.msgs)) { state.msgs = o.msgs; paint(); }
      } catch (e) {}
    });
  }

  /* 沙箱 iframe 桥（仅当配置了 CLOUD 托管通道时使用） */
  var BRIDGE = null, bSeq = 0, bJobs = {}, bReady = false, bQueue = [];
  var BRIDGE_SRC = '<scr' + 'ipt>var ctl={};function P(m){m.__qai=1;parent.postMessage(m,"*");}' +
    'function pump(id,rd,dec,buf){return rd.read().then(function(x){if(x.done){P({t:"done",id:id});return;}' +
    'if(!ctl[id])return;buf.v+=dec.decode(x.value,{stream:true});var ls=buf.v.split("\\n");buf.v=ls.pop();' +
    'for(var i=0;i<ls.length;i++){var l=ls[i].trim();if(l.indexOf("data:")!==0)continue;var d=l.slice(5).trim();' +
    'if(!d||d==="[DONE]")continue;try{var o=JSON.parse(d),c=o.choices&&o.choices[0];' +
    'if(c&&c.delta&&c.delta.content)P({t:"chunk",id:id,v:c.delta.content});}catch(e){}}return pump(id,rd,dec,buf);});}' +
    'window.addEventListener("message",function(e){var d=e.data||{};if(!d.__qai2)return;' +
    'if(d.op==="abort"&&ctl[d.id]){try{ctl[d.id].abort();}catch(x){}delete ctl[d.id];return;}' +
    'if(d.op==="ask"){ctl[d.id]=new AbortController();fetch(d.payload.url,{method:"POST",signal:ctl[d.id].signal,headers:d.payload.headers,body:JSON.stringify(d.payload.body)})' +
    '.then(function(r){if(!r.ok)return r.text().then(function(t){P({t:"err",id:d.id,v:"HTTP "+r.status+" "+t.slice(0,140)});});' +
    'return pump(d.id,r.body.getReader(),new TextDecoder(),{v:""});})' +
    '.catch(function(er){P({t:er&&er.name==="AbortError"?"aborted":"err",id:d.id,v:String(er)});});}});P({t:"ready"});</scr' + 'ipt>';
  function bridgeAsk(payload, job) {
    if (!BRIDGE) {
      BRIDGE = document.createElement("iframe");
      BRIDGE.setAttribute("sandbox", "allow-scripts");
      BRIDGE.style.cssText = "position:absolute;width:0;height:0;border:0;left:-9999px";
      BRIDGE.srcdoc = BRIDGE_SRC;
      document.body.appendChild(BRIDGE);
      window.addEventListener("message", function (e) {
        var d = e.data || {}; if (d.__qai !== 1) return;
        if (d.t === "ready") { bReady = true; bQueue.splice(0).forEach(function (fn) { fn(); }); return; }
        var j = bJobs[d.id]; if (!j) return;
        if (d.t === "chunk") j.onChunk(d.v);
        else if (d.t === "done") { delete bJobs[d.id]; j.onDone(); }
        else if (d.t === "aborted") { delete bJobs[d.id]; j.onDone(); }
        else if (d.t === "err") { delete bJobs[d.id]; j.onErr(d.v); }
      });
    }
    var id = "q" + (++bSeq); bJobs[id] = job;
    var go = function () { BRIDGE.contentWindow.postMessage({ __qai2: 1, op: "ask", id: id, payload: payload }, "*"); };
    if (bReady) go(); else bQueue.push(go);
    return function () { if (BRIDGE) BRIDGE.contentWindow.postMessage({ __qai2: 1, op: "abort", id: id }, "*"); delete bJobs[id]; };
  }

  /* 自定义 OpenAI 兼容接口（file:// 或 HTTPS 均可） */
  function fetchCustomSSE(conf, msgs, job) {
    var ac = new AbortController();
    var url = conf.baseUrl.replace(/\/+$/, "") + (/\/v\d+$/.test(conf.baseUrl) ? "/chat/completions" : "/v1/chat/completions");
    fetch(url, {
      method: "POST", signal: ac.signal,
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + conf.apiKey },
      body: JSON.stringify({ model: conf.model || "deepseek-chat", messages: msgs, stream: true, temperature: 0.7 })
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { job.onErr("HTTP " + r.status + " " + t.slice(0, 140)); });
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = "";
      function pump() {
        return rd.read().then(function (x) {
          if (x.done) { job.onDone(); return; }
          buf += dec.decode(x.value, { stream: true });
          var ls = buf.split("\n"); buf = ls.pop();
          ls.forEach(function (ln) {
            var t = ln.trim(); if (t.indexOf("data:") !== 0) return;
            var d = t.slice(5).trim(); if (!d || d === "[DONE]") return;
            try { var o = JSON.parse(d), c = o.choices && o.choices[0]; if (c && c.delta && c.delta.content) job.onChunk(c.delta.content); } catch (e) {}
          });
          return pump();
        });
      }
      return pump();
    }).catch(function (e) { if (e && e.name === "AbortError") job.onDone(); else job.onErr(String(e)); });
    return function () { ac.abort(); };
  }

  /* 图片压缩与预览灯箱 */
  var zoomEl = document.createElement("div"); zoomEl.className = "qai-zoom";
  zoomEl.innerHTML = "<img alt=''>"; zoomEl.onclick = function () { zoomEl.dataset.open = "0"; };
  document.body.appendChild(zoomEl);
  function compressImg(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var sc = Math.min(1, 1024 / Math.max(img.width, img.height));
        var cv = document.createElement("canvas"); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        res(cv.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = rej; img.src = url;
    });
  }
  function paintAtt() {
    els.att.hidden = !state.pending.length;
    els.att.innerHTML = state.pending.map(function (u, i) {
      return '<div class="qai-th"><img src="' + u + '"><button type="button" data-rm="' + i + '">×</button></div>';
    }).join("");
    Array.prototype.forEach.call(els.att.querySelectorAll("[data-rm]"), function (b) {
      b.onclick = function () { state.pending.splice(+b.dataset.rm, 1); paintAtt(); };
    });
  }

  function paint() {
    var b = C.getBundle(), m = b && b.meta;
    var mode = C.activeMode();
    els.mdl.textContent = mode.label;
    els.sub.textContent = b ? (b.chart.date + " · " + (m.scene ? m.scene.short : "") + " · " + (m.mode === "now" ? "此刻实时" : "全天综合")) : "—";
    els.tip.textContent = mode.kind === "local"
      ? "离线实时直解 · 未接大模型（可在「命盘」填入自定义 API Key）"
      : (mode.kind === "custom" ? "已连接你的自定义大模型接口 · 仅依据当前活盘" : "在线模型通道 · 仅依据当前活盘");

    els.list.innerHTML = "";
    if (!state.msgs.length) {
      var intro = document.createElement("div"); intro.className = "qai-m a";
      intro.innerHTML = '<div class="qai-p">直接问今天这盘就行——去哪、几点、哪边踩坑，或者刚起的六爻卦。</div>';
      els.list.appendChild(intro);
      var chips = document.createElement("div"); chips.className = "qai-chips";
      var list = (m && m.scene && m.scene.chips) || ["现在最适合去哪？", "今天哪边最好避开？", "四派今天谁说了算？"];
      list.forEach(function (q) {
        var btn = document.createElement("button"); btn.type = "button"; btn.className = "qai-chip"; btn.textContent = q;
        btn.onclick = function () { els.input.value = q; send(); };
        chips.appendChild(btn);
      });
      els.list.appendChild(chips);
    }
    state.msgs.forEach(function (msg) {
      var d = document.createElement("div");
      if (msg.role === "user") {
        d.className = "qai-m u";
        if (msg.imgs && msg.imgs.length) {
          var pw = document.createElement("div"); pw.className = "qai-pics";
          msg.imgs.forEach(function (u) {
            var im = document.createElement("img"); im.src = u;
            im.onclick = function () { zoomEl.firstChild.src = u; zoomEl.dataset.open = "1"; };
            pw.appendChild(im);
          });
          d.appendChild(pw);
        }
        d.appendChild(document.createTextNode(msg.content));
      } else {
        d.className = "qai-m a";
        d.innerHTML = '<div class="who"><span>双环活盘</span>' + (msg.demo ? '<span class="demo">离线实时直解 · 未接大模型</span>' : "") + '</div>' + C.mdLite(msg.content);
      }
      els.list.appendChild(d);
    });
    if (state.follow) els.body.scrollTop = els.body.scrollHeight;
  }

  function setBusy(on) {
    state.busy = on; els.send.classList.toggle("stop", on); els.send.textContent = on ? "停" : "发";
  }
  function send() {
    if (state.busy && state.ac) { state.ac(); state.ac = null; setBusy(false); return; }
    var q = (els.input.value || "").trim(), imgs = state.pending.slice();
    if (!q && !imgs.length) return;
    if (!q) q = "帮我看看这张图跟今天这盘的关系。";
    els.input.value = ""; state.pending = []; paintAtt();
    state.msgs.push({ role: "user", content: q, imgs: imgs });
    var mode = C.activeMode();
    state.follow = true;

    if (mode.kind === "local") {
      state.msgs.push({ role: "assistant", content: C.localSmartAnswer(q), demo: true });
      saveChat(); paint(); return;
    }

    var holder = { role: "assistant", content: "…", demo: false };
    state.msgs.push(holder); setBusy(true); paint();
    var sys = [{ role: "system", content: C.systemPrompt() }];
    var hist = state.msgs.slice(0, -1).slice(-10).map(function (m, idx, arr) {
      if (idx === arr.length - 1 && m.imgs && m.imgs.length) {
        var parts = [{ type: "text", text: m.content }];
        m.imgs.forEach(function (u) { parts.push({ type: "image_url", image_url: { url: u } }); });
        return { role: "user", content: parts };
      }
      return { role: m.role, content: m.content };
    });
    var acc = "", job = {
      onChunk: function (ch) { acc += ch; holder.content = acc; paint(); },
      onDone: function () { setBusy(false); state.ac = null; if (!acc) holder.content = C.localSmartAnswer(q); saveChat(); paint(); },
      onErr: function (err) { setBusy(false); state.ac = null; holder.content = "调用模型出错（" + err + "），已切换离线直解：\n\n" + C.localSmartAnswer(q); holder.demo = true; saveChat(); paint(); }
    };
    if (mode.kind === "custom") state.ac = fetchCustomSSE(mode.conf, sys.concat(hist), job);
    else state.ac = bridgeAsk({
      url: mode.conf.endpoint + "/.cloud/llm/chat/completions",
      headers: { "Content-Type": "application/json", "Accept": "text/event-stream", "x-wb-webapp-access-key": mode.conf.publishableKey },
      body: { model: mode.conf.model, messages: sys.concat(hist), stream: true, temperature: 0.7 }
    }, job);
  }

  function sync() {
    var b = C.getBundle();
    var k = b ? (b.chart.date + ":" + (b.meta && b.meta.sceneId)) : "default";
    if (k !== state.key) { state.key = k; state.msgs = []; loadChat(k); }
    paint();
  }
  function togglePanel(open) {
    var want = typeof open === "boolean" ? open : els.panel.dataset.open !== "1";
    els.panel.dataset.open = want ? "1" : "0";
    els.fab.dataset.open = want ? "1" : "0";
    if (want) sync();
  }
  els.fab.onclick = function () { togglePanel(); };
  var askMob = document.getElementById("btnAskMobile");
  if (askMob) askMob.onclick = function () { togglePanel(true); };
  els.close.onclick = function () { togglePanel(false); };
  els.clear.onclick = function () { state.msgs = []; saveChat(); paint(); };
  els.send.onclick = send;
  els.input.onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } };
  els.imgBtn.onclick = function () { els.file.click(); };
  els.file.onchange = function () {
    Array.prototype.slice.call(els.file.files || [], 0, 3).forEach(function (f) {
      compressImg(f).then(function (u) { state.pending.push(u); paintAtt(); }).catch(function () {});
    });
    els.file.value = "";
  };
  els.jump.onclick = function () { els.body.scrollTop = els.body.scrollHeight; state.follow = true; els.jump.dataset.show = "0"; };
  els.body.onscroll = function () {
    var d = els.body.scrollHeight - els.body.scrollTop - els.body.clientHeight;
    state.follow = d < 90; els.jump.dataset.show = d > 120 ? "1" : "0";
  };

  window.__QAI_SYNC__ = sync;
  window.__QAI_OPEN_WITH__ = function (prompt) {
    togglePanel(true);
    els.input.value = prompt || "";
    if (prompt) send();
  };
  sync();
})();
