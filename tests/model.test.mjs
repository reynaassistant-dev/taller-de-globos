import test from "node:test";
import assert from "node:assert/strict";
import {types,preset,moldSheets,cells,area,tally,palette,chromatic,foldedDimensions,defaults,surfaces,flowerGeometry,reshapeFlower,cutSheets} from "../dist/model.mjs";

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

test("el girasol usa los dos lados de cada corte en conos y puntas", () => {
  // Conos: 20 caras × 2 triángulos ÷ 2 por tira. Puntas: 40 caras × 2 triángulos ÷ 2 por tira.
  assert.equal(moldSheets(flower()), 20 * 5 + 40 * 3);
  assert.deepEqual(sheets(flower()), {"Negro": 80, "Verde Manzana": 60, "Violeta Claro": 40, "Blanco": 40});
  // Un proyecto guardado con la opción anterior cuenta igual.
  assert.equal(moldSheets(flower({reuseTips: false})), 220);
});

test("en el girasol no sobra papel: el área pintada es la de sus pliegos, color por color", () => {
  for (const tip of [["1018", "1311", "1018"], ["1018", "1311", "1514"]]) {
    const p = flower({mouth: 0});
    p.pixels = [...p.pixels.slice(0, 5), ...tip];
    for (const item of tally(p)) assert.ok(Math.abs(item.cm2 / 3500 - item.pliegos) < 1e-9, item.name);
  }
});

test("el ancho del girasol es la mayor distancia entre dos puntas", () => {
  for (const faces of [9, 10]) {
    const p = flower({faces}), {reach, width} = flowerGeometry(p);
    const tips = Array.from({length: faces}, (_, i) => [reach * Math.cos(2 * Math.PI * i / faces), reach * Math.sin(2 * Math.PI * i / faces)]);
    const longest = Math.max(...tips.map(([x, y]) => Math.hypot(x - tips[0][0], y - tips[0][1])));
    assert.ok(Math.abs(longest - width) < 1e-9);
  }
});

test("los recortes usan el sobrante de otro pliego del mismo color", () => {
  const count = pieces => cutSheets(new Map(pieces));
  assert.equal(count([[.5, 8]]), 4);
  assert.equal(count([[.5, 7]]), 4);
  assert.equal(count([[.75, 4], [.25, 4]]), 4);
  assert.equal(count([[.25, 8]]), 2);
  // Dos recortes de ¾ no caben en un pliego, aunque por área parezca que sobra papel.
  assert.equal(count([[.75, 8]]), 8);
  assert.equal(count([[1, 3], [.75, 4], [.5, 4], [.25, 6]]), 3 + 4 + 2 + 1);
  assert.equal(count([[4, 2]]), 8);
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
  assert.equal(moldSheets(p), 220);
  const mouth = surfaces(p).find(poly => poly.mouth);
  const lowest = Math.min(...surfaces(p).flatMap(poly => poly.points.map(point => point[2])));
  assert.ok(mouth.points.every(point => Math.abs(point[2] - lowest) < 1e-9));
  assert.ok(!surfaces(flower({mouth: 0})).some(poly => poly.mouth));
});

test("el girasol se puede configurar sin romperse", () => {
  const p = flower();
  const {values} = reshapeFlower(p, {cone: 7});
  assert.deepEqual([values.pixels.length, values.pixels.slice(7)], [10, p.pixels.slice(5)]);
  assert.equal(moldSheets({...p, ...reshapeFlower(p, {faces: 8}).values}), 8 * 2 * 5 + 8 * 4 * 3);
  for (const bad of [{faces: 4}, {cone: 5.5}, {tip: NaN}, {mouth: -1}, {mouth: 900}, {faces: 16, cone: 3}]) {
    assert.ok(reshapeFlower(p, bad).error, JSON.stringify(bad));
  }
});
