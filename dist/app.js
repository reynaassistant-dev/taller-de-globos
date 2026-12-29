import {palette,chromatic,colors,defaults,cells,area,tally,surfaces,foldedDimensions,rgb,types,typeOf,moldSheets,preset,reach,isFlower,flowerGuides,flowerGeometry,flowerStrips,flowerDefaults,reshapeFlower,cuts,cutOf,outline,inside,recolor,isShaped,reshape,centerLimits,isMold,reshapeMold,moldTable,moldVolume,moldSvg,straightMouth} from "./model.mjs";
const $=id=>document.getElementById(id);
const canvas=$("drawing"), ctx=canvas.getContext("2d");
const storage="taller-globos-v1";
const seed={id:"puntilla",name:"Puntilla",type:"puntilla",source:"assets/puntilla.jpg",...defaults,pixels:[]};
let projects;
try{projects=JSON.parse(localStorage.getItem(storage))||[seed];}catch{projects=[seed];}
// Los primeros girasoles de la versión de prueba se llamaban "estrella" y no tenían boca.
for(const item of projects)if(item.type==="estrella")Object.assign(item,{type:"girasol"},flowerDefaults);
const totals=items=>items.reduce((sum,item)=>({
  pieces:sum.pieces+item.pieces,total:sum.total+item.total,cm2:sum.cm2+item.cm2,pliegos:sum.pliegos+item.pliegos
}),{pieces:0,total:0,cm2:0,pliegos:0});
const example=projects.find(item=>item.id==="puntilla"&&item.sheetW===70&&item.sheetH===50);
if(example){
  example.sheetW=defaults.sheetW;
  example.sheetH=defaults.sheetH;
}
const oldFace=projects.find(item=>item.id==="puntilla"&&item.faceW===90&&item.faceH===150&&item.cols===20&&item.rows===30);
if(oldFace){
  oldFace.faceW=oldFace.cols*oldFace.sheetW;
  oldFace.faceH=oldFace.rows*oldFace.sheetH;
}
let project=projects[0], view="grid", color="1018", layout=[], mesh=[], angle=-.7, tilt=.23, drag;
const fields=["sheetW","sheetH","faceW","faceH","cols","rows","faces","belly"];
const fmt=value=>Number(value).toLocaleString("es-CO",{maximumFractionDigits:2});
const plural=(n,one,many)=>`${fmt(n)} ${n===1?one:many}`;
let statusTimer;
const status=message=>{
  $("status").textContent=message;
  // En el celular el aviso flota sobre la página y se quita solo.
  $("status").classList.toggle("show",Boolean(message));
  clearTimeout(statusTimer);
  statusTimer=setTimeout(()=>$("status").classList.remove("show"),4500);
};
const phone=matchMedia("(max-width:850px)");
const size={w:680,h:590};
const zooms=[1,1.5,2,3];
let zoom=1,zoom3d=1;
const minZoom3d=.5,maxZoom3d=5;
// Medidas lógicas del dibujo: en el celular la cara usa todo el espacio libre.
function fitCanvas(){
  size.h=590;
  if(phone.matches){
    // Espacio entre el comienzo del dibujo y la paleta fija, para ver el globo completo.
    const box=$("canvasBox"),dock=document.querySelector(".dock");
    const free=document.documentElement.clientHeight-(box.getBoundingClientRect().top+scrollY)-dock.offsetHeight-document.querySelector(".tabs").offsetHeight-14;
    const height=Math.max(220,free);
    box.style.setProperty("--room",`${height}px`);
    const room=height*size.w/box.clientWidth;
    size.h=view==="3d"?740:Math.round(Math.min(room,640*project.faceH/project.faceW+20));
  }
  const level=view==="grid"?zoom:1;
  const density=level>1?3:2;
  if(canvas.width!==size.w*density||canvas.height!==size.h*density){
    canvas.width=size.w*density;
    canvas.height=size.h*density;
  }
  canvas.style.width=`${level*100}%`;
  ctx.setTransform(density,0,0,density,0,0);
  $("canvasBox").classList.toggle("zoomed",level>1);
}
function setZoom3d(next){
  zoom3d=Math.max(minZoom3d,Math.min(maxZoom3d,next));
  render();
}
function setZoom(next){
  const box=$("canvasBox");
  const cx=(box.scrollLeft+box.clientWidth/2)/box.scrollWidth,cy=(box.scrollTop+box.clientHeight/2)/box.scrollHeight;
  zoom=next;
  render();
  box.scrollLeft=cx*box.scrollWidth-box.clientWidth/2;
  box.scrollTop=cy*box.scrollHeight-box.clientHeight/2;
}
const flowerFields=["cone","tip","mouth","cut","center","size","high","wide","strips"];
const history=new Map();
// Último diseño pintado a mano. Al probar cortes o tamaños se parte siempre de él, para no deformarlo.
const drawn=new Map();
const original=()=>drawn.get(project.id)||{...project,pixels:[...project.pixels]};
function remember(){
  drawn.delete(project.id);
  const stack=history.get(project.id)||[];
  stack.push({pixels:[...project.pixels],...Object.fromEntries(flowerFields.map(field=>[field,project[field]])),...Object.fromEntries(fields.map(field=>[field,project[field]]))});
  if(stack.length>50)stack.shift();
  history.set(project.id,stack);
  $("undo").disabled=false;
}
function undo(){
  const stack=history.get(project.id);
  if(!stack?.length)return;
  drawn.delete(project.id);
  Object.assign(project,stack.pop());
  for(const field of fields)$(field).value=project[field];
  save();
  refresh();
  $("undo").disabled=!stack.length;
  status("Cambio deshecho.");
}
function save(){
  try{localStorage.setItem(storage,JSON.stringify(projects));}
  catch{status("El almacenamiento del navegador está lleno. Descarga el JSON para guardar los cambios.");}
}
function renderProjects(){
  const items=[...projects,{id:"raios",name:"Raios do Sol"}];
  const make=(item,detail)=>{
    const button=document.createElement("button");
    button.textContent=item.name;
    if(detail){
      const small=document.createElement("small");
      small.textContent=item.id==="raios"?"Taqueado · 14 gajos":`${typeOf(item).name} · ${fmt(moldSheets(item))} hojas`;
      button.append(small);
    }
    button.setAttribute("aria-current",String(item.id===project.id));
    button.onclick=()=>{$("projectsPopup").close();open(item);};
    return button;
  };
  $("projects").replaceChildren(...items.map(item=>make(item,false)));
  $("projectList").replaceChildren(...items.map(item=>make(item,true)));
}
function open(item){
  project=item;
  status("");
  view="grid";
  zoom=zoom3d=1;
  renderProjects();
  $("title").textContent=item.name;
  $("type").textContent=item.id==="raios"?"Taqueado":`${isMold(item)?"De molde":"Corte recto"} · ${typeOf(item).name}`;
  $("workshop").hidden=item.id==="raios";
  $("archive").hidden=item.id!=="raios";
  if(item.id==="raios"){$("meta").textContent="14 gajos";return;}
  for(const field of fields) $(field).value=item[field];
  $("undo").disabled=!history.get(item.id)?.length;
  setReference();
  refresh();
  if(item.source&&!item.pixels.length) convert({initial:true});
}
function setReference(){
  if(project.source) $("reference").src=project.source;
  else $("reference").removeAttribute("src");
}
function refresh(){
  layout=cells(project);
  mesh=[];
  for(const id of ["workshop","settingsPopup"]){
    $(id).dataset.type=project.type||"puntilla";
    $(id).dataset.form=isFlower(project)?"flower":isShaped(project)?"shape":isMold(project)?"mold":"grid";
  }
  $("meta").textContent=`${project.faces} ${isMold(project)?"gajos":"caras"} · ${fmt(moldSheets(project))} hojas · ${project.sheetW} × ${project.sheetH} cm por pliego`;
  tables();
  render();
}
function materials(){
  const kind=typeOf(project);
  const items=[
    `${fmt(moldSheets(project))} hojas de papel seda de ${fmt(project.sheetW)} × ${fmt(project.sheetH)} cm, repartidas por color como dice el conteo de abajo. Compra algunas de más para errores de corte.`,
    "Cola vinílica (pegante blanco) y un pincel o una espátula delgada.",
    straightMouth(project)?.suggested?.material?`Aro ${kind.ring}: ${straightMouth(project).suggested.material}. Alambre para la araña.`:`Alambre galvanizado de 1,2 mm para el aro (${kind.ring}) y para la araña.`,
    `Buchas: ${kind.buchas}, hechas con papel de cocina enrollado.`,
    `Lastre: ${kind.ballast}.`,
    "Regla metálica, cúter o tijeras, y una superficie plana para pegar."
  ];
  $("materials").replaceChildren(...items.map(text=>{const li=document.createElement("li");li.textContent=text;return li;}));
}
// Tipo de corte y, en los globos de medida fija, cuántos pliegos lleva la cara.
const moldInputs={moldHigh:"high",moldWide:"wide",moldFaces:"faces",moldMouth:"mouth",moldStrips:"strips"};
function moldSettings(){
  if(!isMold(project))return;
  for(const [id,key] of Object.entries(moldInputs))$(id).value=project[key];
  const cm=value=>fmt(Math.round(value*10)/10);
  $("mold-size").textContent=`Cada gajo mide ${cm(project.faceH)} cm de largo y ${cm(project.faceW)} cm en lo más ancho. Se cortan ${project.faces} iguales.`;
  $("mold-wide").hidden=project.cols<2;
  $("mold-wide").textContent=`El gajo es más ancho que el pliego: lleva ${project.cols} pliegos a lo ancho. Con más gajos cabe en uno.`;
  $("mold-ring").textContent=project.mouth?`El aro mide ${cm(project.mouth)} cm de diámetro y necesita ${cm(Math.PI*project.mouth)} cm de alambre, más lo que uses para cerrarlo.`:"Sin boca: el globo queda cerrado abajo.";
  $("mold-volume").textContent=`Inflado le caben unos ${fmt(Math.round(moldVolume(project)/10)/100)} m³ de aire.`;
  $("mold-table").replaceChildren(...moldTable(project).map(({long,width})=>{
    const row=document.createElement("tr");
    row.append(...[long,width/2,width].map(value=>{const td=document.createElement("td");td.textContent=cm(value);return td;}));
    return row;
  }));
}
function cutSettings(){
  if(isFlower(project)||isMold(project))return;
  const kind=typeOf(project),cut=cutOf(project);
  $("cut").replaceChildren(...(kind.cuts||["recto"]).map(key=>new Option(cuts[key].name,key,false,key===cut)));
  $("cut-note").textContent=cuts[cut].note+(["frances","invertido","escamas","escamas2"].includes(cut)?" El conteo de pliegos es aproximado: supone que los recortes se acomodan bien en cada pliego.":"");
  const folded=foldedDimensions(project),metres=cm=>fmt(Math.round(cm)/100);
  // Con caras impares el ancho es el lado del triángulo o lo más largo entre esquinas.
  const wide=folded&&2*reach(project).radius*(project.faces%2?Math.cos(Math.PI/(2*project.faces)):1);
  const mouth=straightMouth(project),cm=value=>fmt(Math.round(value*10)/10);
  $("built").textContent=folded?`Armado mide unos ${metres(folded.upper+folded.lower-(mouth.cut?Math.min(...mouth.ring.map(p=>p[2])):0))} m de alto y ${metres(wide)} m entre esquinas, sin descontar lo que se monta un papel sobre otro.`:"";
  $("ringSide").value=mouth?mouth.side:"";
  $("ringSide").max=mouth?.max;
  const {suggested}=mouth||{};
  $("ring-note").textContent=!mouth?"":suggested?`Tamaño sugerido: ${cm(suggested.side)} × ${cm(suggested.side)} cm${suggested.material?`, en ${suggested.material}`:""}. ${suggested.rule?"Este tamaño no está en la tabla de globosdemolde.com. Sale de su regla para cajas: la décima parte del alto.":"Dato de globosdemolde.com."} Déjalo vacío para volver al sugerido.`:
    "No hay tamaño sugerido para este globo. Escribe el de tu aro.";
  $("ring-cut").hidden=!mouth?.cut;
  $("ring-cut").textContent=!mouth?.cut?"":project.type==="trompo"?`En cada cara, marca ${cm(mouth.cut)} cm por los dos bordes desde la punta de abajo y corta de una marca a la otra. El corte mide ${cm(mouth.side)} cm.`:
    `Corta cada cara a ${cm(mouth.cut)} cm de la punta de abajo, medidos por el centro. Ahí mide ${cm(mouth.side)} cm de ancho.`;
  $("ring-wire").textContent=!mouth?.cut?"Sin boca: el globo queda cerrado abajo.":`El contorno del aro es ${project.faces} × ${cm(mouth.side)} = ${cm(mouth.wire)} cm. El conteo de pliegos incluye el papel que se quita en la boca.`;
  if(!isShaped(project))return;
  $("shapeCols").value=project.cols;
  $("shapeCols").step=kind.sizes[1]-kind.sizes[0];
  $("shapeCols").min=kind.sizes[0];
  $("shapeCols").max=kind.sizes.at(-1);
  $("shapeCenterBox").hidden=!kind.center;
  $("shapeColsName").textContent=project.type==="tricornio"?"Pliegos por borde":"Pliegos de ancho";
  if(kind.center){
    $("shapeCenterName").textContent=kind.sides;
    $("shapeCenter").value=project.center;
    [$("shapeCenter").min,$("shapeCenter").max]=centerLimits(project);
  }
}
const flowerInputs={flowerFaces:"faces",flowerCone:"cone",flowerTip:"tip",mouth:"mouth"};
// Girasol: un botón por pliego de cada tira, para no depender de tocar la franja exacta.
function slots(){
  $("slots").hidden=!isFlower(project);
  if(!isFlower(project))return;
  const group=(title,from,to)=>{
    const box=document.createElement("div"),label=document.createElement("span");
    label.textContent=title;
    box.append(label,...project.pixels.slice(from,to).map((code,i)=>{
      const button=document.createElement("button");
      button.style.background=colors[code]?.hex||"#eeedf4";
      button.setAttribute("aria-label",`${title}, pliego ${i+1}: ${colors[code]?.name||"sin color"}`);
      button.onclick=()=>setPixel(from+i);
      return button;
    }));
    return box;
  };
  $("slots").replaceChildren(group("Cono",0,project.cone),group("Punta",project.cone,project.pixels.length));
  $("slots").style.gridTemplateColumns=`${project.cone}fr ${Math.max(2,project.tip)}fr`;
  const strips=flowerStrips(project),shape=flowerGeometry(project);
  for(const [id,key] of Object.entries(flowerInputs))$(id).value=project[key];
  $("flower-strips").textContent=`Conos: ${strips.cone} tiras de ${plural(project.cone,"pliego","pliegos")}. Puntas: ${strips.tip} tiras de ${plural(project.tip,"pliego","pliegos")}.`;
  const metres=cm=>fmt(Math.round(cm)/100);
  $("flower-size").textContent=`Armado mide unos ${metres(shape.height-shape.cut*shape.coneHeight)} m de alto y ${metres(shape.width)} m de ancho, de punta a punta.`;
  const cm=value=>fmt(Math.round(value*10)/10);
  $("flower-cut").textContent=project.mouth?`Corta cada cara del cono de abajo a ${cm(shape.cutLength)} cm de su punta, medidos por el trazo central. Ahí la cara mide ${cm(shape.mouthSide)} cm de ancho: ${cm(shape.mouthSide/2)} cm a cada lado del trazo.`:"Sin boca: el cono de abajo queda cerrado.";
  $("flower-ring").textContent=project.mouth?`El aro mide ${cm(project.mouth)} cm de diámetro y necesita ${cm(Math.PI*project.mouth)} cm de alambre, más lo que uses para cerrarlo. La candileja va en el centro.`:"";
  const {faces,cone,tip,sheetW,sheetH}=project,sheets=[strips.cone*cone,strips.tip*tip];
  const steps=[
    ["Cara",`2 triángulos de ${cm(sheetW)} cm = ${cm(shape.side)} cm de ancho. Cono: ${cone} × ${cm(sheetH)} = ${cm(shape.coneSide)} cm de largo. Punta: ${tip} × ${cm(sheetH)} = ${cm(shape.tipSide)} cm.`],
    ["Pliegos de los conos",`${faces} caras × 2 conos × 2 triángulos = ${4*faces}. Cada tira da 2: ${strips.cone} tiras × ${cone} = ${fmt(sheets[0])} pliegos.`],
    ["Pliegos de las puntas",`${faces} puntas × 4 caras × 2 triángulos = ${8*faces}. Cada tira da 2: ${strips.tip} tiras × ${tip} = ${fmt(sheets[1])} pliegos.`],
    ["Total",`${fmt(sheets[0])} + ${fmt(sheets[1])} = ${fmt(sheets[0]+sheets[1])} pliegos.`],
    ["Alto",`cada cono sube ${cm(shape.coneHeight)} cm, menos que su cara porque va inclinada. 2 conos + ${cm(shape.side)} cm del centro${shape.cut?` − ${cm(shape.cut*shape.coneHeight)} cm que quita la boca`:""} = ${cm(shape.height-shape.cut*shape.coneHeight)} cm.`],
    ["Ancho",`el centro mide ${cm(2*shape.apothem)} cm y cada punta sale ${cm(shape.tipLength)} cm: ${cm(shape.width)} cm${faces%2?", un poco menos que la suma porque ninguna punta queda justo al frente de otra":""}.`]
  ];
  if(project.mouth)steps.push(
    ["Alambre del aro",`3,1416 × ${cm(project.mouth)} = ${cm(Math.PI*project.mouth)} cm.`],
    ["Corte de la boca",`${cm(Math.PI*project.mouth)} ÷ ${faces} caras = ${cm(shape.mouthSide)} cm por cara. ${cm(shape.coneSide)} × ${cm(shape.mouthSide)} ÷ ${cm(shape.side)} = ${cm(shape.cutLength)} cm desde la punta.`]);
  $("flower-math").replaceChildren(...steps.map(([title,text])=>{
    const li=document.createElement("li"),strong=document.createElement("strong");
    strong.textContent=`${title}: `;
    li.append(strong,text);
    return li;
  }));
  const tipColors=project.pixels.slice(cone);
  $("flower-flip").hidden=tipColors.every((code,i)=>code===tipColors.at(-1-i));
}
function setPixel(index){
  if(project.pixels[index]===color)return;
  remember();
  project.pixels[index]=color;
  mesh=[];
  save();
  tables();
  render();
}
function tables(){
  materials();
  slots();
  cutSettings();
  moldSettings();
  const items=tally(project,layout);
  const sum=totals(items);
  $("summary").textContent=`${plural(sum.total,"pieza coloreada","piezas coloreadas")} · ${plural(items.length,"color","colores")} · ${fmt(sum.pliegos)} pliegos mín.`;
  $("sheets-total").textContent=`${fmt(sum.pliegos)} pliegos mínimos`;
  $("mold-sheets").textContent=`${isMold(project)?"De un solo color serían":"El molde completo equivale a"} ${fmt(moldSheets(project))} hojas de ${fmt(project.sheetW)} × ${fmt(project.sheetH)} cm.`;
  $("sheets-detail").textContent=`${project.faces} ${isMold(project)?"gajos":"caras"} · ${plural(items.length,"color","colores")} · Pliego de ${fmt(project.sheetW)} × ${fmt(project.sheetH)} cm`;
  $("sheet-caption").textContent=`Ancho ${fmt(project.sheetW)} cm · Alto ${fmt(project.sheetH)} cm · Punto medio del borde inferior a ${fmt(project.sheetW/2)} cm.`;
  for(const [index,sheet] of [...document.querySelectorAll(".sheet")].entries()){
    sheet.style.aspectRatio=`${project.sheetW} / ${project.sheetH}`;
    sheet.setAttribute("aria-label",`Pliego de ${fmt(project.sheetW)} cm de ancho y ${fmt(project.sheetH)} cm de alto, corte diagonal ${index?"hasta el punto medio inferior":"de esquina a esquina"}.`);
  }
  $("total-face").textContent=fmt(sum.pieces);
  $("total-pieces").textContent=fmt(sum.total);
  $("total-area").textContent=fmt(sum.cm2);
  $("total-sheets").textContent=fmt(sum.pliegos);
  const ridge=project.faceH*project.belly/100;
  const topSide=Math.hypot(project.faceW/2,ridge);
  const bottomSide=Math.hypot(project.faceW/2,project.faceH-ridge);
  if(!isFlower(project)&&!isShaped(project)&&!isMold(project))$("diagonal").textContent=`Ancho máximo a ${fmt(ridge)} cm desde la punta superior (${fmt(project.belly)} %). Bordes inclinados de ${fmt(topSide)} cm arriba y ${fmt(bottomSide)} cm abajo.`;
  const sizes=new Map();
  if(isShaped(project)){
    const slants=project.type==="tricornio"?[project.cols*project.sheetW,project.cols*project.sheetH]:[Math.hypot(project.cols*project.sheetW,project.cols*project.sheetH)/(project.type==="trompo"?1:2)];
    $("diagonal").textContent=`La cara mide ${fmt(Math.round(project.faceW*10)/10)} cm de ancho y ${fmt(Math.round(project.faceH*10)/10)} cm de alto. `+
      (slants.length>1?`Bordes de ${fmt(slants[0])} cm arriba y ${fmt(slants[1])} cm abajo, en escuadra.`:`Bordes inclinados de ${fmt(Math.round(slants[0]*10)/10)} cm y rectos de ${fmt(project.center*project.sheetH)} cm.`);
  }
  const fullCell=isShaped(project)?project.sheetW*project.sheetH/(project.faceW*project.faceH):1/(project.rows*project.cols);
  for(const cell of layout){
    const share=area(cell.poly)/fullCell;
    const key=[1,.75,.5,.25].find(value=>Math.abs(share-value)<1e-6)??"otros";
    sizes.set(key,(sizes.get(key)||0)+1);
  }
  const trimmed=layout.length-(sizes.get(1)||0);
  const usesFullSheets=isShaped(project)||Math.abs(project.faceW/project.cols-project.sheetW)<1e-7&&Math.abs(project.faceH/project.rows-project.sheetH)<1e-7;
  const cutsBySize=[[1,"enteros"],[.75,"de ¾"],[.5,"de ½"],[.25,"de ¼"],["otros","de otras formas"]]
    .filter(([key])=>sizes.has(key)).map(([key,label])=>`${fmt(sizes.get(key))} ${label}`).join(" · ");
  $("cut-breakdown").textContent=`Casilla completa de ${fmt(isShaped(project)?project.sheetW:project.faceW/project.cols)} × ${fmt(isShaped(project)?project.sheetH:project.faceH/project.rows)} cm. ${usesFullSheets?"Piezas de pliego por cara":"Piezas de casilla por cara"}: ${cutsBySize}.`;
  $("border-cuts").textContent=`${fmt(trimmed)} ${cutOf(project)==="recto"?"recortes diagonales":"piezas recortadas"} por cara · ${fmt(trimmed*project.faces)} en todo el globo.`;
  $("counts").replaceChildren(...items.map(item=>{
    const row=document.createElement("tr");
    const name=document.createElement("td");
    const swatch=document.createElement("span");
    swatch.className="swatch";
    swatch.style.background=item.hex;
    name.append(swatch,item.name);
    row.append(name);
    for(const value of [item.pieces,item.total,item.cm2,item.pliegos]){
      const td=document.createElement("td");
      td.textContent=fmt(value);
      row.append(td);
    }
    return row;
  }));
}
function bounds(){
  const margin=phone.matches?20:50;
  const scale=Math.min((size.w-2*margin)/project.faceW,(size.h-(phone.matches?20:58))/project.faceH);
  const w=scale*project.faceW,h=scale*project.faceH;
  return [(size.w-w)/2,(size.h-h)/2,w,h];
}
function paint(poly,fill,stroke){
  ctx.beginPath();
  poly.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fillStyle=fill;
  ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.8;ctx.stroke();}
}
// Boca abierta con el aro, la araña de alambre y la candileja en el centro.
function drawMouth(points){
  paint(points,"#1b1626");
  const middle=points.reduce(([a,b],[x,y])=>[a+x/points.length,b+y/points.length],[0,0]);
  ctx.strokeStyle="#c9ced8";
  ctx.lineWidth=1.5;
  const step=points.length/4;
  for(let i=0;i<4;i++){
    ctx.beginPath();
    ctx.moveTo(...middle);
    ctx.lineTo(...points[Math.floor(i*step)]);
    ctx.stroke();
  }
  paint(points.map(([x,y])=>[middle[0]+(x-middle[0])*.28,middle[1]+(y-middle[1])*.28]),"#f7a928");
  ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();
  ctx.lineWidth=3;
  ctx.stroke();
}
function render(){
  const original=view==="original";
  const guide=view==="guide";
  $("guide").hidden=view!=="guide";
  const editor=document.querySelector(".editor");
  editor.hidden=guide;
  editor.classList.toggle("preview-3d",view==="3d");
  $("workshop").dataset.view=view;
  $("orbit").hidden=view!=="3d";
  const solid=view==="3d";
  $("zoom").hidden=!solid&&view!=="grid";
  $("zoomOut").disabled=solid?zoom3d<=minZoom3d:zoom===zooms[0];
  $("zoomIn").disabled=solid?zoom3d>=maxZoom3d:zoom===zooms.at(-1);
  $("zoomLevel").textContent=`${Math.round((solid?zoom3d:zoom)*100)} %`;
  canvas.classList.toggle("orbit-canvas",view==="3d");
  $("reference").hidden=!original||!project.source;
  $("canvasBox").hidden=original;
  for(const button of document.querySelectorAll("[data-view]")){
    button.setAttribute("aria-pressed",String(button.dataset.view===view));
  }
  $("hint").textContent=original?(project.source?"Imagen usada para la conversión":"Importa una imagen para verla aquí."):
    view==="3d"?"Arrastra para girar. Pellizca o usa + y − para acercar.":
      isFlower(project)?"Elige un color y toca un pliego. Se pinta igual en todas las caras.":"Selecciona un color y toca una casilla para corregirla.";
  if(original||guide)return;
  fitCanvas();
  ctx.clearRect(0,0,size.w,size.h);
  if(view==="grid"){
    const [x,y,w,h]=bounds();
    for(const cell of layout)paint(cell.poly.map(([u,v])=>[x+u*w,y+v*h]),colors[project.pixels[cell.index]]?.hex||"#eeedf4","#aaa6b8");
    const spot=([u,v])=>[x+u*w,y+v*h];
    const trace=line=>{ctx.beginPath();line.forEach((point,i)=>i?ctx.lineTo(...spot(point)):ctx.moveTo(...spot(point)));};
    // Punta que se quita, línea roja del corte y su medida.
    const drawCut=(line,removed,cut)=>{
      ctx.setLineDash([5,4]);
      trace(removed);
      ctx.closePath();
      ctx.strokeStyle="#9a93ab";
      ctx.lineWidth=1.5;
      ctx.stroke();
      ctx.setLineDash([]);
      trace(line);
      ctx.strokeStyle="#d3202c";
      ctx.lineWidth=3;
      ctx.stroke();
      ctx.font="600 17px system-ui,sans-serif";
      ctx.fillStyle="#b3121d";
      const text=`Corte de la boca: ${fmt(Math.round(cut*10)/10)} cm`,[tx,ty]=spot(line[1]),[sx,sy]=spot(line[0]);
      const fits=tx+8+ctx.measureText(text).width<size.w;
      ctx.textAlign=fits?"left":"right";
      ctx.fillText(text,fits?tx+8:sx-8,(fits?ty:sy)+6);
    };
    if(isFlower(project)){
      const guides=flowerGuides(project);
      ctx.strokeStyle="#60546b";
      ctx.lineWidth=1.5;
      ctx.setLineDash([5,4]);
      for(const line of guides.seams){trace(line);ctx.stroke();}
      ctx.setLineDash([]);
      if(guides.cut)drawCut(guides.cut,guides.removed,flowerGeometry(project).cutLength);
      ctx.font="600 17px system-ui,sans-serif";
      ctx.fillStyle="#56617a";
      ctx.textAlign="center";
      const [lx,ly]=spot(guides.label);
      ctx.fillText(`Cara de la punta (×${fmt(guides.zoom)})`,lx,ly+24);
      return;
    }
    ctx.beginPath();
    outline(project).forEach(([u,v],i)=>i?ctx.lineTo(x+u*w,y+v*h):ctx.moveTo(x+u*w,y+v*h));
    ctx.closePath();
    ctx.strokeStyle="#60546b";
    ctx.lineWidth=1.5;
    ctx.stroke();
    const mouth=straightMouth(project);
    if(mouth?.cut){
      // La línea sale un poco de la cara para que se vea.
      const [[ax,ay],[bx,by]]=mouth.line,out=.12;
      drawCut([[ax-(bx-ax)*out,ay-(by-ay)*out],[bx+(bx-ax)*out,by+(by-ay)*out]],[...mouth.line,mouth.tip],mouth.cut);
    }
    return;
  }
  const folded=foldedDimensions(project);
  if(!folded){
    $("hint").textContent="Para armar el 3D, aumenta el alto o reduce el ancho de la cara.";
    return;
  }
  if(!mesh.length)mesh=surfaces(project,layout);
  const c=Math.cos(angle),s=Math.sin(angle),v=Math.cos(tilt),u=Math.sin(tilt);
  const {radius,extent}=reach(project);
  const scale=zoom3d*Math.min((size.w-(phone.matches?40:130))/(2*radius),(size.h-(phone.matches?40:85))/(2*extent));
  // Se descartan las caras que miran hacia atrás.
  const front=({normal,out:n=normal})=>n[2]*u+(n[0]*s+n[1]*c)*v>0;
  const projection=mesh.filter(front).map(poly=>{
    let depth=0;
    const points=poly.points.map(([x,y,z])=>{
      const a=x*c-y*s,b=x*s+y*c,h=z-(folded.upper+folded.lower)/2;
      depth+=(h*u+b*v)/poly.points.length;
      return [size.w/2+a*scale,size.h/2-(h*v-b*u)*scale];
    });
    return {...poly,points,depth};
  });
  projection.sort((a,b)=>a.depth-b.depth);
  for(const poly of projection){
    if(poly.mouth){drawMouth(poly.points);continue;}
    const facing=poly.normal?Math.atan2(poly.normal[1],poly.normal[0]):(poly.face+.5)*2*Math.PI/project.faces;
    const lift=poly.normal?.12*Math.sign(Math.round(poly.normal[2])):0;
    const factor=Math.min(1,.8+lift+.2*Math.cos(facing+angle-Math.PI/3));
    const fill=rgb(colors[poly.code]?.hex||"#d4d0e2").map(x=>Math.round(x*factor));
    const tone=`rgb(${fill.join(",")})`;
    paint(poly.points,tone,tone);
  }
}
function assignPixel(event){
  const rect=canvas.getBoundingClientRect();
  const [x,y,w,h]=bounds();
  const u=((event.clientX-rect.left)*size.w/rect.width-x)/w;
  const v=((event.clientY-rect.top)*size.h/rect.height-y)/h;
  // De atrás hacia adelante: en el girasol la cara ampliada se dibuja al final.
  const hit=layout.findLast(({poly})=>inside([u,v],poly));
  if(hit)setPixel(hit.index);
}
const fingers=new Map();
const spread=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1]);};
let pinch;
canvas.addEventListener("pointerdown",event=>{
  if(view!=="3d")return;
  fingers.set(event.pointerId,[event.clientX,event.clientY]);
  canvas.setPointerCapture(event.pointerId);
  drag=fingers.size===1?[event.clientX,event.clientY]:null;
  pinch=fingers.size===2?{distance:spread(),zoom:zoom3d}:null;
});
canvas.addEventListener("wheel",event=>{
  if(view!=="3d")return;
  event.preventDefault();
  setZoom3d(zoom3d*Math.exp(-event.deltaY*(event.deltaMode?.05:.0015)));
},{passive:false});
// Con "click" un arrastre desplaza la página y solo un toque pinta.
canvas.addEventListener("click",event=>{if(view==="grid")assignPixel(event);});
canvas.addEventListener("pointermove",event=>{
  if(fingers.has(event.pointerId))fingers.set(event.pointerId,[event.clientX,event.clientY]);
  if(pinch&&fingers.size===2){setZoom3d(pinch.zoom*spread()/Math.max(1,pinch.distance));return;}
  if(!drag)return;
  angle+=(event.clientX-drag[0])*.01;
  tilt=Math.max(-1.45,Math.min(1.45,tilt+(event.clientY-drag[1])*.01));
  drag=[event.clientX,event.clientY];
  render();
});
for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(type,event=>{
  fingers.delete(event.pointerId);
  pinch=null;
  // Al soltar un dedo del pellizco, el otro sigue girando desde donde está.
  drag=fingers.size===1?[...fingers.values()][0]:null;
});
for(const button of document.querySelectorAll("[data-orbit]"))button.onclick=()=>{
  switch(button.dataset.orbit){
    case "left":angle-=Math.PI/8;break;
    case "right":angle+=Math.PI/8;break;
    case "below":tilt=-.95;break;
    case "above":tilt=.95;break;
    case "mouth":tilt=-1.45;zoom3d=3;break;
    default:angle=-.7;tilt=.23;zoom3d=1;
  }
  render();
};
for(const button of document.querySelectorAll("[data-view]"))button.onclick=()=>{
  view=button.dataset.view;
  render();
  if(phone.matches)scrollTo(0,0);
};
$("zoomIn").onclick=()=>view==="3d"?setZoom3d(zoom3d*1.25):setZoom(zooms[zooms.indexOf(zoom)+1]);
$("zoomOut").onclick=()=>view==="3d"?setZoom3d(zoom3d/1.25):setZoom(zooms[zooms.indexOf(zoom)-1]);
phone.addEventListener("change",render);
function showColor(){$("colorName").textContent=`· ${colors[color].name}`;}
function paintPalette(){
  showColor();
  $("palette").replaceChildren(...chromatic.map(item=>{
    const btn=document.createElement("button"),swatch=document.createElement("span");
    btn.title=item.name;
    btn.setAttribute("aria-label",item.name);
    btn.setAttribute("aria-pressed",String(item.code===color));
    swatch.className="swatch";
    swatch.style.background=item.hex;
    btn.append(swatch);
    btn.onclick=()=>{
      color=item.code;
      showColor();
      for(const button of $("palette").children)button.setAttribute("aria-pressed",String(button===btn));
    };
    return btn;
  }));
}
function loadImage(src){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error("No se pudo abrir esa imagen."));
    image.src=src;
  });
}
async function convert({initial=false}={}){
  const item=project;
  if(!item.source){$("settingsPopup").close();status("Importa primero una imagen de una sola cara del globo.");return;}
  try{
    const image=await loadImage(item.source);
    if(project!==item)return;
    const temp=document.createElement("canvas");
    temp.width=image.width;
    temp.height=image.height;
    const input=temp.getContext("2d",{willReadFrequently:true});
    input.fillStyle="white";
    input.fillRect(0,0,temp.width,temp.height);
    input.drawImage(image,0,0);
    const data=input.getImageData(0,0,temp.width,temp.height).data;
    const candidates=(item.source===seed.source?palette.filter(c=>c.source):palette)
      .map(c=>[c.code,rgb(item.source===seed.source?c.source:c.hex)]);
    const pixels=[];
    const clamp=(v,max)=>Math.max(0,Math.min(max-1,Math.floor(v)));
    for(const cell of cells(item)){
      const center=cell.poly.reduce(([a,b],[x,y])=>[a+x/cell.poly.length,b+y/cell.poly.length],[0,0]);
      const samples=[center,...cell.poly.map(([x,y])=>[(x+center[0])/2,(y+center[1])/2])];
      const votes=new Map();
      for(const [u,v] of samples){
        const offset=4*(clamp(u*temp.width,temp.width)+clamp(v*temp.height,temp.height)*temp.width);
        const [r,g,b]=data.subarray(offset,offset+3);
        let best,minimum=Infinity;
        for(const [code,[rr,gg,bb]] of candidates){
          const distance=(r-rr)**2+(g-gg)**2+(b-bb)**2;
          if(distance<minimum){best=code;minimum=distance;}
        }
        votes.set(best,(votes.get(best)||0)+1);
      }
      pixels[cell.index]=[...votes].sort((a,b)=>b[1]-a[1])[0][0];
    }
    if(!initial&&project===item)remember();
    item.pixels=pixels;
    save();
    view="grid";
    $("settingsPopup").close();
    if(!initial||!phone.matches)status(initial?"Referencia convertida. La cuadrícula usa un pliego vertical por casilla completa y 4 caras editables.":"Imagen convertida. Revisa la cuadrícula y corrige las casillas que lo necesiten.");
    refresh();
  }catch(error){if(project===item)status(error.message);}
}
$("import").onclick=()=>$("file").click();
$("file").onchange=async()=>{
  const file=$("file").files[0];
  $("file").value="";
  if(!file)return;
  const item=project;
  const url=URL.createObjectURL(file);
  try{
    const image=await loadImage(url);
    if(project!==item)return;
    const reduction=Math.min(1,1200/Math.max(image.width,image.height));
    const temp=document.createElement("canvas");
    temp.width=Math.max(1,Math.round(image.width*reduction));
    temp.height=Math.max(1,Math.round(image.height*reduction));
    temp.getContext("2d").drawImage(image,0,0,temp.width,temp.height);
    item.source=temp.toDataURL("image/webp",.9);
    setReference();
    await convert();
  }catch(error){if(project===item) status(error.message);}
  finally{URL.revokeObjectURL(url);}
};
$("apply").onclick=()=>{
  for(const field of fields)if(!$(field).reportValidity())return;
  remember();
  const old={...project};
  for(const field of fields)project[field]=Number($(field).value);
  if(old.cols!==project.cols||old.rows!==project.rows||cutOf(project)!=="recto"){
    project.pixels=recolor(old,project);
  }
  save();
  refresh();
  $("settingsPopup").close();
  status("Medidas actualizadas. Para volver a muestrear la referencia, pulsa Estandarizar imagen.");
};
$("fitSheets").onclick=()=>{
  for(const field of ["sheetW","sheetH","cols","rows"])if(!$(field).reportValidity())return;
  $("faceW").value=Number($("sheetW").value)*Number($("cols").value);
  $("faceH").value=Number($("sheetH").value)*Number($("rows").value);
  $("apply").click();
};
$("convert").onclick=()=>convert();
for(const [id,key] of Object.entries(flowerInputs))$(id).onchange=()=>{
  const value=$(id).value.trim(),{values,error}=reshapeFlower(project,{[key]:value===""?NaN:Number(value)});
  $("flower-error").textContent=error||"";
  if(error){$(id).value=project[key];return;}
  if(Object.entries(values).every(([field,next])=>field==="pixels"?next.join()===project.pixels.join():next===project[field]))return;
  remember();
  Object.assign(project,values);
  save();
  refresh();
};
$("cut").onchange=()=>{
  const source=original(),next={...project,cut:$("cut").value};
  remember();
  Object.assign(project,{cut:next.cut,pixels:recolor(source,next)});
  drawn.set(project.id,source);
  save();
  refresh();
};
for(const [id,key] of [["shapeCols","cols"],["shapeCenter","center"]])$(id).onchange=()=>{
  const value=$(id).value.trim(),{values,error}=reshape(project,{[key]:value===""?NaN:Number(value)});
  $("shape-error").textContent=error||"";
  if(error){$(id).value=project[key];return;}
  if(values[key]===project[key])return;
  const source=original();
  remember();
  Object.assign(project,values,{pixels:recolor(source,{...project,...values})});
  drawn.set(project.id,source);
  save();
  refresh();
};
for(const [id,key] of Object.entries(moldInputs))$(id).onchange=()=>{
  const value=$(id).value.trim(),change={[key]:value===""?NaN:Number(value)},{error}=reshapeMold(project,change);
  $("mold-error").textContent=error||"";
  if(error){$(id).value=project[key];return;}
  if(change[key]===project[key])return;
  const source=original(),{values}=reshapeMold(project,change);
  remember();
  Object.assign(project,values,{pixels:recolor(source,values)});
  drawn.set(project.id,source);
  save();
  refresh();
};
$("ringSide").onchange=()=>{
  const value=$("ringSide").value.trim(),{max,side}=straightMouth(project)||{},next=value===""?undefined:Number(value);
  const wrong=next!==undefined&&!(next>=0&&next<=max);
  $("ring-error").textContent=wrong?`La boca puede medir entre 0 y ${max} cm.`:"";
  if(wrong){$("ringSide").value=side;return;}
  if(next===project.mouth||next===side){$("ringSide").value=side;return;}
  const source=drawn.get(project.id);
  remember();
  // La boca no cambia el dibujo.
  if(source)drawn.set(project.id,source);
  project.mouth=next;
  save();
  refresh();
};
$("undo").onclick=undo;
document.addEventListener("keydown",event=>{
  if((event.ctrlKey||event.metaKey)&&!event.shiftKey&&event.key.toLowerCase()==="z"&&!event.target.closest("input,select,textarea")&&!$("workshop").hidden){
    event.preventDefault();
    undo();
  }
});
$("clear").onclick=()=>{
  if(!project.pixels.some(code=>colors[code]))return status("La cara ya está vacía.");
  remember();
  project.pixels=project.pixels.map(()=>null);
  save();
  refresh();
  status("Cara limpia. Puedes deshacerlo.");
};
$("fill").onclick=()=>{
  const empty=[...new Set(layout.map(cell=>cell.index))].filter(index=>!colors[project.pixels[index]]);
  if(!empty.length)return status("No hay espacios vacíos.");
  remember();
  for(const index of empty)project.pixels[index]=color;
  save();
  refresh();
  status(`${plural(empty.length,"espacio rellenado","espacios rellenados")} con ${colors[color].name}.`);
};
let shot="grid",shotBlob;
// Dibuja la vista pedida completa, sin acercamiento, y deja la pantalla como estaba.
function snapshot(kind){
  const before={view,zoom,zoom3d};
  view=kind;
  zoom=zoom3d=1;
  render();
  const out=document.createElement("canvas");
  out.width=canvas.width;
  out.height=canvas.height;
  const g=out.getContext("2d");
  g.fillStyle="white";
  g.fillRect(0,0,out.width,out.height);
  g.drawImage(canvas,0,0);
  ({view,zoom,zoom3d}=before);
  render();
  return out;
}
// El navegador solo deja copiar imágenes con un botón en páginas https.
const canCopy=Boolean(window.isSecureContext&&navigator.clipboard?.write&&window.ClipboardItem);
const manualCopy=()=>phone.matches?"Mantén el dedo sobre la imagen y elige Copiar imagen.":"Haz clic derecho sobre la imagen y elige Copiar imagen.";
function showShot(kind){
  shot=kind;
  for(const button of document.querySelectorAll("[data-shot]"))button.setAttribute("aria-pressed",String(button.dataset.shot===kind));
  const url=snapshot(kind).toDataURL("image/png");
  $("preview").src=url;
  shotBlob=new Blob([Uint8Array.from(atob(url.split(",")[1]),char=>char.charCodeAt(0))],{type:"image/png"});
  $("copyHelp").textContent=canCopy?"":manualCopy();
}
$("copy").hidden=!canCopy;
$("copy").onclick=async()=>{
  try{
    await navigator.clipboard.write([new ClipboardItem({"image/png":shotBlob})]);
    $("copyHelp").textContent="Imagen copiada. Ya puedes pegarla.";
  }catch{$("copyHelp").textContent=`No se pudo copiar con el botón. ${manualCopy()}`;}
};
for(const button of document.querySelectorAll("[data-shot]"))button.onclick=()=>showShot(button.dataset.shot);
$("png").onclick=()=>download(shotBlob,shot==="3d"?"3d.png":"png","image/png");
$("export").onclick=()=>{
  const flat=!foldedDimensions(project);
  document.querySelector('[data-shot="3d"]').disabled=flat;
  $("obj").disabled=flat;
  $("mold-files").hidden=!isMold(project);
  $("exportPopup").showModal();
  showShot(view==="3d"&&!flat?"3d":"grid");
};
$("openSettings").onclick=()=>{
  for(const field of fields)$(field).value=project[field];
  $("flower-error").textContent=$("shape-error").textContent=$("mold-error").textContent=$("ring-error").textContent="";
  $("settingsPopup").showModal();
};
$("openProjects").onclick=()=>{renderProjects();$("projectsPopup").showModal();};
for(const popup of document.querySelectorAll(".popup")){
  popup.querySelector("[data-close]").onclick=()=>popup.close();
  popup.addEventListener("click",event=>{
    if(event.target!==popup)return;
    const box=popup.getBoundingClientRect();
    if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)popup.close();
  });
}
function download(data,extension,mime){
  const a=document.createElement("a"),url=URL.createObjectURL(new Blob([data],{type:mime}));
  a.download=`${project.name.replace(/[^\p{L}\p{N}]+/gu,"-")}.${extension}`;
  a.href=url;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$("csv").onclick=()=>{
  const items=tally(project,layout);
  const sum=totals(items);
  const rows=items.map(x=>[x.code,x.name,x.pieces,x.total,x.cm2.toFixed(2).replace(".",","),x.pliegos].join(";"));
  rows.push(["","Total",sum.pieces,sum.total,sum.cm2.toFixed(2).replace(".",","),sum.pliegos].join(";"));
  download("\uFEFFCódigo;Color;Piezas por cara;Piezas totales;Área total (cm²);Pliegos mínimos\n"+rows.join("\n"),"csv","text/csv");
};
$("json").onclick=()=>download(JSON.stringify({version:1,geometry:project.type||"puntilla",...project},null,2),"json","application/json");
$("obj").onclick=()=>{
  if(!foldedDimensions(project)){status("Ajusta las dimensiones de la cara para exportar el 3D.");return;}
  const vertices=[],faces=[];
  for(const poly of surfaces(project,layout).filter(poly=>!poly.mouth)){
    const start=vertices.length;
    const channels=rgb(colors[poly.code]?.hex||"#d4d0e2").join(" ");
    vertices.push(...poly.points.map(p=>p.map(x=>(x/100).toFixed(6)).join(" ")+" "+channels));
    faces.push([poly.points.length,...poly.points.map((_,i)=>start+i)].join(" "));
  }
  const header=["ply","format ascii 1.0","comment Units: meters",`element vertex ${vertices.length}`,
    "property float x","property float y","property float z","property uchar red","property uchar green","property uchar blue",
    `element face ${faces.length}`,"property list uchar int vertex_indices","end_header"];
  download([...header,...vertices,...faces].join("\n")+"\n","ply","application/octet-stream");
};
$("moldSvg").onclick=()=>download(moldSvg(project),"molde.svg","image/svg+xml");
$("moldCsv").onclick=()=>{
  const n=value=>value.toFixed(1).replace(".",",");
  download("\uFEFFLargo desde la coronilla (cm);Medio ancho (cm);Ancho (cm)\n"+moldTable(project).map(({long,width})=>[long,width/2,width].map(n).join(";")).join("\n"),"molde.csv","text/csv");
};
const sizeLabel=(type,size)=>{
  if(types[type].mold)return `${size} m de alto`;
  const {center}=types[type];
  return type==="tricornio"?plural(size,"pliego por borde","pliegos por borde"):center?`${size} de ancho, ${center(size)} ${type==="trompo"?"de borde":"al centro"}`:`${size} × ${size}`;
};
function fillSizes(){
  const type=$("newType").value,kind=types[type];
  const pick=kind.mold?3:kind.sizes.includes(10)?10:kind.sizes[0];
  $("newSize").replaceChildren(...kind.sizes.map(size=>{
    const option=new Option(`${type==="girasol"?"10 puntas":sizeLabel(type,size)} · ${fmt(moldSheets(preset(type,size)))} hojas`,size);
    option.selected=size===pick;
    return option;
  }));
  showSheets();
}
function showSheets(){
  const p=preset($("newType").value,Number($("newSize").value));
  $("newSheets").textContent=isMold(p)?`${p.faces} gajos de ${fmt(Math.round(p.faceW*10)/10)} × ${fmt(Math.round(p.faceH))} cm · ${fmt(p.wide/100)} m de ancho · ${fmt(moldSheets(p))} hojas. El alto, el ancho, los gajos y la boca se cambian en Medidas.`:isFlower(p)?`${p.faces} caras, cada una con su punta · conos de ${p.cone} pliegos y puntas de ${p.tip}, parados de 50 × 70 cm · ${fmt(moldSheets(p))} pliegos en total. Las caras, los pliegos y la boca se cambian en Medidas.`:isShaped(p)?`${p.faces} caras · ${fmt(moldSheets(p))} hojas de ${p.sheetW} × ${p.sheetH} cm en total. El ancho${p.center?`, ${p.type==="trompo"?"el borde recto":"el centro"}`:""} y el tipo de corte se cambian en Medidas.`:`${p.faces} caras · cuadrícula de ${p.cols} × ${p.rows} hojas por cara · ${fmt(moldSheets(p))} hojas de ${p.sheetW} × ${p.sheetH} cm en total.`;
}
$("newType").replaceChildren(...[["Corte recto",false],["De molde",true]].map(([label,mold])=>{
  const group=document.createElement("optgroup");
  group.label=label;
  group.append(...Object.entries(types).filter(([,kind])=>Boolean(kind.mold)===mold).map(([key,kind])=>new Option(kind.name,key)));
  return group;
}));
$("newType").onchange=fillSizes;
$("newSize").onchange=showSheets;
fillSizes();
$("new").onclick=()=>$("create").showModal();
$("cancel").onclick=()=>$("create").close();
$("createForm").onsubmit=event=>{
  event.preventDefault();
  const name=new FormData(event.target).get("name").trim();
  if(!name)return;
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,"0")).join("");
  const item={id,name,...defaults,pixels:[],...preset($("newType").value,Number($("newSize").value))};
  projects.push(item);
  save();
  $("create").close();
  event.target.reset();
  fillSizes();
  open(item);
  status(isFlower(item)?"Elige un color y toca los pliegos del cono y de la punta.":isMold(item)?"Elige un color y toca las franjas del gajo. En Medidas puedes agregar más.":isShaped(item)?"Elige un color y toca las piezas. En Medidas puedes cambiar el corte.":"Importa una imagen recortada al contorno de una sola cara.");
};
$("import").title="Usa una imagen recortada al contorno de una sola cara";
paintPalette();
open(project);
