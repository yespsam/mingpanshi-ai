"use strict";

const root = document.querySelector("#reportMain");
const demo = new URLSearchParams(location.search).get("example") === "1";
const apiBase =
  location.hostname === "yespsam.github.io"
    ? "https://mingpanshi-almanac.pages.dev"
    : "";
const storageKey = "mps_almanac_v2";
const oldKey = "mps_last_report_v1";
const h = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const keys = ["year", "month", "day", "hour"];
const labels = ["年柱", "月柱", "日柱", "时柱"];
const colors = {
  木: "#75927c",
  火: "#ba725d",
  土: "#bb9d65",
  金: "#919b97",
  水: "#637f91",
};
let entry;
let ai;

function readSaved(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function makeSample() {
  const input = {
    name: "示例",
    birthDate: "1995-09-18",
    birthTime: "08:30",
    gender: "女",
    birthPlace: "杭州",
    useTrueSolarTime: true,
  };
  return { input, ...MingpanChart.calculate(input) };
}
function initialize() {
  if (demo) entry = makeSample();
  else {
    entry = readSaved(storageKey);
    ai = readSaved(oldKey);
    if (!entry && ai?.profile?.baziZiwei) {
      entry = {
        input: ai.profile.user,
        chart: ai.profile.baziZiwei,
        calibration: ai.profile.meta?.trueSolarTime,
      };
    }
  }
  if (!entry?.chart?.bazi && !ai?.report) {
    root.innerHTML =
      '<section class="empty"><p class="section-type">命盘册</p><h2>还没有保存的命盘</h2><p>填写出生资料后，最近一次排盘会保存在这个浏览器里。</p><a class="primary" href="./#entry">前往排盘 →</a>　<a class="underlink" href="./report.html?example=1">查看示例</a></section>';
    return;
  }
  const input = entry?.input || ai.profile?.user || {};
  const title = demo
    ? "示例命盘"
    : input.name
      ? input.name + "的命盘"
      : "我的命盘";
  const c = entry?.chart;
  root.innerHTML = renderDesk(title, input, c);
  initializeViews();
  initializePalaces(c);
  initializeCycles();
  document.querySelector("#print").onclick = () => window.print();
  document.querySelector("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(
        [
          title,
          root.querySelector(".meta").textContent,
          c?.chartText,
          document.querySelector("#aiReport")?.innerText,
        ]
          .filter(Boolean)
          .join("\n\n"),
      );
      document.querySelector("#actionStatus").textContent = "命盘已复制。";
    } catch {
      document.querySelector("#actionStatus").textContent =
        "浏览器未允许复制，可使用打印保存。";
    }
  };
  document
    .querySelector("#clear")
    ?.addEventListener("click", () =>
      document.querySelector("#confirmClear").showModal(),
    );
  document.querySelector("#askModel")?.addEventListener("submit", submitModel);
  document.querySelector("#followup")?.addEventListener("submit", submitModel);
  if (ai?.report) {
    const question = document.querySelector("#question");
    if (question) question.value = ai.profile?.user?.question || "";
    document.querySelector("#situation").value =
      ai.profile?.user?.situation || "";
    renderAI();
  }
}
function renderDesk(title, input, chart) {
  const tabs = [];
  if (chart)
    tabs.push(["bazi", "四柱五行"], ["ziwei", "紫微十二宫"], ["dayun", "大运"]);
  tabs.push(["reasoning", "命盘推理"]);
  const meta = [
    input.birthDate,
    input.birthTime,
    input.gender,
    input.birthPlace,
  ]
    .filter(Boolean)
    .join("　·　");
  const nav = tabs
    .map(
      ([id, label]) =>
        `<a href="#${id}" id="tab-${id}" role="tab" aria-controls="${id}">${label}</a>`,
    )
    .join("");
  return `<header class="reader-head"><div><p class="overline">命盘册</p><h1>${h(title)}</h1><p class="meta">${h(meta)}</p></div>
    <div class="reader-tools"><a class="secondary" href="./#entry">重新排盘 <span aria-hidden="true">↗</span></a>
    <details class="action-menu"><summary aria-label="更多命盘操作">•••</summary><div><button id="print">打印 / 存为 PDF</button><button id="copy">复制命盘</button>${demo ? "" : '<button id="clear">清除记录</button>'}</div></details></div><span role="status" id="actionStatus"></span></header>
    <nav class="tabs" role="tablist" aria-label="命盘视图">${nav}</nav>
    ${chart ? chartHtml(chart, entry.calibration) : ""}
    ${
      demo
        ? `<section class="pane" id="reasoning" aria-labelledby="tab-reasoning" role="tabpanel"><div id="aiReport">${sampleReading()}</div></section>`
        : `<section class="pane" id="reasoning" aria-labelledby="tab-reasoning" role="tabpanel">
      <div class="reason-layout"><div class="reason-intro"><h2>命盘推理</h2><p>从你关心的问题出发，看清眼下的处境，想好下一步。</p><button class="quiet" id="editQuestion" type="button" hidden>修改问题</button></div><div><form class="ai-form" id="askModel"><label for="question">想了解的问题 <small>选填</small></label><textarea id="question" maxlength="300" placeholder="例如，我想转岗，应该先做什么？"></textarea>
      <label for="situation" class="situation-label">最近发生了什么？ <small>选填</small></label><textarea id="situation" maxlength="400" placeholder="可以写写你已经试过什么、得到什么反馈，或有哪些限制。"></textarea>
      <p class="note">开始推理后，出生资料、问题和填写的近况会发送给 Kimi。</p><button type="submit" class="primary">开始推理</button></form><p class="note" role="status" id="modelStatus"></p></div></div>
      <div class="old-report" id="aiReport" hidden></div><div id="messages" class="ai-results" aria-live="polite"></div><form class="ai-form followup" id="followup" hidden><label for="chatInput">继续追问</label><textarea id="chatInput" maxlength="500" required></textarea><button class="secondary">发送追问</button></form></section>`
    }`;
}

function sampleReading() {
  return window.MPS_REPORT_VIEW.renderReadableReport({
    isExample: true,
    profile: {
      user: {
        question:
          "我在做运营，想转产品。参与过一次需求评审，还没独立写过方案，该从哪里开始？",
      },
    },
    report: {
      title: "从一次需求评审开始转岗",
      plainSummary:
        "先把参加过的那次评审写成一页需求方案，再找一位产品同事看。这样能知道岗位要求与你现有经验差在哪里。",
      guidance: {
        situation:
          "你已经接触过需求讨论。眼前要弄清的，是能否把运营里看到的问题写成一份别人能用来做决定的方案。",
        basis:
          "示例盘在 2026 年行戊子大运，官禄宫见天府。用传统解读的语言，前者提示留意承担的责任，后者常谈资源安排。放回转岗这件事，可以用一次小任务观察自己喜欢哪一部分。",
        verify:
          "回想那次评审：你能说清当时服务的是哪类用户、他们遇到了什么问题，以及团队最后为什么取舍吗？哪一项说不清，就从那里补资料。",
        week: "挑那次评审里的一个真实问题，写下一页纸：用户是谁、问题是什么、怎样判断改动有用。请一位参会同事圈出最需要补证据的一句。",
        month:
          "按反馈改一版，再争取跟进一个范围小的需求，从访谈一直跟到验收。如果还没有合适的任务，先约一次用户访谈，把发现补进方案。",
        review:
          "两周后看同事能否依据你的方案讨论取舍。可以，就试着独立负责下一次评审；如果大家仍在追问问题是否存在，就先补用户证据。",
      },
    },
  });
}

function chartHtml(chart, calibration) {
  const { bazi: b, ziwei: z } = chart;
  const lunar = z.lunarDate;
  const lunarDate = lunar
    ? `农历${lunar.monthCn || lunar.month}月${lunar.dayCn || lunar.day + "日"}`
    : "";
  const pillars = keys
    .map(
      (key, i) =>
        `<article class="pillar"><div>${labels[i]}</div><strong>${h(b.pillars[key])}</strong><span>${h(b.tenGods?.[key])}</span><small>${h(b.naYin?.[key])}</small></article>`,
    )
    .join("");
  const counts = b.enrichment?.五行统计?.surface || {};
  const elements = Object.entries(colors)
    .map(([element, color]) => {
      const n = Math.min(8, Math.max(0, Number(counts[element]) || 0));
      return `<div class="element"><b>${element}</b><span class="rail"><i style="width:${n * 12.5}%;--bar:${color}"></i></span><span>${n}</span></div>`;
    })
    .join("");
  const positions = {
    巳: 1,
    午: 2,
    未: 3,
    申: 4,
    辰: 5,
    酉: 8,
    卯: 9,
    戌: 12,
    寅: 13,
    丑: 14,
    子: 15,
    亥: 16,
  };
  const palaceCells = (z.palaces || [])
    .map((p, i) => {
      const pos = positions[p.branch];
      const layout = pos
        ? `grid-row:${Math.ceil(pos / 4)};grid-column:${((pos - 1) % 4) + 1}`
        : "";
      return `<button type="button" class="palace" data-palace="${i}" aria-controls="palaceInfo" aria-pressed="false" style="${layout}"><small>${h(p.stem)}${h(p.branch)}</small><b>${h(p.name)}</b><span>${h(p.mainStars?.join(" · ") || "无主星")}</span></button>`;
    })
    .join("");
  const year = Number(
    new Intl.DateTimeFormat("en", {
      year: "numeric",
      timeZone: "Asia/Shanghai",
    }).format(new Date()),
  );
  const cycles = (b.dayun || []).map((d, i) => cycleRow(d, i, year)).join("");
  return `<section id="bazi" class="pane overview" role="tabpanel" aria-labelledby="tab-bazi"><div><div class="pane-title"><h2>四柱八字</h2><span>${h(lunarDate)}</span></div><div class="pillars">${pillars}</div><p class="note">${h(calibration?.applied ? "采用真太阳时 " + calibration.correctedTime : calibration?.note || "按北京时间排盘")}</p></div>
    <div class="elements"><div class="pane-title"><h2>五行分布</h2><span>日主 ${h(b.dayMaster)}</span></div>${elements}<p class="note">按八个天干地支计数</p></div></section>
    <section id="ziwei" class="pane ziwei" role="tabpanel" aria-labelledby="tab-ziwei"><div class="palace-browser"><p class="chart-instruction">点选一个宫位，查看它在生活中对应什么。</p><div class="wheel">${palaceCells}<div class="wheel-center"><span>紫微斗数</span><strong>${h(z.wuXingJu?.name || "十二宫")}</strong><small>${h(z.yinYang || "")}</small></div></div></div><div id="palaceInfo" class="palace-info" aria-live="polite"></div></section>
    <section id="dayun" class="pane cycles" role="tabpanel" aria-labelledby="tab-dayun"><div class="pane-title"><h2>大运</h2><span>以公历年份标示</span></div><p class="chart-instruction">大运用约十年为一段来读盘，表中年龄按虚岁计算。点选年份即可展开。</p><table><thead><tr><th>干支</th><th>年龄</th><th>年份</th><th>十神</th></tr></thead><tbody>${cycles}</tbody></table></section>`;
}

function cycleRow(d, index, year) {
  const current = d.startYear <= year && year <= d.endYear;
  const guide = window.MPS_CHART_GUIDE.tenGods;
  const stem = guide[d.ganShiShen],
    branch = guide[d.zhiShiShen];
  const span = `${d.startYear}–${d.endYear} 年`;
  const relation = (name, note) =>
    note ? `「${h(name)}」常用来谈${h(note[0])}。` : "";
  return `<tr data-cycle-row class="${current ? "in-year" : ""}"><th scope="row"><button type="button" class="cycle-button" aria-expanded="${current}" aria-controls="cycle-${index}" aria-label="${h(span)} ${h(d.name)}大运解读">${h(d.name)}<span aria-hidden="true">⌄</span></button></th>
    <td>${h(d.startAge)}–${h(d.endAge)} 岁</td><td>${h(d.startYear)}–${h(d.endYear)}${current ? '<small class="cycle-current">当前</small>' : ""}</td><td>${h(d.ganShiShen || "—")}</td></tr>
    <tr id="cycle-${index}" class="cycle-detail" ${current ? "" : "hidden"}><td colspan="4"><h3>${h(d.name)}大运怎么读</h3>
    <p>${h(span)}对应盘中的 ${h(d.startAge)}–${h(d.endAge)} 岁。「${h(d.name)}」是这段时间的干支名称。</p>
    ${stem || branch ? `<p>把大运干支与出生日的天干相比，会得到称为「十神」的关系名称。${relation(d.ganShiShen, stem)}${d.ganShiShen !== d.zhiShiShen ? relation(d.zhiShiShen, branch) : ""}</p>` : ""}
    ${stem ? `<p class="chart-question"><strong>对照生活</strong>${h(stem[1])}</p>` : ""}</td></tr>`;
}

function initializeCycles() {
  const table = root.querySelector("#dayun table");
  if (!table) return;
  table.addEventListener("click", (event) => {
    const row = event.target.closest("[data-cycle-row]");
    if (!row) return;
    const target = row.querySelector(".cycle-button");
    const open = target.getAttribute("aria-expanded") !== "true";
    for (const button of table.querySelectorAll(".cycle-button")) {
      const active = button === target && open;
      button.setAttribute("aria-expanded", String(active));
      document.getElementById(button.getAttribute("aria-controls")).hidden =
        !active;
    }
  });
}

function initializePalaces(chart) {
  const palaces = chart?.ziwei?.palaces || [];
  if (!palaces.length) return;
  const cells = Array.from(root.querySelectorAll("[data-palace]"));
  const guide = window.MPS_CHART_GUIDE;
  const panel = document.querySelector("#palaceInfo");
  function select(index, reveal = false) {
    const p = palaces[index];
    cells.forEach((cell, i) =>
      cell.setAttribute("aria-pressed", String(index === i)),
    );
    const [topic, question] = guide.palaces[p.name] || [
      "这个宫位是观察命盘的一个角度。",
      "",
    ];
    const main = p.mainStars || [];
    const starNotes = main.map((star) =>
      guide.stars[star] ? `「${star}」常用来谈${guide.stars[star]}。` : star,
    );
    const opposite = palaces.length === 12 ? palaces[(index + 6) % 12] : null;
    const starText = main.length
      ? starNotes.join("")
      : `本宫没有主星。传统读法会一起看对面的宫位${opposite ? `，本盘对应${opposite.name}${opposite.mainStars?.length ? `（${opposite.mainStars.join("、")}）` : ""}` : ""}。`;
    const transforms = (p.sihua || []).map((label) => {
      const meaning = guide.changes[label.slice(-1)];
      return meaning ? `${label}（${meaning}）` : label;
    });
    const items = [
      ["辅星", p.auxStars?.join("、") || "无"],
      ["四化", transforms.join("、") || "无"],
      [
        "大限",
        p.daXian
          ? `${p.daXian.startAge}–${p.daXian.endAge} 岁，盘中这段时间着重参看本宫。`
          : "—",
      ],
    ];
    panel.innerHTML = `<p class="overline">${h(p.stem)}${h(p.branch)}${p.isBody ? " · 身宫" : ""}</p><h2 tabindex="-1">${h(p.name)}</h2>
      <p class="palace-topic">${h(topic)}</p><h3>这张盘怎么看</h3><p>${h(starText)}</p>
      ${question ? `<p class="chart-question"><strong>对照生活</strong>${h(question)}</p>` : ""}
      <details class="palace-extra"><summary>查看辅星、四化与大限</summary><dl>${items.map(([label, value]) => `<div><dt>${h(label)}</dt><dd>${h(value)}</dd></div>`).join("")}</dl></details>
      <button type="button" class="quiet return-wheel">返回选宫</button>`;
    if (reveal && window.matchMedia("(max-width: 900px)").matches) {
      panel.querySelector("h2").focus({ preventScroll: true });
      panel.scrollIntoView({ block: "start" });
    }
    panel.querySelector(".return-wheel").onclick = () => cells[index].focus();
  }
  cells.forEach((cell, i) =>
    cell.addEventListener("click", () => select(i, true)),
  );
  select(
    Math.max(
      0,
      palaces.findIndex((p) => p.name === "命宫"),
    ),
  );
}

function initializeViews() {
  const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
  function show(id, updateUrl = false) {
    const selected =
      tabs.find((tab) => tab.getAttribute("aria-controls") === id) || tabs[0];
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden =
        !active;
    }
    if (updateUrl) history.replaceState(null, "", selected.hash);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      show(tab.hash.slice(1), true);
    });
    tab.addEventListener("keydown", (event) => {
      const target = {
        ArrowLeft: (i + tabs.length - 1) % tabs.length,
        ArrowRight: (i + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      tabs[target].focus();
      show(tabs[target].hash.slice(1), true);
    });
  });
  show(location.hash.slice(1));
  window.addEventListener("hashchange", () => show(location.hash.slice(1)));
}

function clientId() {
  let id = localStorage.getItem("mps_client_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("mps_client_id", id);
  }
  return id;
}
function renderAI() {
  const el = document.querySelector("#aiReport");
  if (!el || !ai?.report) return;
  el.hidden = false;
  const questionForm = document.querySelector("#askModel");
  questionForm.hidden = true;
  const edit = document.querySelector("#editQuestion");
  edit.hidden = false;
  edit.textContent = ai.report.guidance
    ? "修改问题和近况"
    : "补充近况，更新解读";
  edit.onclick = () => {
    questionForm.hidden = false;
    edit.hidden = true;
    document.querySelector("#question").focus();
  };
  el.innerHTML = window.MPS_REPORT_VIEW.renderReadableReport(ai);
  const messages = ai.conversation?.messages || [];
  document.querySelector("#followup").hidden = !(
    ai.conversationId && ai.backend === apiBase
  );
  document.querySelector("#messages").innerHTML = messages
    .slice(2)
    .map((message) => {
      const mine = message.role === "user";
      return `<div class="message ${mine ? "mine" : "reply"}"><strong>${mine ? "你" : "命盘师"}</strong><p>${h(message.content)}</p></div>`;
    })
    .join("");
}
async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 115000);
  try {
    const response = await fetch(apiBase + path, {
      ...options,
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok || !data.ok)
      throw new Error(
        response.status === 401
          ? "此服务需要有效访问码。"
          : response.status === 502
            ? "模型暂未完成推理，请稍后再试。"
            : data.message || "请求失败，请稍后再试。",
      );
    return data;
  } finally {
    clearTimeout(timer);
  }
}
function readAccessCode() {
  const dialog = document.querySelector("#accessDialog");
  const field = dialog.querySelector("input");
  field.value = "";
  dialog.returnValue = "";
  return new Promise((resolve) => {
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "confirm" ? field.value.trim() : ""),
      { once: true },
    );
    dialog.showModal();
    field.focus();
  });
}
async function submitModel(event) {
  event.preventDefault();
  const form = event.currentTarget,
    buttons = root.querySelectorAll(".ai-form button");
  if (form.querySelector("button").disabled) return;
  const status = document.querySelector("#modelStatus");
  const chat = form.id === "followup";
  const question = document
    .querySelector(chat ? "#chatInput" : "#question")
    .value.trim();
  if (chat && !question) return;
  buttons.forEach((b) => (b.disabled = true));
  form.setAttribute("aria-busy", "true");
  const submit = form.querySelector("button");
  const originalLabel = submit.textContent;
  submit.textContent = chat ? "正在回复…" : "正在推理…";
  status.textContent = "正在连接推理服务…";
  try {
    const health = await request("/api/health");
    if (!health.hasOpenAIKey)
      throw new Error("推理服务尚未配置密钥。基础命盘已保存在此浏览器。");
    let code = "";
    if (health.accessRequired) {
      code =
        sessionStorage.getItem("mps_access_code") ||
        (await readAccessCode()) ||
        "";
      if (!code) throw new Error("已取消推理。");
    }
    const input = entry?.input || ai.profile.user;
    const payload = chat
      ? {
          clientId: clientId(),
          conversationId: ai.conversationId,
          message: question,
        }
      : {
          ...input,
          clientId: clientId(),
          question,
          situation: document.querySelector("#situation").value.trim(),
        };
    status.textContent = chat
      ? "正在生成回复…"
      : "正在推理，完成后会在这里显示解读。";
    const data = await request(chat ? "/api/chat" : "/api/reading", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Access-Code": code },
      body: JSON.stringify(payload),
    });
    if (code) sessionStorage.setItem("mps_access_code", code);
    if (chat) {
      ai.conversation = data.conversation;
      document.querySelector("#chatInput").value = "";
    } else {
      ai = data;
      ai.backend = apiBase;
    }
    renderAI();
    status.textContent = chat ? "已回复。" : "推理完成。";
    try {
      localStorage.setItem(oldKey, JSON.stringify(ai));
    } catch {
      status.textContent += " 本地存储空间不足，请打印保存。";
    }
  } catch (error) {
    status.textContent =
      error instanceof TypeError || error.name === "AbortError"
        ? "推理服务暂时无法连接，请稍后重试。"
        : error.message;
  } finally {
    form.removeAttribute("aria-busy");
    submit.textContent = originalLabel;
    buttons.forEach((b) => (b.disabled = false));
  }
}
document.querySelector("#cancelClear").onclick = () =>
  document.querySelector("#confirmClear").close();
document.querySelector("#clearNow").onclick = () => {
  localStorage.removeItem(storageKey);
  localStorage.removeItem(oldKey);
  location.replace("./report.html");
};
try {
  initialize();
} catch {
  root.innerHTML =
    '<section class="empty"><h2>暂时无法打开这张命盘</h2><a class="underlink" href="./#entry">重新排盘</a></section>';
}

let printFolds = [];
window.addEventListener("beforeprint", () => {
  printFolds = Array.from(
    document.querySelectorAll("#aiReport details:not([open])"),
  );
  printFolds.forEach((item) => (item.open = true));
});
window.addEventListener("afterprint", () => {
  printFolds.forEach((item) => (item.open = false));
  printFolds = [];
});
