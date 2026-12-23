"""Drawing in actual PDFs, history, zoom/rotation, document isolation, backup and offline."""
import os,sys,time,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import fitz
ROOT=Path(__file__).resolve().parents[1];PORT=18774;URL=f"http://127.0.0.1:{PORT}/"
def pdf(name,count):
    doc=fitz.open()
    for i in range(count):
        p=doc.new_page(width=400,height=560);p.insert_text((32,50),name+" "+str(i+1))
    result={"name":name+".pdf","mimeType":"application/pdf","buffer":doc.tobytes()};doc.close();return result
server=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1","--directory",str(ROOT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.4)
    with sync_playwright() as p:
        args=["--no-sandbox"]+(["--no-zygote","--single-process","--disable-gpu","--disable-dev-shm-usage"] if os.getenv("CHROMIUM_SINGLE_PROCESS") else [])
        browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=args)
        ctx=browser.new_context(viewport={"width":1440,"height":900},accept_downloads=True,has_touch=True)
        page=ctx.new_page();page.set_default_timeout(15000);expect.set_options(timeout=15000);errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)));page.goto(URL)
        def add(btn,name):
            page.get_by_role("button",name=btn,exact=True).click();page.locator("#dialog-input").fill(name);page.locator("#dialog-submit").click()
        add("New subject","Mechanical");page.locator("#app").get_by_role("link",name="Mechanical",exact=True).click()
        add("New chapter","Drawings");page.locator("#app").get_by_role("link",name="Drawings",exact=True).click()
        chapter_url=page.url
        page.locator("#open-materials").click();page.locator("#material-upload").set_input_files([pdf("Long",360),pdf("Other",3)])
        expect(page.locator(".material-card")).to_have_count(2)
        def open_pdf(name):
            page.locator(".material-card").filter(has_text=name+".pdf").get_by_role("button",name="Open",exact=True).click()
        open_pdf("Long")
        pane=page.locator(".document-pane").filter(has_text="Long.pdf")
        expect(pane.locator(".document-page-label")).to_have_text("1 / 360")
        page.locator('[data-tool="fit-page"]').click()
        layer=pane.locator('[data-page="1"] .ink-layer')
        expect(layer).to_be_visible()
        assert pane.locator("canvas").count()<10
        expect(page.locator("#ink-toolbox")).to_be_hidden()
        page.locator("#ink-toggle").click();expect(page.locator("#ink-toolbox")).to_be_visible()
        expect(layer).to_have_attribute("data-mode","pen")
        page.locator("#ink-color").evaluate("(el)=>{el.value='#00aaff';el.dispatchEvent(new Event('input',{bubbles:true}))}")
        page.locator("#ink-width").fill("8")
        expect(page.locator("#ink-width-label")).to_have_text("8")
        def draw():
            r=layer.bounding_box();x=r["x"]+r["width"]*.3;y=r["y"]+r["height"]*.3
            page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+35,y+20,steps=8);page.mouse.up()
        # Allow the fit-page layout to settle after opening the toolbox.
        page.wait_for_timeout(350)
        draw()
        expect(layer.locator("path[data-ink-id]")).to_have_count(1)
        expect(layer.locator("path[data-ink-id]")).to_have_attribute("stroke","#00aaff")
        page.locator('[data-ink-action="undo"]').click();expect(layer.locator("path")).to_have_count(0)
        page.locator('[data-ink-action="redo"]').click();expect(layer.locator("path")).to_have_count(1)
        page.locator('[data-ink-mode="eraser"]').click();draw();expect(layer.locator("path")).to_have_count(0)
        page.locator('[data-ink-action="undo"]').click();expect(layer.locator("path")).to_have_count(1)
        # A touch tap draws a dot.
        page.locator('[data-ink-mode="pen"]').click()
        r=layer.bounding_box();page.touchscreen.tap(r["x"]+r["width"]*.6,r["y"]+r["height"]*.5)
        expect(layer.locator("path")).to_have_count(2)
        page.locator('[data-ink-mode="off"]').click();expect(layer).to_have_attribute("data-mode","off")
        page.locator("#ink-close").click();expect(page.locator("#ink-toolbox")).to_be_hidden()
        page.locator('[data-tool="rotate"]').click();expect(layer.locator("path")).to_have_count(2)
        page.locator('[data-tool="zoom-in"]').click();expect(layer.locator("path")).to_have_count(2)
        page.locator("#page-input").fill("360");page.locator('[data-tool="jump"]').click()
        expect(pane.locator('[data-page="360"] .ink-layer')).to_be_visible()
        expect(pane.locator('[data-page="360"] .ink-layer path')).to_have_count(0)
        assert pane.locator("canvas").count()<10
        page.locator("#open-materials").click();open_pdf("Other")
        other=page.locator(".document-pane").filter(has_text="Other.pdf");expect(other.locator(".ink-layer").first).to_be_visible()
        expect(other.locator(".ink-layer path")).to_have_count(0)
        page.locator("#ink-toggle").click()
        expect(other.locator(".ink-layer").first).to_have_attribute("data-mode","pen")
        page.locator("#ink-close").click()
        # Reload and reopen the original page.
        page.reload();expect(other.locator(".ink-layer").first).to_be_visible()
        pane.locator(".document-select").click();page.locator('[data-tool="fit-page"]').click()
        page.locator("#page-input").fill("1");page.locator('[data-tool="jump"]').click()
        expect(layer.locator("path")).to_have_count(2)
        print("PASS: pen, touch, thickness/color, erase, undo/redo, scroll mode, rotation, zoom, 360-page lazy rendering, per-file/per-page persistence.")
        page.locator("[data-nav=storage]").click()
        with page.expect_download() as d:page.locator("#export-backup").click()
        backup=d.value.path()
        page.goto(chapter_url);expect(layer.locator("path")).to_have_count(2)
        page.locator("#ink-toggle").click();page.locator('[data-ink-action="clear"]').click();page.locator("#dialog-submit").click()
        expect(layer.locator("path")).to_have_count(0)
        # Restore the earlier snapshot, overwriting cleared ink.
        page.locator("[data-nav=storage]").click();page.locator("#backup-file").set_input_files(str(backup))
        expect(page.locator("#dialog-title")).to_have_text("Restore workspace?")
        with page.expect_download():page.locator("#dialog-submit").click()
        expect(page.locator("#dialog-title")).to_have_text("Confirm replacement");page.locator("#dialog-submit").click()
        page.wait_for_function("async()=>{const {readSnapshot}=await import('./storage/database.js');return (await readSnapshot()).records.filter(r=>r.type==='ink').length===2}")
        page.goto(chapter_url);expect(layer.locator("path")).to_have_count(2)
        page.wait_for_function("!!navigator.serviceWorker.controller")
        ctx.set_offline(True);page.reload();expect(layer.locator("path")).to_have_count(2)
        page.locator("#open-materials").click()
        page.locator(".material-card").filter(has_text="Long.pdf").get_by_role("button",name="Delete Long.pdf").click()
        page.locator("#dialog-submit").click()
        expect(page.locator(".material-card").filter(has_text="Long.pdf")).to_have_count(0)
        page.wait_for_function("async()=>{const {readSnapshot}=await import('./storage/database.js');return !(await readSnapshot()).records.some(r=>r.type==='ink')}")
        assert not errors,errors
        print("PASS: clear page, snapshot overwrite restore, offline drawing display and material deletion cascade; no page errors.")
        browser.close()
finally:
    server.terminate();server.wait()
