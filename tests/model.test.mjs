import test from "node:test";
import assert from "node:assert/strict";
import {types,preset,moldSheets,cells,area,tally,palette,chromatic,foldedDimensions,defaults} from "../dist/model.mjs";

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
