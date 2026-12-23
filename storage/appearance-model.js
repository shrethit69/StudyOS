// ===== LOOK 01. BUILT-IN PALETTES AND VALIDATED SETTINGS — START =====
// All colors are local CSS values. No external fonts, images or libraries.
export const THEMES={
  dark:{name:"Studio Dark",bg:"#11151c",side:"#151a23",panel:"#202632",accent:"#91afff",glow:"#6274e8",light:false},
  midnight:{name:"Midnight",bg:"#080e20",side:"#10172b",panel:"#18223a",accent:"#91a5ff",glow:"#435ed8",light:false},
  oled:{name:"OLED Violet",bg:"#000000",side:"#08070c",panel:"#100e18",accent:"#c49aff",glow:"#7834db",light:false},
  forest:{name:"Forest",bg:"#0b1714",side:"#10201b",panel:"#19302a",accent:"#81dbb2",glow:"#2f9a77",light:false},
  future:{name:"Neon Future",bg:"#071019",side:"#0b1a25",panel:"#102735",accent:"#56e6e7",glow:"#9a40e8",light:false},
  ocean:{name:"Deep Ocean",bg:"#071721",side:"#0c2330",panel:"#153343",accent:"#78cfff",glow:"#1d87c4",light:false},
  light:{name:"Light Studio",bg:"#eef2fa",side:"#e4eaf5",panel:"#ffffff",accent:"#355bc5",glow:"#adc4ff",light:true},
  warm:{name:"Warm Paper",bg:"#f1e9df",side:"#e6dacf",panel:"#fffaf1",accent:"#915c34",glow:"#edb883",light:true}
};
export const FONTS={system:"Segoe UI, system-ui, sans-serif",rounded:"Trebuchet MS, system-ui, sans-serif",serif:"Georgia, serif",mono:"Consolas, Menlo, monospace"};
export const SUBJECT_ICONS=["book","folder","file","layers","ruler","graph","sigma","calculator","star","settings","clock","pencil","calendar","image"];
export const SUBJECT_COLORS=["#8baafa","#c6a1ec","#efb18b","#8cccb6","#f2cd8a","#9cbce0"];
export const COVER_STYLES=["none","gradient","grid","aurora","image"];
export const APPEARANCE_ID="appearance";
export const WALLPAPER_ID="appearance:wallpaper";
export const subjectStyleId=id=>"subject-style:"+id;
export const coverId=id=>"appearance:cover:"+id;
export const IMAGE_MAX=400*1024;
export const COVER_MAX=160*1024;
export const APPEARANCE_WIDGETS=["Quick Resume","Study Activity","Today's Tasks","Syllabus Progress","Revision Reminders","Exam Countdown","Recent Materials"];
export const DEFAULT_APPEARANCE={theme:"dark",accent:"",customBackground:"#101522",customPanel:"#1e283a",background:"aurora",backgroundColor:"#11151c",gradientColor:"#7a50db",gradientStrength:35,panelStyle:"solid",opacity:88,radius:16,font:"system",fontSize:15,density:"normal",sidebarSide:"left",sidebarWidth:248,clock:"digital",clockSize:"normal",motion:"subtle",heavyEffects:false,animatedWallpaper:false,sounds:false,widgetSizes:{}};
export const isHex=value=>typeof value==="string"&&/^#[0-9a-f]{6}$/i.test(value);
const one=(value,choices,fallback)=>choices.includes(value)?value:fallback;
const range=(value,min,max,fallback)=>typeof value==="number"&&Number.isFinite(value)?Math.max(min,Math.min(max,Math.round(value))):fallback;
export function normalizeAppearance(value={}){
  const v=value&&typeof value==="object"?value:{},d=DEFAULT_APPEARANCE;
  const widgetSizes={};
  for(const name of APPEARANCE_WIDGETS){
    const item=v.widgetSizes?.[name];
    if(item&&typeof item==="object")widgetSizes[name]={width:one(item.width,["half","full"],name==="Quick Resume"?"full":"half"),height:one(item.height,["compact","normal","tall"],"normal")};
  }
  return {
    theme:one(v.theme,[...Object.keys(THEMES),"custom"],d.theme),
    accent:isHex(v.accent)?v.accent:"",
    customBackground:isHex(v.customBackground)?v.customBackground:d.customBackground,
    customPanel:isHex(v.customPanel)?v.customPanel:d.customPanel,
    background:one(v.background,["plain","solid","aurora","neon","forest","image"],d.background),
    backgroundColor:isHex(v.backgroundColor)?v.backgroundColor:d.backgroundColor,
    gradientColor:isHex(v.gradientColor)?v.gradientColor:d.gradientColor,
    gradientStrength:range(v.gradientStrength,10,70,d.gradientStrength),
    panelStyle:one(v.panelStyle,["solid","glass","outline"],d.panelStyle),
    opacity:range(v.opacity,70,100,d.opacity),radius:range(v.radius,0,28,d.radius),
    font:one(v.font,Object.keys(FONTS),d.font),fontSize:range(v.fontSize,13,18,d.fontSize),
    density:one(v.density,["compact","normal","spacious"],d.density),
    sidebarSide:one(v.sidebarSide,["left","right"],d.sidebarSide),sidebarWidth:range(v.sidebarWidth,220,320,d.sidebarWidth),
    clock:one(v.clock,["digital","analog","minimal"],d.clock),clockSize:one(v.clockSize,["compact","normal","large"],d.clockSize),
    motion:one(v.motion,["off","subtle","lively"],d.motion),
    heavyEffects:v.heavyEffects===true,animatedWallpaper:v.animatedWallpaper===true,sounds:v.sounds===true,widgetSizes
  };
}
export function validAppearance(value){
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const normalized=normalizeAppearance(value);
  return Object.keys(normalized).every(key=>{
    if(key!=="widgetSizes")return value[key]===normalized[key];
    if(!value.widgetSizes||typeof value.widgetSizes!=="object"||Array.isArray(value.widgetSizes))return false;
    return Object.keys(value.widgetSizes).every(name=>normalized.widgetSizes[name]&&value.widgetSizes[name]?.width===normalized.widgetSizes[name].width&&value.widgetSizes[name]?.height===normalized.widgetSizes[name].height);
  });
}
export function subjectStyle(record,index=0){
  return {color:isHex(record?.color)?record.color:SUBJECT_COLORS[index%SUBJECT_COLORS.length],icon:one(record?.icon,SUBJECT_ICONS,"book"),cover:one(record?.cover,COVER_STYLES,"gradient")};
}
export function validSubjectStyle(record){
  return isHex(record.color)&&SUBJECT_ICONS.includes(record.icon)&&COVER_STYLES.includes(record.cover);
}
export function widgetSize(appearance,name){
  return appearance.widgetSizes?.[name]||{width:name==="Quick Resume"?"full":"half",height:"normal"};
}
// ===== LOOK 01. BUILT-IN PALETTES AND VALIDATED SETTINGS — END =====

// ===== LOOK 02. ACCESSIBLE COLOR DERIVATION — START =====
function luminance(hex){
  const channels=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
}
export function contrastRatio(a,b){
  const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
export const contrastText=hex=>contrastRatio(hex,"#ffffff")>=contrastRatio(hex,"#000000")?"#ffffff":"#000000";
export function accentInk(accent,panel){
  if(contrastRatio(accent,panel)>=4.5)return accent;
  const target=contrastText(panel);
  const from=accent.slice(1).match(/../g).map(v=>parseInt(v,16)),to=target.slice(1).match(/../g).map(v=>parseInt(v,16));
  for(let n=1;n<=20;n++){
    const result="#"+from.map((v,i)=>Math.round(v+(to[i]-v)*n/20).toString(16).padStart(2,"0")).join("");
    if(contrastRatio(result,panel)>=4.5)return result;
  }
  return target;
}
export function paletteFor(input){
  const a=normalizeAppearance(input);
  const p=a.theme==="custom"?{bg:a.customBackground,side:a.customPanel,panel:a.customPanel,accent:"#91afff",glow:a.gradientColor,light:contrastText(a.customPanel)==="#000000"}:THEMES[a.theme];
  const accent=a.accent||p.accent;
  const pageBg=a.background==="solid"?a.backgroundColor:p.bg,lightPage=contrastText(pageBg)==="#000000";
  return {...p,accent,ink:accentInk(accent,p.panel),buttonText:accentInk(contrastText(accent),accent),text:accentInk(p.light?"#18243a":"#edf1f7",p.panel),muted:accentInk(p.light?"#4d5d72":"#b4bfd0",p.panel),pageText:accentInk(lightPage?"#172435":"#edf1f7",pageBg),pageMuted:accentInk(lightPage?"#4d5d72":"#b4bfd0",pageBg)};
}
// ===== LOOK 02. ACCESSIBLE COLOR DERIVATION — END =====
