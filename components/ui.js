// ===== UI 01. SAFE TEXT & REUSABLE CONTROLS — START =====
import { icon } from "./icons.js";
export const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
export function button(action, label, symbol, style="secondary", id="") {
  return '<button class="button '+style+'" data-action="'+escapeHTML(action)+'"'+(id?' data-id="'+escapeHTML(id)+'"':'')+'>'+ (symbol?icon(symbol,17):"") + '<span>'+escapeHTML(label)+'</span></button>';
}
export function iconButton(action, label, symbol, id="") {
  return '<button class="icon-button" data-action="'+escapeHTML(action)+'" data-id="'+escapeHTML(id)+'" aria-label="'+escapeHTML(label)+'" title="'+escapeHTML(label)+'">'+icon(symbol,18)+'</button>';
}
export const localDate = (date = new Date()) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
export const formatDate = date => new Intl.DateTimeFormat(undefined,{weekday:"long",month:"long",day:"numeric"}).format(date);
// ===== UI 01. SAFE TEXT & REUSABLE CONTROLS — END =====

// ===== UI 02. CUSTOM DIALOGS — START =====
const dialog = document.querySelector("#dialog");
const form = document.querySelector("#dialog-form");
const input = document.querySelector("#dialog-input");
const label = document.querySelector("#dialog-label");
const error = document.querySelector("#dialog-error");
const message = document.querySelector("#dialog-message");
const submit = document.querySelector("#dialog-submit");
let resolveDialog;
let mode;
let validate;
function finish(value) {
  if (dialog.open) dialog.close();
  const resolve = resolveDialog;
  resolveDialog = null;
  resolve?.(value);
}
document.querySelector("#dialog-close").addEventListener("click",()=>finish(null));
document.querySelector("#dialog-cancel").addEventListener("click",()=>finish(null));
dialog.addEventListener("cancel",e=>{e.preventDefault();finish(null);});
form.addEventListener("submit",e=>{
  e.preventDefault();
  if (mode === "confirm") return finish(true);
  const value = input.value.trim();
  const invalid = !value ? "Enter a name." : validate?.(value);
  if (invalid) { error.textContent=invalid; error.hidden=false; input.focus(); return; }
  finish(value);
});
export function askName({ title, initial="", field="Name", check }) {
  if (dialog.open) return Promise.resolve(null);
  mode="name"; validate=check;
  document.querySelector("#dialog-title").textContent=title;
  label.hidden=false; label.textContent=field; input.hidden=false; input.value=initial;
  message.hidden=true; error.hidden=true; submit.textContent="Save"; submit.className="button primary";
  dialog.showModal(); input.focus(); input.select();
  return new Promise(resolve=>{resolveDialog=resolve;});
}
export function confirmAction(title, detail, labelText="Delete") {
  if (dialog.open) return Promise.resolve(null);
  mode="confirm"; validate=null;
  document.querySelector("#dialog-title").textContent=title;
  label.hidden=true; input.hidden=true; message.hidden=false; message.textContent=detail;
  error.hidden=true; submit.textContent=labelText; submit.className="button danger";
  dialog.showModal(); document.querySelector("#dialog-cancel").focus();
  return new Promise(resolve=>{resolveDialog=resolve;});
}
// ===== UI 02. CUSTOM DIALOGS — END =====

// ===== UI 03. STATUS NOTIFICATIONS — START =====
let toastTimer;
export function toast(message, isError=false) {
  const el = document.querySelector("#toast");
  clearTimeout(toastTimer); el.textContent=message; el.hidden=false;
  el.classList.toggle("toast-error",isError);
  toastTimer=setTimeout(()=>{el.hidden=true;},isError?8000:3000);
}
// ===== UI 03. STATUS NOTIFICATIONS — END =====
