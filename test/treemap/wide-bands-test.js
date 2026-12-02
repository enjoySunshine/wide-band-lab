import assert from "node:assert";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {it} from "vitest";
import {hierarchy, treemap, treemapSlice} from "d3-hierarchy";

const wideBandData = {
  id: "canvas",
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

const expectedCoordinates = {
  upper: ["0.0000", "0.0000", "120.0000", "40.0000"],
  "upper-1": ["0.0000", "0.0000", "120.0000", "26.6667"],
  "upper-2": ["0.0000", "26.6667", "120.0000", "40.0000"],
  lower: ["0.0000", "40.0000", "120.0000", "80.0000"],
  "lower-1": ["0.0000", "40.0000", "120.0000", "50.0000"],
  "lower-2": ["0.0000", "50.0000", "120.0000", "70.0000"],
  "lower-3": ["0.0000", "70.0000", "120.0000", "80.0000"]
};

function format4(value) {
  return value.toFixed(4);
}

function layoutWideBands() {
  const root = hierarchy(wideBandData).sum(node => node.children ? 0 : node.weight);
  treemap()
    .size([120, 80])
    .tile(treemapSlice)(root);
  return root;
}

it("nested treemapSlice produces the specified seven horizontal blocks", () => {
  const root = layoutWideBands();
  const nodes = new Map(root.descendants().map(node => [node.data.id, node]));

  assert.strictEqual(root.value, 24);
  assert.strictEqual(nodes.get("upper").value, 12);
  assert.strictEqual(nodes.get("lower").value, 12);

  for (const [id, expected] of Object.entries(expectedCoordinates)) {
    const node = nodes.get(id);
    const actual = [
      format4(node.x0),
      format4(node.y0),
      format4(node.x1),
      format4(node.y1)
    ];
    assert.deepStrictEqual(actual, expected, `${id} coordinates`);
    assert.strictEqual(format4(node.x1 - node.x0), "120.0000", `${id} width`);
  }

  const areas = ["upper-1", "upper-2", "lower-1", "lower-2", "lower-3"]
    .map(id => {
      const node = nodes.get(id);
      return (node.x1 - node.x0) * (node.y1 - node.y0);
    });
  assert.deepStrictEqual(areas.map(value => Number(value.toFixed(4))), [
    3200,
    1600,
    1200,
    2400,
    1200
  ]);
  assert.strictEqual(areas.reduce((sum, area) => sum + area, 0), 9600);

  assert.strictEqual(
    nodes.get("upper-1").y1 - nodes.get("upper-1").y0 >
      nodes.get("upper-2").y1 - nodes.get("upper-2").y0,
    true
  );
  assert.strictEqual(
    format4(nodes.get("upper-1").y1 - nodes.get("upper-1").y0) /
      format4(nodes.get("upper-2").y1 - nodes.get("upper-2").y0) > 1.99,
    true
  );
  assert.strictEqual(
    nodes.get("lower-2").y1 - nodes.get("lower-2").y0,
    2 * (nodes.get("lower-1").y1 - nodes.get("lower-1").y0)
  );
});

it("the generated SVG records every required block and four-decimal coordinate", async () => {
  const svgPath = join(process.cwd(), "wide-bands.svg");
  const svg = await readFile(svgPath, "utf8");

  for (const label of [
    "上半区",
    "下半区",
    "上半第一条",
    "上半第二条",
    "下半第一条",
    "下半中间条",
    "下半第三条",
    "120.0000",
    "26.6667",
    "13.3333",
    "10.0000",
    "20.0000",
    "3200.0000",
    "1600.0000",
    "2400.0000",
    "9600.0000"
  ]) {
    assert.ok(svg.includes(label), `SVG contains ${label}`);
  }

  assert.ok(svg.includes('viewBox="0 0 1900 1360"'));
});
