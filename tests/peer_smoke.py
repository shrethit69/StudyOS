"""Manual local sync integration test, using two isolated browser profiles."""
import os,sys,time,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1];PORT=18770;URL=f"http://127.0.0.1:{PORT}/"
server=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1","--directory",str(ROOT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.5)
    with sync_playwright() as p:
        args=["--no-sandbox"]+(["--no-zygote","--single-process","--disable-gpu","--disable-dev-shm-usage"] if os.getenv("CHROMIUM_SINGLE_PROCESS") else [])
        def device():
            b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=args,timeout=15000)
            page=b.new_context(accept_downloads=True).new_page()
            page.set_default_timeout(20000)
            return b,page
        a,source=device();b,target=device()
        source.goto(URL);target.goto(URL)
        source.get_by_role("button",name="New subject",exact=True).click()
        source.locator("#dialog-input").fill("Sync test");source.locator("#dialog-submit").click()
        source.locator("#app").get_by_role("link",name="Sync test",exact=True).click()
        source.get_by_role("button",name="New chapter",exact=True).click()
        source.locator("#dialog-input").fill("Chapter one");source.locator("#dialog-submit").click()
        source.locator("#app").get_by_role("link",name="Chapter one",exact=True).click()
        source.locator("#chapter-notes").fill("Test notes transferred")
        expect(source.locator("#note-status")).to_have_text("All changes saved")
        source.locator("[data-nav=storage]").click();target.locator("[data-nav=storage]").click()
        source.locator("#peer-invite").click()
        expect(source.locator("#peer-status")).to_contain_text("Copy this invitation",timeout=20000)
        target.locator("#peer-input").fill(source.locator("#peer-output").input_value())
        target.locator("#peer-accept").click()
        expect(target.locator("#peer-status")).to_contain_text("Copy this response",timeout=20000)
        source.locator("#peer-input").fill(target.locator("#peer-output").input_value())
        source.locator("#peer-finish").click()
        expect(source.locator("#peer-send")).to_be_enabled(timeout=30000)
        expect(target.locator("#peer-send")).to_be_enabled(timeout=30000)
        source.locator("#peer-send").click();source.locator("#dialog-submit").click()
        expect(target.locator("#peer-review")).to_be_visible(timeout=20000)
        assert target.locator("#peer-summary").inner_text().startswith("1 subjects, 1 chapters")
        target.locator("#peer-apply").click()
        with target.expect_download():target.locator("#dialog-submit").click()
        target.locator("#dialog-submit").click()
        expect(target.locator("#storage-stats")).to_contain_text("Subjects")
        target.locator("[data-nav=home]").click()
        target.locator("#app").get_by_role("link",name="Sync test",exact=True).click()
        target.locator("#app").get_by_role("link",name="Chapter one",exact=True).click()
        expect(target.locator("#chapter-notes")).to_have_value("Test notes transferred")
        print("PASS: real browser pairing, send, review, merge, recovery download and restored chapter")
        a.close();b.close()
finally:
    server.terminate();server.wait()
