"""Phase 4 browser integration test: global tools, video panes, portable backups, offline."""
import os,sys,time,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1];PORT=18769;URL=f"http://127.0.0.1:{PORT}/"
server=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1","--directory",str(ROOT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.5)
    with sync_playwright() as p:
        args=["--no-sandbox"]+(["--no-zygote","--single-process","--disable-gpu","--disable-dev-shm-usage"] if os.getenv("CHROMIUM_SINGLE_PROCESS") else [])
        browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=args,timeout=15000)
        context=browser.new_context(viewport={"width":1440,"height":900},accept_downloads=True)
        page=context.new_page();page.set_default_timeout(12000);expect.set_options(timeout=12000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.route("https://www.youtube-nocookie.com/**",lambda r:r.fulfill(status=200,content_type="text/html",body="<html>Test video embed</html>"))
        page.goto(URL)
        def add(button,name):
            page.get_by_role("button",name=button,exact=True).click();page.locator("#dialog-input").fill(name);page.locator("#dialog-submit").click()
        # Global library works on dashboard, with only ten active tools.
        page.locator("#global-tools-tab").click()
        expect(page.locator(".tool-library-card")).to_have_count(10)
        assert page.get_by_text("Calculator",exact=True).count()==0
        page.get_by_role("button",name="Open Unit Converter",exact=True).click()
        page.locator("#unit-value").fill("1000");page.locator("#unit-from").select_option("mm");page.locator("#unit-to").select_option("m")
        expect(page.locator("#unit-result")).to_have_text("1 m")
        page.get_by_role("button",name="Expand study tool").click()
        expect(page.locator("#global-tools-dialog")).to_have_class("global-tools-dialog tool-dialog-expanded")
        page.get_by_role("button",name="Restore study tool").click()
        page.get_by_role("button",name="Close Tools").click()
        add("New subject","FMM");page.locator("#app").get_by_role("link",name="FMM",exact=True).click()
        add("New chapter","Turbines");page.locator("#app").get_by_role("link",name="Turbines",exact=True).click()
        page.locator("#chapter-notes").fill("Phase four test notes.")
        expect(page.locator("#note-status")).to_have_text("All changes saved")
        expect(page.locator("#workspace-utilities #tool-dock")).to_have_count(0)
        page.locator("#global-tools-tab").click()
        assert page.locator("#tool-scope").input_value()!="personal"
        page.locator(".tool-library-card").filter(has=page.get_by_text("YouTube",exact=True)).get_by_role("button",name="Open",exact=True).click()
        page.locator("#youtube-url").fill("https://youtu.be/abcdefghijk")
        page.locator("#youtube-stack").click()
        page.locator("#dialog-input").fill("Hydraulic lecture");page.locator("#dialog-submit").click()
        expect(page.locator(".video-pane")).to_have_count(1)
        page.locator(".video-load").click()
        expect(page.locator(".video-frame iframe")).to_have_attribute("src","https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0")
        expect(page.locator('[data-tool="zoom-in"]')).to_be_disabled()
        page.locator("#pane-height").fill("150");expect(page.locator("#pane-height-label")).to_have_text("150%")
        page.get_by_role("button",name="Expand document").click();expect(page.locator("#workspace-utilities")).not_to_be_visible()
        page.get_by_role("button",name="Restore document").click()
        page.get_by_role("button",name="Stop video").click()
        expect(page.locator(".video-frame iframe")).to_have_count(0)
        page.locator("#open-materials").click()
        card=page.locator(".material-card").filter(has_text="Hydraulic lecture")
        expect(card).to_be_visible();card.get_by_role("button",name="Open",exact=True).click()
        expect(page.locator(".video-pane")).to_have_count(1)
        print("PASS: ten global tools, scope, expand/restore, saved video pane and height")
        # Backup with actual binary image and notes.
        page.locator("#open-materials").click()
        import base64
        image=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=")
        page.locator("#material-upload").set_input_files({"name":"diagram.png","mimeType":"image/png","buffer":image})
        expect(page.locator(".material-card").filter(has_text="diagram.png")).to_be_visible()
        page.locator("[data-nav=storage]").click()
        expect(page.locator("#storage-stats")).to_contain_text("Materials")
        with page.expect_download() as d:page.locator("#export-backup").click()
        backup=d.value.path();assert backup.stat().st_size>len(image)
        # Fresh browser profile on a second "device": restore and verify notes + files.
        second=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=args,timeout=15000)
        other=second.new_context(viewport={"width":1280,"height":800},accept_downloads=True)
        target=other.new_page();target.goto(URL+"#/storage")
        target.locator("#backup-file").set_input_files(str(backup))
        expect(target.locator("#dialog-title")).to_have_text("Restore workspace?")
        with target.expect_download() as recovery:target.locator("#dialog-submit").click()
        assert recovery.value.path().stat().st_size>12
        expect(target.locator("#dialog-title")).to_have_text("Confirm replacement")
        target.locator("#dialog-submit").click()
        expect(target.locator("#storage-stats")).to_contain_text("2")
        target.locator("[data-nav=home]").click()
        target.locator("#app").get_by_role("link",name="FMM",exact=True).click()
        target.locator("#app").get_by_role("link",name="Turbines",exact=True).click()
        expect(target.locator("#chapter-notes")).to_have_value("Phase four test notes.")
        expect(target.locator(".video-pane")).to_have_count(1)
        expect(target.locator("#pane-height-label")).to_have_text("150%")
        assert target.evaluate("async()=>{let m=await import('./storage/database.js');let s=await m.readSnapshot();return s.files.length===1&&s.files[0].blob.size>0}")
        print("PASS: binary backup export, recovery backup and atomic restore in separate profile")
        # Service worker app shell works without server requests.
        target.wait_for_function("navigator.serviceWorker.controller !== null",timeout=30000)
        other.set_offline(True);target.reload(wait_until="domcontentloaded")
        expect(target.locator("#chapter-notes")).to_have_value("Phase four test notes.")
        target.locator("[data-nav=home]").click();expect(target.locator("#app").get_by_role("link",name="FMM",exact=True)).to_be_visible()
        print("PASS: service worker offline reload and local restored data")
        assert not errors,errors
        second.close();browser.close()
finally:
    server.terminate();server.wait()
