const CITY_COORDINATES = [
  { name: "北京", longitude: 116.4074, timezone: 8, aliases: ["北京市"] },
  { name: "上海", longitude: 121.4737, timezone: 8, aliases: ["上海市"] },
  { name: "天津", longitude: 117.2000, timezone: 8, aliases: ["天津市"] },
  { name: "重庆", longitude: 106.5516, timezone: 8, aliases: ["重庆市"] },
  { name: "哈尔滨", longitude: 126.6425, timezone: 8 },
  { name: "长春", longitude: 125.3235, timezone: 8 },
  { name: "沈阳", longitude: 123.4315, timezone: 8 },
  { name: "大连", longitude: 121.6147, timezone: 8 },
  { name: "呼和浩特", longitude: 111.7492, timezone: 8 },
  { name: "石家庄", longitude: 114.5149, timezone: 8 },
  { name: "太原", longitude: 112.5489, timezone: 8 },
  { name: "济南", longitude: 117.1201, timezone: 8 },
  { name: "青岛", longitude: 120.3826, timezone: 8 },
  { name: "郑州", longitude: 113.6254, timezone: 8 },
  { name: "西安", longitude: 108.9402, timezone: 8 },
  { name: "兰州", longitude: 103.8343, timezone: 8 },
  { name: "西宁", longitude: 101.7782, timezone: 8 },
  { name: "银川", longitude: 106.2309, timezone: 8 },
  { name: "乌鲁木齐", longitude: 87.6168, timezone: 8, aliases: ["乌市"] },
  { name: "拉萨", longitude: 91.1322, timezone: 8 },
  { name: "成都", longitude: 104.0665, timezone: 8 },
  { name: "贵阳", longitude: 106.6302, timezone: 8 },
  { name: "昆明", longitude: 102.8329, timezone: 8 },
  { name: "南宁", longitude: 108.3669, timezone: 8 },
  { name: "广州", longitude: 113.2644, timezone: 8 },
  { name: "深圳", longitude: 114.0579, timezone: 8 },
  { name: "珠海", longitude: 113.5767, timezone: 8 },
  { name: "东莞", longitude: 113.7518, timezone: 8 },
  { name: "佛山", longitude: 113.1214, timezone: 8 },
  { name: "海口", longitude: 110.1983, timezone: 8 },
  { name: "三亚", longitude: 109.5119, timezone: 8 },
  { name: "福州", longitude: 119.2965, timezone: 8 },
  { name: "厦门", longitude: 118.0894, timezone: 8 },
  { name: "杭州", longitude: 120.1551, timezone: 8 },
  { name: "宁波", longitude: 121.5503, timezone: 8 },
  { name: "南京", longitude: 118.7969, timezone: 8 },
  { name: "苏州", longitude: 120.5853, timezone: 8 },
  { name: "无锡", longitude: 120.3124, timezone: 8 },
  { name: "合肥", longitude: 117.2272, timezone: 8 },
  { name: "南昌", longitude: 115.8582, timezone: 8 },
  { name: "武汉", longitude: 114.3054, timezone: 8 },
  { name: "长沙", longitude: 112.9388, timezone: 8 },
  { name: "香港", longitude: 114.1694, timezone: 8, aliases: ["Hong Kong"] },
  { name: "澳门", longitude: 113.5439, timezone: 8, aliases: ["Macau"] },
  { name: "台北", longitude: 121.5654, timezone: 8 },
  { name: "高雄", longitude: 120.3014, timezone: 8 },
];

function normalizeMod(value, size) {
  return ((value % size) + size) % size;
}

function branchCenterHour(branchIndex) {
  const centers = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
  return centers[normalizeMod(Number(branchIndex) || 0, 12)] || 0;
}

function parseBirthDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
    throw new Error("出生日期需要使用 YYYY-MM-DD 格式");
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error("出生日期无效");
  }
  const nowYear = new Date().getFullYear();
  if (year < 1900 || year > nowYear) {
    throw new Error(`出生年份需要在 1900-${nowYear} 之间`);
  }
  return { year, month, day, date };
}

function parseBooleanFlag(value, defaultValue = false) {
  if (value === true || value === false) return value;
  if (value === undefined || value === null || value === "") return defaultValue;
  const text = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "on", "启用", "是"].includes(text)) return true;
  if (["0", "false", "no", "off", "关闭", "否"].includes(text)) return false;
  return defaultValue;
}

function normalizePlaceText(value) {
  return String(value || "")
    .trim()
    .replace(/[省市区县\s]/g, "")
    .toLowerCase();
}

function resolveBirthPlace(value) {
  const input = String(value || "").trim().slice(0, 48);
  if (!input) {
    return {
      input: "",
      name: "未填写",
      longitude: null,
      timezone: 8,
      matched: false,
      source: "empty",
    };
  }

  const longitudeMatch = input.match(/(?:经度|東經|东经|lng|lon|longitude)?\s*[:：]?\s*([+-]?\d+(?:\.\d+)?)\s*(?:°|度|e|E)?/);
  if (longitudeMatch) {
    const longitude = Number(longitudeMatch[1]);
    if (Number.isFinite(longitude) && Math.abs(longitude) <= 180) {
      return {
        input,
        name: input.replace(longitudeMatch[0], "").trim() || `经度 ${longitude.toFixed(2)}`,
        longitude,
        timezone: 8,
        matched: true,
        source: "manual_longitude",
      };
    }
  }

  const normalized = normalizePlaceText(input);
  const city = CITY_COORDINATES.find((item) => {
    const keys = [item.name, ...(item.aliases || [])].map(normalizePlaceText);
    return keys.some((key) => key && (normalized.includes(key) || key.includes(normalized)));
  });

  if (city) {
    return {
      input,
      name: city.name,
      longitude: city.longitude,
      timezone: city.timezone || 8,
      matched: true,
      source: "city_table",
    };
  }

  return {
    input,
    name: input,
    longitude: null,
    timezone: 8,
    matched: false,
    source: "unmatched",
  };
}

function dayOfYear(year, month, day) {
  const start = Date.UTC(year, 0, 1);
  return Math.floor((Date.UTC(year, month - 1, day) - start) / 86400000) + 1;
}

function equationOfTimeMinutes(year, month, day) {
  const n = dayOfYear(year, month, day);
  const b = (2 * Math.PI * (n - 81)) / 364;
  return (9.87 * Math.sin(2 * b)) - (7.53 * Math.cos(b)) - (1.5 * Math.sin(b));
}

function formatDateTimeParts(year, month, day, hour, minute) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatOffset(minutes) {
  const rounded = Math.round(Number(minutes) || 0);
  const sign = rounded >= 0 ? "+" : "-";
  const abs = Math.abs(rounded);
  return `${sign}${abs} 分钟`;
}

function buildTrueSolarCalibration(input, birth, parsedHour) {
  const place = resolveBirthPlace(input.birthPlace || input.birthCity || input.location || "");
  const requested = parseBooleanFlag(input.useTrueSolarTime, false);
  const baseHour = parsedHour ? (parsedHour.hour ?? branchCenterHour(parsedHour.branchIndex)) : null;
  const baseMinute = parsedHour ? parsedHour.minute : 0;
  const clockTime = parsedHour ? formatDateTimeParts(birth.year, birth.month, birth.day, baseHour, baseMinute) : "";

  if (!requested) {
    return {
      enabled: false,
      applied: false,
      place,
      clockTime,
      reason: "disabled",
      note: "未启用真太阳时校正，按标准北京时间排盘。",
    };
  }

  if (!parsedHour) {
    return {
      enabled: true,
      applied: false,
      place,
      clockTime,
      reason: "missing_birth_time",
      note: "未填写出生时间，无法校正真太阳时。",
    };
  }

  if (!Number.isFinite(place.longitude)) {
    return {
      enabled: true,
      applied: false,
      place,
      clockTime,
      reason: "unknown_birth_place",
      note: "出生城市未识别，暂按标准北京时间排盘；可填写城市名或经度。",
    };
  }

  const timezone = Number(place.timezone) || 8;
  const standardMeridian = timezone * 15;
  const longitudeOffset = 4 * (place.longitude - standardMeridian);
  const equationOffset = equationOfTimeMinutes(birth.year, birth.month, birth.day);
  const totalOffset = longitudeOffset + equationOffset;
  const clockMs = Date.UTC(birth.year, birth.month - 1, birth.day, baseHour, baseMinute, 0);
  const correctedDate = new Date(clockMs + Math.round(totalOffset * 60 * 1000));
  const corrected = {
    year: correctedDate.getUTCFullYear(),
    month: correctedDate.getUTCMonth() + 1,
    day: correctedDate.getUTCDate(),
    hour: correctedDate.getUTCHours(),
    minute: correctedDate.getUTCMinutes(),
  };
  const originalDay = Date.UTC(birth.year, birth.month - 1, birth.day);
  const correctedDay = Date.UTC(corrected.year, corrected.month - 1, corrected.day);
  const dayShift = Math.round((correctedDay - originalDay) / 86400000);

  return {
    enabled: true,
    applied: true,
    place,
    clockTime,
    corrected,
    correctedTime: formatDateTimeParts(corrected.year, corrected.month, corrected.day, corrected.hour, corrected.minute),
    offsetMinutes: Math.round(totalOffset),
    offsetMinutesExact: Number(totalOffset.toFixed(1)),
    longitudeOffsetMinutes: Number(longitudeOffset.toFixed(1)),
    equationOfTimeMinutes: Number(equationOffset.toFixed(1)),
    standardMeridian,
    dayShift,
    note: `按${place.name}经度 ${place.longitude.toFixed(2)}°E 校正，真太阳时较标准时间${formatOffset(totalOffset)}。`,
  };
}

module.exports = { parseBirthDate, normalizeMod, branchCenterHour, formatOffset, buildTrueSolarCalibration };
