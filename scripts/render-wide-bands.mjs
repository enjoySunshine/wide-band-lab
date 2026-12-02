import {writeFile} from "node:fs/promises";
import {dirname, join} from "node:path";
import {hierarchy, treemap, treemapSlice} from "../src/index.js";

const scriptDir = dirname(process.argv[1]);
const projectRoot = dirname(scriptDir);
const svgPath = join(projectRoot, "wide-bands.svg");

const VIEW_WIDTH = 1900;
const VIEW_HEIGHT = 1360;
const SCALE = 10;
const ORIGIN_X = 230;
const ORIGIN_Y = 235;
const CANVAS_WIDTH = 120;
const CANVAS_HEIGHT = 80;
const TOTAL_AREA = CANVAS_WIDTH * CANVAS_HEIGHT;

const FONT_SANS = "'Inter', 'Noto Sans CJK SC', 'Source Han Sans SC', 'Microsoft YaHei', 'PingFang SC', Arial, sans-serif";
const FONT_MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

const treeData = {
  id: "canvas",
  name: "整幅",
  children: [
    {
      id: "upper",
      name: "上半区",
      weight: 12,
      children: [
        {id: "upper-1", name: "上半第一条", weight: 8},
        {id: "upper-2", name: "上半第二条", weight: 4}
      ]
    },
    {
      id: "lower",
      name: "下半区",
      weight: 12,
      children: [
        {id: "lower-1", name: "下半第一条", weight: 3},
        {id: "lower-2", name: "下半中间条", weight: 6},
        {id: "lower-3", name: "下半第三条", weight: 3}
      ]
    }
  ]
};

const displayOrder = [
  "upper",
  "upper-1",
  "upper-2",
  "lower",
  "lower-1",
  "lower-2",
  "lower-3"
];

const styles = {
  upper: {fill: "#e0edff", frame: "#1d4ed8", swatch: "#1d4ed8", label: "#1e3a8a"},
  "upper-1": {fill: "#bfdbfe", frame: "#1d4ed8", swatch: "#60a5fa", label: "#0f172a"},
  "upper-2": {fill: "#dbeafe", frame: "#3b82f6", swatch: "#93c5fd", label: "#0f172a"},
  lower: {fill: "#d1fae5", frame: "#047857", swatch: "#047857", label: "#064e3b"},
  "lower-1": {fill: "#a7f3d0", frame: "#059669", swatch: "#6ee7b7", label: "#052e22"},
  "lower-2": {fill: "#6ee7b7", frame: "#047857", swatch: "#34d399", label: "#052e22"},
  "lower-3": {fill: "#a7f3d0", frame: "#059669", swatch: "#6ee7b7", label: "#052e22"}
};

const expectedCoordinates = {
  upper: ["0.0000", "0.0000", "120.0000", "40.0000"],
  "upper-1": ["0.0000", "0.0000", "120.0000", "26.6667"],
  "upper-2": ["0.0000", "26.6667", "120.0000", "40.0000"],
  lower: ["0.0000", "40.0000", "120.0000", "80.0000"],
  "lower-1": ["0.0000", "40.0000", "120.0000", "50.0000"],
  "lower-2": ["0.0000", "50.0000", "120.0000", "70.0000"],
  "lower-3": ["0.0000", "70.0000", "120.0000", "80.0000"]
};

const format4 = value => Number(value).toFixed(4);
const xPixel = value => ORIGIN_X + SCALE * value;
const yPixel = value => ORIGIN_Y + SCALE * value;
const areaOf = node => (node.x1 - node.x0) * (node.y1 - node.y0);
const escapeXml = value => String(value).replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;"
}[character]));

const layoutRoot = hierarchy(treeData).sum(node => node.children ? 0 : node.weight);
treemap()
  .size([CANVAS_WIDTH, CANVAS_HEIGHT])
  .tile(treemapSlice)(layoutRoot);

const nodes = new Map(layoutRoot.descendants().map(node => [node.data.id, node]));

for (const id of displayOrder) {
  const node = nodes.get(id);
  const actual = [
    format4(node.x0),
    format4(node.y0),
    format4(node.x1),
    format4(node.y1)
  ];
  const expected = expectedCoordinates[id];
  if (actual.join("|") !== expected.join("|")) {
    throw new Error(`${id} coordinates mismatch: ${actual.join(",")} !== ${expected.join(",")}`);
  }
}

const childIds = ["upper-1", "upper-2", "lower-1", "lower-2", "lower-3"];
const parentIds = ["upper", "lower"];
const totalArea = childIds.reduce((sum, id) => sum + areaOf(nodes.get(id)), 0);
if (format4(totalArea) !== "9600.0000") {
  throw new Error(`Child area total mismatch: ${format4(totalArea)}`);
}

function textElement(x, y, content, size, options = "") {
  return `<text x="${x}" y="${y}" font-size="${size}" ${options}>${escapeXml(content)}</text>`;
}

function buildPlot() {
  const parts = [
    `<rect x="0" y="0" width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" fill="#ffffff"/>`
  ];

  for (const id of childIds) {
    const node = nodes.get(id);
    const style = styles[id];
    parts.push(
      `<rect x="${format4(node.x0)}" y="${format4(node.y0)}" width="${format4(node.x1 - node.x0)}" height="${format4(node.y1 - node.y0)}" fill="${style.fill}" stroke="#ffffff" stroke-width="0.34"/>`
    );
  }

  for (const id of parentIds) {
    const node = nodes.get(id);
    const style = styles[id];
    parts.push(
      `<rect x="${format4(node.x0)}" y="${format4(node.y0)}" width="${format4(node.x1 - node.x0)}" height="${format4(node.y1 - node.y0)}" fill="none" stroke="${style.frame}" stroke-width="0.48" stroke-linejoin="miter"/>`
    );
  }

  const labelSpecs = {
    "upper-1": [
      {y: 7.1, size: 3.25, text: `${nodes.get("upper-1").data.name} · 权重 8`, weight: 700, fill: styles["upper-1"].label},
      {y: 11.7, size: 2.55, text: `宽 ${format4(nodes.get("upper-1").x1 - nodes.get("upper-1").x0)}`, weight: 700, fill: styles["upper-1"].label},
      {y: 15.9, size: 2.55, text: `高 ${format4(nodes.get("upper-1").y1 - nodes.get("upper-1").y0)}`, weight: 600, fill: styles["upper-1"].label},
      {y: 20.3, size: 2.15, text: `面积 ${format4(areaOf(nodes.get("upper-1")))} · 占比 ${(areaOf(nodes.get("upper-1")) / TOTAL_AREA).toFixed(4)}`, weight: 400, fill: styles["upper-1"].label}
    ],
    "upper-2": [
      {y: 30.2, size: 2.75, text: "上半第二条 · 权重 4", weight: 700, fill: styles["upper-2"].label},
      {y: 33.5, size: 2.25, text: `宽 ${format4(nodes.get("upper-2").x1 - nodes.get("upper-2").x0)}`, weight: 700, fill: styles["upper-2"].label},
      {y: 36.8, size: 2.05, text: `高 ${format4(nodes.get("upper-2").y1 - nodes.get("upper-2").y0)} · 面积 ${format4(areaOf(nodes.get("upper-2")))}`, weight: 500, fill: styles["upper-2"].label}
    ],
    "lower-1": [
      {y: 42.5, size: 2.25, text: "下半第一条 · 权重 3", weight: 700, fill: styles["lower-1"].label},
      {y: 45.3, size: 1.95, text: `宽 ${format4(120)} · 高 ${format4(10)}`, weight: 700, fill: styles["lower-1"].label},
      {y: 48.0, size: 1.75, text: `面积 ${format4(areaOf(nodes.get("lower-1")))} · 占比 0.1250`, weight: 500, fill: styles["lower-1"].label}
    ],
    "lower-2": [
      {y: 53.8, size: 2.9, text: "下半中间条 · 权重 6", weight: 700, fill: styles["lower-2"].label},
      {y: 57.6, size: 2.35, text: `宽 ${format4(120)}`, weight: 700, fill: styles["lower-2"].label},
      {y: 61.2, size: 2.35, text: `高 ${format4(20)}`, weight: 600, fill: styles["lower-2"].label},
      {y: 65.0, size: 2.05, text: `面积 ${format4(areaOf(nodes.get("lower-2")))} · 占比 0.2500`, weight: 500, fill: styles["lower-2"].label}
    ],
    "lower-3": [
      {y: 72.5, size: 2.25, text: "下半第三条 · 权重 3", weight: 700, fill: styles["lower-3"].label},
      {y: 75.3, size: 1.95, text: `宽 ${format4(120)} · 高 ${format4(10)}`, weight: 700, fill: styles["lower-3"].label},
      {y: 78.0, size: 1.75, text: `面积 ${format4(areaOf(nodes.get("lower-3")))} · 占比 0.1250`, weight: 500, fill: styles["lower-3"].label}
    ]
  };

  for (const id of childIds) {
    for (const line of labelSpecs[id]) {
      parts.push(
        textElement(
          60,
          line.y,
          line.text,
          line.size,
          `text-anchor="middle" font-weight="${line.weight}" fill="${line.fill}"`
        )
      );
    }
  }

  return `<g id="exact-coordinate-plot" transform="translate(${ORIGIN_X} ${ORIGIN_Y}) scale(${SCALE})">${parts.join("\n  ")}</g>`;
}

function buildYAxis() {
  const parts = [
    `<line x1="${ORIGIN_X - 22}" y1="${ORIGIN_Y}" x2="${ORIGIN_X - 22}" y2="${yPixel(CANVAS_HEIGHT)}" stroke="#94a3b8" stroke-width="2"/>`
  ];
  for (let value = 0; value <= CANVAS_HEIGHT; value += 10) {
    const y = yPixel(value);
    parts.push(`<line x1="${ORIGIN_X - 30}" y1="${y}" x2="${ORIGIN_X - 22}" y2="${y}" stroke="#94a3b8" stroke-width="2"/>`);
    parts.push(
      textElement(
        ORIGIN_X - 38,
        y,
        format4(value),
        18,
        `text-anchor="end" dominant-baseline="middle" fill="#475569" font-family="${FONT_MONO}"`
      )
    );
  }
  return `<g id="y-coordinate-axis">${parts.join("\n  ")}</g>`;
}

function buildParentAnnotation(id, lineY, titleY, detailY, title, detail) {
  const node = nodes.get(id);
  const style = styles[id];
  const centerX = (xPixel(node.x0) + xPixel(node.x1)) / 2;
  const leftX = xPixel(node.x0);
  const rightX = xPixel(node.x1);
  const tick = 7;
  const path = [
    `M ${leftX} ${lineY} H ${rightX}`,
    `M ${leftX} ${lineY - tick} V ${lineY + tick}`,
    `M ${rightX} ${lineY - tick} V ${lineY + tick}`
  ].join(" ");

  return `
  <g id="annotation-${id}">
    <path d="${path}" fill="none" stroke="${style.frame}" stroke-width="3" stroke-linecap="square"/>
    ${textElement(centerX, titleY, title, 26, `text-anchor="middle" font-weight="800" fill="${style.frame}"`)}
    ${textElement(centerX, detailY, detail, 20, `text-anchor="middle" font-weight="500" fill="#334155"`)}
  </g>`;
}

function buildCards() {
  const panelX = 1480;
  const cardWidth = 380;
  const cardY0 = 172;
  const cardHeight = 140;
  const cardStep = 150;

  const cards = displayOrder.map((id, index) => {
    const node = nodes.get(id);
    const style = styles[id];
    const y = cardY0 + index * cardStep;
    const width = node.x1 - node.x0;
    const height = node.y1 - node.y0;
    const isParent = node.depth === 1;
    const nameSuffix = isParent ? " · 容器块" : "";

    return `
    <g id="card-${id}">
      <rect x="${panelX}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="${panelX + 20}" y="${y + 22}" width="22" height="22" rx="6" fill="${style.swatch}"/>
      ${textElement(panelX + 54, y + 39, `${node.data.name}${nameSuffix}`, 22, `font-weight="800" fill="#0f172a"`)}
      ${textElement(panelX + 20, y + 66, `x: ${format4(node.x0)} → ${format4(node.x1)}`, 15, `fill="#334155" font-family="${FONT_MONO}"`)}
      ${textElement(panelX + 20, y + 90, `y: ${format4(node.y0)} → ${format4(node.y1)}`, 15, `fill="#334155" font-family="${FONT_MONO}"`)}
      ${textElement(panelX + 20, y + 114, `宽 ${format4(width)}　高 ${format4(height)}`, 17, `font-weight="700" fill="#0f172a"`)}
      ${textElement(panelX + 20, y + 136, `权重 ${node.value}　面积 ${format4(areaOf(node))}`, 15, `font-weight="600" fill="#475569"`)}
    </g>`;
  });

  return `
  <g id="dimension-cards">
    ${textElement(panelX, 112, "七块尺寸清单", 28, `font-weight="800" fill="#0f172a"`)}
    ${textElement(panelX, 142, "上半、下半与五条横带；每块宽度均为 120.0000", 18, `fill="#64748b"`)}
    ${cards.join("\n")}
  </g>`;
}

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}" viewBox="0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}" role="img" aria-labelledby="wide-bands-title wide-bands-desc" font-family="${FONT_SANS}">
  <title id="wide-bands-title">120 × 80 宽横带嵌套切分布局</title>
  <desc id="wide-bands-desc">上半区权重 8+4 分为高 26.6667 与 13.3333 的两条满宽横带；下半区权重 3+6+3 分为高 10、20、10 的三条满宽横带。</desc>
  <rect width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}" fill="#f8fafc"/>

  <g id="heading">
    ${textElement(VIEW_WIDTH / 2, 62, "宽横带布局：七条水平块的精确坐标", 38, `text-anchor="middle" font-weight="800" fill="#0f172a"`)}
    ${textElement(VIEW_WIDTH / 2, 102, "整幅 120.0000 × 80.0000，面积 9600.0000；横带满宽时，高度比例等于权重与面积比例", 20, `text-anchor="middle" font-weight="500" fill="#475569"`)}
  </g>

  ${buildYAxis()}
  ${buildPlot()}

  ${buildParentAnnotation(
    "upper",
    205,
    145,
    176,
    "上半区（权重 8 + 4 = 12）",
    "x 0.0000–120.0000；y 0.0000–40.0000；宽 120.0000，高 40.0000，面积 4800.0000"
  )}
  ${buildParentAnnotation(
    "lower",
    1065,
    1102,
    1134,
    "下半区（权重 3 + 6 + 3 = 12）",
    "x 0.0000–120.0000；y 40.0000–80.0000；宽 120.0000，高 40.0000，面积 4800.0000"
  )}

  ${buildCards()}

  <g id="verification">
    <rect x="80" y="1240" width="1740" height="92" rx="18" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
    ${textElement(112, 1278, "面积核对：3200.0000 + 1600.0000 + 1200.0000 + 2400.0000 + 1200.0000 = 9600.0000 = 120.0000 × 80.0000", 21, `font-weight="700" fill="#0f172a"`)}
    ${textElement(112, 1314, "比例核对：高 = 80.0000 × 权重 / 24；上半两条厚度为 2 : 1，下半三条厚度为 1 : 2 : 1，两半各占整幅一半", 21, `font-weight="500" fill="#334155"`)}
  </g>
</svg>
`;

async function main() {
  await writeFile(svgPath, svg, "utf8");
  console.log(`Wrote ${svgPath}`);
  console.log(`Verified ${displayOrder.length} blocks and total child area ${format4(totalArea)}`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
