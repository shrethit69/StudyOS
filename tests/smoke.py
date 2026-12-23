"""Developer smoke test. Run with an installed Playwright and Chromium.
Set CHROMIUM_PATH to use an existing Chromium binary."""
import os
from pathlib import Path
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
server = subprocess.Popen([sys.executable, "-m", "http.server", "18765", "--bind", "127.0.0.1", "--directory", str(root)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
url = "http://127.0.0.1:18765/"
try:
    for _ in range(50):
        try:
            with urllib.request.urlopen(url, timeout=1) as response:
                if response.status == 200:
                    break
        except OSError:
            time.sleep(.1)
    with sync_playwright() as play:
        options={"args":["--no-sandbox"]}
        if os.environ.get("CHROMIUM_PATH"):
            options["executable_path"]=os.environ["CHROMIUM_PATH"]
        browser=play.chromium.launch(**options)
        page=browser.new_page(viewport={"width":1440,"height":900})
        errors=[]
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        expect(page.get_by_role("heading",name="Dashboard",exact=True)).to_be_visible()
        def name_dialog(button, value):
            button.click()
            page.locator("#dialog-input").fill(value)
            page.locator("#dialog-submit").click()
            expect(page.locator("#dialog")).not_to_be_visible()
        name_dialog(page.get_by_role("button",name="New subject"), "FMM & 'SOM' <test>")
        expect(page.locator("#app").get_by_role("link",name="FMM & 'SOM' <test>",exact=True)).to_be_visible()
        # Duplicate validation before saving.
        page.get_by_role("button",name="New subject").click()
        page.locator("#dialog-input").fill("FMM & 'SOM' <test>")
        page.locator("#dialog-submit").click()
        expect(page.locator("#dialog-error")).to_have_text("That name is already in use.")
        page.locator("#dialog-cancel").click()
        name_dialog(page.get_by_role("button",name="Rename FMM & 'SOM' <test>"),"Fluid Mechanics")
        page.locator("#app").get_by_role("link",name="Fluid Mechanics",exact=True).click()
        name_dialog(page.get_by_role("button",name="New chapter"),"Hydraulic Turbines")
        page.locator("#app").get_by_role("link",name="Hydraulic Turbines",exact=True).click()
        expect(page.get_by_role("heading",name="Hydraulic Turbines")).to_be_visible()
        # Direct sidebar links reflect the open subject/chapter.
        expect(page.locator('[data-nav-chapter][aria-current="page"]')).to_have_text("Hydraulic Turbines")
        expect(page.get_by_role("button",name="Collapse Fluid Mechanics",exact=True)).to_have_attribute("aria-expanded","true")
        notes=page.locator("#chapter-notes")
        notes.fill("Pelton wheel notes <literal>\nStudy again")
        expect(page.locator("#note-status")).to_have_text("All changes saved")
        # Sidebar minimization retains the workspace and frees screen width.
        width_before=page.locator("#app").bounding_box()["width"]
        page.get_by_role("button",name="Collapse sidebar").click()
        page.wait_for_function("document.querySelector('.sidebar').getBoundingClientRect().width < 80")
        assert page.locator("#app").bounding_box()["width"]>width_before
        expect(notes).to_have_value("Pelton wheel notes <literal>\nStudy again")
        page.reload()
        expect(page.locator(".app-shell")).to_have_class("app-shell sidebar-collapsed")
        expect(notes).to_have_value("Pelton wheel notes <literal>\nStudy again")
        page.get_by_role("button",name="Expand sidebar").click()
        page.wait_for_function("document.querySelector('.sidebar').getBoundingClientRect().width > 200")
        # Independently collapse the current subject tree without leaving its chapter.
        page.get_by_role("button",name="Collapse Fluid Mechanics",exact=True).click()
        expect(page.locator("[data-nav-chapter]")).not_to_be_visible()
        expect(notes).to_have_value("Pelton wheel notes <literal>\nStudy again")
        page.get_by_role("button",name="Expand Fluid Mechanics",exact=True).click()
        expect(page.locator("[data-nav-chapter]")).to_be_visible()
        page.locator("[data-nav-subject]").click()
        expect(page.get_by_role("heading",name="Fluid Mechanics",exact=True)).to_be_visible()
        name_dialog(page.get_by_role("button",name="New chapter"),"Centrifugal Pumps")
        page.locator("[data-nav-chapter]").filter(has_text="Centrifugal Pumps").click()
        expect(page.get_by_role("heading",name="Centrifugal Pumps",exact=True)).to_be_visible()
        expect(notes).to_have_value("")
        page.locator("[data-nav-chapter]").filter(has_text="Hydraulic Turbines").click()
        expect(notes).to_have_value("Pelton wheel notes <literal>\nStudy again")
        page.get_by_role("button",name="Expand notes panel").click()
        expect(page.locator(".workspace-grid")).to_have_class("workspace-grid phase2-grid expanded")
        expect(notes).to_have_value("Pelton wheel notes <literal>\nStudy again")
        page.get_by_role("button",name="Restore notes panel").click()
        expect(page.locator(".document-shell")).to_be_visible()
        page.reload()
        expect(notes).to_have_value("Pelton wheel notes <literal>\nStudy again")
        page.locator("[data-nav=home]").click()
        expect(page.get_by_role("link",name="Resume")).to_be_visible()
        page.get_by_role("button",name="Archive Fluid Mechanics").click()
        expect(page.locator("[data-nav-subject]")).to_have_count(0)
        page.get_by_role("link",name="Archive",exact=True).click()
        expect(page.get_by_role("heading",name="Fluid Mechanics")).to_be_visible()
        page.get_by_role("button",name="Restore",exact=True).click()
        expect(page.locator("[data-nav-subject]")).to_have_count(1)
        page.locator("[data-nav=home]").click()
        expect(page.locator("#app").get_by_role("link",name="Fluid Mechanics",exact=True)).to_be_visible()
        name_dialog(page.get_by_role("button",name="Add",exact=True),"Revise FMM formulas")
        page.get_by_role("checkbox",name="Revise FMM formulas").check()
        expect(page.get_by_text("1 of 1 complete")).to_be_visible()
        page.get_by_role("button",name="Customize").click()
        page.get_by_role("checkbox",name="Clock").uncheck()
        expect(page.locator(".clock-panel")).to_have_count(0)
        page.reload()
        expect(page.locator(".clock-panel")).to_have_count(0)
        expect(page.get_by_text("1 of 1 complete")).to_be_visible()
        # Verify destructive confirmation and cancellation.
        page.get_by_role("button",name="Delete Fluid Mechanics").click()
        expect(page.locator("#dialog-message")).to_contain_text("permanently")
        page.locator("#dialog-cancel").click()
        expect(page.locator("#app").get_by_role("link",name="Fluid Mechanics",exact=True)).to_be_visible()
        page.locator("#app").get_by_role("link",name="Fluid Mechanics",exact=True).click()
        page.locator("#app").get_by_role("link",name="Hydraulic Turbines",exact=True).click()
        expect(notes).to_have_value("Pelton wheel notes <literal>\nStudy again")
        page.locator("[data-nav=home]").click()
        # Mobile/tablet sizing without horizontal overflow.
        for width in [1024,768,390]:
            page.set_viewport_size({"width":width,"height":844})
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), f"Overflow at {width}px"
        # At phone width, the minimized sidebar keeps the content available.
        page.get_by_role("button",name="Collapse sidebar").click()
        expect(page.locator("#sidebar-navigation")).not_to_be_visible()
        page.get_by_role("button",name="Expand sidebar").click()
        expect(page.locator("#sidebar-navigation")).to_be_visible()
        page.get_by_role("button",name="Delete Fluid Mechanics").click()
        page.locator("#dialog-submit").click()
        expect(page.get_by_role("heading",name="Create your first subject")).to_be_visible()
        page.reload()
        expect(page.get_by_role("heading",name="Create your first subject")).to_be_visible()
        assert not errors, errors
        browser.close()
        print("PASS: subject/chapter CRUD, duplicate checks, escaping, notes, expansion, resume, archive/restore, tasks, widget persistence, deletion, responsive widths, sidebar collapse persistence, direct chapter navigation, archive tree updates, no page errors.")
finally:
    server.terminate()
    server.wait()
