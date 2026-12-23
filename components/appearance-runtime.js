// ===== LOOK RUN 01. LIVE APPEARANCE, NO RE-RENDER REQUIRED — START =====
import {normalizeAppearance,paletteFor,FONTS,WALLPAPER_ID,IMAGE_MAX,COVER_MAX} from "../storage/appearance-model.js";
import {readMaterialFile} from "../storage/database.js";
let applied=normalizeAppearance(),wallpaperURL=null,wallpaperStamp=null,wallpaperGeneration=0,coverGeneration=0,coverURLs=[];
export function applyAppearance(value){
  const a=normalizeAppearance(value),p=paletteFor(a),r=document.documentElement;
  applied=a;
  const vars={
    "--background":p.bg,"--sidebar":p.side,"--panel":p.panel,"--text":p.text,"--muted":p.muted,"--page-text":p.pageText,"--muted-page":p.pageMuted,
    "--accent":p.ink,"--accent-fill":p.accent,"--accent-on":p.buttonText,"--theme-glow":p.glow,
    "--custom-wall-color":a.backgroundColor,"--gradient-pop":a.gradientColor,"--gradient-strength":a.gradientStrength+"%",
    "--panel-opacity":a.opacity+"%","--radius":a.radius+"px","--appearance-font":FONTS[a.font],"--appearance-size":a.fontSize+"px",
    "--custom-sidebar-width":a.sidebarWidth+"px"
  };
  for(const [key,v] of Object.entries(vars))r.style.setProperty(key,v);
  Object.assign(r.dataset,{theme:a.theme,scheme:p.light?"light":"dark",wallpaper:a.background,panelStyle:a.panelStyle,density:a.density,sidebarSide:a.sidebarSide,clock:a.clock,clockSize:a.clockSize,motion:a.motion,heavy:String(a.heavyEffects),animatedWallpaper:String(a.animatedWallpaper)});
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",p.bg);
  // Per-widget sizes use safe data attributes; PDF and sidebar layout remain independent.
  for(const node of document.querySelectorAll("[data-widget-panel]")){
    const name=node.dataset.widgetPanel,size=a.widgetSizes[name]||{width:name==="Quick Resume"?"full":"half",height:"normal"};
    node.dataset.widgetWidth=size.width;node.dataset.widgetHeight=size.height;
  }
  return a;
}
export async function refreshWallpaper(api){
  const record=api.get(WALLPAPER_ID),stamp=record?.updatedAt;
  const wants=applied.background==="image"&&record?.type==="appearance-image";
  if(wants&&stamp===wallpaperStamp&&wallpaperURL)return;
  const generation=++wallpaperGeneration;
  if(wallpaperURL){URL.revokeObjectURL(wallpaperURL);wallpaperURL=null;}
  document.documentElement.style.removeProperty("--custom-wallpaper");wallpaperStamp=null;
  if(!wants)return;
  try{
    const blob=await readMaterialFile(WALLPAPER_ID);if(generation!==wallpaperGeneration||!blob)return;
    wallpaperURL=URL.createObjectURL(blob);wallpaperStamp=stamp;document.documentElement.style.setProperty("--custom-wallpaper",`url("${wallpaperURL}")`);
  }catch(error){console.warn("Wallpaper unavailable",error);}
}
export async function hydrateAppearanceImages(root,api){
  const generation=++coverGeneration;
  for(const url of coverURLs)URL.revokeObjectURL(url);coverURLs=[];
  await Promise.all([...root.querySelectorAll("img[data-appearance-image]")].map(async img=>{
    const id=img.dataset.appearanceImage;if(!api.get(id))return;
    try{
      const blob=await readMaterialFile(id);
      if(generation!==coverGeneration||!blob||!img.isConnected)return;
      const url=URL.createObjectURL(blob);coverURLs.push(url);img.src=url;img.hidden=false;
    }catch(error){console.warn("Cover unavailable",error);}
  }));
}
// ===== LOOK RUN 01. LIVE APPEARANCE, NO RE-RENDER REQUIRED — END =====

// ===== LOOK RUN 02. OPTIONAL USER IMAGES & LOCAL SOUND — START =====
// Downsample user-selected raster images. No images are fetched or bundled.
export async function compressAppearanceImage(file,cover=false){
  if(!file||!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>20*1024*1024)throw Error("Choose a PNG, JPG or WebP under 20 MB.");
  const bitmap=await createImageBitmap(file),canvas=document.createElement("canvas");
  const limit=cover?COVER_MAX:IMAGE_MAX;
  try{
    let scale=Math.min(1,(cover?760:1600)/bitmap.width,(cover?480:1000)/bitmap.height);
    for(let attempt=0;attempt<7;attempt++){
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext("2d");ctx.fillStyle="#151923";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const mime of ["image/webp","image/jpeg"]){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,.76));
        if(blob&&blob.size<=limit&&["image/webp","image/jpeg"].includes(blob.type))return blob;
      }
      scale*=.72;
    }
    throw Error("This image is too large after compression.");
  }finally{bitmap.close();canvas.width=canvas.height=0;}
}
let audio;
export function playInterfaceSound(force=false){
  if(!force&&!applied.sounds)return;
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    audio=audio||new Audio();if(audio.state==="suspended")audio.resume().catch(()=>{});
    const oscillator=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
    oscillator.type="sine";oscillator.frequency.setValueAtTime(540,now);oscillator.frequency.exponentialRampToValueAtTime(320,now+.07);
    gain.gain.setValueAtTime(.026,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.075);
    oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(now);oscillator.stop(now+.08);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
  }catch(error){console.warn("Interface sound unavailable",error);}
}
// ===== LOOK RUN 02. OPTIONAL USER IMAGES & LOCAL SOUND — END =====
