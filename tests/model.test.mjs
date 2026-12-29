import test from "node:test";
import assert from "node:assert/strict";
import {types,preset,moldSheets,cells,area,tally,palette,chromatic,foldedDimensions,defaults,surfaces} from "../dist/model.mjs";

test("la escala del cojín da 2·n² hojas", () => {
  for (const [size, sheets] of [[4, 32], [6, 72], [10, 200], [80, 12800]]) {
    assert.equal(moldSheets(preset("cojin", size)), sheets);
  }
});

test("la escala de la puntilla da 12·k² hojas", () => {
  for (const [size, sheets] of [[2, 48], [5, 300], [10, 1200], [30, 10800]]) {
    assert.equal(moldSheets(preset("puntilla", size)), sheets);
  }
});

test("la puntilla 10×10 coincide con el ejemplo original", () => {
  const p = preset("puntilla", 10);
  for (const key of ["cols", "rows", "faceW", "faceH", "faces", "belly", "sheetW", "sheetH"]) assert.equal(p[key], defaults[key]);
});

test("pintar todo el molde gasta exactamente sus hojas", () => {
  for (const [type, size] of [["cojin", 8], ["puntilla", 3]]) {
    const p = {...preset(type, size), pixels: []};
    for (const cell of cells(p)) p.pixels[cell.index] = palette[0].code;
    const [item] = tally(p);
    assert.ok(Math.abs(item.cm2 / (p.sheetW * p.sheetH) - moldSheets(p)) < 1e-6);
  }
});

test("las caras de cada cuadrícula suman medio rectángulo", () => {
  const p = preset("cojin", 6);
  const sum = cells(p).reduce((s, c) => s + area(c.poly), 0);
  assert.ok(Math.abs(sum - 0.5) < 1e-9);
});

test("todos los tamaños se pueden armar en 3D", () => {
  for (const [type, kind] of Object.entries(types)) {
    for (const size of kind.sizes) assert.ok(foldedDimensions(preset(type, size)), `${type} ${size}`);
  }
});

test("un tamaño fuera de la escala se rechaza", () => {
  assert.throws(() => preset("cojin", 5));
  assert.throws(() => preset("tricornio", 4));
});

test("cada tipo trae los datos de armado", () => {
  for (const kind of Object.values(types)) {
    for (const key of ["ring", "buchas", "ballast"]) assert.ok(kind[key], `${kind.name} ${key}`);
  }
});

test("el orden cromático trae todos los colores una sola vez", () => {
  assert.deepEqual(chromatic.map(color => color.code).sort(), palette.map(color => color.code).sort());
});

const star = extra => ({...preset("estrella", 1), ...extra});
const sheets = p => Object.fromEntries(tally(p).map(item => [item.name, item.pliegos]));

test("la estrella cuenta los pliegos por tiras enteras", () => {
  assert.equal(moldSheets(star()), 20 * 5 + 80 * 3);
  // El diseño de ejemplo pide 100 pliegos limón: 20 en los conos y 80 en las puntas.
  assert.deepEqual(sheets(star()), {"Negro": 160, "Verde Manzana": 100, "Violeta Claro": 40, "Blanco": 40});
  assert.equal(sheets(star({reuseTips: true}))["Verde Manzana"], 60);
  assert.equal(moldSheets(star({reuseTips: true})), 20 * 5 + 40 * 3);
});

test("la estrella no gasta más papel que el de sus tiras", () => {
  for (const reuseTips of [false, true]) {
    const p = star({reuseTips});
    const cm2 = tally(p).reduce((sum, item) => sum + item.cm2, 0);
    // 20 caras de cono de 100×350/2 y 40 caras de punta de 100×210/2.
    assert.ok(Math.abs(cm2 - (20 * 17500 + 40 * 10500)) < 1e-6);
    // Con el sobrante aprovechado no queda desperdicio.
    if (reuseTips) assert.ok(Math.abs(cm2 / 3500 - moldSheets(p)) < 1e-9);
  }
});

test("la estrella en 3D conserva las medidas del papel", () => {
  const size = points => points.reduce((sum, a, i) => {
    if (i < 2) return sum;
    const [o, b] = [points[0], points[i - 1]], u = b.map((v, k) => v - o[k]), w = a.map((v, k) => v - o[k]);
    return sum + Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
  }, 0);
  const total = surfaces(star()).reduce((sum, poly) => sum + size(poly.points), 0);
  assert.ok(Math.abs(total - (20 * 17500 + 40 * 10500)) < 1e-6);
});

test("los colores de los conos van en el mismo orden, no en espejo", () => {
  const cone = cells(star()).filter(cell => cell.index < 5);
  const top = cell => Math.min(...cell.poly.map(point => point[1]));
  assert.deepEqual(cone.sort((a, b) => top(a) - top(b)).map(cell => cell.index), [0, 1, 2, 3, 4, 0, 1, 2, 3, 4]);
});
