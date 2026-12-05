"use strict";

const form = document.querySelector("#fortuneForm");
const guide = document.querySelector("#guide");
for (const button of document.querySelectorAll("[data-guide]"))
  button.addEventListener("click", () => guide.showModal());
document
  .querySelector("[data-close]")
  .addEventListener("click", () => guide.close());
guide.addEventListener("click", (event) => {
  if (event.target === guide) guide.close();
});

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
document.querySelector("#solarYear").textContent = year;
document.querySelector("#calendarDay").textContent = day;
document.querySelector("#calendarMonth").textContent = Number(month) + " 月";
document.querySelector("#calendarWeek").textContent = new Intl.DateTimeFormat(
  "zh-CN",
  { weekday: "long", timeZone: "Asia/Shanghai" },
).format(new Date());
if (window.MingpanChart) {
  const cal = MingpanChart.almanac(Number(year), Number(month), Number(day));
  document.querySelector("#lunarDate").textContent = "农历 " + cal.lunar;
  document.querySelector("#dayCycle").textContent = cal.year + " · " + cal.day;
  document.querySelector("#solarTerm").textContent = "节气 · " + cal.term;
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = document.querySelector("#formError");
  const button = document.querySelector("#submitBtn");
  if (button.disabled) return;
  message.textContent = "";
  button.disabled = true;
  const data = new FormData(form);
  const input = Object.fromEntries(data);
  input.useTrueSolarTime = data.has("useTrueSolarTime");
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
