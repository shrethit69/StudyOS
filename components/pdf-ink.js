// ===== INK 01. PDF-SPACE DRAWING GEOMETRY — START =====
// Coordinates are in original PDF units, never screen pixels. Zoom/rotation
// therefore cannot move a saved drawing away from its original page.
export const DEFAULT_INK={mode:"off",color:"#e53935",width:3};
export const MAX_INK_POINTS=4000;
export function validInk(stroke){
  return Number.isSafeInteger(stroke.page)&&stroke.page>0&&
    typeof stroke.color==="string"&&/^#[0-9a-f]{6}$/i.test(stroke.color)&&
    Number.isFinite(stroke.width)&&stroke.width>=1&&stroke.width<=20&&
    Array.isArray(stroke.points)&&stroke.points.length>=1&&stroke.points.length<=MAX_INK_POINTS&&
    stroke.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6));
}
export function distanceToSegment(p,a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
  const t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)):0;
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
function hit(stroke,p,radius){
  const points=stroke.points,limit=radius+stroke.width/2;
  if(points.length===1)return distanceToSegment(p,points[0],points[0])<=limit;
  for(let i=1;i<points.length;i++)if(distanceToSegment(p,points[i-1],points[i])<=limit)return true;
  return false;
}
const svg=(tag)=>document.createElementNS("http://www.w3.org/2000/svg",tag);
function paint(path,stroke,viewport){
  const points=stroke.points.map(p=>viewport.convertToViewportPoint(...p));
  const [x,y]=points[0];
  path.setAttribute("d","M"+x+" "+y+(points.length===1?" L"+(x+.01)+" "+y:points.slice(1).map(p=>" L"+p.join(" ")).join("")));
  path.setAttribute("stroke",stroke.color);
  path.setAttribute("stroke-width",stroke.width*Math.hypot(viewport.transform[0],viewport.transform[1]));
}
// ===== INK 01. PDF-SPACE DRAWING GEOMETRY — END =====

// ===== INK 02. PER-PAGE DRAWING OVERLAY & POINTER INPUT — START =====
export class InkLayer{
  constructor(item,records,commit,tool){
    this.item=item;this.records=records;this.commit=commit;this.tool=tool;
    this.root=svg("svg");this.root.classList.add("ink-layer");
    this.root.setAttribute("viewBox",`0 0 ${item.viewport.width} ${item.viewport.height}`);
    this.root.setAttribute("aria-label","PDF drawing layer, page "+item.number);
    this.root.addEventListener("pointerdown",e=>this.start(e));
    this.root.addEventListener("pointermove",e=>this.move(e));
    this.root.addEventListener("pointerup",e=>this.finish(e));
    this.root.addEventListener("pointercancel",()=>this.cancel());
    this.root.addEventListener("lostpointercapture",()=>this.cancel());
    this.refresh();this.setTool(tool);
  }
  setTool(tool){
    if(this.tool.mode!==tool.mode)this.cancel();
    this.tool=tool;
    this.root.dataset.mode=tool.mode;
  }
  refresh(){
    this.root.replaceChildren();
    this.strokes=this.records().filter(s=>s.page===this.item.number);
    for(const stroke of this.strokes){
      const path=svg("path");path.dataset.inkId=stroke.id;paint(path,stroke,this.item.viewport);this.root.append(path);
    }
    if(this.gesture?.preview)this.root.append(this.gesture.preview);
  }
  point(e){
    const r=this.root.getBoundingClientRect(),v=this.item.viewport;
    return v.convertToPdfPoint(Math.max(0,Math.min(v.width,(e.clientX-r.left)*v.width/r.width)),Math.max(0,Math.min(v.height,(e.clientY-r.top)*v.height/r.height))).map(x=>Math.round(x*100)/100);
  }
  start(e){
    if(this.tool.mode==="off"||this.tool.busy||this.gesture||e.button!==0||!e.isPrimary)return;
    e.preventDefault();this.root.setPointerCapture(e.pointerId);
    const point=this.point(e),mode=this.tool.mode;
    this.gesture={pointerId:e.pointerId,mode,removed:new Set(),last:point};
    if(mode==="pen"){
      this.gesture.stroke={page:this.item.number,color:this.tool.color,width:this.tool.width,points:[point]};
      this.gesture.preview=svg("path");this.gesture.preview.classList.add("ink-preview");
      this.root.append(this.gesture.preview);paint(this.gesture.preview,this.gesture.stroke,this.item.viewport);
    }else this.eraseAt(point);
  }
  eraseAt(point){
    const g=this.gesture,radius=10/Math.max(.1,Math.hypot(this.item.viewport.transform[0],this.item.viewport.transform[1]));
    for(const s of this.strokes)if(!g.removed.has(s.id)&&hit(s,point,radius)){
      g.removed.add(s.id);
      for(const path of this.root.children)if(path.dataset.inkId===s.id)path.style.opacity="0.15";
    }
  }
  move(e){
    const g=this.gesture;if(!g||e.pointerId!==g.pointerId)return;
    e.preventDefault();
    const samples=e.getCoalescedEvents?.();
    for(const sample of samples?.length?samples:[e]){
      const p=this.point(sample);
      if(g.mode==="pen"){
        if(g.stroke.points.length<MAX_INK_POINTS&&Math.hypot(p[0]-g.last[0],p[1]-g.last[1])>=.55){g.stroke.points.push(p);g.last=p;}
      }else{
        const distance=Math.hypot(p[0]-g.last[0],p[1]-g.last[1]);
        const steps=Math.min(100,Math.max(1,Math.ceil(distance/5)));
        for(let n=1;n<=steps;n++)this.eraseAt([g.last[0]+(p[0]-g.last[0])*n/steps,g.last[1]+(p[1]-g.last[1])*n/steps]);
        g.last=p;
      }
    }
    if(g.preview&&!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;if(this.gesture===g)paint(g.preview,g.stroke,this.item.viewport);});
  }
  finish(e){
    const g=this.gesture;if(!g||e.pointerId!==g.pointerId)return;
    this.move(e);this.cancel();
    if(g.mode==="pen")this.commit({stroke:g.stroke});
    else if(g.removed.size)this.commit({remove:[...g.removed]});
  }
  cancel(){
    const g=this.gesture;if(!g)return;
    this.gesture=null;
    if(this.frame){cancelAnimationFrame(this.frame);this.frame=0;}
    if(this.root.hasPointerCapture(g.pointerId))this.root.releasePointerCapture(g.pointerId);
    this.refresh();
  }
  destroy(){this.cancel();this.root.remove();}
}
// ===== INK 02. PER-PAGE DRAWING OVERLAY & POINTER INPUT — END =====
