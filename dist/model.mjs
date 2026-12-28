export const palette = [
  ["1018","Negro","#222025","#050505"],["1110","Blanco","#faf5e6","#fff"],
  ["1218","Amarillo Mango","#ffce36","#ffca00"],["1216","Amarillo Bandera","#f4e72c","#fff000"],
  ["1524","Naranja","#f89044","#ff8020"],["1514","Rojo","#ef333d","#f31921"],
  ["1918","Azul Oscuro","#2823bd","#081ae0"],["1914","Azul Turquesa","#12add3","#00aad6"],
  ["1915","Azul Cielo","#9bd9ed","#9bd8e6"],["1917","Azul Medio","#555fbe"],
  ["1916","Azul Claro","#82a4e0"],["1317","Verde Oscuro","#365a25"],["1313","Verde Claro","#5e9c35"],
  ["1312","Verde Menta","#a9cf77"],["1311","Verde Manzana","#96ca29"],["1424","Curuba","#edae99"],
  ["1618","Café","#504238"],["1598","Violeta Oscuro","#441483"],["1596","Violeta Claro","#783cb4"],
  ["1594","Lila","#a575d1"],["1714","Rosado","#ed9dbe"],["1418","Fucsia Oscuro","#d930a7"],
  ["1416","Fucsia Medio","#db54c3"],["1414","Fucsia Claro","#df80d7"],["1718","Salmón","#f39380"],
  ["1616","Beige","#d8c5a1"],["1212","Dorado","#bd943e"],["1014","Plateado","#babdc4"]
].map(([code,name,hex,source])=>({code,name,hex,source}));
export const colors = Object.fromEntries(palette.map(color=>[color.code,color]));
// Orden para mostrar la paleta: neutros, arcoíris de rojo a rosado y tonos tierra.
export const chromatic = [
  "1018","1014","1110",
  "1514","1718","1424","1524","1218","1216",
  "1311","1312","1313","1317",
  "1914","1915","1916","1917","1918",
  "1598","1596","1594","1414","1416","1418","1714",
  "1616","1212","1618"
].map(code=>colors[code]);
export const defaults = {sheetW:50,sheetH:70,faceW:1000,faceH:2100,cols:20,rows:30,faces:4,belly:100/3};
const EPS=1e-9;
function clip(poly,axis,bound,sign) {
  const result=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const inside=(a[axis]-bound)*sign>=-EPS;
    if(inside) result.push(a);
    if(((b[axis]-bound)*sign>=-EPS)!==inside){
      const t=(bound-a[axis])/(b[axis]-a[axis]);
      result.push(a.map((v,j)=>j===axis?bound:v+t*(b[j]-v)));
    }
  }
  return result.filter((point,index)=>point.some((v,j)=>Math.abs(v-result[(index+result.length-1)%result.length][j])>EPS));
}
export function area(poly){
  return Math.abs(poly.reduce((sum,[x,y],i)=>{
    const [u,v]=poly[(i+1)%poly.length];
    return sum+x*v-u*y;
  },0))/2;
}
export function cells(project){
  const outline=[[.5,0],[1,project.belly/100],[.5,1],[0,project.belly/100]];
  const result=[];
  for(let row=0;row<project.rows;row++){
    for(let col=0;col<project.cols;col++){
      let poly=clip(outline,0,col/project.cols,1);
      poly=clip(poly,0,(col+1)/project.cols,-1);
      poly=clip(poly,1,row/project.rows,1);
      poly=clip(poly,1,(row+1)/project.rows,-1);
      if(area(poly)>EPS) result.push({row,col,poly,index:row*project.cols+col});
    }
  }
  return result;
}
export function tally(project,layout=cells(project)){
  const result=new Map();
  for(const cell of layout){
    const code=project.pixels[cell.index];
    if(!colors[code]) continue;
    const item=result.get(code)||{...colors[code],pieces:0,total:0,cm2:0,pliegos:0};
    item.pieces++;
    item.total+=project.faces;
    item.cm2+=area(cell.poly)*project.faceW*project.faceH*project.faces;
    result.set(code,item);
  }
  for(const item of result.values()) item.pliegos=Math.ceil(item.cm2/(project.sheetW*project.sheetH)-EPS);
  return [...result.values()].sort((a,b)=>b.total-a.total);
}
export function foldedDimensions(project){
  const belt=project.belly/100;
  const apothem=project.faceW/(2*Math.tan(Math.PI/project.faces));
  const top=project.faceH*belt,bottom=project.faceH*(1-belt);
  if(Math.min(top,bottom)<=apothem)return null;
  return {upper:Math.sqrt(top**2-apothem**2),lower:Math.sqrt(bottom**2-apothem**2)};
}
export function surfaces(project,layout=cells(project)){
  const result=[];
  const belt=project.belly/100;
  const folded=foldedDimensions(project);
  if(!folded)return result;
  const radius=project.faceW/(2*Math.sin(Math.PI/project.faces));
  for(let face=0;face<project.faces;face++){
    const a=2*Math.PI*face/project.faces,b=2*Math.PI*(face+1)/project.faces;
    for(const cell of layout){
      for(const poly of [clip(cell.poly,1,belt,-1),clip(cell.poly,1,belt,1)]){
        if(area(poly)<=EPS) continue;
        const points=poly.map(([x,y])=>{
          const t=y<=belt?y/belt:(1-y)/(1-belt);
          const across=Math.max(0,Math.min(t,x-.5+t/2));
          return [radius*((t-across)*Math.cos(a)+across*Math.cos(b)),
            radius*((t-across)*Math.sin(a)+across*Math.sin(b)),folded.lower+(y<=belt?(1-t)*folded.upper:-(1-t)*folded.lower)];
        });
        result.push({points,face,code:project.pixels[cell.index]});
      }
    }
  }
  return result;
}
export function rgb(hex){
  if(hex.length===4) hex="#"+[...hex.slice(1)].map(c=>c+c).join("");
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
}
const range=(from,to,step=1)=>Array.from({length:Math.floor((to-from)/step)+1},(_,i)=>from+i*step);
// Escala de tamaños de los globeros: el tamaño se nombra por el lado de la cuadrícula
// y el total de hojas sale de que cada cara ocupa la mitad de su rectángulo.
export const types={
  puntilla:{name:"Puntilla",faces:4,belly:100/3,sizes:range(2,30),grid:k=>({cols:2*k,rows:3*k}),
    ring:"cuadrado o redondo",buchas:"2 rollos de unos 10 cm de largo y 3,5 cm de diámetro",ballast:"opcional"},
  cojin:{name:"Cojín",faces:4,belly:50,sizes:range(4,80,2),grid:n=>({cols:n,rows:n}),
    ring:"cuadrado",buchas:"2 rollos de unos 8 cm de largo y 3 cm de diámetro",ballast:"necesario"}
};
export const typeOf=project=>types[project.type]||types.puntilla;
export function moldSheets(project){
  return project.cols*project.rows*project.faces/2;
}
export function preset(type,size,sheetW=defaults.sheetW,sheetH=defaults.sheetH){
  const kind=types[type];
  if(!kind||!kind.sizes.includes(size))throw new Error("Tipo o tamaño no disponible.");
  const {cols,rows}=kind.grid(size);
  return {type,size,faces:kind.faces,belly:kind.belly,sheetW,sheetH,cols,rows,faceW:cols*sheetW,faceH:rows*sheetH};
}
