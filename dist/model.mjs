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
  if(isStar(project))return starCells(project);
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
  if(isStar(project))return starTally(project);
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
  if(isStar(project))return {upper:starSize.height/2,lower:starSize.height/2};
  const belt=project.belly/100;
  const apothem=project.faceW/(2*Math.tan(Math.PI/project.faces));
  const top=project.faceH*belt,bottom=project.faceH*(1-belt);
  if(Math.min(top,bottom)<=apothem)return null;
  return {upper:Math.sqrt(top**2-apothem**2),lower:Math.sqrt(bottom**2-apothem**2)};
}
// Medida desde el centro hasta lo más lejano, para que el 3D quepa en la pantalla.
export function reach(project){
  if(isStar(project))return {radius:starSize.reach,extent:starSize.height/2};
  const radius=project.faceW/(2*Math.sin(Math.PI/project.faces)),folded=foldedDimensions(project);
  return {radius,extent:Math.hypot(radius,(folded.upper+folded.lower)/2)};
}
export function surfaces(project,layout=cells(project)){
  if(isStar(project))return starSurfaces(project);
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
    ring:"cuadrado",buchas:"2 rollos de unos 8 cm de largo y 3 cm de diámetro",ballast:"necesario"},
  estrella:{name:"Estrella",faces:10,sizes:[1],
    ring:"por definir según la boca",buchas:"por definir según la boca",ballast:"por definir al probarlo"}
};
export const typeOf=project=>types[project.type]||types.puntilla;
export function moldSheets(project){
  if(isStar(project)){const strips=starStrips(project);return strips.cone*CONE+strips.tip*TIP;}
  return project.cols*project.rows*project.faces/2;
}
export function preset(type,size,sheetW=defaults.sheetW,sheetH=defaults.sheetH){
  const kind=types[type];
  if(!kind||!kind.sizes.includes(size))throw new Error("Tipo o tamaño no disponible.");
  if(type==="estrella")return {type,size,faces:kind.faces,sheetW:50,sheetH:70,cols:1,rows:CONE+TIP,belly:50,
    faceW:BOARD.w,faceH:BOARD.h,reuseTips:false,pixels:["1596","1110","1311","1110","1596","1018","1311","1018"]};
  const {cols,rows}=kind.grid(size);
  return {type,size,faces:kind.faces,belly:kind.belly,sheetW,sheetH,cols,rows,faceW:cols*sheetW,faceH:rows*sheetH};
}

// Globo estrella: 10 caras, con cono arriba, una punta de 4 caras en el centro y cono abajo.
// Los pliegos van parados (50 × 70). Una tira cortada en diagonal da dos triángulos de 50 cm de base;
// dos triángulos unidos por el corte recto forman una cara de 100 cm con un trazo central.
// project.pixels guarda un color por pliego de la tira: 0 a 4 el cono y 5 a 7 la punta,
// siempre desde el extremo agudo hacia el centro del globo.
export const CONE=5,TIP=3;
const SIDE=100,LONG=70,FACES=10;
const BOARD={w:350,h:2*CONE*LONG+SIDE};
export const isStar=project=>project.type==="estrella";
const apothem=SIDE/(2*Math.tan(Math.PI/FACES));
const coneHeight=Math.sqrt((CONE*LONG)**2-apothem**2);
const tipLength=Math.sqrt((TIP*LONG)**2-(SIDE/2)**2);
const starSize={height:2*coneHeight+SIDE,reach:apothem+tipLength};
export const starMeasures={height:starSize.height,width:2*starSize.reach};
export function starStrips(project){
  // Cono: el sobrante de la tira de arriba es la cara de abajo, dos tiras por cada par de caras.
  // Punta: 4 caras por punta y 2 triángulos por cara. Con el sobrante bastan la mitad de las tiras.
  return {cone:2*FACES,tip:FACES*4*(project.reuseTips?1:2)};
}
// Parte un triángulo en franjas, una por pliego. "slots" va de la punta a la base.
function bands(tip,left,right,slots){
  const mix=(end,t)=>tip.map((v,i)=>v+(end[i]-v)*t);
  return slots.map((index,i)=>{
    const a=i/slots.length,b=(i+1)/slots.length;
    return {index,points:[...(i?[mix(left,a),mix(right,a)]:[tip]),mix(right,b),mix(left,b)]};
  });
}
const coneSlots=[0,1,2,3,4],tipSlots=[5,6,7];
// Al aprovechar el sobrante, las caras de los lados de cada punta llevan la tira al revés.
const sideSlots=project=>project.reuseTips?[...tipSlots].reverse():tipSlots;
export function starCells(project){
  const c=SIDE/2,top=CONE*LONG,bottom=top+SIDE,mid=[c,top+c],side=sideSlots(project);
  return [
    ...bands([c,0],[0,top],[SIDE,top],coneSlots),
    ...bands([c,BOARD.h],[SIDE,bottom],[0,bottom],[...coneSlots].reverse()),
    ...bands(mid,[0,top],[SIDE,top],tipSlots),
    ...bands(mid,[SIDE,bottom],[0,bottom],tipSlots),
    ...bands(mid,[0,bottom],[0,top],side),
    ...bands(mid,[SIDE,top],[SIDE,bottom],side),
    // La cara de la punta, al doble de tamaño para poder tocarla.
    ...bands([250,190],[150,610],[350,610],tipSlots)
  ].map(({index,points})=>({index,poly:points.map(([x,y])=>[x/BOARD.w,y/BOARD.h])}));
}
// Trazos centrales y contorno del tablero.
export const starSeams=[[[50,0],[50,350]],[[50,450],[50,800]],[[250,190],[250,610]]]
  .map(line=>line.map(([x,y])=>[x/BOARD.w,y/BOARD.h]));
export function starTally(project){
  const strips=starStrips(project),result=new Map();
  project.pixels.forEach((code,index)=>{
    if(!colors[code])return;
    const item=result.get(code)||{...colors[code],pieces:0,total:0,cm2:0,pliegos:0};
    const cone=index<CONE,slots=cone?CONE:TIP,near=cone?index:index-CONE;
    // Fracción de la cara que ocupa la franja número n contada desde la punta.
    const share=n=>(2*n+1)/slots**2;
    const faceArea=slots*LONG*SIDE/2;
    const flip=slots-1-near;
    item.pieces+=cone?4:8;
    item.cm2+=FACES*faceArea*(cone?share(near)+share(flip):2*share(near)+2*share(project.reuseTips?flip:near));
    item.pliegos+=cone?strips.cone:strips.tip;
    item.total=item.pieces*FACES;
    result.set(code,item);
  });
  return [...result.values()].sort((a,b)=>b.pliegos-a.pliegos);
}
export function starSurfaces(project){
  const result=[],radius=SIDE/(2*Math.sin(Math.PI/FACES)),mid=starSize.height/2,half=SIDE/2,side=sideSlots(project);
  const add=(tip,left,right,slots,center)=>{
    const a=left.map((v,i)=>v-tip[i]),b=right.map((v,i)=>v-tip[i]);
    let normal=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    if(normal.reduce((sum,v,i)=>sum+v*(tip[i]-center[i]),0)<0)normal=normal.map(v=>-v);
    for(const band of bands(tip,left,right,slots))result.push({points:band.points,normal,code:project.pixels[band.index]});
  };
  for(let face=0;face<FACES;face++){
    const [a,b]=[face,face+1].map(n=>2*Math.PI*n/FACES),m=(a+b)/2;
    const at=(angle,z)=>[radius*Math.cos(angle),radius*Math.sin(angle),mid+z];
    const [ta,tb,ba,bb]=[at(a,half),at(b,half),at(a,-half),at(b,-half)],center=[0,0,mid];
    add([0,0,2*mid],ta,tb,coneSlots,center);
    add([0,0,0],ba,bb,[...coneSlots].reverse(),center);
    const tip=[starSize.reach*Math.cos(m),starSize.reach*Math.sin(m),mid];
    add(tip,ta,tb,tipSlots,center);
    add(tip,ba,bb,tipSlots,center);
    add(tip,ta,ba,side,center);
    add(tip,tb,bb,side,center);
  }
  return result;
}
