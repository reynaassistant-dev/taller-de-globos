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
// Parte del polígono donde la función lineal f no es negativa.
function keep(poly,f){
  const result=[];
  poly.forEach((a,i)=>{
    const b=poly[(i+1)%poly.length],fa=f(a),fb=f(b);
    if(fa>=-EPS)result.push(a);
    if((fa>=-EPS)!==(fb>=-EPS))result.push(a.map((v,j)=>v+(b[j]-v)*fa/(fa-fb)));
  });
  return result.filter((point,i)=>point.some((v,j)=>Math.abs(v-result[(i+result.length-1)%result.length][j])>EPS));
}
// Corta por todas las líneas f = múltiplo de step.
const slice=(polys,f,step=1)=>polys.flatMap(poly=>{
  const values=poly.map(f),from=Math.floor(Math.min(...values)/step+EPS),to=Math.ceil(Math.max(...values)/step-EPS);
  if(to-from<2)return [poly];
  return Array.from({length:to-from},(_,i)=>keep(keep(poly,p=>f(p)-(from+i)*step),p=>(from+i+1)*step-f(p))).filter(part=>part.length>2&&area(part)>EPS);
});
export function area(poly){
  return Math.abs(poly.reduce((sum,[x,y],i)=>{
    const [u,v]=poly[(i+1)%poly.length];
    return sum+x*v-u*y;
  },0))/2;
}
// Formas de repartir el papel dentro de la cara. En todas, cada pieza lleva un color.
export const cuts={
  recto:{name:"Normal",note:"Un color por pliego."},
  triangulos:{name:"Dividir en triángulos",note:"Cada pliego se parte por sus dos diagonales y da 4 triángulos."},
  frances:{name:"Corte francés",note:"Los pliegos se corren media hoja, así uno queda centrado en la punta y en el medio de la cara."},
  invertido:{name:"Corte invertido",note:"Las uniones siguen el borde inclinado del globo y se cruzan casi en escuadra."},
  escamas:{name:"Escamas",note:"Franjas inclinadas de medio pliego que bajan desde el centro."},
  escamas2:{name:"Escamas dobles",note:"Como las escamas, con el doble de líneas."}
};
export const cutOf=project=>cuts[project.cut]?project.cut:"recto";
// Contorno de la cara, de 0 a 1 en ancho y alto.
export function outline(project){
  if(isMold(project)){const line=profile(project);return [...line.map(([y,w])=>[.5+w/2,y]),...line.filter(([,w])=>w>EPS).reverse().map(([y,w])=>[.5-w/2,y])];}
  const {cols,rows}=project,y=cols/rows;
  if(isBox(project))return [[.5,0],[1,y/2],[1,1-y/2],[.5,1],[0,1-y/2],[0,y/2]];
  if(project.type==="trompo")return [[0,0],[1,y],[1,1],[0,1-y]];
  return [[.5,0],[1,project.belly/100],[.5,1],[0,project.belly/100]];
}
export function cells(project){
  if(isFlower(project))return flowerCells(project);
  if(project.type==="tricornio")return tricornCells(project);
  if(isMold(project))return moldCells(project);
  const {cols,rows}=project,cut=cutOf(project),shape=outline(project).map(([x,y])=>[x*cols,y*rows]);
  const axis=cols/2,middle=Math.round(isBox(project)?rows/2:rows*project.belly/100);
  // En el corte francés las casillas quedan centradas en el eje y en el ancho máximo.
  const edges=(count,center)=>{
    const start=cut==="frances"?((center+.5)%1)-1:0;
    return Array.from({length:Math.ceil(count-start)},(_,i)=>start+i);
  };
  const across=([x])=>Math.abs(x-axis),away=([,y])=>Math.abs(y-middle);
  const result=[];
  for(const top of edges(rows,middle))for(const left of edges(cols,axis)){
    let poly=keep(keep(shape,p=>p[0]-left),p=>left+1-p[0]);
    poly=keep(keep(poly,p=>p[1]-top),p=>top+1-p[1]);
    if(poly.length<3||area(poly)<=EPS)continue;
    let parts=[poly];
    if(cut==="triangulos")parts=slice(slice(parts,([x,y])=>x-y),([x,y])=>x+y);
    if(["invertido","escamas","escamas2"].includes(cut)){
      // Las líneas van en espejo a los lados del eje y del ancho máximo.
      parts=parts.flatMap(part=>[p=>p[0]-axis,p=>axis-p[0]].flatMap(side=>[p=>p[1]-middle,p=>middle-p[1]].map(half=>keep(keep(part,side),half)))).filter(part=>part.length>2&&area(part)>EPS);
      parts=slice(parts,p=>across(p)+away(p),cut==="escamas2"?.5:1);
      parts=cut==="invertido"?slice(parts,p=>away(p)-across(p)/2):slice(parts,p=>away(p)+across(p)/2,.5);
    }
    for(const part of parts)result.push({poly:part.map(([x,y])=>[x/cols,y/rows]),index:cut==="recto"?top*cols+left:result.length});
  }
  return result;
}
// Tricornio: cada mitad de la cara es un triángulo con la escuadra en la esquina del lado.
// Los pliegos siguen esos dos bordes y se cortan de esquina a esquina en el centro.
function tricornCells(project){
  const n=project.cols,side=project.belly/100,result=[];
  const place=([a,b])=>[.5*(a+b)/n,side*(1-a/n)+(1-side)*b/n];
  for(const mirror of [false,true])for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){
    let parts=[i+j===n-1?[[i,j],[i+1,j],[i,j+1]]:[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]];
    if(cutOf(project)==="triangulos")parts=slice(slice(parts,([a,b])=>a-b),([a,b])=>a+b);
    for(const part of parts)result.push({poly:part.map(place).map(([x,y])=>[mirror?1-x:x,y]),index:result.length});
  }
  return result;
}
// Gajo de un globo de molde: los pliegos van centrados y cada uno se puede partir en franjas.
function moldCells(project){
  const {faceW,faceH,sheetW,sheetH,strips}=project,shape=outline(project),high=sheetH/strips/faceH,wide=sheetW/faceW,result=[];
  const cols=Math.ceil(1/wide-1e-9),left=.5-cols*wide/2;
  for(let row=0;row*high<1-EPS;row++){
    const band=keep(keep(shape,p=>p[1]-row*high),p=>(row+1)*high-p[1]);
    for(let col=0;col<cols;col++){
      const poly=keep(keep(band,p=>p[0]-left-col*wide),p=>left+(col+1)*wide-p[0]);
      if(poly.length>2&&area(poly)>EPS)result.push({poly,index:result.length});
    }
  }
  return result;
}
export const inside=([x,y],poly)=>poly.reduce((hit,[a,b],i)=>{
  const [c,d]=poly[(i+1)%poly.length];
  return (b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a?!hit:hit;
},false);
const centroid=poly=>poly.reduce(([a,b],[x,y])=>[a+x/poly.length,b+y/poly.length],[0,0]);
// Lleva los colores de un diseño a otra cuadrícula: cada pieza toma el color que había en su lugar.
export function recolor(from,to){
  const N=48,at=v=>Math.max(0,Math.min(N-1,Math.floor(v*N))),grid=new Map(),pixels=[];
  for(const cell of cells(from)){
    const xs=cell.poly.map(p=>p[0]),ys=cell.poly.map(p=>p[1]);
    for(let i=at(Math.min(...xs));i<=at(Math.max(...xs));i++)for(let j=at(Math.min(...ys));j<=at(Math.max(...ys));j++){
      const key=i*N+j;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(cell);
    }
  }
  for(const cell of cells(to)){
    const [x,y]=centroid(cell.poly);
    // El corrimiento evita caer justo sobre una línea. Si el lugar queda por fuera del contorno
    // anterior, busca hacia el centro de la cara.
    let hit;
    for(let pull=1;!hit&&pull>.3;pull-=.05){
      const u=.5+(x-.5)*pull+1.3e-6,v=.5+(y-.5)*pull+1.7e-6;
      hit=grid.get(at(u)*N+at(v))?.find(({poly})=>inside([u,v],poly));
    }
    pixels[cell.index]=hit&&from.pixels[hit.index]||null;
  }
  return pixels;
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
const pieceSize=(cell,project)=>Math.round(area(cell.poly)*project.faceW*project.faceH/(project.sheetW*project.sheetH)*1e6)/1e6;
export function tally(project,layout=cells(project)){
  if(isFlower(project))return flowerTally(project);
  const result=new Map();
  for(const cell of layout){
    const code=project.pixels[cell.index];
    if(!colors[code]) continue;
    const item=result.get(code)||{...colors[code],pieces:0,total:0,cm2:0,pliegos:0,cuts:new Map()};
    item.pieces++;
    item.total+=project.faces;
    const cm2=area(cell.poly)*project.faceW*project.faceH,size=pieceSize(cell,project);
    item.cm2+=cm2*project.faces;
    item.cuts.set(size,(item.cuts.get(size)||0)+project.faces);
    result.set(code,item);
  }
  for(const item of result.values()) {item.pliegos=cutSheets(item.cuts);delete item.cuts;}
  return [...result.values()].sort((a,b)=>b.total-a.total);
}
// Ancho de la cara a cada altura, de 0 a 1. Entre dos puntos el borde es recto.
function profile(project){
  if(isMold(project))return moldProfile(project);
  if(isBox(project)){const y=project.cols/project.rows/2;return [[0,0],[y,1],[1-y,1],[1,0]];}
  return [[0,0],[project.belly/100,1],[1,0]];
}
// Lo que sube cada tramo al armar: menos que el papel, porque va inclinado.
function rises(project){
  const apothem=project.faceW/(2*Math.tan(Math.PI/project.faces)),line=profile(project);
  return line.slice(1).map(([y,w],i)=>{
    const long=(y-line[i][0])*project.faceH,lean=(w-line[i][1])*apothem;
    return long>Math.abs(lean)?Math.sqrt(long**2-lean**2):NaN;
  });
}
export function foldedDimensions(project){
  if(isFlower(project)){const shape=flowerGeometry(project);return shape&&{upper:shape.height/2,lower:shape.height/2};}
  if(project.type==="trompo"){const shape=topGeometry(project);return shape&&{upper:shape.half,lower:shape.half};}
  const steps=rises(project);
  if(steps.some(Number.isNaN))return null;
  return {upper:steps[0],lower:steps.slice(1).reduce((a,b)=>a+b,0)};
}
// Trompo: cada cara es un paralelogramo que se dobla por la diagonal que une sus esquinas de los
// lados. Las 4 caras van en espejo y forman una pirámide arriba y otra abajo. Se resuelve con las
// tres distancias que el papel no deja cambiar: borde inclinado, borde recto y doblez.
export function topGeometry({cols,rows,sheetW,sheetH}){
  const slant=Math.hypot(cols*sheetW,cols*sheetH),straight=(rows-cols)*sheetH,fold=Math.hypot(cols*sheetW,(rows-2*cols)*sheetH);
  const product=(straight**2-slant**2)/4,k=(slant**2+straight**2-fold**2)/2;
  const half=Math.sqrt((k+Math.sqrt(k**2+4*product**2))/2),shift=product/half,square=slant**2-(half-shift)**2;
  return square>0?{half,shift,radius:Math.sqrt(square)}:null;
}
// Medida desde el centro hasta lo más lejano, para que el 3D quepa en la pantalla.
export function reach(project){
  if(isFlower(project)){const shape=flowerGeometry(project);return {radius:shape.reach,extent:shape.height/2};}
  if(project.type==="trompo"){const {radius,half}=topGeometry(project);return {radius,extent:Math.hypot(radius,half)};}
  const radius=project.faceW/(2*Math.sin(Math.PI/project.faces)),folded=foldedDimensions(project);
  return {radius,extent:Math.hypot(radius,(folded.upper+folded.lower)/2)};
}
// Dirección hacia afuera de una pieza, vista desde el eje del globo.
function outward(points){
  const [a]=points,n=[0,0,0],away=[0,1].map(i=>points.reduce((sum,p)=>sum+p[i],0));
  // Suma todos los lados, por si los primeros puntos quedan en línea recta.
  points.forEach((p,k)=>{
    const u=p.map((v,i)=>v-a[i]),w=points[(k+1)%points.length].map((v,i)=>v-a[i]);
    n[0]+=u[1]*w[2]-u[2]*w[1];n[1]+=u[2]*w[0]-u[0]*w[2];n[2]+=u[0]*w[1]-u[1]*w[0];
  });
  return n[0]*away[0]+n[1]*away[1]<0?n.map(v=>-v):n;
}
export function surfaces(project,layout=cells(project)){
  if(isFlower(project))return flowerSurfaces(project);
  if(!foldedDimensions(project))return [];
  const mouth=isMold(project)?null:straightMouth(project);
  if(mouth?.cut)layout=layout.map(cell=>({...cell,poly:keep(cell.poly,mouth.above)})).filter(({poly})=>poly.length>2&&area(poly)>EPS);
  const result=(project.type==="trompo"?topSurfaces:bandSurfaces)(project,layout).map(poly=>({...poly,out:outward(poly.points)}));
  if(isMold(project)&&project.mouth){
    // La boca: solo se ve desde abajo y no se exporta como papel.
    const radius=Math.PI*project.mouth/project.faces/(2*Math.sin(Math.PI/project.faces));
    result.push({mouth:true,out:[0,0,-1],points:Array.from({length:project.faces},(_,i)=>[radius*Math.cos(2*Math.PI*i/project.faces),radius*Math.sin(2*Math.PI*i/project.faces),0])});
  }
  if(mouth?.cut)result.push({mouth:true,out:[0,0,-1],points:mouth.ring});
  return result;
}
function bandSurfaces(project,layout){
  const result=[],line=profile(project),steps=rises(project);
  const radius=project.faceW/(2*Math.sin(Math.PI/project.faces));
  let level=steps.reduce((a,b)=>a+b,0);
  const bands=steps.map((rise,i)=>{
    const [[from,w],[to,next]]=[line[i],line[i+1]],start=level;
    level-=rise;
    const pieces=layout.map(cell=>({cell,poly:keep(keep(cell.poly,p=>p[1]-from),p=>to-p[1])})).filter(({poly})=>poly.length>2&&area(poly)>EPS);
    return {pieces,at:y=>{const t=(y-from)/(to-from);return [w+(next-w)*t,start-rise*t];}};
  });
  for(let face=0;face<project.faces;face++){
    const a=2*Math.PI*face/project.faces,b=2*Math.PI*(face+1)/project.faces;
    for(const {pieces,at} of bands)for(const {cell,poly} of pieces){
      const points=poly.map(([x,y])=>{
        const [t,z]=at(y),across=Math.max(0,Math.min(t,x-.5+t/2));
        return [radius*((t-across)*Math.cos(a)+across*Math.cos(b)),radius*((t-across)*Math.sin(a)+across*Math.sin(b)),z];
      });
      result.push({points,face,code:project.pixels[cell.index]});
    }
  }
  return result;
}
function topSurfaces(project,layout){
  const {half,shift,radius}=topGeometry(project),y=project.cols/project.rows,result=[];
  const top=[0,0,2*half],bottom=[0,0,0],corner=(turn,z)=>[radius*Math.cos(turn*Math.PI/2),radius*Math.sin(turn*Math.PI/2),half+z];
  // La diagonal del doblez va de (0, 1−y) a (1, y).
  const fold=([x,v])=>x*y+(1-x)*(1-y)-v;
  const map=(origin,a,b,s,t)=>origin.map((v,i)=>v+(a[i]-v)*s+(b[i]-v)*t);
  const pieces=layout.flatMap(cell=>[fold,p=>-fold(p)].map((side,low)=>({cell,low,poly:keep(cell.poly,side)}))).filter(({poly})=>poly.length>2&&area(poly)>EPS);
  for(let face=0;face<4;face++){
    const [high,low]=face%2?[face+1,face]:[face,face+1],q=corner(high,shift),s=corner(low,-shift);
    for(const piece of pieces){
      const points=piece.poly.map(([x,v])=>piece.low?map(bottom,s,q,1-x,(1-v-(1-x)*y)/(1-y)):map(top,q,s,x,(v-x*y)/(1-y)));
      result.push({points,face,code:project.pixels[piece.cell.index]});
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
const moldKit={ring:"redondo, con el diámetro que pongas en Medidas",buchas:"por definir según la boca",ballast:"por definir al probarlo"};
export const types={
  puntilla:{name:"Puntilla",cuts:["recto","triangulos","invertido"],faces:4,belly:100/3,sizes:range(2,30),grid:k=>({cols:2*k,rows:3*k}),
    ring:"cuadrado o redondo",buchas:"2 rollos de unos 10 cm de largo y 3,5 cm de diámetro",ballast:"opcional"},
  cojin:{name:"Cojín",cuts:Object.keys(cuts),faces:4,belly:50,sizes:range(4,80,2),grid:n=>({cols:n,rows:n}),
    ring:"cuadrado",buchas:"2 rollos de unos 8 cm de largo y 3 cm de diámetro",ballast:"necesario"},
  // "center" son las filas de pliegos del tramo recto; "sides" dice cómo se llaman esas filas.
  caja:{name:"Caja",cuts:["recto","triangulos","invertido"],faces:4,sizes:range(4,28,2),center:n=>n/2,sides:"Filas rectas del centro",
    ring:"cuadrado",buchas:"por definir según la boca",ballast:"por definir al probarlo"},
  semicaja:{name:"Semicaja",cuts:["recto","triangulos","invertido"],faces:4,sizes:range(4,28,2),center:()=>1,sides:"Filas rectas del centro",
    ring:"cuadrado",buchas:"por definir según la boca",ballast:"por definir al probarlo"},
  tricornio:{name:"Tricornio",cuts:["recto","triangulos"],faces:3,sizes:range(1,31),
    ring:"triangular o redondo",buchas:"por definir según la boca",ballast:"por definir al probarlo"},
  trompo:{name:"Trompo",cuts:["recto","triangulos"],faces:4,sizes:range(2,20),center:n=>2*n,sides:"Pliegos del borde recto",
    ring:"cuadrado o redondo",buchas:"por definir según la boca",ballast:"por definir al probarlo"},
  // De molde: "ratio" es el ancho sugerido por cada metro de alto. Los tamaños son metros de alto.
  pera:{name:"Pera",mold:true,sizes:[1,2,3,4,5,6,8,10],ratio:.8,...moldKit},
  barrica:{name:"Barrica",mold:true,sizes:[1,2,3,4,5,6,8,10],ratio:.65,...moldKit},
  piao:{name:"Piao",mold:true,sizes:[2,3,4,5,6,8,10],ratio:.7,...moldKit},
  redondo:{name:"Redondo",mold:true,sizes:[1,2,3,4,5,6,8,10],ratio:1,...moldKit},
  girasol:{name:"Girasol",faces:10,sizes:[1],
    ring:"redondo, con el diámetro que pongas en Medidas",buchas:"por definir según la boca",ballast:"por definir al probarlo"}
};
export const isMold=project=>Boolean(types[project.type]?.mold);
export const isBox=project=>project.type==="caja"||project.type==="semicaja";
// Globos cuya cara sale de cuántos pliegos llevan, sin medidas sueltas.
export const isShaped=project=>isBox(project)||project.type==="tricornio"||project.type==="trompo";
export const centerLimits=project=>project.type==="trompo"?[1,40]:[1,30];
// Medidas de la cara de un globo de isShaped. El ancho va en pliegos.
export function shaped(type,cols,center,sheetW=defaults.sheetW,sheetH=defaults.sheetH){
  const kind=types[type],base={type,faces:kind.faces,belly:50,sheetW,sheetH,cols};
  if(type==="tricornio"){
    const short=cols*sheetW,long=cols*sheetH,spine=Math.hypot(short,long);
    return {...base,rows:cols,faceW:2*short*long/spine,faceH:spine,belly:100*(short/spine)**2};
  }
  const rows=cols+center;
  return {...base,center,rows,faceW:cols*sheetW,faceH:rows*sheetH};
}
// Cambia el ancho o el tramo recto y acomoda el dibujo.
export function reshape(project,changes){
  const kind=typeOf(project),cols=changes.cols??project.cols,center=changes.center??project.center;
  if(!kind.sizes.includes(cols))return {error:`El ancho puede ir de ${kind.sizes[0]} a ${kind.sizes.at(-1)} pliegos${isBox(project)?", en números pares":""}.`};
  const [min,max]=centerLimits(project);
  if(kind.center&&!(Number.isInteger(center)&&center>=min&&center<=max))return {error:`Usa un número entero entre ${min} y ${max}.`};
  const values=shaped(project.type,cols,center,project.sheetW,project.sheetH),next={...project,...values};
  if(!foldedDimensions(next))return {error:"Con esas medidas el globo no cierra."};
  return {values:{...values,size:cols,pixels:recolor(project,next)}};
}
export const typeOf=project=>types[project.type]||types.puntilla;
export function moldSheets(project){
  if(isFlower(project)){const strips=flowerStrips(project);return strips.cone*project.cone+strips.tip*project.tip;}
  // En los de molde el recorte curvo no se aprovecha igual: se cuentan los pliegos que hay que cortar.
  if(isMold(project)){
    const pieces=new Map();
    for(const cell of cells(project)){const size=pieceSize(cell,project);pieces.set(size,(pieces.get(size)||0)+project.faces);}
    return cutSheets(pieces);
  }
  if(isShaped(project))return Math.round(area(outline(project))*project.faceW*project.faceH*project.faces/(project.sheetW*project.sheetH)*1e6)/1e6;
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
  if(kind.mold){
    const high=100*size,wide=Math.round(high*kind.ratio);
    // Gajos suficientes para que cada uno quepa en el ancho de un pliego.
    const faces=Math.max(8,2*Math.ceil(Math.PI*wide/(sheetW-2)/2)),mouth=Math.round(wide*.2);
    return {...molded({type,sheetW,sheetH,faces,high,wide,mouth,strips:1}),size,pixels:[]};
  }
  if(!kind.grid)return {...shaped(type,size,kind.center?.(size),sheetW,sheetH),size,pixels:[]};
  const {cols,rows}=kind.grid(size);
  return {type,size,pixels:[],faces:kind.faces,belly:kind.belly,sheetW,sheetH,cols,rows,faceW:cols*sheetW,faceH:rows*sheetH};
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


// Globos de molde: gajos curvos iguales. Las siluetas son curvas propias del taller.
// Cada una va de la coronilla a la boca como [radio, bajada], de 0 a 1; m es el radio de la boca.
const steps=(count,f)=>Array.from({length:count+1},(_,i)=>f(i/count));
const crown=(depth,radius=1)=>steps(16,t=>[radius*Math.sin(t*Math.PI/2),depth*(1-Math.cos(t*Math.PI/2))]);
const skirt=(from,m,f)=>steps(24,t=>[m+(1-m)*f(t),from+(1-from)*t]).slice(1);
const silhouettes={
  pera:m=>[...crown(.4),...skirt(.4,m,t=>1-t**1.6)],
  barrica:m=>[...crown(.17,.9),...steps(12,t=>[.9+.1*Math.sin(t*Math.PI/2),.17+.23*t]).slice(1),...skirt(.4,m,t=>1-t**2.6)],
  piao:m=>[...steps(14,t=>[.17*Math.sin(t*Math.PI*.8),.055*(1-Math.cos(t*Math.PI*.8))]),
    ...steps(18,t=>[.1+.9*Math.sin(t*Math.PI/2)**1.2,.0995+.3205*t]).slice(1),...skirt(.42,m,t=>(1+Math.cos(t*Math.PI))/2)],
  redondo:m=>{const end=Math.PI-Math.asin(m);return steps(40,t=>[Math.sin(t*end),(1-Math.cos(t*end))/(1-Math.cos(end))]);}
};
// Recorre la silueta y devuelve [largo por la curva, radio] en cm.
export function moldCurve({type,high,wide,mouth}){
  const points=silhouettes[type](mouth/wide).map(([r,z])=>[r*wide/2,z*high]);
  let long=0;
  return points.map(([r,z],i)=>{
    if(i)long+=Math.hypot(r-points[i-1][0],z-points[i-1][1]);
    return [long,r];
  });
}
function moldProfile(project){
  const curve=moldCurve(project),long=curve.at(-1)[0],widest=Math.max(...curve.map(([,r])=>r));
  return curve.map(([s,r])=>[s/long,r<1e-9?0:r/widest]);
}
// El contorno del globo se reparte por igual entre los gajos.
export function molded(project){
  const curve=moldCurve(project),faceH=curve.at(-1)[0],faceW=2*Math.PI*Math.max(...curve.map(([,r])=>r))/project.faces;
  return {...project,faceW,faceH,cols:Math.ceil(faceW/project.sheetW-1e-9),rows:Math.ceil(faceH/project.sheetH),belly:50};
}
export const moldLimits={faces:[6,60],high:[50,2000],wide:[30,2000],strips:[1,10]};
export function reshapeMold(project,changes){
  const next={...project,...changes};
  for(const [key,[min,max]] of Object.entries(moldLimits)){
    const whole=key==="faces"||key==="strips";
    if(!(next[key]>=min&&next[key]<=max)||whole&&!Number.isInteger(next[key]))return {error:`Usa un número${whole?" entero":""} entre ${min} y ${max}.`};
  }
  const most=Math.floor(next.wide*.6);
  if(!(next.mouth>=0&&next.mouth<=most))return {error:`La boca puede medir entre 0 y ${most} cm.`};
  const values=molded(next);
  return {values:{...values,pixels:recolor(project,values)}};
}
// Medidas para trazar el gajo: largo acumulado desde la coronilla y ancho a esa altura.
export function moldTable(project,every=10){
  const curve=moldCurve(project),long=curve.at(-1)[0],marks=[];
  for(let s=0;s<long-1e-6;s+=every)marks.push(s);
  marks.push(long);
  let i=1;
  return marks.map(s=>{
    while(i<curve.length-1&&curve[i][0]<s)i++;
    const [[a,ra],[b,rb]]=[curve[i-1],curve[i]],r=ra+(rb-ra)*(b>a?(s-a)/(b-a):0);
    return {long:s,width:2*Math.PI*r/project.faces};
  });
}
// Litros de aire, sumando rodajas de cono entre puntos de la silueta.
export function moldVolume({type,high,wide,mouth}){
  const points=silhouettes[type](mouth/wide).map(([r,z])=>[r*wide/2,z*high]);
  return points.slice(1).reduce((sum,[r,z],i)=>{const [q,y]=points[i];return sum+Math.PI*(z-y)*(r*r+r*q+q*q)/3;},0)/1000;
}
// Molde del gajo a tamaño real, en milímetros.
export function moldSvg(project){
  const w=project.faceW*10,h=project.faceH*10,pad=20,cx=pad+w/2,n=v=>v.toFixed(2);
  const path=outline(project).map(([x,y],i)=>`${i?"L":"M"}${n(pad+x*w)} ${n(pad+y*h)}`).join("")+"Z";
  const marks=moldTable(project).slice(1,-1).map(({long,width})=>`<path d="M${n(cx-width*5)} ${n(pad+long*10)}H${n(cx+width*5)}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w+2*pad)}mm" height="${n(h+2*pad)}mm" viewBox="0 0 ${n(w+2*pad)} ${n(h+2*pad)}"><path d="${path}" fill="none" stroke="#000" stroke-width="1"/><g fill="none" stroke="#999" stroke-width=".4">${marks}<path stroke-dasharray="8 6" d="M${n(cx)} ${pad}V${n(pad+h)}"/></g></svg>`;
}


// Boca de los globos de corte recto. Tamaños y materiales de globosdemolde.com/candilejas:
// casillas de ancho → [lado del aro en cm, material].
const wood=(side,wire)=>`madera cuadrada de ${side} × ${side} cm${wire?` o alambre calibre ${wire}`:""}`;
const mouthTables={
  cojin:{4:[28,"alambre calibre 16"],6:[42,"alambre calibre 14"],8:[60,wood("1,5",12)],10:[70,wood("1,5",10)],12:[84,wood("2",10)],
    14:[100,wood("2")],16:[110,wood("2")],18:[125,wood("2")],20:[140,wood("2,5")],22:[150,wood("2,5")],24:[170,wood("2,5")],
    26:[180,wood("3")],28:[195,wood("3")],30:[210,wood("3")],32:[220,wood("4")]},
  puntilla:{4:[42,"alambre calibre 16"],6:[65,wood("1,5",12)],8:[85,wood("1,5")],10:[100,wood("2")],12:[125,wood("2")],14:[150,wood("2")],
    16:[170,wood("2,5")],18:[190,wood("2,5")],20:[200,wood("3")],22:[230,wood("3")],24:[250,wood("3")],26:[270,wood("4")]},
  caja:{4:[42,"alambre calibre 14"],6:[63,wood("1,5",12)],8:[84,wood("2",10)],10:[105,wood("2")]}
};
// Sugerencia para este globo, o null si no hay dato. En la tabla de la caja el aro siempre mide
// la décima parte del alto de la cara; "rule" avisa que el tamaño sale de esa regla.
export function suggestedMouth(project){
  const type=project.type||"puntilla",{cols,rows,faceW,faceH,sheetW,sheetH,faces,belly}=project;
  if(sheetW!==50||sheetH!==70||faces!==4||Math.abs(faceW-cols*50)>EPS||Math.abs(faceH-rows*70)>EPS)return null;
  if(type==="cojin"&&(rows!==cols||belly!==50)||type==="puntilla"&&(rows!==1.5*cols||Math.abs(belly-100/3)>1e-6))return null;
  const row=type==="caja"&&project.center!==cols/2?null:mouthTables[type]?.[cols];
  if(row)return {side:row[0],material:row[1]};
  return type==="caja"?{side:Math.round(faceH/10),rule:true}:null;
}
// Lado del aro, dónde se corta cada cara y el hueco en 3D.
export function straightMouth(project){
  if(isFlower(project)||isMold(project)||!foldedDimensions(project))return null;
  const {faces,faceW,faceH,cols,sheetW,sheetH}=project,suggested=suggestedMouth(project),top=project.type==="trompo";
  const slant=Math.hypot(cols*sheetW,cols*sheetH),narrow=2*Math.sin(Math.atan2(sheetW,sheetH)/2);
  const from=top?0:profile(project).at(-2)[0],max=Math.floor(.6*(top?narrow*Math.min(slant,(project.rows-cols)*sheetH):faceW));
  // Si la cara se achica, la boca escrita se ajusta a lo que cabe.
  const side=Math.min(max,project.mouth??suggested?.side??0);
  const result={side,suggested,max,cut:0,wire:side*faces};
  if(!side)return result;
  if(top){
    // Se mide lo mismo por los dos bordes desde la punta de abajo.
    const cut=side/narrow,{half,shift,radius}=topGeometry(project),t=cut/slant,u=cut/((project.rows-cols)*sheetH);
    const a=[1-t,1-t*cols/project.rows],b=[1,1-cut/faceH];
    const line=([x,y])=>(x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]),sign=Math.sign(line([0,0]));
    return {...result,cut,line:[a,b],tip:[1,1],above:p=>sign*line(p),
      ring:[0,1,2,3].map(turn=>{const k=turn%2?t:u;return [radius*k*Math.cos(turn*Math.PI/2),radius*k*Math.sin(turn*Math.PI/2),k*(half+(turn%2?-shift:shift))];})};
  }
  const share=side/faceW,cut=share*(1-from)*faceH,y=1-cut/faceH,radius=side/(2*Math.sin(Math.PI/faces)),z=share*rises(project).at(-1);
  return {...result,cut,line:[[.5-share/2,y],[.5+share/2,y]],tip:[.5,1],above:p=>y-p[1],
    ring:Array.from({length:faces},(_,i)=>[radius*Math.cos(2*Math.PI*i/faces),radius*Math.sin(2*Math.PI*i/faces),z])};
}
