"use strict";

const form = document.querySelector("#fortuneForm");
const dateParts = Object.fromEntries(
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date())
    .map((part) => [part.type, part.value]),
);
const { year, month, day } = dateParts;
document.querySelector("#birthDate").max = [year, month, day].join("-");
const today = document.querySelector("#today");
today.dateTime = [year, month, day].join("-");
today.textContent = [year, month, day].join(" / ");
if (window.MingpanChart) {
  const cal = MingpanChart.almanac(Number(year), Number(month), Number(day));
  document.querySelector("#lunarDate").textContent = "农历" + cal.lunar;
  document.querySelector("#dayCycle").textContent = cal.year + " · " + cal.day;
  document.querySelector("#solarTerm").textContent = cal.term;
}
function formInput() {
  const data = new FormData(form);
  return {
    ...Object.fromEntries(data),
    useTrueSolarTime: data.has("useTrueSolarTime"),
  };
}

const previewExample = {
  birthDate: "1995-09-18",
  birthTime: "08:30",
  gender: "女",
  birthPlace: "杭州",
  useTrueSolarTime: true,
};
const pillarNames = [
  ["year", "年柱"],
  ["month", "月柱"],
  ["day", "日柱"],
  ["hour", "时柱"],
];
let previewTimer;
function updatePreview() {
  const input = formInput();
  const empty = !input.birthDate && !input.birthTime && !input.gender;
  const ready = form.checkValidity();
  let pillars, note, state;
  if (empty || ready) {
    try {
      const result = MingpanChart.calculate(empty ? previewExample : input);
      pillars = result.chart.bazi.pillars;
      state = empty ? "示例" : "你的命盘";
      note = empty
        ? "填写出生资料后，此处会显示你的四柱。"
        : result.calibration.applied
          ? "校正时刻 " + result.calibration.correctedTime
          : result.calibration.note;
    } catch (error) {
      state = "待校验";
      note = error.message || "请检查出生资料。";
    }
  } else {
    state = "待补全";
    note = "补全出生日期、时间与排盘性别即可预览。";
  }
  const box = document.querySelector("#previewPillars");
  box.replaceChildren(
    ...pillarNames.map(([key, label]) => {
      const cell = document.createElement("div");
      const name = document.createElement("small");
      name.textContent = label;
      const value = document.createElement("strong");
      value.textContent = pillars?.[key] || "—";
      cell.append(name, value);
      return cell;
    }),
  );
  document.querySelector("#previewState").textContent = state;
  document.querySelector("#previewNote").textContent = note;
}
form.addEventListener("input", () => {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(updatePreview, 120);
});
updatePreview();
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = document.querySelector("#formError");
  const button = document.querySelector("#submitBtn");
  if (button.disabled) return;
  message.textContent = "";
  button.disabled = true;
  const input = formInput();
  try {
    if (!window.MingpanChart) throw new Error("排盘模块加载失败，请刷新重试。");
    const { chart, calibration } = MingpanChart.calculate(input);
    const record = JSON.stringify({ version: 2, input, chart, calibration });
    localStorage.setItem("mps_almanac_v2", record);
    // Invalidate the previous full report only after the new chart is safely stored.
    localStorage.removeItem("mps_last_report_v1");
    location.assign("./report.html");
  } catch (error) {
    message.textContent = ["SecurityError", "QuotaExceededError"].includes(
      error.name,
    )
      ? "此浏览器无法保存命盘，请允许本站使用本地存储后重试。"
      : error.message;
    button.disabled = false;
  }
});
