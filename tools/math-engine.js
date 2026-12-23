// ===== MATH 01. SAFE SCIENTIFIC EXPRESSION PARSER — START =====
// Arithmetic is parsed directly. No eval(), Function() or JavaScript execution.
const FUNCTIONS=new Set(["sin","cos","tan","asin","acos","atan","sqrt","abs","ln","log","exp","floor","ceil","round","min","max","pow"]);
const NUMBER=/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i;
export function evaluateMath(expression,{degrees=true,x=0,ans=0}={}){
  const source=String(expression).replace(/π/g,"pi").replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/\s+/g,"");
  if(!source||source.length>400)throw new Error("Enter a valid expression of up to 400 characters.");
  const tokens=[];let pos=0;
  while(pos<source.length){
    const rest=source.slice(pos);const num=rest.match(NUMBER);
    if(num){tokens.push({kind:"number",value:Number(num[0])});pos+=num[0].length;continue;}
    const word=rest.match(/^[a-z]+/i);
    if(word){tokens.push({kind:"name",value:word[0].toLowerCase()});pos+=word[0].length;continue;}
    const c=source[pos++];
    if("+-*/^%!,()".includes(c))tokens.push({kind:c,value:c});
    else throw new Error("Unsupported symbol "+c);
  }
  let at=0;
  const peek=()=>tokens[at]?.kind;
  const take=kind=>{if(peek()===kind){at++;return true;}return false;};
  const require=kind=>{if(!take(kind))throw new Error("Expected "+kind);};
  const angle=degrees?Math.PI/180:1;
  const call=(name,values)=>{
    if(["min","max"].includes(name)){if(!values.length)throw new Error("Enter at least one value.");return Math[name](...values);}
    if(name==="pow"){if(values.length!==2)throw new Error("pow needs two values.");return Math.pow(...values);}
    if(values.length!==1)throw new Error(name+" needs one value.");
    const v=values[0];
    if(["sin","cos","tan"].includes(name))return Math[name](v*angle);
    if(["asin","acos","atan"].includes(name))return Math[name](v)/angle;
    if(name==="ln")return Math.log(v);
    if(name==="log")return Math.log10(v);
    return Math[name](v);
  };
  function primary(){
    if(take("(")){const v=expr();require(")");return v;}
    const token=tokens[at++];
    if(!token)throw new Error("Incomplete expression");
    if(token.kind==="number")return token.value;
    if(token.kind==="name"){
      if(token.value==="pi")return Math.PI;
      if(token.value==="e")return Math.E;
      if(token.value==="x")return x;
      if(token.value==="ans")return ans;
      if(!FUNCTIONS.has(token.value))throw new Error("Unknown function or constant "+token.value);
      require("(");const values=[expr()];while(take(","))values.push(expr());require(")");return call(token.value,values);
    }
    throw new Error("Unexpected "+token.value);
  }
  function postfix(){
    let v=primary();
    while(take("!")){
      if(!Number.isInteger(v)||v<0||v>170)throw new Error("Factorial needs an integer from 0 to 170.");
      let f=1;for(let i=2;i<=v;i++)f*=i;v=f;
    }
    return v;
  }
  function power(){const v=postfix();return take("^")?Math.pow(v,unary()):v;}
  function unary(){if(take("+"))return unary();if(take("-"))return -unary();return power();}
  function term(){
    let v=unary();
    while(true){
      if(take("*"))v*=unary();
      else if(take("/"))v/=unary();
      else if(take("%"))v%=unary();
      else if(["name","("].includes(peek()))v*=unary();
      else break;
    }
    return v;
  }
  function expr(){let v=term();while(true){if(take("+"))v+=term();else if(take("-"))v-=term();else break;}return v;}
  const result=expr();
  if(at!==tokens.length)throw new Error("Unexpected "+tokens[at].value);
  if(!Number.isFinite(result))throw new Error("Result is undefined or outside the supported range.");
  return Object.is(result,-0)?0:result;
}
export function formatNumber(value){return Number.isFinite(value)?Number(value.toPrecision(12)).toString():"—";}
// ===== MATH 01. SAFE SCIENTIFIC EXPRESSION PARSER — END =====

// ===== MATH 02. ENGINEERING UNIT DEFINITIONS — START =====
// Values are multipliers (and, for temperature, offsets) to SI base units.
export const UNIT_GROUPS={
  Length:{"mm":.001,"cm":.01,"m":1,"km":1000,"in":.0254,"ft":.3048},
  Area:{"mm²":1e-6,"cm²":1e-4,"m²":1,"in²":.00064516,"ft²":.09290304},
  Volume:{"mL":1e-6,"L":.001,"m³":1,"cm³":1e-6,"ft³":.028316846592},
  Mass:{"g":.001,"kg":1,"tonne":1000,"lb":.45359237},
  Time:{"s":1,"min":60,"h":3600,"day":86400},
  Force:{"N":1,"kN":1000,"kgf":9.80665,"lbf":4.4482216152605},
  Pressure:{"Pa":1,"kPa":1000,"MPa":1e6,"bar":1e5,"atm":101325,"psi":6894.757293168,"N/mm²":1e6},
  Torque:{"N·m":1,"N·mm":.001,"kN·m":1000,"lbf·ft":1.3558179483314},
  Energy:{"J":1,"kJ":1000,"MJ":1e6,"Wh":3600,"kWh":3.6e6,"cal":4.184},
  Power:{"W":1,"kW":1000,"MW":1e6,"hp (mechanical)":745.699871582},
  Speed:{"m/s":1,"km/h":1/3.6,"ft/s":.3048,"mph":.44704},
  "Volume flow":{"m³/s":1,"m³/h":1/3600,"L/s":.001,"L/min":.001/60},
  Density:{"kg/m³":1,"g/cm³":1000,"kg/L":1000},
  "Dynamic viscosity":{"Pa·s":1,"mPa·s":.001,"cP":.001},
  Angle:{"rad":1,"deg":Math.PI/180},
  Temperature:{"°C":[1,273.15],"K":[1,0],"°F":[5/9,273.15-32*5/9]}
};
export function convertUnit(category,value,from,to){
  const units=UNIT_GROUPS[category];
  if(!units||!(from in units)||!(to in units)||!Number.isFinite(value))throw new Error("Enter a valid value.");
  const multiplier=key=>Array.isArray(units[key])?units[key]:[units[key],0];
  const [a,b]=multiplier(from),[c,d]=multiplier(to);
  const result=(value*a+b-d)/c;
  if(!Number.isFinite(result))throw new Error("Value is out of range.");
  return result;
}
// ===== MATH 02. ENGINEERING UNIT DEFINITIONS — END =====
