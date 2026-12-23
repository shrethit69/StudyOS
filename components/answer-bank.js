// ===== ANSWER 01. DOCUMENT-SPECIFIC ANSWER BANK — START =====
import { createRecord, updateRecord, readMaterialFile } from "../storage/database.js";
import { escapeHTML as e, confirmAction, toast } from "./ui.js";
import {identifyFile} from "../storage/material-types.js";
import { icon } from "./icons.js";

export class AnswerBank {
  constructor(host, chapterId, api) {
    this.host=host;this.chapterId=chapterId;this.api=api;
    this.active=null;this.drafts=new Map();this.disposed=false;this.busy=false;this.urls=[];this.renderVersion=0;
    host.addEventListener("click",event=>this.click(event));
    host.addEventListener("input",event=>{
      const draft=this.drafts.get(this.active?.id);
      if(draft&&event.target.dataset.answerField)draft[event.target.dataset.answerField]=event.target.value;
    });
    host.addEventListener("change",event=>{
      if(event.target.id!=="answer-image-upload"||!this.active||this.busy)return;
      const draft=this.drafts.get(this.active.id);if(!draft)return;
      for(const f of event.target.files){
        const info=identifyFile(f);
        if(info?.kind!=="image"||!f.size||f.size>20*1024*1024){toast("Choose a supported image no larger than 20 MB.",true);continue;}
        if(draft.images.length>=8){toast("Up to eight images per answer.",true);break;}
        draft.images.push({name:f.name,mime:info.mime,size:f.size,blob:f.slice(0,f.size,info.mime)});
      }
      this.render();
    });
    host.addEventListener("submit",event=>{if(event.target.id==="answer-form"){event.preventDefault();this.save();}});
  }
  setDocument(pane) {
    if(this.active&&this.active.id===pane?.material.id)return;
    this.active=pane?.material?.kind==="video"?null:pane?.material||null;this.render();
  }
  refreshName(material){if(this.active?.id===material.id){this.active=material;this.render();}}
  entries(){return this.api.all("answer").filter(a=>a.materialId===this.active?.id);}
  images(answerId){return this.api.all("answer-image").filter(a=>a.answerId===answerId);}
  releaseURLs(){this.renderVersion++;for(const url of this.urls)URL.revokeObjectURL(url);this.urls=[];}
  render() {
    if(this.disposed)return;
    this.releaseURLs();const generation=this.renderVersion;
    const material=this.active;
    if(!material){this.host.innerHTML='<p class="muted small">Select an open document or image to access its answer bank.</p>';return;}
    const draft=this.drafts.get(material.id);
    const entries=this.entries();
    this.host.innerHTML=`<div class="answer-bank-heading"><p class="answer-document-name" title="${e(material.name)}">${e(material.name)}</p><button type="button" class="button secondary small-button" data-answer-action="add">${icon("plus",15)} Add answer</button></div>
      ${draft?`<form id="answer-form" class="answer-form">
        <label>Question<textarea data-answer-field="question" rows="2" required placeholder="Enter the question">${e(draft.question)}</textarea></label>
        <label>Page (optional)<input type="number" data-answer-field="page" min="1" step="1" value="${e(draft.page)}"></label>
        <label>Answer<textarea data-answer-field="answer" rows="4" placeholder="Write your answer or attach an image">${e(draft.answer)}</textarea></label>
        <label>Answer images<input id="answer-image-upload" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif" multiple></label>
        <div class="answer-image-drafts">${draft.images.map((img,i)=>`<div class="answer-image-draft"><img alt="${e(img.name)}" data-draft-image="${i}"><span>${e(img.name)}</span><button type="button" class="button secondary small-button" data-answer-action="remove-image" data-index="${i}">Remove</button></div>`).join("")}</div>
        <div class="material-actions"><button type="submit" class="button primary small-button">Save answer</button><button type="button" class="button secondary small-button" data-answer-action="cancel">Cancel</button></div>
      </form>`:""}
      <div class="answer-entries">${entries.map(entry=>`<article class="answer-entry" data-answer-id="${e(entry.id)}">
        <div class="answer-entry-head"><strong>${e(entry.question)}</strong><div class="icon-actions">
          <button class="icon-button" type="button" data-answer-action="edit" data-id="${e(entry.id)}" aria-label="Edit answer" title="Edit answer">${icon("pencil",16)}</button>
          <button class="icon-button" type="button" data-answer-action="delete" data-id="${e(entry.id)}" aria-label="Delete answer" title="Delete answer">${icon("trash",16)}</button>
        </div></div>
        <p class="answer-text">${e(entry.answer)}</p><div class="answer-saved-images">${this.images(entry.id).map(img=>`<img alt="${e(img.name)}" loading="lazy" data-saved-image="${e(img.id)}">`).join("")}</div>
        ${entry.page?`<button class="page-reference" type="button" data-answer-action="jump" data-id="${e(entry.id)}">Page ${entry.page}</button>`:""}
      </article>`).join("")||'<p class="muted small">No answers saved for this document yet.</p>'}</div>`;
    // Binary files stay separate from text records; URLs only exist while visible.
    const display=async(el,blob)=>{
      if(!blob||this.disposed||generation!==this.renderVersion||!el.isConnected)return;
      const url=URL.createObjectURL(blob);this.urls.push(url);el.src=url;
    };
    for(const el of this.host.querySelectorAll("[data-saved-image]"))readMaterialFile(el.dataset.savedImage).then(blob=>display(el,blob)).catch(()=>{});
    for(const el of this.host.querySelectorAll("[data-draft-image]")){
      const img=draft.images[Number(el.dataset.draftImage)];if(img.blob)display(el,img.blob);else readMaterialFile(img.id).then(blob=>display(el,blob)).catch(()=>{});
    }
  }
  async click(event) {
    const button=event.target.closest("[data-answer-action]");if(!button||!this.active||this.disposed||this.busy)return;
    const id=this.active.id;
    const entry=this.entries().find(a=>a.id===button.dataset.id);
    switch(button.dataset.answerAction){
      case "add":
        if(!this.drafts.has(id))this.drafts.set(id,{question:"",answer:"",page:String(this.api.page()||1),id:null,images:[]});
        this.render();this.host.querySelector("[data-answer-field=question]")?.focus();break;
      case "remove-image":{const draft=this.drafts.get(id);if(draft){draft.images.splice(Number(button.dataset.index),1);this.render();}break;}
      case "cancel":this.drafts.delete(id);this.render();break;
      case "edit":
        if(entry){this.drafts.set(id,{id:entry.id,question:entry.question,answer:entry.answer,page:entry.page?String(entry.page):"",images:this.images(entry.id).map(img=>({...img}))});this.render();}break;
      case "jump":if(entry?.page)this.api.jump(entry.page);break;
      case "delete":
        if(!entry)break;
        this.busy=true;
        try{
          if(await confirmAction("Delete answer?","Only this saved answer will be deleted.")&&!this.disposed){
            const images=this.images(entry.id).map(img=>img.id);
            await this.api.commit({remove:[entry.id,...images],removeFiles:images});
            if(this.drafts.get(id)?.id===entry.id)this.drafts.delete(id);
            this.render();toast("Answer deleted");
          }
        }catch(error){toast("Could not delete answer. "+error.message,true);}
        finally{this.busy=false;}break;
    }
  }
  async save() {
    if(this.busy||this.disposed||!this.active)return;
    const id=this.active.id;
    const draft=this.drafts.get(id);
    if(!draft||!draft.question.trim()||(!draft.answer.trim()&&!draft.images.length)){toast("Enter a question and a text or image answer.",true);return;}
    const page=draft.page===""?null:Number(draft.page);
    const count=this.api.count();
    if(page!==null&&(!Number.isInteger(page)||page<1||(count&&page>count))){toast("Enter a valid page in this document.",true);return;}
    const fields={chapterId:this.chapterId,materialId:id,question:draft.question.trim(),answer:draft.answer.trim(),page};
    const prev=this.entries().find(a=>a.id===draft.id);
    const record=prev?updateRecord(prev,fields):createRecord("answer",fields);
    this.busy=true;
    try{
      const retained=new Set(draft.images.filter(x=>x.id).map(x=>x.id));
      const remove=this.images(record.id).filter(x=>!retained.has(x.id)).map(x=>x.id);
      const additions=[],putFiles=[];
      for(const img of draft.images.filter(x=>x.blob)){
        const imageRecord=createRecord("answer-image",{chapterId:this.chapterId,materialId:id,answerId:record.id,name:img.name,mime:img.mime,size:img.size});
        additions.push(imageRecord);putFiles.push({id:imageRecord.id,blob:img.blob});
      }
      await this.api.commit({put:[record,...additions],putFiles,remove,removeFiles:remove});this.drafts.delete(id);this.render();toast("Answer saved");}
    catch(error){toast("Answer could not be saved. "+error.message,true);}
    finally{this.busy=false;}
  }
  forget(materialId){this.drafts.delete(materialId);}
  dispose(){this.disposed=true;this.releaseURLs();this.drafts.clear();}
}
// ===== ANSWER 01. DOCUMENT-SPECIFIC ANSWER BANK — END =====
