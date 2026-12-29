import test from "node:test";
import assert from "node:assert/strict";
import {types,preset,moldSheets,cells,area,tally,palette,chromatic,foldedDimensions,defaults,surfaces,flowerGeometry,reshapeFlower} from "../dist/model.mjs";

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

const flower = extra => ({...preset("girasol", 1), ...extra});
const sheets = p => Object.fromEntries(tally(p).map(item => [item.name, item.pliegos]));

test("el girasol cuenta los pliegos por tiras enteras", () => {
  assert.equal(moldSheets(flower()), 20 * 5 + 80 * 3);
  // El diseño de ejemplo pide 100 pliegos limón: 20 en los conos y 80 en las puntas.
  assert.deepEqual(sheets(flower()), {"Negro": 160, "Verde Manzana": 100, "Violeta Claro": 40, "Blanco": 40});
  assert.equal(sheets(flower({reuseTips: true}))["Verde Manzana"], 60);
  assert.equal(moldSheets(flower({reuseTips: true})), 20 * 5 + 40 * 3);
});

test("el girasol no gasta más papel que el de sus tiras", () => {
  for (const reuseTips of [false, true]) {
    const p = flower({reuseTips, mouth: 0});
    const cm2 = tally(p).reduce((sum, item) => sum + item.cm2, 0);
    // 20 caras de cono de 100×350/2 y 40 caras de punta de 100×210/2.
    assert.ok(Math.abs(cm2 - (20 * 17500 + 40 * 10500)) < 1e-6);
    // Con el sobrante aprovechado no queda desperdicio.
    if (reuseTips) assert.ok(Math.abs(cm2 / 3500 - moldSheets(p)) < 1e-9);
  }
});

test("el girasol en 3D conserva las medidas del papel", () => {
  const size = points => points.reduce((sum, a, i) => {
    if (i < 2) return sum;
    const [o, b] = [points[0], points[i - 1]], u = b.map((v, k) => v - o[k]), w = a.map((v, k) => v - o[k]);
    return sum + Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
  }, 0);
  const total = surfaces(flower({mouth: 0})).reduce((sum, poly) => sum + size(poly.points), 0);
  assert.ok(Math.abs(total - (20 * 17500 + 40 * 10500)) < 1e-6);
});

test("los colores de los conos van en el mismo orden, no en espejo", () => {
  const cone = cells(flower()).filter(cell => cell.index < 5);
  const top = cell => Math.min(...cell.poly.map(point => point[1]));
  assert.deepEqual(cone.sort((a, b) => top(a) - top(b)).map(cell => cell.index), [0, 1, 2, 3, 4, 0, 1, 2, 3, 4]);
});

test("la boca del girasol calza con el aro y se descuenta del papel", () => {
  const p = flower({mouth: 60}), g = flowerGeometry(p);
  // Las 10 caras cortadas suman el contorno del aro.
  assert.ok(Math.abs(g.mouthSide * p.faces - Math.PI * 60) < 1e-9);
  // Triángulos semejantes: ancho del corte sobre 100 cm igual a distancia sobre 350 cm.
  assert.ok(Math.abs(g.cutLength / 350 - g.mouthSide / 100) < 1e-9);
  const cm2 = q => tally(q).reduce((sum, item) => sum + item.cm2, 0);
  assert.ok(Math.abs(cm2(flower({mouth: 0})) - cm2(p) - 10 * g.mouthSide * g.cutLength / 2) < 1e-6);
  assert.equal(moldSheets(p), 340);
  const mouth = surfaces(p).find(poly => poly.mouth);
  const lowest = Math.min(...surfaces(p).flatMap(poly => poly.points.map(point => point[2])));
  assert.ok(mouth.points.every(point => Math.abs(point[2] - lowest) < 1e-9));
  assert.ok(!surfaces(flower({mouth: 0})).some(poly => poly.mouth));
});

test("el girasol se puede configurar sin romperse", () => {
  const p = flower();
  const {values} = reshapeFlower(p, {cone: 7});
  assert.deepEqual([values.pixels.length, values.pixels.slice(7)], [10, p.pixels.slice(5)]);
  assert.equal(moldSheets({...p, ...reshapeFlower(p, {faces: 8}).values}), 8 * 2 * 5 + 8 * 8 * 3);
  for (const bad of [{faces: 4}, {cone: 5.5}, {tip: NaN}, {mouth: -1}, {mouth: 900}, {faces: 16, cone: 3}]) {
    assert.ok(reshapeFlower(p, bad).error, JSON.stringify(bad));
  }
});
