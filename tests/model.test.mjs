import test from "node:test";
import assert from "node:assert/strict";
import {types,preset,moldSheets,cells,area,tally,palette,chromatic,foldedDimensions,defaults,surfaces,flowerGeometry,reshapeFlower,cutSheets,reshape,recolor,topGeometry,reshapeMold,moldCurve,moldTable,moldVolume,moldSvg,isMold,straightMouth,suggestedMouth} from "../dist/model.mjs";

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
  assert.throws(() => preset("bagda", 4));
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

const size3d = points => points.reduce((sum, a, i) => {
  if (i < 2) return sum;
  const [o, b] = [points[0], points[i - 1]], u = b.map((v, k) => v - o[k]), w = a.map((v, k) => v - o[k]);
  return sum + Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
}, 0);

test("caja, tricornio y trompo gastan las hojas de su escala", () => {
  for (const [type, size, sheets] of [["caja", 4, 64], ["caja", 6, 144], ["caja", 8, 256], ["caja", 28, 3136],
    ["tricornio", 1, 3], ["tricornio", 3, 27], ["tricornio", 31, 2883], ["trompo", 2, 32], ["trompo", 5, 200]]) {
    assert.equal(moldSheets(preset(type, size)), sheets, `${type} ${size}`);
  }
  // Semicaja: 4 caras de 8 de ancho con 1 fila recta, 4 × (8·1 + 8·8/2).
  assert.equal(moldSheets(preset("semicaja", 8)), 160);
});

test("cada corte reparte toda la cara sin huecos ni piezas repetidas", () => {
  for (const [type, kind] of Object.entries(types)) for (const cut of kind.cuts || []) {
    const size = kind.sizes.find(n => n >= 6), p = {...preset(type, size), cut}, layout = cells(p);
    const cm2 = layout.reduce((sum, cell) => sum + area(cell.poly), 0) * p.faceW * p.faceH * p.faces;
    assert.ok(Math.abs(cm2 / 3500 - moldSheets(p)) < 1e-6, `${type} ${cut}`);
    assert.equal(new Set(layout.map(cell => cell.index)).size, layout.length, `${type} ${cut}`);
  }
});

test("todos los globos conservan en 3D las medidas del papel", () => {
  for (const [type, kind] of Object.entries(types)) for (const cut of kind.cuts || []) {
    const p = {...preset(type, kind.sizes.find(n => n >= 4)), cut, mouth: 0};
    const total = surfaces(p).reduce((sum, poly) => sum + size3d(poly.points), 0);
    assert.ok(Math.abs(total / 3500 - moldSheets(p)) < 1e-6, `${type} ${cut}: ${total / 3500}`);
  }
});

test("el globo cierra: cada orilla del 3D la comparten dos caras", () => {
  for (const type of ["cojin", "puntilla", "caja", "semicaja", "tricornio", "trompo"]) {
    const seams = new Map(), p = {...preset(type, types[type].sizes[1]), mouth: 0};
    for (const {points} of surfaces(p)) points.forEach((a, i) => {
      const key = [a, points[(i + 1) % points.length]].map(q => q.map(v => (Math.round(v * 100) / 100 + 0).toFixed(1)).join()).sort().join("|");
      seams.set(key, (seams.get(key) || 0) + 1);
    });
    assert.ok([...seams.values()].every(n => n === 2), type);
  }
});

test("los globos son convexos, así que basta ocultar las caras de atrás", () => {
  const shapes = ["cojin", "puntilla", "caja", "semicaja", "tricornio", "trompo"].map(type => preset(type, types[type].sizes[1]));
  for (const cols of [2, 5, 9]) for (const center of [1, 6, 30]) shapes.push({...preset("trompo", 2), ...reshape(preset("trompo", 2), {cols, center}).values});
  shapes.push(...shapes.flatMap(p => (types[p.type].cuts || []).slice(1).map(cut => ({...p, cut, pixels: []}))));
  for (const p of shapes) {
    const polys = surfaces({...p, mouth: 0}), points = polys.flatMap(poly => poly.points);
    for (const {out, points: [a]} of polys) {
      const long = Math.hypot(...out);
      assert.ok(points.every(q => q.reduce((sum, v, i) => sum + (v - a[i]) * out[i], 0) / long < 1e-6), `${p.type} ${p.cols} ${p.center}`);
    }
  }
});

test("dividir en triángulos da 4 piezas por pliego y no gasta más papel", () => {
  const p = {...preset("caja", 4), cut: "triangulos"};
  // Por cara: 12 pliegos enteros × 4 y 8 medios × 2.
  assert.equal(cells(p).length, 12 * 4 + 8 * 2);
  p.pixels = cells(p).map(() => "1018");
  assert.equal(tally(p)[0].pliegos, 64);
});

test("al cambiar el corte o el tamaño se conserva el dibujo", () => {
  const p = preset("caja", 8);
  // Mitad de arriba negra y mitad de abajo blanca.
  for (const cell of cells(p)) p.pixels[cell.index] = Math.max(...cell.poly.map(point => point[1])) < .5001 ? "1018" : "1110";
  for (const next of [{...p, cut: "triangulos"}, {...p, ...reshape(p, {cols: 12}).values}, {...p, ...reshape(p, {center: 2}).values}]) {
    const pixels = next.pixels === p.pixels ? recolor(p, next) : next.pixels;
    for (const cell of cells(next)) {
      const ys = cell.poly.map(point => point[1]);
      if (Math.max(...ys) <= .5) assert.equal(pixels[cell.index], "1018");
      if (Math.min(...ys) >= .5) assert.equal(pixels[cell.index], "1110");
    }
  }
  for (const bad of [{cols: 5}, {cols: 30}, {center: 0}, {center: 1.5}]) assert.ok(reshape(p, bad).error);
});

test("el trompo cierra en todo el rango de medidas", () => {
  for (const cols of types.trompo.sizes) for (const center of [1, 5, 20, 40]) {
    const {values, error} = reshape(preset("trompo", 2), {cols, center});
    assert.ok(error || topGeometry({...values, sheetW: 50, sheetH: 70}), `${cols} ${center}`);
  }
});

const molds = Object.entries(types).filter(([, kind]) => kind.mold);

test("los gajos de molde suman el contorno del globo y la boca", () => {
  for (const [type, kind] of molds) for (const size of kind.sizes) {
    const p = preset(type, size), table = moldTable(p, 5);
    assert.ok(isMold(p));
    assert.ok(Math.abs(p.faceW * p.faces - Math.PI * p.wide) < p.wide * .01, `${type} ${size}`);
    assert.ok(Math.abs(table.at(-1).width * p.faces - Math.PI * p.mouth) < 1e-6);
    assert.ok(p.faceW <= p.sheetW, "el gajo cabe en un pliego");
    assert.equal(table[0].width < 1e-9, true);
    assert.ok(foldedDimensions(p));
  }
});

test("el gajo redondo coincide con la fórmula de la esfera", () => {
  const p = {...preset("redondo", 2), mouth: 0}, long = moldCurve(p).at(-1)[0];
  assert.ok(Math.abs(long - Math.PI * 100) < .5, String(long));
  for (const {long: s, width} of moldTable(p, 20)) assert.ok(Math.abs(width - 2 * Math.PI * 100 * Math.sin(s / 100) / p.faces) < .3);
  assert.ok(Math.abs(moldVolume(p) / 1000 - 4 / 3 * Math.PI) < .02);
});

test("las piezas del gajo cubren todo el molde y el 3D conserva el papel", () => {
  for (const [type] of molds) for (const strips of [1, 3]) for (const faces of [6, 16]) {
    const p = {...preset(type, 2)};
    Object.assign(p, reshapeMold(p, {strips, faces}).values);
    const layout = cells(p), paper = layout.reduce((sum, cell) => sum + area(cell.poly), 0) * p.faceW * p.faceH;
    const table = moldTable(p, .5), sum = table.slice(1).reduce((s, row, i) => s + (row.width + table[i].width) / 2 * (row.long - table[i].long), 0);
    assert.ok(Math.abs(paper / sum - 1) < .002, `${type} ${paper} ${sum}`);
    const solid = surfaces(p).filter(poly => !poly.mouth).reduce((s, poly) => s + size3d(poly.points), 0);
    assert.ok(Math.abs(solid / (paper * faces) - 1) < 1e-6, type);
  }
});

test("las medidas del molde se validan y el dibujo se conserva", () => {
  const p = preset("pera", 3);
  p.pixels = cells(p).map(() => "1018");
  for (const bad of [{faces: 5}, {faces: 8.5}, {high: 10}, {wide: NaN}, {mouth: 200}, {strips: 0}]) assert.ok(reshapeMold(p, bad).error, JSON.stringify(bad));
  const {values} = reshapeMold(p, {strips: 4, high: 400});
  assert.equal(values.pixels.length, cells({...p, ...values}).length);
  assert.ok(values.pixels.every(code => code === "1018"));
  assert.ok(moldSvg(p).startsWith("<svg"));
  assert.ok(!/NaN/.test(moldSvg(p)));
});

test("la boca sugerida sale de las tablas y solo donde hay dato", () => {
  const side = (type, size) => suggestedMouth(preset(type, size))?.side;
  assert.deepEqual([4, 6, 10, 32].map(n => side("cojin", n)), [28, 42, 70, 220]);
  assert.deepEqual([2, 3, 10, 13].map(n => side("puntilla", n)), [42, 65, 200, 270]);
  assert.deepEqual([4, 6, 8, 10].map(n => side("caja", n)), [42, 63, 84, 105]);
  // Caja fuera de la tabla: la décima parte del alto.
  assert.deepEqual(suggestedMouth(preset("caja", 12)), {side: 126, rule: true});
  for (const [type, size] of [["cojin", 34], ["puntilla", 14], ["semicaja", 8], ["tricornio", 4], ["trompo", 4]]) assert.equal(suggestedMouth(preset(type, size)), null);
  assert.equal(suggestedMouth({...preset("cojin", 6), faces: 5}), null);
  // La puntilla de ejemplo no trae tipo en proyectos viejos.
  assert.equal(suggestedMouth({...defaults}).side, 200);
});

test("el corte de la boca calza con el aro en todos los globos", () => {
  for (const type of ["cojin", "puntilla", "caja", "semicaja", "tricornio", "trompo"]) {
    const p = {...preset(type, types[type].sizes[2]), mouth: 40}, {ring, cut, max} = straightMouth(p);
    assert.ok(max >= 40, type);
    // Cada lado del hueco mide lo que el aro.
    ring.forEach((a, i) => assert.ok(Math.abs(Math.hypot(...a.map((v, k) => v - ring[(i + 1) % ring.length][k])) - 40) < 1e-6, type));
    // El 3D pierde justo el triángulo que se corta, y el papel llega hasta el aro.
    const paper = q => surfaces(q).filter(poly => !poly.mouth).reduce((sum, poly) => sum + size3d(poly.points), 0);
    const high = type === "trompo" ? Math.sqrt(cut ** 2 - 400) : cut;
    assert.ok(Math.abs(paper({...p, mouth: 0}) - paper(p) - p.faces * 40 * high / 2) < 1e-4, type);
    const points = surfaces(p).filter(poly => !poly.mouth).flatMap(poly => poly.points);
    for (const corner of ring) assert.ok(points.some(q => Math.hypot(...q.map((v, k) => v - corner[k])) < 1e-6), type);
  }
});
