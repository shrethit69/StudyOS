// ===== RENDER 01. SHARED PDF JOB BUDGET — START =====
// A fair queue across documents: at most two expensive renders/text layers
// throughout the entire app, not two for every opened PDF.
export class RenderQueue{
  constructor(limit=2){this.limit=limit;this.running=0;this.waiting=new Set();this.scheduled=false;}
  request(pane){this.waiting.add(pane);this.schedule();}
  drop(pane){this.waiting.delete(pane);}
  schedule(){
    if(this.scheduled)return;
    this.scheduled=true;queueMicrotask(()=>{this.scheduled=false;this.drain();});
  }
  drain(){
    while(this.running<this.limit&&this.waiting.size){
      const pane=this.waiting.values().next().value;this.waiting.delete(pane);
      const job=pane.nextRender();
      if(!job)continue;
      this.running++;
      // Place the pane at the back; other visible panes get a turn first.
      this.waiting.add(pane);
      Promise.resolve(job).finally(()=>{this.running--;this.schedule();});
    }
  }
}
export const pdfRenderQueue=new RenderQueue(2);
// ===== RENDER 01. SHARED PDF JOB BUDGET — END =====
