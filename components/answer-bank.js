// ===== ANSWER 01. DOCUMENT-SPECIFIC ANSWER BANK — START =====
import { createRecord, updateRecord } from "../storage/database.js";
import { escapeHTML as e, confirmAction, toast } from "./ui.js";
import { icon } from "./icons.js";

export class AnswerBank {
  constructor(host, chapterId, api) {
    this.host=host;this.chapterId=chapterId;this.api=api;
    this.active=null;this.drafts=new Map();this.disposed=false;this.busy=false;
    host.addEventListener("click",event=>this.click(event));
    host.addEventListener("input",event=>{
      const draft=this.drafts.get(this.active?.id);
      if(draft&&event.target.dataset.answerField)draft[event.target.dataset.answerField]=event.target.value;
    });
    host.addEventListener("submit",event=>{if(event.target.id==="answer-form"){event.preventDefault();this.save();}});
  }
  setDocument(pane) {
    if(this.active&&this.active.id===pane?.material.id)return;
    this.active=pane?.material?.kind==="video"?null:pane?.material||null;this.render();
  }
  refreshName(material){if(this.active?.id===material.id){this.active=material;this.render();}}
  entries(){return this.api.all("answer").filter(a=>a.materialId===this.active?.id);}
  render() {
    if(this.disposed)return;
    const material=this.active;
    if(!material){this.host.innerHTML='<p class="muted small">Select an open PDF or image to access its answer bank.</p>';return;}
    const draft=this.drafts.get(material.id);
    const entries=this.entries();
    this.host.innerHTML=`<div class="answer-bank-heading"><p class="answer-document-name" title="${e(material.name)}">${e(material.name)}</p><button type="button" class="button secondary small-button" data-answer-action="add">${icon("plus",15)} Add answer</button></div>
      ${draft?`<form id="answer-form" class="answer-form">
        <label>Question<textarea data-answer-field="question" rows="2" required placeholder="Enter the question">${e(draft.question)}</textarea></label>
        <label>Page (optional)<input type="number" data-answer-field="page" min="1" step="1" value="${e(draft.page)}"></label>
        <label>Answer<textarea data-answer-field="answer" rows="4" required placeholder="Write your answer">${e(draft.answer)}</textarea></label>
        <div class="material-actions"><button type="submit" class="button primary small-button">Save answer</button><button type="button" class="button secondary small-button" data-answer-action="cancel">Cancel</button></div>
      </form>`:""}
      <div class="answer-entries">${entries.map(entry=>`<article class="answer-entry" data-answer-id="${e(entry.id)}">
        <div class="answer-entry-head"><strong>${e(entry.question)}</strong><div class="icon-actions">
          <button class="icon-button" type="button" data-answer-action="edit" data-id="${e(entry.id)}" aria-label="Edit answer" title="Edit answer">${icon("pencil",16)}</button>
          <button class="icon-button" type="button" data-answer-action="delete" data-id="${e(entry.id)}" aria-label="Delete answer" title="Delete answer">${icon("trash",16)}</button>
        </div></div>
        <p class="answer-text">${e(entry.answer)}</p>
        ${entry.page?`<button class="page-reference" type="button" data-answer-action="jump" data-id="${e(entry.id)}">Page ${entry.page}</button>`:""}
      </article>`).join("")||'<p class="muted small">No answers saved for this document yet.</p>'}</div>`;
  }
  async click(event) {
    const button=event.target.closest("[data-answer-action]");if(!button||!this.active||this.disposed||this.busy)return;
    const id=this.active.id;
    const entry=this.entries().find(a=>a.id===button.dataset.id);
    switch(button.dataset.answerAction){
      case "add":
        if(!this.drafts.has(id))this.drafts.set(id,{question:"",answer:"",page:String(this.api.page()||1),id:null});
        this.render();this.host.querySelector("[data-answer-field=question]")?.focus();break;
      case "cancel":this.drafts.delete(id);this.render();break;
      case "edit":
        if(entry){this.drafts.set(id,{id:entry.id,question:entry.question,answer:entry.answer,page:entry.page?String(entry.page):""});this.render();}break;
      case "jump":if(entry?.page)this.api.jump(entry.page);break;
      case "delete":
        if(!entry)break;
        this.busy=true;
        try{
          if(await confirmAction("Delete answer?","Only this saved answer will be deleted.")&&!this.disposed){
            await this.api.commit({remove:[entry.id]});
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
    if(!draft||!draft.question.trim()||!draft.answer.trim()){toast("Enter both a question and an answer.",true);return;}
    const page=draft.page===""?null:Number(draft.page);
    const count=this.api.count();
    if(page!==null&&(!Number.isInteger(page)||page<1||(count&&page>count))){toast("Enter a valid page in this document.",true);return;}
    const fields={chapterId:this.chapterId,materialId:id,question:draft.question.trim(),answer:draft.answer.trim(),page};
    const prev=this.entries().find(a=>a.id===draft.id);
    const record=prev?updateRecord(prev,fields):createRecord("answer",fields);
    this.busy=true;
    try{await this.api.commit({put:[record]});this.drafts.delete(id);this.render();toast("Answer saved");}
    catch(error){toast("Answer could not be saved. "+error.message,true);}
    finally{this.busy=false;}
  }
  forget(materialId){this.drafts.delete(materialId);}
  dispose(){this.disposed=true;this.drafts.clear();}
}
// ===== ANSWER 01. DOCUMENT-SPECIFIC ANSWER BANK — END =====
