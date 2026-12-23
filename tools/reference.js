// ===== REF 01. YOUTUBE VIEWER — START =====
import { escapeHTML as e, confirmAction, toast } from "../components/ui.js";
import { createRecord,updateRecord } from "../storage/database.js";
export function parseYouTubeId(input){
  const raw=String(input).trim();
  if(/^[a-zA-Z0-9_-]{11}$/.test(raw))return raw;
  try{const url=new URL(raw);if(!["https:","http:"].includes(url.protocol))return null;let id;
    if(url.hostname==="youtu.be")id=url.pathname.split("/")[1];
    else if(["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com","youtube-nocookie.com"].includes(url.hostname)){
      if(url.pathname==="/watch")id=url.searchParams.get("v");
      else if(/^\/(embed|shorts|live)\//.test(url.pathname))id=url.pathname.split("/")[2];
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(id||"")?id:null;
  }catch{return null;}
}
export function mountYouTube(ctx){
  const h=ctx.host;
  const links=ctx.all("material").filter(m=>m.chapterId===ctx.chapterId&&m.kind==="video");
  h.innerHTML=`<div class="tool-form"><label>Saved chapter videos<select id="youtube-saved"><option value="">Select a saved link</option>${links.map(m=>`<option value="${e(m.url)}">${e(m.name)}</option>`).join("")}</select></label><label>YouTube URL or video ID<input id="youtube-url" placeholder="https://www.youtube.com/watch?v=…" value="${e(ctx.state().url||"")}"></label><div class="tool-actions"><button class="button primary small-button" id="youtube-load">Preview video</button>${ctx.openVideo?'<button class="button secondary small-button" id="youtube-stack">Open in chapter workspace</button>':""}<a class="button secondary small-button" id="youtube-original" target="_blank" rel="noopener noreferrer" hidden>Open on YouTube</a></div><div id="youtube-player" class="youtube-player" hidden></div><p id="youtube-error" class="muted small" role="status">Online only. Some videos may disallow embedding.</p></div>`;
  const input=h.querySelector("#youtube-url"),player=h.querySelector("#youtube-player"),original=h.querySelector("#youtube-original"),status=h.querySelector("#youtube-error");
  input.addEventListener("input",()=>ctx.update({url:input.value}));
  h.querySelector("#youtube-saved").addEventListener("change",ev=>{if(ev.target.value){input.value=ev.target.value;ctx.update({url:input.value});}});
  h.querySelector("#youtube-load").addEventListener("click",()=>{
    const id=parseYouTubeId(input.value);if(!id){status.textContent="Enter a valid YouTube video link or 11-character video ID.";return;}
    ctx.update({url:input.value});
    const frame=document.createElement("iframe");frame.title="YouTube video";frame.src="https://www.youtube-nocookie.com/embed/"+id+"?rel=0";frame.allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";
    player.hidden=false;player.replaceChildren(frame);
    original.href="https://www.youtube.com/watch?v="+id;original.hidden=false;
    status.textContent="Requires internet. Use Open on YouTube if the video cannot be embedded.";
  });
  h.querySelector("#youtube-stack")?.addEventListener("click",()=>{const id=parseYouTubeId(input.value);if(!id){status.textContent="Enter a valid YouTube link.";return;}ctx.openVideo(input.value);});
  return()=>{player.replaceChildren();};
}
// ===== REF 01. YOUTUBE VIEWER — END =====

// ===== REF 02. OFFLINE DICTIONARY AND PERSONAL GLOSSARY — START =====
const GLOSSARY=[
  ["Acceleration","Rate of change of velocity with time."],
  ["Density","Mass per unit volume."],
  ["Discharge","Volume of fluid passing through a cross section per unit time."],
  ["Dynamic viscosity","A measure of a fluid’s resistance to shear deformation."],
  ["Efficiency","Useful output divided by input, expressed as a ratio or percentage."],
  ["Elasticity","Ability of a material to recover its original shape after removal of a load, within its elastic range."],
  ["Energy","Capacity to do work."],
  ["Force","An interaction that can change an object's motion."],
  ["Head","Energy per unit weight of fluid, expressed as a length."],
  ["Impulse","Integral of force over time, equal to the change in momentum."],
  ["Kinematic viscosity","Dynamic viscosity divided by fluid density."],
  ["Laminar flow","Flow characterized by orderly layers of fluid motion."],
  ["Moment","Turning effect of a force about a point or axis."],
  ["Power","Rate of doing work or transferring energy."],
  ["Pressure","Normal force per unit area."],
  ["Shear stress","Tangential force per unit area."],
  ["Strain","Relative deformation, such as change in length divided by original length."],
  ["Stress","Internal force per unit area within a material."],
  ["Torque","Moment of a force about an axis."],
  ["Turbine","Machine that converts energy from a flowing fluid into mechanical shaft work."],
  ["Velocity","Rate of change of displacement, including direction."],
  ["Work","Energy transferred by a force acting through a displacement."]
];
export function mountDictionary(ctx){
  const h=ctx.host;
  h.innerHTML=`<div class="tool-form"><div class="tool-actions"><input id="dictionary-search" aria-label="Search engineering glossary" placeholder="Search term…"><button type="button" id="dictionary-add" class="button primary small-button">Add term</button></div><form id="dictionary-form" class="tool-entry-form" hidden><label>Term<input id="dictionary-term" required maxlength="100"></label><label>Definition<textarea id="dictionary-definition" rows="3" required></textarea></label><div class="tool-actions"><button type="submit" class="button primary small-button">Save</button><button type="button" id="dictionary-cancel" class="filter-button">Cancel</button></div></form><div id="dictionary-list" class="tool-list"></div><p class="muted small">Offline engineering glossary plus your own terms.</p></div>`;
  const form=h.querySelector("#dictionary-form"),list=h.querySelector("#dictionary-list"),search=h.querySelector("#dictionary-search");let editing=null;
  const records=()=>ctx.all("glossary").filter(r=>r.chapterId===ctx.chapterId);
  function draw(){list.innerHTML=[...records(),...GLOSSARY.map(([term,definition])=>({term,definition}))].filter(g=>(g.term+" "+g.definition).toLowerCase().includes(search.value.toLowerCase())).map(g=>`<article class="tool-entry"><strong>${e(g.term)}</strong><p class="muted small">${e(g.definition)}</p>${g.id?`<div class="tool-actions"><button class="filter-button" data-dict-edit="${e(g.id)}">Edit</button><button class="filter-button" data-dict-delete="${e(g.id)}">Delete</button></div>`:""}</article>`).join("")||"<p class='muted small'>No term found. Add your own.</p>";}
  function edit(g){editing=g?.id||null;form.hidden=false;h.querySelector("#dictionary-term").value=g?.term||"";h.querySelector("#dictionary-definition").value=g?.definition||"";}
  search.addEventListener("input",draw);h.querySelector("#dictionary-add").addEventListener("click",()=>edit());h.querySelector("#dictionary-cancel").addEventListener("click",()=>{form.hidden=true;});
  form.addEventListener("submit",async ev=>{ev.preventDefault();const fields={chapterId:ctx.chapterId,term:h.querySelector("#dictionary-term").value.trim(),definition:h.querySelector("#dictionary-definition").value.trim()};if(!fields.term||!fields.definition)return;const old=records().find(g=>g.id===editing);try{await ctx.commit({put:[old?updateRecord(old,fields):createRecord("glossary",fields)]});form.hidden=true;draw();}catch(err){toast(err.message,true);}});
  list.addEventListener("click",async ev=>{const g=records().find(r=>r.id===(ev.target.dataset.dictEdit||ev.target.dataset.dictDelete));if(!g)return;if(ev.target.dataset.dictEdit)edit(g);else if(await confirmAction("Delete definition?","Remove your saved glossary term.")){try{await ctx.commit({remove:[g.id]});draw();}catch(err){toast(err.message,true);}}});
  draw();
}
// ===== REF 02. OFFLINE DICTIONARY AND PERSONAL GLOSSARY — END =====
