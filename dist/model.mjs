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
  if(isFlower(project))return flowerCells(project);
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
// Pliegos que hay que cortar para sacar todos los recortes de un color. Cada recorte aprovecha
// el sobrante de otro pliego del mismo color si cabe: dos de ½ salen de un pliego y el ¼ que
// sobra de uno de ¾ sirve para un recorte de ¼. "pieces" lleva fracción de pliego → cantidad.
export function cutSheets(pieces){
  const groups=[...pieces].sort((a,b)=>b[0]-a[0]);
  if(groups.some(([size])=>size>1+1e-6))return Math.ceil(groups.reduce((sum,[size,count])=>sum+size*count,0)-1e-6);
  let sheets=0,spare=[];
  for(const [size,total] of groups){
    let left=total;
    const next=[];
    const fill=(free,bins)=>{
      const each=Math.floor(free/size+1e-6),used=Math.min(left,each*bins);
      if(!each||!used){next.push([free,bins]);return;}
      left-=used;
      const full=Math.floor(used/each),rest=used%each;
      if(full)next.push([free-each*size,full]);
      if(rest)next.push([free-rest*size,1]);
      if(bins>full+(rest?1:0))next.push([free,bins-full-(rest?1:0)]);
    };
    for(const [free,bins] of spare.sort((a,b)=>a[0]-b[0]))fill(free,bins);
    if(left){
      const bins=Math.ceil(left/Math.floor(1/size+1e-6));
      sheets+=bins;
      fill(1,bins);
    }
    spare=next.filter(([free])=>free>1e-6);
  }
  return sheets;
}
export function tally(project,layout=cells(project)){
  if(isFlower(project))return flowerTally(project);
  const result=new Map();
  for(const cell of layout){
    const code=project.pixels[cell.index];
    if(!colors[code]) continue;
    const item=result.get(code)||{...colors[code],pieces:0,total:0,cm2:0,pliegos:0,cuts:new Map()};
    item.pieces++;
    item.total+=project.faces;
    const cm2=area(cell.poly)*project.faceW*project.faceH,size=Math.round(cm2/(project.sheetW*project.sheetH)*1e6)/1e6;
    item.cm2+=cm2*project.faces;
    item.cuts.set(size,(item.cuts.get(size)||0)+project.faces);
    result.set(code,item);
  }
  for(const item of result.values()) {item.pliegos=cutSheets(item.cuts);delete item.cuts;}
  return [...result.values()].sort((a,b)=>b.total-a.total);
}
export function foldedDimensions(project){
  if(isFlower(project)){const shape=flowerGeometry(project);return shape&&{upper:shape.height/2,lower:shape.height/2};}
  const belt=project.belly/100;
  const apothem=project.faceW/(2*Math.tan(Math.PI/project.faces));
  const top=project.faceH*belt,bottom=project.faceH*(1-belt);
  if(Math.min(top,bottom)<=apothem)return null;
  return {upper:Math.sqrt(top**2-apothem**2),lower:Math.sqrt(bottom**2-apothem**2)};
}
// Medida desde el centro hasta lo más lejano, para que el 3D quepa en la pantalla.
export function reach(project){
  if(isFlower(project)){const shape=flowerGeometry(project);return {radius:shape.reach,extent:shape.height/2};}
  const radius=project.faceW/(2*Math.sin(Math.PI/project.faces)),folded=foldedDimensions(project);
  return {radius,extent:Math.hypot(radius,(folded.upper+folded.lower)/2)};
}
export function surfaces(project,layout=cells(project)){
  if(isFlower(project))return flowerSurfaces(project);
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
  girasol:{name:"Girasol",faces:10,sizes:[1],
    ring:"redondo, con el diámetro que pongas en Medidas",buchas:"por definir según la boca",ballast:"por definir al probarlo"}
};
export const typeOf=project=>types[project.type]||types.puntilla;
export function moldSheets(project){
  if(isFlower(project)){const strips=flowerStrips(project);return strips.cone*project.cone+strips.tip*project.tip;}
  return project.cols*project.rows*project.faces/2;
}
export function preset(type,size,sheetW=defaults.sheetW,sheetH=defaults.sheetH){
  const kind=types[type];
  if(!kind||!kind.sizes.includes(size))throw new Error("Tipo o tamaño no disponible.");
  if(type==="girasol"){
    const flower={type,size,...flowerDefaults,sheetW:50,sheetH:70,cols:1,rows:8,belly:50,pixels:["1596","1110","1311","1110","1596","1018","1311","1018"]};
    const board=flowerBoard(flower);
    return {...flower,faceW:board.w,faceH:board.h};
  }
  const {cols,rows}=kind.grid(size);
  return {type,size,faces:kind.faces,belly:kind.belly,sheetW,sheetH,cols,rows,faceW:cols*sheetW,faceH:rows*sheetH};
}

// Globo girasol: cono arriba, una punta de 4 caras frente a cada cara y cono abajo, con la boca.
// Los pliegos van parados. Una tira cortada en diagonal da dos triángulos del ancho de un pliego;
// dos triángulos unidos por el corte recto forman una cara con un trazo central.
// project.pixels guarda un color por pliego: primero la tira del cono y luego la de la punta,
// siempre desde el extremo agudo hacia el centro del globo.
export const flowerLimits={faces:[5,16],cone:[3,10],tip:[1,6]};
export const flowerDefaults={faces:10,cone:5,tip:3,mouth:60};
export const isFlower=project=>project.type==="girasol";
export function flowerGeometry(project){
  const {faces,cone,tip,mouth,sheetW,sheetH}=project;
  const side=2*sheetW,coneSide=cone*sheetH,tipSide=tip*sheetH;
  const apothem=side/(2*Math.tan(Math.PI/faces)),radius=side/(2*Math.sin(Math.PI/faces));
  if(coneSide<=apothem||tipSide<=side/2)return null;
  // El aro es redondo y su contorno se reparte por igual entre las caras.
  const mouthSide=Math.PI*mouth/faces,cut=mouthSide/side;
  const coneHeight=Math.sqrt(coneSide**2-apothem**2);
  const tipLength=Math.sqrt(tipSide**2-(side/2)**2);
  return {side,coneSide,tipSide,apothem,radius,coneHeight,tipLength,reach:apothem+tipLength,
    // Con caras impares ninguna punta queda justo al frente de otra.
    width:2*(apothem+tipLength)*(faces%2?Math.cos(Math.PI/(2*faces)):1),height:2*coneHeight+side,
    cut,mouthSide,cutLength:cut*coneSide,maxMouth:Math.floor(.7*side*faces/Math.PI)};
}
export function flowerBoard({cone,tip,sheetW,sheetH}){
  const side=2*sheetW,h=2*cone*sheetH+side,gap=side/2;
  const zoom=Math.min(2,.8*h/(tip*sheetH));
  return {w:3.5*side,h,zoom,x:side+gap+side,top:(h-zoom*tip*sheetH)/2};
}
// Cambia caras, pliegos por tira o boca y acomoda los colores a la nueva cantidad de pliegos.
export function reshapeFlower(project,changes){
  const next={...project,...changes};
  for(const [key,[min,max]] of Object.entries(flowerLimits)){
    if(!Number.isInteger(next[key])||next[key]<min||next[key]>max)return {error:`Usa un número entero entre ${min} y ${max}.`};
  }
  const shape=flowerGeometry(next);
  if(!shape)return {error:"Con esas medidas no cierra: agrega pliegos al cono o quita caras."};
  if(!(next.mouth>=0&&next.mouth<=shape.maxMouth))return {error:`La boca puede medir entre 0 y ${shape.maxMouth} cm.`};
  const fit=(list,size)=>Array.from({length:size},(_,i)=>list[Math.floor((i+.5)*list.length/size)]);
  const pixels=[...fit(project.pixels.slice(0,project.cone),next.cone),...fit(project.pixels.slice(project.cone),next.tip)];
  const board=flowerBoard(next);
  return {values:{...changes,pixels,faceW:board.w,faceH:board.h}};
}
export function flowerStrips(project){
  // Cada tira cortada en diagonal da dos triángulos y se usan los dos. Cada cara lleva dos:
  // 2 conos por cada cara del globo y 4 caras por cada punta.
  return {cone:2*project.faces,tip:4*project.faces};
}
// Parte un triángulo en franjas, una por pliego. "slots" va de la punta a la base
// y "cut" es la fracción que se quita desde la punta.
function bands(tip,left,right,slots,cut=0){
  const mix=(end,t)=>tip.map((v,i)=>v+(end[i]-v)*t);
  const result=[];
  slots.forEach((index,i)=>{
    const a=Math.max(cut,i/slots.length),b=(i+1)/slots.length;
    if(b-a>EPS)result.push({index,points:[...(a>0?[mix(left,a),mix(right,a)]:[tip]),mix(right,b),mix(left,b)]});
  });
  return result;
}
function slotOrder({cone,tip}){
  const coneSlots=Array.from({length:cone},(_,i)=>i),tipSlots=Array.from({length:tip},(_,i)=>cone+i);
  // El sobrante sale con la tira al revés: con él se arman las caras de los lados de cada punta.
  return {coneSlots,lower:[...coneSlots].reverse(),tipSlots,sideSlots:[...tipSlots].reverse()};
}
export function flowerCells(project){
  const {side,coneSide:top,tipSide,cut}=flowerGeometry(project),board=flowerBoard(project);
  const {coneSlots,lower,tipSlots,sideSlots}=slotOrder(project);
  const c=side/2,bottom=top+side,mid=[c,top+c],end=board.top+board.zoom*tipSide,half=board.zoom*c;
  return [
    ...bands([c,0],[0,top],[side,top],coneSlots),
    ...bands([c,board.h],[side,bottom],[0,bottom],lower,cut),
    ...bands(mid,[0,top],[side,top],tipSlots),
    ...bands(mid,[side,bottom],[0,bottom],tipSlots),
    ...bands(mid,[0,bottom],[0,top],sideSlots),
    ...bands(mid,[side,top],[side,bottom],sideSlots),
    // La cara de la punta, ampliada para poder tocarla.
    ...bands([board.x,board.top],[board.x-half,end],[board.x+half,end],tipSlots)
  ].map(({index,points})=>({index,poly:points.map(([x,y])=>[x/board.w,y/board.h])}));
}
// Líneas de guía del tablero: trazos centrales, corte de la boca y punta que se quita.
export function flowerGuides(project){
  const {side,coneSide:top,tipSide,cut,cutLength}=flowerGeometry(project),board=flowerBoard(project);
  const c=side/2,y=board.h-cutLength,half=c*cut;
  const unit=line=>line.map(([x,v])=>[x/board.w,v/board.h]);
  return {
    seams:[[[c,0],[c,top]],[[c,top+side],[c,y]],[[board.x,board.top],[board.x,board.top+board.zoom*tipSide]]].map(unit),
    removed:cut?unit([[c-half,y],[c+half,y],[c,board.h]]):null,
    cut:cut?unit([[-side*.12,y],[side*1.12,y]]):null,
    label:unit([[board.x,board.top+board.zoom*tipSide]])[0],zoom:board.zoom
  };
}
export function flowerTally(project){
  const strips=flowerStrips(project),{side,cut}=flowerGeometry(project),result=new Map();
  project.pixels.forEach((code,index)=>{
    if(!colors[code])return;
    const item=result.get(code)||{...colors[code],pieces:0,total:0,cm2:0,pliegos:0};
    const cone=index<project.cone,slots=cone?project.cone:project.tip,near=cone?index:index-project.cone;
    // Fracción de la cara que ocupa la franja n contada desde la punta, sin lo que quita la boca.
    const share=(n,from=0)=>Math.max(0,((n+1)/slots)**2-Math.max(n/slots,from)**2);
    const faceArea=slots*project.sheetH*side/2,flip=slots-1-near;
    item.pieces+=cone?2+(share(flip,cut)>EPS?2:0):8;
    item.cm2+=project.faces*faceArea*(cone?share(near)+share(flip,cut):2*share(near)+2*share(flip));
    item.pliegos+=cone?strips.cone:strips.tip;
    item.total=item.pieces*project.faces;
    result.set(code,item);
  });
  return [...result.values()].sort((a,b)=>b.pliegos-a.pliegos);
}
export function flowerSurfaces(project){
  const {side,radius,height,reach,cut}=flowerGeometry(project),{coneSlots,lower,tipSlots,sideSlots}=slotOrder(project);
  const result=[],mid=height/2,half=side/2,center=[0,0,mid],count=project.faces;
  const add=(tip,left,right,slots,from=0)=>{
    const a=left.map((v,i)=>v-tip[i]),b=right.map((v,i)=>v-tip[i]);
    let normal=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    if(normal.reduce((sum,v,i)=>sum+v*(tip[i]-center[i]),0)<0)normal=normal.map(v=>-v);
    for(const band of bands(tip,left,right,slots,from))result.push({points:band.points,normal,code:project.pixels[band.index]});
  };
  const angle=face=>2*Math.PI*face/count;
  const at=(a,z)=>[radius*Math.cos(a),radius*Math.sin(a),mid+z];
  for(let face=0;face<count;face++){
    const a=angle(face),b=angle(face+1),m=(a+b)/2;
    const ta=at(a,half),tb=at(b,half),ba=at(a,-half),bb=at(b,-half),tip=[reach*Math.cos(m),reach*Math.sin(m),mid];
    add([0,0,height],ta,tb,coneSlots);
    add([0,0,0],ba,bb,lower,cut);
    add(tip,ta,tb,tipSlots);
    add(tip,ba,bb,tipSlots);
    add(tip,ta,ba,sideSlots);
    add(tip,tb,bb,sideSlots);
  }
  // La boca: solo se ve desde abajo y no se exporta como papel.
  if(cut)result.push({mouth:true,normal:[0,0,-1],points:Array.from({length:count},(_,face)=>at(angle(face),-half).map(v=>v*cut))});
  return result;
}
