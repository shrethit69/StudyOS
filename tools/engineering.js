// ===== ENG 01. SHARED ENGINEERING HELPERS — START =====
import { evaluateMath, formatNumber, UNIT_GROUPS, convertUnit } from "./math-engine.js";
import { escapeHTML as e, askName, confirmAction, toast } from "../components/ui.js";
import { createRecord, updateRecord } from "../storage/database.js";

const opts=(items,selected)=>items.map(x=>`<option value="${e(x)}" ${x===selected?"selected":""}>${e(x)}</option>`).join("");
// ===== ENG 01. SHARED ENGINEERING HELPERS — END =====

// ===== ENG 02. UNIT CONVERTER — START =====
export function mountConverter(ctx){
  const h=ctx.host;
  h.innerHTML=`<div class="tool-form"><label>Quantity<select id="unit-category">${opts(Object.keys(UNIT_GROUPS),ctx.state().category||"Length")}</select></label><label>Value<input id="unit-value" type="number" step="any" value="${e(ctx.state().value??100)}"></label><div class="tool-fields"><label>From<select id="unit-from"></select></label><button type="button" class="filter-button" id="unit-swap" title="Swap units" aria-label="Swap units">⇄</button><label>To<select id="unit-to"></select></label></div><output id="unit-result" class="tool-result"></output></div>`;
  const category=h.querySelector("#unit-category"),value=h.querySelector("#unit-value"),from=h.querySelector("#unit-from"),to=h.querySelector("#unit-to"),result=h.querySelector("#unit-result");
  function choices(first,second){
    const keys=Object.keys(UNIT_GROUPS[category.value]);from.innerHTML=opts(keys,keys.includes(first)?first:keys[0]);to.innerHTML=opts(keys,keys.includes(second)?second:keys[1]||keys[0]);
  }
  function calculate(){
    const fields={category:category.value,value:value.value,from:from.value,to:to.value};ctx.update(fields);
    if(value.value.trim()===""){result.textContent="—";return;}
    try{result.textContent=formatNumber(convertUnit(fields.category,Number(fields.value),fields.from,fields.to))+" "+fields.to;}
    catch(err){result.textContent=err.message;}
  }
  choices(ctx.state().from,ctx.state().to||"m");calculate();
  category.addEventListener("change",()=>{choices();calculate();});
  value.addEventListener("input",calculate);from.addEventListener("change",calculate);to.addEventListener("change",calculate);
  h.querySelector("#unit-swap").addEventListener("click",()=>{const a=from.value;from.value=to.value;to.value=a;calculate();});
}
// ===== ENG 02. UNIT CONVERTER — END =====

// ===== ENG 03. GRAPH PLOTTER — START =====
export function mountGraph(ctx){
  const h=ctx.host,defaults={expression:"sin(x)",xmin:-10,xmax:10,ymin:-5,ymax:5,...ctx.state()};
  h.innerHTML=`<div class="tool-form"><label>f(x)<input id="graph-expression" value="${e(defaults.expression)}" placeholder="x^2-4"></label><div class="tool-fields"><label>x min<input id="graph-xmin" type="number" step="any" value="${e(defaults.xmin)}"></label><label>x max<input id="graph-xmax" type="number" step="any" value="${e(defaults.xmax)}"></label></div><div class="tool-fields"><label>y min<input id="graph-ymin" type="number" step="any" value="${e(defaults.ymin)}"></label><label>y max<input id="graph-ymax" type="number" step="any" value="${e(defaults.ymax)}"></label></div><button type="button" class="button primary small-button" id="graph-plot">Plot function</button><canvas class="graph-canvas" id="graph-canvas" aria-label="Graph of the entered function"></canvas><p class="muted small">Angles in radians. Examples: x^2, sin(x), sqrt(x), 1/x.</p><p class="error-text" id="graph-error" role="status"></p></div>`;
  const canvas=h.querySelector("#graph-canvas"),error=h.querySelector("#graph-error");
  const get=()=>Object.fromEntries(["expression","xmin","xmax","ymin","ymax"].map(k=>[k,h.querySelector("#graph-"+k).value]));
  function draw(save=false){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    const values=get();
    if(save)ctx.update(values);
    const {expression}=values;
    const [xmin,xmax,ymin,ymax]=["xmin","xmax","ymin","ymax"].map(k=>Number(values[k]));
    if(![xmin,xmax,ymin,ymax].every(Number.isFinite)||xmin>=xmax||ymin>=ymax){error.textContent="Minimum must be smaller than maximum.";return;}
    const w=canvas.clientWidth,H=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);canvas.width=w*dpr;canvas.height=H*dpr;const c=canvas.getContext("2d");c.scale(dpr,dpr);
    const pad=36,plotW=Math.max(1,w-pad-10),plotH=Math.max(1,H-pad-12),X=x=>pad+(x-xmin)*plotW/(xmax-xmin),Y=y=>12+(ymax-y)*plotH/(ymax-ymin);
    c.fillStyle="#121b29";c.fillRect(0,0,w,H);c.strokeStyle="#334764";c.fillStyle="#a9bdd7";c.font="10px system-ui";c.lineWidth=1;
    for(let i=0;i<=5;i++){const x=xmin+(xmax-xmin)*i/5,y=ymin+(ymax-ymin)*i/5;c.beginPath();c.moveTo(X(x),12);c.lineTo(X(x),12+plotH);c.stroke();c.textAlign="center";c.fillText(Number(x.toPrecision(4)),X(x),H-8);c.beginPath();c.moveTo(pad,Y(y));c.lineTo(pad+plotW,Y(y));c.stroke();c.textAlign="right";c.fillText(Number(y.toPrecision(4)),pad-4,Y(y)+3);}
    c.strokeStyle="#a4b6d5";c.lineWidth=1.2;
    if(xmin<=0&&xmax>=0){c.beginPath();c.moveTo(X(0),12);c.lineTo(X(0),12+plotH);c.stroke();}
    if(ymin<=0&&ymax>=0){c.beginPath();c.moveTo(pad,Y(0));c.lineTo(pad+plotW,Y(0));c.stroke();}
    c.save();c.beginPath();c.rect(pad,12,plotW,plotH);c.clip();c.beginPath();c.strokeStyle="#8db5ff";c.lineWidth=2;
    let prev=null,valid=0,lastError="";
    for(let i=0;i<=600;i++){const x=xmin+(xmax-xmin)*i/600;try{const y=evaluateMath(expression,{x,degrees:false});valid++;if(prev!==null&&Math.abs(y-prev)<(ymax-ymin)*2)c.lineTo(X(x),Y(y));else c.moveTo(X(x),Y(y));prev=y;}catch(err){prev=null;lastError=err.message;}}
    c.stroke();c.restore();error.textContent=valid?"":lastError||"No points in this interval.";
  }
  h.querySelector("#graph-plot").addEventListener("click",()=>draw(true));
  h.querySelectorAll("input").forEach(input=>input.addEventListener("change",()=>ctx.update(get())));
  const observer=new ResizeObserver(()=>draw());observer.observe(canvas);draw();
  return()=>observer.disconnect();
}
// ===== ENG 03. GRAPH PLOTTER — END =====

// ===== ENG 04. EQUATION EDITOR & FORMULA LIBRARY — START =====
function renderMath(host,latex){if(globalThis.katex){try{katex.render(latex,host,{displayMode:true,throwOnError:false,trust:false,maxExpand:200,maxSize:10});return;}catch{}}host.textContent=latex;}
export function mountEquation(ctx){
  const h=ctx.host;
  h.innerHTML=`<div class="tool-form"><label>LaTeX equation<textarea id="equation-input" rows="4" spellcheck="false">${e(ctx.state().latex??"\\frac{F}{A}=p")}</textarea></label><div class="tool-actions">${["\\frac{a}{b}","\\sqrt{x}","x^{2}","\\pi","\\int_0^1 f(x)\\,dx","\\sum_{i=1}^{n}"].map((v,i)=>`<button class="filter-button" type="button" data-equation-template="${e(v)}">${["Fraction","Root","Power","π","Integral","Sum"][i]}</button>`).join("")}</div><div id="equation-preview" class="equation-preview"></div><div class="tool-actions"><button type="button" id="copy-equation" class="button secondary small-button">Copy LaTeX</button><button type="button" id="save-equation" class="button primary small-button">Save to formulas</button></div></div>`;
  const input=h.querySelector("#equation-input"),preview=h.querySelector("#equation-preview");
  const show=()=>{renderMath(preview,input.value);ctx.update({latex:input.value});};
  input.addEventListener("input",show);renderMath(preview,input.value);
  h.addEventListener("click",ev=>{
    const template=ev.target.closest("[data-equation-template]")?.dataset.equationTemplate;
    if(template){input.setRangeText(template,input.selectionStart,input.selectionEnd,"end");input.focus();show();}
  },{signal:ctx.signal});
  h.querySelector("#copy-equation").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(input.value);toast("Equation copied");}catch{input.select();toast("Select and copy the highlighted LaTeX.");}});
  h.querySelector("#save-equation").addEventListener("click",async()=>{if(!input.value.trim())return;const name=await askName({title:"Save equation",field:"Formula name"});if(name===null)return;try{await ctx.commit({put:[createRecord("formula",{chapterId:ctx.chapterId,name,latex:input.value,description:""})]});toast("Formula saved");}catch(err){toast(err.message,true);}});
}
const BASIC_FORMULAS=[
  {name:"Pressure",latex:"p=\\frac{F}{A}",description:"Normal force divided by area."},
  {name:"Volume flow rate",latex:"Q=Av",description:"Area times mean flow velocity."},
  {name:"Power",latex:"P=\\frac{W}{t}",description:"Work divided by elapsed time."},
  {name:"Torque",latex:"T=Fr",description:"Force perpendicular to lever arm."},
  {name:"Engineering stress",latex:"\\sigma=\\frac{F}{A}",description:"Axial force divided by original cross-sectional area."},
  {name:"Young’s modulus",latex:"E=\\frac{\\sigma}{\\varepsilon}",description:"Stress divided by strain in the linear elastic region."}
];
export function mountFormulas(ctx){
  const h=ctx.host;
  h.innerHTML=`<div class="tool-form"><div class="tool-actions"><input id="formula-search" placeholder="Search formulas" aria-label="Search formulas"><button type="button" id="formula-add" class="button primary small-button">Add</button></div><form id="formula-form" class="tool-entry-form" hidden><label>Name<input id="formula-name" required></label><label>Formula (LaTeX)<textarea id="formula-latex" rows="2" required></textarea></label><label>Description<textarea id="formula-description" rows="2"></textarea></label><div class="tool-actions"><button class="button primary small-button" type="submit">Save</button><button class="button secondary small-button" type="button" id="formula-cancel">Cancel</button></div></form><div id="formula-list" class="tool-list"></div></div>`;
  let editing=null;const form=h.querySelector("#formula-form"),search=h.querySelector("#formula-search");
  function records(){return ctx.all("formula").filter(r=>r.chapterId===ctx.chapterId);}
  function draw(){
    const list=[...records(),...BASIC_FORMULAS].filter(f=>(f.name+" "+f.description).toLowerCase().includes(search.value.toLowerCase()));
    const target=h.querySelector("#formula-list");target.innerHTML=list.map((f,i)=>`<article class="tool-entry"><strong>${e(f.name)}</strong><div data-formula-index="${i}" class="formula-math"></div><p class="muted small">${e(f.description)}</p>${f.id?`<div class="tool-actions"><button class="filter-button" data-formula-edit="${e(f.id)}">Edit</button><button class="filter-button" data-formula-delete="${e(f.id)}">Delete</button></div>`:""}</article>`).join("")||"<p>No formulas found.</p>";
    target.querySelectorAll("[data-formula-index]").forEach(el=>renderMath(el,list[Number(el.dataset.formulaIndex)].latex));
  }
  function edit(f){editing=f?.id||null;form.hidden=false;h.querySelector("#formula-name").value=f?.name||"";h.querySelector("#formula-latex").value=f?.latex||"";h.querySelector("#formula-description").value=f?.description||"";}
  search.addEventListener("input",draw);h.querySelector("#formula-add").addEventListener("click",()=>edit());h.querySelector("#formula-cancel").addEventListener("click",()=>{form.hidden=true;});
  form.addEventListener("submit",async ev=>{ev.preventDefault();const fields={chapterId:ctx.chapterId,name:h.querySelector("#formula-name").value.trim(),latex:h.querySelector("#formula-latex").value.trim(),description:h.querySelector("#formula-description").value.trim()};if(!fields.name||!fields.latex)return;const old=records().find(r=>r.id===editing);try{await ctx.commit({put:[old?updateRecord(old,fields):createRecord("formula",fields)]});form.hidden=true;draw();}catch(err){toast(err.message,true);}});
  h.querySelector("#formula-list").addEventListener("click",async ev=>{const id=ev.target.dataset.formulaEdit||ev.target.dataset.formulaDelete;if(!id)return;const f=records().find(r=>r.id===id);if(!f)return;if(ev.target.dataset.formulaEdit)edit(f);else if(await confirmAction("Delete formula?","Remove this saved formula.")){try{await ctx.commit({remove:[id]});draw();}catch(err){toast(err.message,true);}}});
  draw();
}
// ===== ENG 04. EQUATION EDITOR & FORMULA LIBRARY — END =====
