"""Appearance hub browser integration, real local images, responsive layout, and backup."""
import io,os,sys,time,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from PIL import Image
import fitz
ROOT=Path(__file__).resolve().parents[1];PORT=18778;URL=f"http://127.0.0.1:{PORT}/"
img=io.BytesIO();Image.new("RGB",(1800,1000),"#7864a2").save(img,"PNG")
upload={"name":"personal.png","mimeType":"image/png","buffer":img.getvalue()}
doc=fitz.open();p=doc.new_page();p.insert_text((30,50),"Appearance test PDF");pdf={"name":"Reference.pdf","mimeType":"application/pdf","buffer":doc.tobytes()};doc.close()
server=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1","--directory",str(ROOT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.4)
    with sync_playwright() as p:
        args=["--no-sandbox"]+(["--no-zygote","--single-process","--disable-gpu","--disable-dev-shm-usage"] if os.getenv("CHROMIUM_SINGLE_PROCESS") else [])
        browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=args)
        ctx=browser.new_context(viewport={"width":1440,"height":900},accept_downloads=True)
        page=ctx.new_page();page.set_default_timeout(15000);expect.set_options(timeout=15000);errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)));page.goto(URL)
        expect(page.locator(".brand-version")).to_have_text("v1.0.0")
        def add(btn,name):
            page.get_by_role("button",name=btn,exact=True).click();page.locator("#dialog-input").fill(name);page.locator("#dialog-submit").click()
        add("New subject","Engineering");page.locator("#app").get_by_role("link",name="Engineering",exact=True).click()
        add("New chapter","Mechanics");page.locator("#app").get_by_role("link",name="Mechanics",exact=True).click()
        chapter_url=page.url;page.locator("#chapter-notes").fill("Preserved notes")
        expect(page.locator("#note-status")).to_have_text("All changes saved")
        page.locator("#open-materials").click();page.locator("#material-upload").set_input_files(pdf)
        page.locator(".material-card").get_by_role("button",name="Open",exact=True).click();expect(page.locator(".pdf-canvas").first).to_be_visible()
        page.locator("[data-nav=appearance]").click()
        expect(page.get_by_role("heading",name="Customize StudyOS")).to_be_visible()
        def look(key):return page.locator('[data-look="'+key+'"]')
        def saved():expect(page.locator("#appearance-status")).to_have_text("All changes saved")
        for theme in ["oled","forest","future","light","warm","midnight","ocean","custom","dark","oled"]:
            page.locator('[data-theme-choice="'+theme+'"]').click();saved()
            expect(page.locator("html")).to_have_attribute("data-theme",theme)
        look("accent").evaluate("(el)=>{el.value='#ca72ff';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}");saved()
        assert page.evaluate("document.documentElement.style.getPropertyValue('--accent-fill')")=="#ca72ff"
        # Compare actual rendered surface styles, not just saved selections.
        def surface():
            page.wait_for_timeout(350)
            return page.locator(".appearance-section").first.evaluate("e=>{const s=getComputedStyle(e);return [s.backgroundColor,s.backgroundImage,s.borderColor,s.boxShadow]}")
        look("panelStyle").select_option("solid");saved();solid=surface()
        look("panelStyle").select_option("outline");saved();outline=surface()
        look("panelStyle").select_option("glass");saved();look("opacity").fill("78");saved();glass=surface()
        assert len({tuple(solid),tuple(outline),tuple(glass)})==3,(solid,outline,glass)
        assert outline[2]!=solid[2] and outline[3]=="none",outline
        assert "linear-gradient" in glass[1],glass
        look("opacity").fill("100");saved();assert surface()[0]!=glass[0]
        look("opacity").fill("78");saved();look("radius").fill("24");saved()
        expect(look("radius")).to_have_value("24")
        look("font").select_option("rounded");saved();look("fontSize").fill("16");saved();look("density").select_option("compact");saved()
        look("sidebarSide").select_option("right");saved();look("sidebarWidth").fill("280");saved()
        page.wait_for_timeout(300)
        assert page.locator(".sidebar").bounding_box()["x"]>page.locator("#app").bounding_box()["x"]
        look("clock").select_option("analog");saved();look("clockSize").select_option("large");saved()
        look("background").select_option("neon");saved()
        look("heavyEffects").check();saved();look("animatedWallpaper").check();saved()
        assert page.evaluate("getComputedStyle(document.body,'::after').animationName")=="ambient-drift"
        # Motion now visibly travels across the screen even over a solid color.
        look("background").select_option("solid");saved()
        a=page.evaluate("getComputedStyle(document.body,'::after').transform")
        page.wait_for_timeout(2200)
        b=page.evaluate("getComputedStyle(document.body,'::after').transform")
        assert a!=b,(a,b)
        look("background").select_option("neon");saved()
        assert page.evaluate("getComputedStyle(document.querySelector('.appearance-section')).backdropFilter")!="none"
        look("motion").select_option("off");saved()
        assert page.evaluate("getComputedStyle(document.body,'::after').animationName")=="none"
        look("motion").select_option("lively");saved()
        page.emulate_media(reduced_motion="reduce")
        assert page.evaluate("getComputedStyle(document.body,'::after').animationName")=="none"
        page.emulate_media(reduced_motion="no-preference")
        look("sounds").check();saved();page.locator("#sound-preview").click();look("sounds").uncheck();saved()
        print("PASS: all themes, live accent, transparency, density, font, radius, right sidebar and clock; heavy/animated/motion controls, reduced motion and sound toggle.")
        page.locator("#wallpaper-upload").set_input_files(upload)
        expect(page.locator("#wallpaper-info")).to_contain_text("Saved wallpaper")
        page.wait_for_function("document.documentElement.style.getPropertyValue('--custom-wallpaper').includes('blob:')")
        expect(look("background")).to_have_value("image")
        page.locator("#subject-look-color").evaluate("(el)=>{el.value='#ee7733';el.dispatchEvent(new Event('change',{bubbles:true}))}")
        page.wait_for_function("document.querySelector('.subject-preview').style.getPropertyValue('--subject-color')==='#ee7733'")
        page.locator('[data-subject-icon="ruler"]').click();expect(page.locator('[data-subject-icon="ruler"]')).to_have_attribute("aria-pressed","true")
        page.locator("#subject-cover-upload").set_input_files(upload)
        page.wait_for_function("document.querySelector('.subject-preview img')?.naturalWidth>0")
        page.locator('[data-widget-width="Study Activity"]').select_option("full");saved()
        page.locator('[data-widget-height="Study Activity"]').select_option("tall");saved()
        page.locator('[data-widget-visible="Recent Materials"]').uncheck()
        page.locator("[data-nav=home]").click()
        expect(page.locator('.activity-panel')).to_have_attribute("data-widget-width","full")
        expect(page.locator('.activity-panel')).to_have_attribute("data-widget-height","tall")
        expect(page.locator('[data-widget-panel="Recent Materials"]')).to_have_count(0)
        expect(page.locator(".analog-clock")).to_be_visible()
        page.wait_for_function("document.querySelector('.subject-cover img')?.naturalWidth>0")
        assert page.evaluate("document.querySelector('.subject-card').style.getPropertyValue('--subject-color')")=="#ee7733"
        page.goto(chapter_url);expect(page.locator("#chapter-notes")).to_have_value("Preserved notes")
        expect(page.locator(".pdf-canvas").first).to_be_visible()
        assert page.locator(".pdf-page").first.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)"
        page.locator("[data-nav=appearance]").click()
        for width in [1440,1024,850,390]:
            page.set_viewport_size({"width":width,"height":900});page.wait_for_timeout(350)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),width
        page.set_viewport_size({"width":1440,"height":900})
        page.reload();expect(look("clock")).to_have_value("analog");expect(look("sidebarSide")).to_have_value("right")
        expect(look("accent")).to_have_value("#ca72ff")
        page.wait_for_function("document.querySelector('.subject-preview img')?.naturalWidth>0")
        print("PASS: optional compressed wallpaper and cover, subject icon/color, widget size/visibility, analog clock, reload, unchanged PDF and notes, responsive layout.")
        # Full snapshot backup/overwrite with new preferences and blob assets.
        page.locator("[data-nav=storage]").click()
        with page.expect_download() as d:page.locator("#export-backup").click()
        backup=d.value.path()
        page.locator("[data-nav=appearance]").click();page.locator("#appearance-reset").click();page.locator("#dialog-submit").click();saved()
        expect(page.locator("html")).to_have_attribute("data-theme","dark")
        page.locator("[data-nav=storage]").click();page.locator("#backup-file").set_input_files(str(backup))
        expect(page.locator("#dialog-title")).to_have_text("Restore workspace?")
        with page.expect_download():page.locator("#dialog-submit").click()
        expect(page.locator("#dialog-title")).to_have_text("Confirm replacement");page.locator("#dialog-submit").click()
        page.wait_for_function("async()=>{const {readSnapshot}=await import('./storage/database.js');return (await readSnapshot()).records.some(r=>r.type==='appearance'&&r.values.theme==='oled')}")
        page.goto(URL+"#/");expect(page.locator("html")).to_have_attribute("data-theme","oled")
        page.wait_for_function("document.querySelector('.subject-cover img')?.naturalWidth>0")
        page.wait_for_function("!!navigator.serviceWorker.controller");ctx.set_offline(True);page.reload()
        expect(page.locator("html")).to_have_attribute("data-theme","oled")
        page.wait_for_function("document.querySelector('.subject-cover img')?.naturalWidth>0 && document.documentElement.style.getPropertyValue('--custom-wallpaper').includes('blob:')")
        page.locator("[data-nav=appearance]").click();page.locator("#wallpaper-remove").click()
        expect(look("background")).to_have_value("aurora")
        page.locator("[data-nav=home]").click();page.get_by_role("button",name="Delete Engineering").click();page.locator("#dialog-submit").click()
        page.wait_for_function("async()=>{const {readSnapshot}=await import('./storage/database.js');const s=await readSnapshot();return !s.records.some(r=>['appearance-image','subject-style','material'].includes(r.type))&&s.files.length===0}")
        assert not errors,errors
        print("PASS: reset, backup overwrite with theme and images, offline display and deletion cleanup. No page errors.")
        browser.close()
finally:
    server.terminate();server.wait()
