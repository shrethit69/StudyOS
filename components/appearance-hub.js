// ===== CUSTOM 01. APPEARANCE HUB MARKUP — START =====
import {THEMES,FONTS,DEFAULT_APPEARANCE,normalizeAppearance,paletteFor,subjectStyle,subjectStyleId,coverId,WALLPAPER_ID,APPEARANCE_WIDGETS,SUBJECT_ICONS,COVER_STYLES,widgetSize} from "../storage/appearance-model.js";
import {WIDGET_NAMES} from "../storage/planning-model.js";
import {escapeHTML as e,toast,confirmAction} from "./ui.js";
import {icon} from "./icons.js";
import {applyAppearance,refreshWallpaper,hydrateAppearanceImages,compressAppearanceImage,playInterfaceSound} from "./appearance-runtime.js";
const choices=(items,value)=>items.map(([key,label])=>`<option value="${e(key)}" ${key===value?"selected":""}>${e(label)}</option>`).join("");
const select=(key,label,items,value)=>`<label class="appearance-field"><span>${e(label)}</span><select data-look="${key}">${choices(items,value)}</select></label>`;
const range=(key,label,min,max,value,suffix="")=>`<label class="appearance-field appearance-range"><span>${e(label)} <output data-look-output="${key}">${value}${suffix}</output></span><input type="range" data-look="${key}" data-suffix="${suffix}" min="${min}" max="${max}" value="${value}"></label>`;
const color=(key,label,value)=>`<label class="appearance-field color-field"><span>${e(label)}</span><input type="color" data-look="${key}" value="${e(value)}"></label>`;
const toggle=(key,label,description,value)=>`<label class="appearance-toggle"><span><strong>${e(label)}</strong><small>${e(description)}</small></span><input type="checkbox" role="switch" data-look="${key}" ${value?"checked":""}></label>`;
function section(id,title,body){return `<section id="${id}" class="panel appearance-section"><h2>${title}</h2>${body}</section>`;}
function themeTiles(a){
  return `<div class="theme-grid">${[...Object.entries(THEMES),["custom",{name:"Custom palette",bg:a.customBackground,panel:a.customPanel,accent:a.accent||"#91afff"}]].map(([key,t])=>`<button type="button" class="theme-tile" data-theme-choice="${key}" aria-pressed="${a.theme===key}" style="--tile-bg:${t.bg};--tile-panel:${t.panel};--tile-accent:${t.accent}"><span class="theme-tile-sample"><i></i><i></i><i></i></span><span class="theme-tile-name">${e(t.name)}<span class="theme-indicator">${icon("check",15)}</span></span></button>`).join("")}</div>`;
}
function markup(a,subjects){
  const p=paletteFor(a);
  return `<div class="appearance-page">
  <header class="page-heading appearance-heading"><div><h1>Customize StudyOS</h1><p class="muted">Make your study space your own. Changes preview instantly and save locally.</p></div><button type="button" class="button secondary" id="appearance-reset">${icon("restore",17)} Reset appearance</button></header>
  <nav class="appearance-jumps" aria-label="Appearance sections">${[["appearance-theme","Themes"],["appearance-background","Background"],["appearance-panels","Panels & typography"],["appearance-layout","Layout"],["appearance-subjects","Subjects"],["appearance-effects","Effects"]].map(([id,name])=>`<button type="button" class="filter-button" data-look-jump="${id}">${name}</button>`).join("")}</nav>
  <div class="appearance-grid"><div class="appearance-settings">
  ${section("appearance-theme","Choose a theme",themeTiles(a)+`<div class="appearance-fields">${color("accent","Accent color",a.accent||p.accent)}<button type="button" class="button secondary small-button" id="accent-reset">Use theme accent</button></div>
      <div id="custom-palette" class="appearance-fields" ${a.theme==="custom"?"":"hidden"}>${color("customBackground","Custom background",a.customBackground)}${color("customPanel","Custom panels",a.customPanel)}</div>`)}
  ${section("appearance-background","Background",`<div class="appearance-fields">${select("background","Wallpaper style",[["plain","Theme base"],["solid","Solid color"],["aurora","Soft aurora"],["neon","Neon glow"],["forest","Forest ambient"],["image","My image"]],a.background)}${color("backgroundColor","Solid color",a.backgroundColor)}${color("gradientColor","Gradient highlight",a.gradientColor)}${range("gradientStrength","Glow intensity",10,70,a.gradientStrength,"%")}</div>
      <div class="appearance-upload"><div><strong>Personal wallpaper</strong><p class="muted small" id="wallpaper-info">Optional local image. Compressed to at most 400 KB.</p></div><label class="button secondary small-button upload-label">Upload image<input type="file" id="wallpaper-upload" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="filter-button" id="wallpaper-remove">Remove</button></div>
      ${toggle("animatedWallpaper","Animated wallpaper","Moving colored glow over any wallpaper. Paused when motion is Off or your device requests reduced motion.",a.animatedWallpaper)}`)}
  ${section("appearance-panels","Panels & typography",`<div class="appearance-fields">${select("panelStyle","Panel surface",[["solid","Solid"],["glass","Glass"],["outline","Outlined"]],a.panelStyle)}${range("opacity","Glass opacity",70,100,a.opacity,"%")}${range("radius","Corner radius",0,28,a.radius,"px")}${select("font","Typeface",[["system","System Sans"],["rounded","Rounded Sans"],["serif","Serif"],["mono","Monospace"]],a.font)}${range("fontSize","Interface font size",13,18,a.fontSize,"px")}${select("density","Spacing",[["compact","Compact"],["normal","Comfortable"],["spacious","Spacious"]],a.density)}</div><p class="muted small">Solid is opaque; glass uses the opacity slider; outlined panels use a strong border and lighter fill. Document pages retain their original appearance.</p>`)}
  ${section("appearance-layout","Layout & clock",`<div class="appearance-fields">${select("sidebarSide","Sidebar position",[["left","Left"],["right","Right"]],a.sidebarSide)}${range("sidebarWidth","Sidebar width",220,320,a.sidebarWidth,"px")}${select("clock","Clock design",[["digital","Digital"],["analog","Analog"],["minimal","Minimal"]],a.clock)}${select("clockSize","Clock size",[["compact","Compact"],["normal","Standard"],["large","Large"]],a.clockSize)}</div><h3>Dashboard widgets</h3><p class="muted small">Show, reorder and resize the cards. Narrow screens automatically use one column.</p><div id="appearance-widget-list"></div><button type="button" class="filter-button" id="appearance-widget-reset">Reset dashboard layout</button>`)}
  ${section("appearance-subjects","Subject appearance",subjects.length?`<label class="appearance-field"><span>Choose a subject</span><select id="appearance-subject-select">${subjects.map(s=>`<option value="${e(s.id)}">${e(s.name)}${s.archived?" (archived)":""}</option>`).join("")}</select></label><div id="appearance-subject-editor"></div>`:'<p class="muted">Create a subject to personalize its icon, color and cover.</p>')}
  ${section("appearance-effects","Motion & effects",`<div class="appearance-fields">${select("motion","Animation intensity",[["off","Off"],["subtle","Subtle"],["lively","Lively"]],a.motion)}</div>${toggle("heavyEffects","Heavy visual effects","Adds glass blur, stronger glow and desktop 3D hover. Glass tint and transparency work without it.",a.heavyEffects)}${toggle("sounds","Interface sounds","Quiet local synthesized button feedback.",a.sounds)}<button type="button" class="button secondary small-button" id="sound-preview">Preview sound</button><p class="muted small">System reduced-motion preferences are always respected. Animated backgrounds also stop when motion is Off.</p>`)}
  </div>
  <aside class="appearance-preview panel"><div class="section-heading compact"><h2>Live preview</h2><span class="appearance-live-dot" aria-label="Live"></span></div><div class="appearance-preview-shell"><div class="preview-brand"><span class="brand-mark">S</span><strong>Study<span class="brand-accent">OS</span></strong></div><div class="preview-clock"><p class="muted small">Clock</p><strong id="appearance-preview-time">--:--</strong><div class="preview-dial" aria-hidden="true"><i></i><b></b></div></div><div class="preview-subject"><span class="subject-symbol">${icon("book",20)}</span><div><strong>Subject</strong><div class="preview-progress"><i></i></div></div></div><div class="preview-mini-row"><span>Study activity</span><span class="preview-bars"><i></i><i></i><i></i><i></i></span></div><div class="preview-action">Resume studying</div></div><p class="muted small">Your real dashboard and workspace use the same settings.</p><p id="appearance-status" class="muted small" role="status">All changes saved</p></aside>
  </div></div>`;
}
// ===== CUSTOM 01. APPEARANCE HUB MARKUP — END =====

// ===== CUSTOM 02. LIVE CONTROLS & PERSISTENCE — START =====
export function mountAppearanceHub(root,api){
  let current=normalizeAppearance(api.getAppearance()),dashboard=api.getDashboard(),subjects=api.subjects(),generation=0,assetBusy=false;
  root.innerHTML=markup(current,subjects);
  const host=root.querySelector(".appearance-page"),q=selector=>host.querySelector(selector);
  const isLive=()=>host.isConnected;
  function status(msg,error=false){const node=q("#appearance-status");if(node){node.textContent=msg;node.classList.toggle("error-text",error);}}
  function syncControls(){
    const p=paletteFor(current);
    for(const el of host.querySelectorAll("[data-look]")){
      const key=el.dataset.look,value=key==="accent"?current.accent||p.accent:current[key];
      if(el.type==="checkbox")el.checked=!!value;else el.value=String(value);
      const out=q('[data-look-output="'+key+'"]');if(out)out.textContent=value+(el.dataset.suffix||"");
    }
    for(const tile of host.querySelectorAll("[data-theme-choice]"))tile.setAttribute("aria-pressed",String(tile.dataset.themeChoice===current.theme));
    q("#custom-palette").hidden=current.theme!=="custom";
    const custom=q('[data-theme-choice="custom"]');custom.style.setProperty("--tile-bg",current.customBackground);custom.style.setProperty("--tile-panel",current.customPanel);custom.style.setProperty("--tile-accent",current.accent||p.accent);
    q("#accent-reset").disabled=!current.accent;
  }
  function preview(next){
    current=normalizeAppearance(next);applyAppearance(current);refreshWallpaper(api);
  }
  async function save(){
    const token=++generation,value=current;status("Saving appearance…");
    try{await api.saveAppearance(value);if(isLive()&&token===generation)status("All changes saved");}
    catch(error){if(token===generation){preview(api.getAppearance());if(isLive()){syncControls();status("Not saved: "+error.message,true);}}toast("Appearance could not be saved. "+error.message,true);}
  }
  function changeValue(el){
    const value=el.type==="checkbox"?el.checked:el.type==="range"?Number(el.value):el.value;
    preview({...current,[el.dataset.look]:value});
    const out=q('[data-look-output="'+el.dataset.look+'"]');if(out)out.textContent=value+(el.dataset.suffix||"");
    if(el.dataset.look==="accent")q("#accent-reset").disabled=!current.accent;
  }
  function drawWidgets(){
    const order=dashboard.widgets.filter(w=>w!=="Clock"),names=["Clock",...order,...APPEARANCE_WIDGETS.filter(w=>!order.includes(w))];
    q("#appearance-widget-list").innerHTML=names.map(name=>{
      const enabled=dashboard.widgets.includes(name),size=widgetSize(current,name);
      return `<div class="appearance-widget-row"><label class="check-row"><input type="checkbox" data-widget-visible="${e(name)}" ${enabled?"checked":""}> ${e(name)}</label>${name==="Clock"?'<span class="muted small">Clock size above</span>':`<div class="appearance-widget-controls"><select data-widget-width="${e(name)}" aria-label="${e(name)} width">${choices([["half","Half width"],["full","Full width"]],size.width)}</select><select data-widget-height="${e(name)}" aria-label="${e(name)} height">${choices([["compact","Compact"],["normal","Standard"],["tall","Tall"]],size.height)}</select>${enabled?`<button type="button" class="icon-button" data-widget-move="up" data-widget-name="${e(name)}" aria-label="Move ${e(name)} up" ${order[0]===name?"disabled":""}>↑</button><button type="button" class="icon-button" data-widget-move="down" data-widget-name="${e(name)}" aria-label="Move ${e(name)} down" ${order.at(-1)===name?"disabled":""}>↓</button>`:""}</div>`}</div>`;
    }).join("");
  }
  async function saveDashboard(widgets){
    const previous=dashboard;dashboard={...dashboard,widgets};drawWidgets();
    try{await api.saveDashboard(widgets);}
    catch(error){dashboard=previous;drawWidgets();toast(error.message,true);}
  }
  function drawSubject(){
    const editor=q("#appearance-subject-editor");if(!editor)return;
    const id=q("#appearance-subject-select").value,index=subjects.findIndex(s=>s.id===id),s=subjects[index],look=subjectStyle(api.get(subjectStyleId(id)),Math.max(0,index));
    if(!s)return;
    editor.innerHTML=`<div class="subject-preview" style="--subject-color:${look.color}"><div class="subject-cover cover-${look.cover}" ${look.cover==="none"?"hidden":""}>${look.cover==="image"?`<img data-appearance-image="${e(coverId(id))}" alt="" hidden>`:""}</div><div class="subject-preview-row"><span class="subject-symbol">${icon(look.icon,25)}</span><strong>${e(s.name)}</strong></div></div>
      <div class="appearance-fields"><label class="appearance-field color-field"><span>Subject color</span><input type="color" id="subject-look-color" value="${look.color}"></label><label class="appearance-field"><span>Cover style</span><select id="subject-look-cover">${choices(COVER_STYLES.map(c=>[c,c[0].toUpperCase()+c.slice(1)]),look.cover)}</select></label></div>
      <div class="subject-icon-grid" aria-label="Subject icon">${SUBJECT_ICONS.map(name=>`<button type="button" class="icon-button" data-subject-icon="${name}" aria-label="${e(name)} icon" title="${e(name)}" aria-pressed="${look.icon===name}">${icon(name,22)}</button>`).join("")}</div>
      <div class="appearance-upload"><div><strong>Personal cover</strong><p class="muted small">Optional compressed image, at most 160 KB.</p></div><label class="button secondary small-button upload-label">Upload cover<input type="file" id="subject-cover-upload" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="filter-button" id="subject-cover-remove" ${api.get(coverId(id))?"":"disabled"}>Remove</button><button type="button" class="filter-button" id="subject-look-reset">Reset subject</button></div>`;
    hydrateAppearanceImages(host,api);
  }
  async function saveSubject(patch){
    const id=q("#appearance-subject-select")?.value,index=subjects.findIndex(s=>s.id===id);if(index<0)return;
    try{await api.saveSubjectStyle(id,{...subjectStyle(api.get(subjectStyleId(id)),index),...patch});if(isLive())drawSubject();}
    catch(error){toast(error.message,true);if(isLive())drawSubject();}
  }
  async function upload(input,subject=false){
    const file=input.files?.[0];if(!file||assetBusy)return;
    const id=subject?q("#appearance-subject-select")?.value:null;assetBusy=true;status("Compressing image…");
    try{
      const blob=await compressAppearanceImage(file,subject);
      if(!isLive())return;
      await api.saveImage(id,blob);
      if(subject){
        const index=subjects.findIndex(s=>s.id===id);await api.saveSubjectStyle(id,{...subjectStyle(api.get(subjectStyleId(id)),Math.max(index,0)),cover:"image"});if(isLive())drawSubject();
      }else{
        current=normalizeAppearance({...current,background:"image"});await api.saveAppearance(current);applyAppearance(current);await refreshWallpaper(api);if(isLive())syncControls();
      }
      if(isLive())status("Image saved");
    }catch(error){toast(error.message,true);if(isLive())status("Image not saved",true);}
    finally{assetBusy=false;input.value="";if(isLive())updateImageInfo();}
  }
  function updateImageInfo(){const r=api.get(WALLPAPER_ID);q("#wallpaper-info").textContent=r?"Saved wallpaper · "+Math.ceil(r.size/1024)+" KB":"Optional local image. Compressed to at most 400 KB.";q("#wallpaper-remove").disabled=!r;}
  host.addEventListener("input",event=>{const el=event.target;if(el.dataset.look&&["range","color"].includes(el.type))changeValue(el);});
  host.addEventListener("change",async event=>{
    const el=event.target;
    if(el.dataset.look){changeValue(el);await save();return;}
    if(el.dataset.widgetVisible){const name=el.dataset.widgetVisible;await saveDashboard(el.checked?[...new Set([...dashboard.widgets,name])]:dashboard.widgets.filter(w=>w!==name));return;}
    if(el.dataset.widgetWidth||el.dataset.widgetHeight){const name=el.dataset.widgetWidth||el.dataset.widgetHeight,field=el.dataset.widgetWidth?"width":"height";preview({...current,widgetSizes:{...current.widgetSizes,[name]:{...widgetSize(current,name),[field]:el.value}}});await save();return;}
    if(el.id==="appearance-subject-select")drawSubject();
    else if(el.id==="subject-look-color")await saveSubject({color:el.value});
    else if(el.id==="subject-look-cover")await saveSubject({cover:el.value});
    else if(el.id==="wallpaper-upload")await upload(el);
    else if(el.id==="subject-cover-upload")await upload(el,true);
  });
  host.addEventListener("click",async event=>{
    const b=event.target.closest("button");if(!b||b.disabled)return;
    if(b.dataset.lookJump){q("#"+b.dataset.lookJump)?.scrollIntoView({behavior:(current.motion==="off"||window.matchMedia("(prefers-reduced-motion: reduce)").matches)?"instant":"smooth",block:"start"});return;}
    if(b.dataset.themeChoice){preview({...current,theme:b.dataset.themeChoice,accent:""});syncControls();await save();return;}
    if(b.dataset.subjectIcon){await saveSubject({icon:b.dataset.subjectIcon});return;}
    if(b.dataset.widgetMove){
      const order=dashboard.widgets.filter(w=>w!=="Clock"),i=order.indexOf(b.dataset.widgetName),j=i+(b.dataset.widgetMove==="up"?-1:1);
      if(i>=0&&j>=0&&j<order.length){[order[i],order[j]]=[order[j],order[i]];await saveDashboard([...(dashboard.widgets.includes("Clock")?["Clock"]:[]),...order]);}return;
    }
    try{
      if(b.id==="accent-reset"){preview({...current,accent:""});syncControls();await save();}
      else if(b.id==="sound-preview")playInterfaceSound(true);
      else if(b.id==="appearance-reset"&&await confirmAction("Reset appearance?","Restore default colors, layout and effects. Saved wallpaper, subject covers and study data are kept.","Reset")){
        preview(DEFAULT_APPEARANCE);syncControls();drawWidgets();await save();
      }else if(b.id==="appearance-widget-reset"){
        preview({...current,widgetSizes:{},clockSize:"normal"});syncControls();await save();await saveDashboard([...WIDGET_NAMES]);
      }else if(b.id==="wallpaper-remove"&&!assetBusy){
        await api.removeImage(null);if(current.background==="image"){preview({...current,background:"aurora"});syncControls();await save();}updateImageInfo();
      }else if(b.id==="subject-cover-remove"&&!assetBusy){
        const id=q("#appearance-subject-select").value;await api.removeImage(id);await saveSubject({cover:"gradient"});
      }else if(b.id==="subject-look-reset"&&!assetBusy){
        const id=q("#appearance-subject-select").value;await api.removeSubjectStyle(id);if(isLive())drawSubject();
      }
    }catch(error){toast(error.message,true);}
  });
  drawWidgets();drawSubject();updateImageInfo();syncControls();
}
// ===== CUSTOM 02. LIVE CONTROLS & PERSISTENCE — END =====
