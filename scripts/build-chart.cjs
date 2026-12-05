const { buildSync } = require("esbuild");
const { readFileSync } = require("node:fs");
const license = readFileSync("vendor/bazi-ziwei-skill/LICENSE", "utf8");
const lunarLicense = readFileSync(
  "node_modules/lunar-typescript/LICENSE",
  "utf8",
);
buildSync({
  entryPoints: ["scripts/browser-chart.js"],
  outfile: "public/assets/chart-engine.js",
  platform: "browser",
  format: "iife",
  globalName: "MingpanChart",
  bundle: true,
  minify: true,
  target: "es2020",
  define: { "process.env.BAZI_ZIWEI_SKILL_DIR": "undefined" },
  banner: { js: "/*\n" + license + "\n" + lunarLicense + "\n*/" },
});
