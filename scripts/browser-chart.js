const { buildBaziZiweiProfile } = require("../bazi-ziwei-adapter");
const { parseBirthDate, buildTrueSolarCalibration } = require("../chart-time");

exports.calculate = function calculate(input) {
  const birth = parseBirthDate(input.birthDate);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.birthTime))
    throw new Error("请填写有效的出生时间。");
  const [hour, minute] = input.birthTime.split(":").map(Number);
  const parsedHour = {
    hour,
    minute,
    branchIndex: Math.floor((hour + 1) / 2) % 12,
  };
  const calibration = buildTrueSolarCalibration(input, birth, parsedHour);
  const chart = buildBaziZiweiProfile({
    birth,
    parsedHour,
    gender: input.gender,
    trueSolarTime: calibration,
    focus: input.focus,
  });
  delete chart.debug;
  return { chart, calibration };
};

exports.almanac = function almanac(year, month, day) {
  const { Solar } = require("lunar-typescript");
  const lunar = Solar.fromYmd(year, month, day).getLunar();
  return {
    lunar: lunar.getMonthInChinese() + "月" + lunar.getDayInChinese(),
    year: lunar.getYearInGanZhi() + "年",
    month: lunar.getMonthInGanZhi() + "月",
    day: lunar.getDayInGanZhi() + "日",
    term: lunar.getJieQi() || lunar.getPrevJieQi().getName(),
  };
};
