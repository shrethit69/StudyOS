"""Developer integration test for Phase 2; requires Playwright, Chromium, PyMuPDF and Pillow."""
import io
import os
from pathlib import Path
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright, expect
import fitz
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
PORT=18767
URL=f"http://127.0.0.1:{PORT}/"
def pdf_file(name,pages,word):
    doc=fitz.open()
    for n in range(1,pages+1):
        page=doc.new_page(width=400,height=560)
        page.insert_text((35,55),f"{name} page {n}",fontsize=18)
        page.insert_text((35,90),word if n==3 else "StudyOS notes",fontsize=12)
    data=doc.tobytes();doc.close()
    return {"name":name+".pdf","mimeType":"application/pdf","buffer":data}
def image_file():
    buf=io.BytesIO();Image.new("RGB",(320,200),"#7799cc").save(buf,"PNG")
    return {"name":"diagram.png","mimeType":"image/png","buffer":buf.getvalue()}
server=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1","--directory",str(ROOT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.4)
    with sync_playwright() as p:
        options={"args":["--no-sandbox"]}
        if os.getenv("CHROMIUM_PATH"):options["executable_path"]=os.environ["CHROMIUM_PATH"]
        browser=p.chromium.launch(**options)
        page=browser.new_page(viewport={"width":1440,"height":900})
        page.set_default_timeout(12000)
        expect.set_options(timeout=12000)
        errors=[]
        page.on("pageerror",lambda err:errors.append(str(err)))
        page.on("console",lambda msg:print("BROWSER:",msg.text) if msg.type=="error" else None)
        page.goto(URL)
        def add(name,value):
            page.get_by_role("button",name=name,exact=True).click()
            page.locator("#dialog-input").fill(value)
            page.locator("#dialog-submit").click()
        def card(name):return page.locator(".material-card").filter(has_text=name)
        def pane(name):return page.locator(".document-pane").filter(has_text=name)
        def open_material(name):
            card(name).get_by_role("button",name="Open",exact=True).click()
            expect(pane(name)).to_be_visible()
        add("New subject","FMM")
        page.locator("#app").get_by_role("link",name="FMM",exact=True).click()
        add("New chapter","Turbines")
        page.locator("#app").get_by_role("link",name="Turbines",exact=True).click()
        expect(page.get_by_role("heading",name="Turbines")).to_be_visible()
        page.locator("#chapter-notes").fill("Chapter note stays independent")
        expect(page.locator("#note-status")).to_have_text("All changes saved")
        page.locator("#open-materials").click()
        page.locator("#material-upload").set_input_files([pdf_file("Textbook",30,"Pelton"),pdf_file("Question Paper",4,"Francis"),image_file()])
        expect(page.locator(".material-card")).to_have_count(3)
        expect(card("diagram.png").locator("img")).to_be_visible()
        card("Textbook.pdf").get_by_role("button",name="Favourite Textbook.pdf").click()
        page.get_by_role("button",name="Favourites",exact=True).click()
        expect(page.locator(".material-card")).to_have_count(1)
        page.get_by_role("button",name="All",exact=True).click()
        page.get_by_role("button",name="List",exact=True).click()
        expect(page.locator("#material-grid")).to_have_class("material-list")
        page.get_by_role("button",name="Grid",exact=True).click()
        page.locator("#material-search").fill("question")
        expect(page.locator(".material-card")).to_have_count(1)
        page.locator("#material-search").fill("")
        expect(page.locator(".material-card")).to_have_count(3)
        print("PASS: materials upload, thumbnail, favourite, filters and list/grid.")
        open_material("Textbook.pdf")
        expect(pane("Textbook.pdf").locator(".document-page-label")).to_have_text("1 / 30")
        expect(pane("Textbook.pdf").locator(".textLayer span").first).to_be_visible()
        expect(page.locator("#page-total")).to_have_text("/ 30")
        assert pane("Textbook.pdf").locator("canvas").count()<10
        page.locator("#page-input").fill("3");page.locator('[data-tool="jump"]').click()
        expect(pane("Textbook.pdf").locator(".document-page-label")).to_have_text("3 / 30")
        page.locator("#pdf-search").fill("Pelton");page.locator('[data-tool="search"]').click()
        expect(page.locator("#search-status")).to_have_text("1 matching page(s)")
        # Select visible PDF text and save a highlight.
        expect(pane("Textbook.pdf").locator('[data-page="3"] .textLayer span').first).to_be_visible()
        page.evaluate("""()=>{const el=[...document.querySelectorAll('[data-page="3"] .textLayer span')].find(x=>x.textContent.includes('Pelton'));const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);}""")
        page.locator('[data-tool="highlight"]').click()
        expect(pane("Textbook.pdf").locator(".pdf-highlight").first).to_be_visible()
        page.locator('[data-tool="zoom-in"]').click()
        page.locator('[data-tool="rotate"]').click()
        expect(pane("Textbook.pdf").locator('[data-page="3"] canvas')).to_be_visible()
        page.locator('[data-tool="fit-width"]').click()
        page.locator('[data-tool="fit-page"]').click()
        page.locator("#page-input").fill("7");page.locator('[data-tool="jump"]').click()
        expect(pane("Textbook.pdf").locator(".document-page-label")).to_have_text("7 / 30")
        print("PASS: PDF lazy rendering, page navigation, search, text selection, highlighting, zoom and rotation.")
        pane_height_before=pane("Textbook.pdf").bounding_box()["height"]
        page.locator("#open-materials").click();open_material("Question Paper.pdf")
        expect(page.locator(".document-pane")).to_have_count(2)
        assert abs(pane("Textbook.pdf").bounding_box()["height"]-pane_height_before)<12
        assert pane("Question Paper.pdf").bounding_box()["height"]>=pane_height_before-12
        page.locator("#pane-height").fill("150")
        expect(page.locator("#pane-height-label")).to_have_text("150%")
        assert pane("Question Paper.pdf").bounding_box()["height"]>pane_height_before*1.4
        pane("Textbook.pdf").locator(".document-select").click()
        expect(page.locator("#pane-height-label")).to_have_text("100%")
        pane("Question Paper.pdf").locator(".document-select").click()
        expect(page.locator("#pane-height-label")).to_have_text("150%")
        expect(pane("Question Paper.pdf").locator(".document-page-label")).to_have_text("1 / 4")
        expect(page.locator("#active-document-label")).to_have_text("Question Paper.pdf")
        page.locator("#page-input").fill("2");page.locator('[data-tool="jump"]').click()
        expect(pane("Question Paper.pdf").locator(".document-page-label")).to_have_text("2 / 4")
        page.get_by_role("button",name="Add answer").click()
        page.locator('[data-answer-field="question"]').fill("Define turbine.")
        page.locator('[data-answer-field="answer"]').fill("A hydraulic machine.")
        page.get_by_role("button",name="Save answer").click()
        expect(page.locator(".answer-entry")).to_contain_text("A hydraulic machine.")
        pane("Textbook.pdf").locator(".document-select").click()
        expect(page.locator(".answer-document-name")).to_have_text("Textbook.pdf")
        expect(page.locator(".answer-entry")).to_have_count(0)
        pane("Question Paper.pdf").locator(".document-select").click()
        expect(page.locator(".answer-entry")).to_contain_text("A hydraulic machine.")
        pane("Question Paper.pdf").get_by_role("button",name="Expand document").click()
        expect(pane("Textbook.pdf")).not_to_be_visible()
        expect(page.locator("#workspace-utilities")).not_to_be_visible()
        pane("Question Paper.pdf").get_by_role("button",name="Restore document").click()
        expect(pane("Textbook.pdf")).to_be_visible()
        page.get_by_role("button",name="Expand answer bank").click()
        expect(page.locator("#document-shell")).not_to_be_visible()
        page.get_by_role("button",name="Restore answer bank").click()
        expect(page.locator("#document-shell")).to_be_visible()
        page.locator("#workspace-split").fill("50")
        expect(page.locator("#split-label")).to_have_text("50%")
        page.locator("#open-materials").click();open_material("diagram.png")
        expect(pane("diagram.png").locator("img")).to_be_visible()
        expect(page.locator("#active-document-label")).to_have_text("diagram.png")
        expect(page.locator('[data-tool="search"]')).to_be_disabled()
        page.locator('[data-tool="rotate"]').click()
        assert "rotate(90deg)" in pane("diagram.png").locator("img").get_attribute("style")
        print("PASS: multiple viewers, non-shrinking and adjustable individual pane heights, document-specific answers, expansion, adjustable layout, image viewer.")
        # Wait for asynchronous writes, then demonstrate reload persistence.
        page.wait_for_timeout(500)
        page.reload()
        expect(page.locator(".document-pane")).to_have_count(3)
        expect(page.locator("#chapter-notes")).to_have_value("Chapter note stays independent")
        expect(page.locator("#active-document-label")).to_have_text("diagram.png")
        expect(page.locator("#split-label")).to_have_text("50%")
        pane("Question Paper.pdf").locator(".document-select").click()
        expect(page.locator(".answer-entry")).to_contain_text("A hydraulic machine.")
        expect(pane("Question Paper.pdf").locator(".document-page-label")).to_have_text("2 / 4")
        expect(page.locator("#pane-height-label")).to_have_text("150%")
        pane("Textbook.pdf").locator(".document-select").click()
        expect(page.locator("#pane-height-label")).to_have_text("100%")
        expect(pane("Textbook.pdf").locator(".document-page-label")).to_have_text("7 / 30")
        page.locator("#page-input").fill("3");page.locator('[data-tool="jump"]').click()
        expect(pane("Textbook.pdf").locator(".pdf-highlight").first).to_be_visible()
        page.locator("#open-materials").click()
        card("Question Paper.pdf").get_by_role("button",name="Rename Question Paper.pdf").click()
        page.locator("#dialog-input").fill("Practice.pdf");page.locator("#dialog-submit").click()
        expect(card("Practice.pdf")).to_be_visible()
        page.get_by_role("button",name="Add link").click()
        page.locator("#material-link-name").fill("Lecture")
        page.locator("#material-link-url").fill("https://www.youtube.com/watch?v=example")
        page.get_by_role("button",name="Save link").click()
        expect(card("Lecture")).to_be_visible()
        doc=fitz.open(); big=doc.new_page(width=400,height=560)
        image=Image.frombytes("RGB",(1600,1600),os.urandom(1600*1600*3))
        stream=io.BytesIO();image.save(stream,format="PNG")
        big.insert_image(big.rect,stream=stream.getvalue())
        data=doc.tobytes();doc.close()
        assert len(data)>6_000_000
        page.locator("#material-upload").set_input_files({"name":"Large Reference.pdf","mimeType":"application/pdf","buffer":data})
        expect(card("Large Reference.pdf")).to_be_visible()
        card("Large Reference.pdf").get_by_role("button",name="Delete Large Reference.pdf").click()
        page.locator("#dialog-submit").click()
        expect(card("Large Reference.pdf")).to_have_count(0)
        card("Practice.pdf").get_by_role("button",name="Delete Practice.pdf").click()
        page.locator("#dialog-submit").click()
        expect(card("Practice.pdf")).to_have_count(0)
        page.get_by_role("button",name="Workspace",exact=True).click()
        expect(page.locator(".document-pane")).to_have_count(2)
        assert not errors,errors
        # Verify chapter deletion cascades metadata and binary blobs.
        page.locator("[data-nav-subject]").click()
        page.get_by_role("button",name="Delete Turbines").click()
        page.locator("#dialog-submit").click()
        expect(page.locator("#app").get_by_role("heading",name="Your chapters go here")).to_be_visible()
        remaining=page.evaluate("""async()=>{const db=await new Promise((ok,fail)=>{let r=indexedDB.open('studyos-v1',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)});const result=await Promise.all(['records','files'].map(n=>new Promise((ok,fail)=>{const r=db.transaction(n).objectStore(n).getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})));db.close();return [result[0].filter(r=>['material','answer','highlight','viewer','workspace'].includes(r.type)).length,result[1].length]}""")
        assert remaining==[0,0],remaining
        print("PASS: persistence, rename, video link, material and chapter deletion cascade, no page errors.")
        browser.close()
finally:
    server.terminate();server.wait()
