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
let conversationMessages = [];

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
  root.innerHTML =
    '<header class="reader-head"><p class="section-type">命盘册</p><h1>' +
    h(title) +
    '</h1><p class="meta">' +
    h(
      [input.birthDate, input.birthTime, input.gender, input.birthPlace]
        .filter(Boolean)
        .join(" · "),
    ) +
    '</p><div class="tools"><a class="secondary" href="./#entry">重新排盘</a><button class="secondary" id="print">打印 / 存为 PDF</button><button class="secondary" id="copy">复制命盘</button>' +
    (demo ? "" : '<button class="quiet" id="clear">清除记录</button>') +
    '</div><span role="status" id="actionStatus"></span></header>' +
    (c
      ? '<nav class="report-nav" aria-label="命盘目录"><a href="#bazi">四柱与五行</a><a href="#ziwei">紫微十二宫</a><a href="#dayun">大运</a>' +
        (demo ? "" : '<a href="#reasoning">推理</a>') +
        "</nav>" +
        chartHtml(c, entry.calibration)
      : "") +
    (!demo
      ? '<section class="report-card" id="reasoning"><h2>命盘推理</h2><form class="ai-form" id="askModel"><label>想了解的问题 <small>选填</small><textarea id="question" maxlength="300" placeholder="例如，如何理解命盘里的五行分布？"></textarea></label><p class="note">点击后，出生资料和问题会发送到服务器，由 Kimi 生成解读。</p><button type="submit" class="primary">开始推理</button></form><p role="status" id="modelStatus"></p><div class="old-report" id="aiReport" hidden></div><form class="ai-form" id="followup" hidden><label>继续追问<textarea id="chatInput" maxlength="500" required></textarea></label><button class="secondary">发送追问</button></form><div id="messages" class="ai-results" aria-live="polite"></div></section>'
      : "");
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
  if (ai?.report) renderAI();
}
function chartHtml(chart, calibration) {
  const b = chart.bazi,
    z = chart.ziwei;
  const l = z.lunarDate;
  const info = [
    l ? "农历" + (l.monthCn || l.month) + "月" + (l.dayCn || l.day + "日") : "",
    "日主 " + b.dayMaster,
    z.wuXingJu?.name,
  ]
    .filter(Boolean)
    .join(" · ");
  const pillars = keys
    .map(
      (k, i) =>
        '<div class="pillar"><small>' +
        labels[i] +
        "</small><strong>" +
        h(b.pillars[k]) +
        '</strong><div class="detail">' +
        h(b.tenGods?.[k]) +
        "</div><small>" +
        h(b.naYin?.[k]) +
        "</small></div>",
    )
    .join("");
  const stats = b.enrichment?.五行统计?.surface || {};
  const bars = Object.entries(colors)
    .map(([element, color]) => {
      const n = Math.max(0, Math.min(8, Number(stats[element]) || 0));
      return (
        '<div class="element"><span>' +
        element +
        '</span><span class="rail"><i style="width:' +
        n * 12.5 +
        "%;--bar:" +
        color +
        '"></i></span><span>' +
        n +
        "</span></div>"
      );
    })
    .join("");
  const palaces = (z.palaces || [])
    .map(
      (p) =>
        '<div class="palace ' +
        (p.name === "命宫" ? "life" : "") +
        '"><small>' +
        h(
          [p.stem + p.branch, p.isBody ? "身宫" : ""]
            .filter(Boolean)
            .join(" · "),
        ) +
        "</small><h3>" +
        h(p.name) +
        "</h3><p>" +
        h(p.mainStars?.join("、") || "无主星") +
        "</p></div>",
    )
    .join("");
  const cycles = (b.dayun || [])
    .map(
      (d) =>
        '<div class="cycle"><small>' +
        h(d.startAge) +
        "–" +
        h(d.endAge) +
        " 岁</small><strong>" +
        h(d.name) +
        "</strong><p>" +
        h(d.startYear) +
        "–" +
        h(d.endYear) +
        "</p></div>",
    )
    .join("");
  return (
    '<div class="report-grid" id="bazi"><section class="report-card"><h2>四柱八字</h2><p class="note">' +
    h(info) +
    '</p><div class="pillars">' +
    pillars +
    '</div><p class="note" style="margin:12px 0 0">' +
    h(
      calibration?.applied
        ? "采用真太阳时 " + calibration.correctedTime
        : calibration?.note || "按北京时间排盘",
    ) +
    '</p></section><section class="report-card"><h2>五行分布</h2><p class="note">八个天干地支中的五行个数</p>' +
    bars +
    '</section></div><section class="report-card" id="ziwei"><h2>紫微十二宫</h2><div class="palaces">' +
    palaces +
    '</div></section><section class="report-card" id="dayun"><h2>大运</h2><div class="luck-grid">' +
    cycles +
    "</div></section>"
  );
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
  el.innerHTML = window.MPS_REPORT_VIEW.renderReadableReport(ai);
  conversationMessages = ai.conversation?.messages || [];
  // Older reports created on a different backend can still be read and printed.
  document.querySelector("#followup").hidden = !(
    ai.conversationId && ai.backend === apiBase
  );
  document.querySelector("#messages").textContent = conversationMessages
    .slice(2)
    .map((m) => (m.role === "user" ? "你" : "命盘师") + "　" + m.content)
    .join("\n\n");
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
  status.textContent = "正在连接推理服务…";
  try {
    const health = await request("/api/health");
    if (!health.hasOpenAIKey)
      throw new Error("推理服务尚未配置密钥。基础命盘已保存在此浏览器。");
    let code = "";
    if (health.accessRequired) {
      code =
        sessionStorage.getItem("mps_access_code") ||
        window.prompt("请输入此服务的访问码") ||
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
      : { ...input, clientId: clientId(), question };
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
