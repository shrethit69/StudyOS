// ===== PROD 01. PERSISTENT STUDY TIMER — START =====
import { escapeHTML as e, localDate, confirmAction, askName, toast } from "../components/ui.js";
import { createRecord, updateRecord } from "../storage/database.js";

export class StudyTimer {
  constructor(ctx){
    this.ctx=ctx;this.listeners=new Set();this.finishing=false;
    this.interval=setInterval(()=>this.tick(),350);this.tick();
  }
  state(){return {mode:"timer",minutes:25,elapsed:0,startedAt:null,segmentId:null,...this.ctx.state()};}
  elapsed(state=this.state()){
    const elapsed=state.elapsed+(state.startedAt?Math.max(0,Date.now()-state.startedAt):0);
    return state.mode==="timer"?Math.min(elapsed,state.minutes*60000):elapsed;
  }
  subscribe(fn){this.listeners.add(fn);fn();return()=>this.listeners.delete(fn);}
  emit(){for(const f of this.listeners)f();}
  tick(){const s=this.state();if(s.startedAt&&s.mode==="timer"&&this.elapsed(s)>=s.minutes*60000)this.finish(false,true);this.emit();}
  async start(){
    const s=this.state();if(s.startedAt||this.finishing)return;
    const elapsed=s.mode==="timer"&&s.elapsed>=s.minutes*60000?0:s.elapsed;
    const now=Date.now();
    await this.ctx.update({elapsed,startedAt:now,segmentId:crypto.randomUUID?.()||String(now)});this.emit();
  }
  async finish(reset=false,completed=false){
    const s=this.state();if(this.finishing)return;
    this.finishing=true;
    try{
      const elapsed=this.elapsed(s),segment=Math.max(0,elapsed-s.elapsed);
      const patch={elapsed:reset?0:elapsed,startedAt:null,segmentId:null};
      const end=s.startedAt?s.startedAt+segment:Date.now();
      const extra=s.startedAt&&segment>0?[{id:"study-session:"+s.segmentId,type:"study-session",chapterId:this.ctx.chapterId,date:localDate(new Date(end)),durationMs:segment,createdAt:new Date(end).toISOString(),updatedAt:new Date(end).toISOString()}]:[];
      const saved=await this.ctx.update(patch,{put:extra});
      if(completed&&saved!==false)toast("Study timer completed.");
    }finally{this.finishing=false;this.emit();}
  }
  settings(mode,minutes){if(this.state().startedAt||this.finishing)return;this.ctx.update({mode,minutes:Math.max(1,Math.min(180,Math.round(minutes)||25)),elapsed:0,startedAt:null,segmentId:null});this.emit();}
  dispose(){clearInterval(this.interval);this.listeners.clear();}
}
function clockString(ms){const s=Math.max(0,Math.floor(ms/1000));return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,"0")).join(":");}
export function mountTimer(ctx){
  const h=ctx.host,timer=ctx.timer;
  h.innerHTML=`<div class="tool-form"><label>Mode<select id="timer-mode"><option value="timer">Countdown</option><option value="stopwatch">Stopwatch</option></select></label><label id="timer-duration-label">Duration (minutes)<input id="timer-minutes" type="number" min="1" max="180" step="1"></label><output id="timer-clock" class="tool-result timer-clock" aria-live="off"></output><div class="tool-actions"><button type="button" id="timer-start" class="button primary small-button">Start</button><button type="button" id="timer-pause" class="button secondary small-button">Pause</button><button type="button" id="timer-reset" class="button secondary small-button">Reset</button></div><p id="timer-status" class="muted small"></p><p class="muted small">Pausing or completing records your timed study activity. The clock continues when switching tools or closing StudyOS.</p></div>`;
  const mode=h.querySelector("#timer-mode"),mins=h.querySelector("#timer-minutes"),start=h.querySelector("#timer-start"),pause=h.querySelector("#timer-pause");
  function refresh(){
    const s=timer.state(),elapsed=timer.elapsed(s);
    mode.value=s.mode;
    if(document.activeElement!==mins)mins.value=s.minutes;
    mode.disabled=mins.disabled=!!s.startedAt;
    h.querySelector("#timer-duration-label").hidden=s.mode==="stopwatch";
    h.querySelector("#timer-clock").textContent=clockString(s.mode==="timer"?s.minutes*60000-elapsed:elapsed);
    start.disabled=!!s.startedAt;pause.disabled=!s.startedAt;
    start.textContent=s.elapsed>0&&!(s.mode==="timer"&&s.elapsed>=s.minutes*60000)?"Resume":"Start";
    h.querySelector("#timer-status").textContent=s.startedAt?"Running":s.mode==="timer"&&s.elapsed>=s.minutes*60000?"Completed":s.elapsed>0?"Paused":"Ready";
  }
  const unsub=timer.subscribe(refresh);
  mode.addEventListener("change",()=>timer.settings(mode.value,Number(mins.value)));
  mins.addEventListener("change",()=>timer.settings(mode.value,Number(mins.value)));
  start.addEventListener("click",()=>timer.start());pause.addEventListener("click",()=>timer.finish());
  h.querySelector("#timer-reset").addEventListener("click",()=>timer.finish(true));
  return unsub;
}
// ===== PROD 01. PERSISTENT STUDY TIMER — END =====

// ===== PROD 02. HANDWRITING AND SKETCHPAD — START =====
export function mountSketch(ctx){
  const h=ctx.host;
  const initial=ctx.state();
  h.innerHTML=`<div class="tool-form"><div class="tool-actions sketch-controls"><label>Ink <input id="sketch-color" type="color" value="${e(initial.color||"#182437")}"></label><label>Width <input id="sketch-width" type="range" min="1" max="18" value="${e(initial.width||4)}"></label><button class="filter-button" id="sketch-erase" type="button" aria-pressed="false">Eraser</button></div><canvas id="sketch-canvas" class="sketch-canvas" width="1000" height="625" aria-label="Sketchpad for drawing with mouse or stylus"></canvas><div class="tool-actions"><button class="filter-button" id="sketch-undo">Undo</button><button class="filter-button" id="sketch-redo">Redo</button><button class="filter-button" id="sketch-clear">Clear</button><button class="filter-button" id="sketch-download">PNG</button></div><p class="muted small">Draw using a mouse, finger or stylus. Saved in this chapter.</p></div>`;
  const canvas=h.querySelector("#sketch-canvas"),c=canvas.getContext("2d"),color=h.querySelector("#sketch-color"),width=h.querySelector("#sketch-width"),eraser=h.querySelector("#sketch-erase");
  let strokes=structuredClone(initial.strokes||[]),redo=structuredClone(initial.redo||[]),current=null,drawingId=null,erasing=false;
  const point=ev=>{const r=canvas.getBoundingClientRect();return [Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(ev.clientY-r.top)/r.height))];};
  function paint(stroke){const points=stroke.points;if(!points.length)return;c.lineCap="round";c.lineJoin="round";c.strokeStyle=stroke.color;c.fillStyle=stroke.color;c.lineWidth=stroke.width;c.beginPath();c.moveTo(points[0][0]*canvas.width,points[0][1]*canvas.height);for(const p of points.slice(1))c.lineTo(p[0]*canvas.width,p[1]*canvas.height);if(points.length===1){c.arc(points[0][0]*canvas.width,points[0][1]*canvas.height,stroke.width/2,0,2*Math.PI);c.fill();}else c.stroke();}
  function redraw(){c.fillStyle="#fff";c.fillRect(0,0,canvas.width,canvas.height);for(const stroke of strokes)paint(stroke);if(current)paint(current);h.querySelector("#sketch-undo").disabled=!strokes.length;h.querySelector("#sketch-redo").disabled=!redo.length;}
  function save(){ctx.update({strokes,redo,color:color.value,width:Number(width.value)});redraw();}
  canvas.addEventListener("pointerdown",ev=>{if(drawingId!==null||ev.button!==0)return;drawingId=ev.pointerId;canvas.setPointerCapture(ev.pointerId);current={color:erasing?"#ffffff":color.value,width:erasing?Math.max(12,Number(width.value)*3):Number(width.value),points:[point(ev)]};redraw();});
  canvas.addEventListener("pointermove",ev=>{if(!current||ev.pointerId!==drawingId)return;for(const sample of ev.getCoalescedEvents?.()||[ev]){current.points.push(point(sample));}redraw();});
  function end(ev){if(!current||ev.pointerId!==drawingId)return;strokes.push(current);redo=[];current=null;drawingId=null;save();}
  canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);canvas.addEventListener("lostpointercapture",end);
  color.addEventListener("input",()=>ctx.update({color:color.value}));width.addEventListener("change",()=>ctx.update({width:Number(width.value)}));
  eraser.addEventListener("click",()=>{erasing=!erasing;eraser.setAttribute("aria-pressed",String(erasing));});
  h.querySelector("#sketch-undo").addEventListener("click",()=>{if(strokes.length){redo.push(strokes.pop());save();}});
  h.querySelector("#sketch-redo").addEventListener("click",()=>{if(redo.length){strokes.push(redo.pop());save();}});
  h.querySelector("#sketch-clear").addEventListener("click",async()=>{if(await confirmAction("Clear sketch?","Remove all strokes from this sketchpad.","Clear")){strokes=[];redo=[];save();}});
  h.querySelector("#sketch-download").addEventListener("click",()=>{canvas.toBlob(blob=>{if(blob)download(blob,"StudyOS-sketch.png");});});
  redraw();
  return()=>{if(current){strokes.push(current);redo=[];current=null;ctx.update({strokes,redo});}};
}
function download(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
// ===== PROD 02. HANDWRITING AND SKETCHPAD — END =====

// ===== PROD 04. CHAPTER TASKS & REVISION PLANNER — START =====
function mountPlanner(ctx,isRevision){
  const h=ctx.host,type=isRevision?"revision":"task",label=isRevision?"Revision":"Task";
  h.innerHTML=`<div class="tool-form"><form id="planner-form" class="tool-entry-form"><label>${label}<input id="planner-name" placeholder="${isRevision?"Topic to revise":"Task description"}" required maxlength="150"></label><label>Date<input id="planner-date" type="date" value="${localDate()}" required></label><button type="submit" class="button primary small-button">Add ${label.toLowerCase()}</button></form><p id="planner-summary" class="muted small"></p><div id="planner-list" class="tool-list"></div></div>`;
  const form=h.querySelector("#planner-form"),list=h.querySelector("#planner-list");
  const rows=()=>ctx.all(type).filter(r=>r.chapterId===ctx.chapterId).sort((a,b)=>a.date.localeCompare(b.date));
  function draw(){const records=rows();h.querySelector("#planner-summary").textContent=records.filter(r=>r.done).length+" of "+records.length+" complete";
    list.innerHTML=records.map(r=>`<article class="tool-entry ${r.done?"completed-entry":""}"><label class="check-row"><input type="checkbox" data-plan-toggle="${e(r.id)}" ${r.done?"checked":""}><span>${e(r.name)}</span></label><div class="tool-actions"><span class="muted small ${!r.done&&r.date<localDate()?"overdue":""}">${e(r.date)}${!r.done&&r.date<localDate()?" · overdue":""}</span><input class="planner-date-edit" aria-label="Reschedule ${e(r.name)}" type="date" data-plan-date="${e(r.id)}" value="${e(r.date)}"><button class="filter-button" type="button" data-plan-edit="${e(r.id)}">Edit</button><button class="filter-button" type="button" data-plan-delete="${e(r.id)}">Delete</button></div></article>`).join("")||"<p class='muted small'>No entries yet.</p>";}
  form.addEventListener("submit",async ev=>{ev.preventDefault();const name=h.querySelector("#planner-name").value.trim(),date=h.querySelector("#planner-date").value;if(!name||!date)return;try{await ctx.commit({put:[createRecord(type,{chapterId:ctx.chapterId,name,date,done:false})]});h.querySelector("#planner-name").value="";draw();}catch(err){toast(err.message,true);}});
  list.addEventListener("change",async ev=>{const row=rows().find(r=>r.id===(ev.target.dataset.planToggle||ev.target.dataset.planDate));if(row){try{const changes=ev.target.dataset.planDate?{date:ev.target.value||row.date}:{done:ev.target.checked};await ctx.commit({put:[updateRecord(row,changes)]});draw();}catch(err){toast(err.message,true);draw();}}});
  list.addEventListener("click",async ev=>{const id=ev.target.dataset.planEdit||ev.target.dataset.planDelete,row=rows().find(r=>r.id===id);if(!row)return;try{if(ev.target.dataset.planEdit){const name=await askName({title:"Rename "+label.toLowerCase(),initial:row.name});if(name!==null)await ctx.commit({put:[updateRecord(row,{name})]});}else if(await confirmAction("Delete "+label.toLowerCase()+"?","This removes the selected entry."))await ctx.commit({remove:[id]});draw();}catch(err){toast(err.message,true);}});
  draw();
}
export const mountTasks=ctx=>mountPlanner(ctx,false);
export const mountRevision=ctx=>mountPlanner(ctx,true);
// ===== PROD 04. CHAPTER TASKS & REVISION PLANNER — END =====
