"""Real DOCX/PPTX/TXT and binary answer attachments, filters, and backup restore."""
import os,sys,time,subprocess,io
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from docx import Document
from pptx import Presentation
from pptx.util import Inches
from PIL import Image
ROOT=Path(__file__).resolve().parents[1];PORT=18772;URL=f"http://127.0.0.1:{PORT}/"
image=io.BytesIO();Image.new("RGB",(100,80),"#88aaff").save(image,"PNG");png=image.getvalue()
word=Document();word.add_heading("Pump worksheet",1);word.add_paragraph("Hydraulic power and discharge").add_run(" bold").bold=True
table=word.add_table(rows=1,cols=2);table.cell(0,0).text="Discharge";table.cell(0,1).text="Head"
word.add_picture(io.BytesIO(png),width=__import__("docx").shared.Inches(1));wb=io.BytesIO();word.save(wb)
ppt=Presentation()
for i in range(2):
    slide=ppt.slides.add_slide(ppt.slide_layouts[6]);slide.shapes.add_textbox(Inches(1), Inches(1), Inches(5), Inches(1)).text_frame.text="Pump slide "+str(i+1)
    slide.shapes.add_picture(io.BytesIO(png),Inches(1),Inches(3),width=Inches(2))
pb=io.BytesIO();ppt.save(pb)
server=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1","--directory",str(ROOT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.5)
    with sync_playwright() as p:
        args=["--no-sandbox","--no-zygote","--single-process","--disable-gpu","--disable-dev-shm-usage"] if os.getenv("CHROMIUM_SINGLE_PROCESS") else ["--no-sandbox"]
        def device():
            b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=args,timeout=15000)
            ctx=b.new_context(accept_downloads=True,viewport={"width":1440,"height":900});page=ctx.new_page();page.set_default_timeout(15000)
            return b,ctx,page
        browser,ctx,page=device();errors=[];page.on("pageerror",lambda er:errors.append(str(er)));page.goto(URL)
        def add(btn,name):
            page.get_by_role("button",name=btn,exact=True).click();page.locator("#dialog-input").fill(name);page.locator("#dialog-submit").click()
        add("New subject","Engineering");page.locator("#app").get_by_role("link",name="Engineering",exact=True).click()
        add("New chapter","Pumps");page.locator("#app").get_by_role("link",name="Pumps",exact=True).click()
        page.locator("#open-materials").click()
        files=[{"name":"Pump.docx","mimeType":"application/vnd.openxmlformats-officedocument.wordprocessingml.document","buffer":wb.getvalue()},{"name":"Slides.pptx","mimeType":"application/vnd.openxmlformats-officedocument.presentationml.presentation","buffer":pb.getvalue()},{"name":"Notes.txt","mimeType":"text/plain","buffer":b"Study note"}]
        page.locator("#material-upload").set_input_files(files)
        expect(page.locator(".material-card")).to_have_count(3)
        page.locator('[data-material-filter="word"]').click();expect(page.locator(".material-card")).to_have_count(1)
        page.locator(".material-card").get_by_role("button",name="Open",exact=True).click()
        expect(page.locator(".word-page")).to_contain_text("Pump worksheet")
        expect(page.locator(".word-page table")).to_contain_text("Discharge")
        page.wait_for_function("document.querySelector('.word-page img')?.naturalWidth>0")
        # Image-only answer, then edit with a second image and text.
        page.locator('[data-answer-action="add"]').click();page.locator('[data-answer-field="question"]').fill("Draw pump")
        page.locator("#answer-image-upload").set_input_files({"name":"diagram.png","mimeType":"image/png","buffer":png})
        expect(page.locator("[data-draft-image]")).to_have_count(1)
        page.get_by_role("button",name="Save answer").click()
        expect(page.locator("[data-saved-image]")).to_have_count(1)
        page.wait_for_function("document.querySelector('[data-saved-image]')?.naturalWidth>0")
        page.locator('[data-answer-action="edit"]').click();page.locator('[data-answer-field="answer"]').fill("Diagram answer")
        page.locator("#answer-image-upload").set_input_files({"name":"detail.png","mimeType":"image/png","buffer":png})
        page.get_by_role("button",name="Save answer").click()
        expect(page.locator("[data-saved-image]")).to_have_count(2)
        page.locator("#open-materials").click();page.locator('[data-material-filter="all"]').click()
        page.locator(".material-card").filter(has_text="Slides.pptx").get_by_role("button",name="Open",exact=True).click()
        expect(page.locator(".office-slide")).to_have_count(2);expect(page.locator(".office-slide").first).to_contain_text("Pump slide 1")
        expect(page.locator(".office-slide").last).to_contain_text("Pump slide 2")
        page.locator('[data-doc-filter="word"]').click();expect(page.locator(".word-page")).to_be_visible();expect(page.locator(".ppt-page").first).not_to_be_visible();expect(page.locator("[data-saved-image]")).to_have_count(2)
        page.locator('[data-doc-filter="all"]').click();expect(page.locator(".ppt-page").first).to_be_visible()
        page.locator("#open-materials").click();page.locator(".material-card").filter(has_text="Notes.txt").get_by_role("button",name="Open",exact=True).click();expect(page.locator(".text-page")).to_have_text("Study note")
        expect(page.locator('[data-tool="search"]')).to_be_disabled()
        print("PASS: real DOCX text, table and image; PPTX ordered slides; text preview; filters; image-only and multiple-image answers")
        page.locator("[data-nav=storage]").click()
        with page.expect_download() as d:page.locator("#export-backup").click()
        backup=d.value.path()
        second,other,target=device();target.goto(URL+"#/storage")
        target.locator("#backup-file").set_input_files(str(backup))
        expect(target.locator("#dialog-title")).to_have_text("Restore workspace?")
        with target.expect_download():target.locator("#dialog-submit").click()
        expect(target.locator("#dialog-title")).to_have_text("Confirm replacement");target.locator("#dialog-submit").click()
        target.wait_for_function("""async()=>{const {readSnapshot}=await import('./storage/database.js');const s=await readSnapshot();return s.records.filter(r=>r.type==='answer-image').length===2&&s.files.length===5}""")
        target.locator("[data-nav=home]").click();target.locator("#app").get_by_role("link",name="Engineering",exact=True).click();target.locator("#app").get_by_role("link",name="Pumps",exact=True).click()
        target.wait_for_function("navigator.serviceWorker.controller!==null",timeout=30000);other.set_offline(True);target.reload(wait_until="domcontentloaded")
        target.locator('[data-doc-filter="word"]').click();expect(target.locator(".word-page")).to_contain_text("Pump worksheet");expect(target.locator("[data-saved-image]")).to_have_count(2)
        target.locator('[data-answer-action="edit"]').click();target.locator('[data-answer-action="remove-image"]').first.click();target.get_by_role("button",name="Save answer").click();expect(target.locator("[data-saved-image]")).to_have_count(1)
        target.locator('[data-answer-action="delete"]').click();target.locator("#dialog-submit").click();expect(target.locator("[data-saved-image]")).to_have_count(0)
        target.wait_for_function("""async()=>{const {readSnapshot}=await import('./storage/database.js');let s=await readSnapshot();return !s.records.some(r=>r.type==='answer-image')&&s.files.length===3}""")
        print("PASS: backup restore, offline Word and answer image reading, edit and cascading removal")
        assert not errors,errors
        second.close();browser.close()
finally:
    server.terminate();server.wait()
