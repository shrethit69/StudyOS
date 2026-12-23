"""Two isolated browser profiles; native origin-private folder stands in for cloud sync.
Actual Google Drive upload and Android share availability require real devices."""
import os,sys,time,subprocess,base64
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1];PORT=18771;URL=f"http://127.0.0.1:{PORT}/"
server=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1","--directory",str(ROOT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.5)
    with sync_playwright() as p:
        args=["--no-sandbox"]+(["--no-zygote","--single-process","--disable-gpu","--disable-dev-shm-usage"] if os.getenv("CHROMIUM_SINGLE_PROCESS") else [])
        def device(desktop=False):
            browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=args,timeout=15000)
            context=browser.new_context(accept_downloads=True)
            if desktop:
                # Exercise actual browser file I/O without a native OS picker.
                context.add_init_script("""window.showDirectoryPicker=async()=>{let dir=await navigator.storage.getDirectory();return dir.getDirectoryHandle('StudyOS Backups',{create:true})}""")
            else:
                context.add_init_script("""Object.defineProperty(window,'showDirectoryPicker',{value:undefined});Object.defineProperty(navigator,'canShare',{value:()=>false});""")
            page=context.new_page();page.set_default_timeout(15000)
            page.goto(URL+"#/storage")
            expect(page.locator("#storage-stats")).to_contain_text("Subjects")
            return browser,page
        def seed(page,which):
            page.evaluate("""async name=>{const m=await import('./storage/database.js');const data=new Blob(['%PDF-'+name],{type:'application/pdf'});await m.replaceSnapshot({records:[{id:'subject-'+name,type:'subject',name},{id:'chapter-'+name,type:'chapter',subjectId:'subject-'+name,name:'Chapter',notes:'Notes '+name},{id:'file-'+name,type:'material',chapterId:'chapter-'+name,name:'Test PDF',kind:'pdf',mime:'application/pdf',size:data.size}],files:[{id:'file-'+name,blob:data}]})}""",which)
            page.reload()
            expect(page.locator("#storage-stats")).to_contain_text("Subjects")
        def check(page,which):
            page.wait_for_function("""async n=>{const m=await import('./storage/database.js');const s=await m.readSnapshot();return s.records.filter(r=>r.type==='subject').length===1&&s.records.some(r=>r.id==='subject-'+n)&&s.records.some(r=>r.notes==='Notes '+n)&&s.files.length===1&&s.files[0].id==='file-'+n&&await s.files[0].blob.text()==='%PDF-'+n}""",arg=which,timeout=15000)
        def confirm(page):
            expect(page.locator("#dialog-title")).to_have_text("Restore workspace?")
            with page.expect_download():page.locator("#dialog-submit").click()
            expect(page.locator("#dialog-title")).to_have_text("Confirm replacement")
            page.locator("#dialog-submit").click()
            expect(page.locator("#storage-stats")).to_contain_text("Subjects")
        laptop,source=device(True);tablet,target=device(False)
        seed(source,"Laptop");seed(target,"Old")
        source.locator("#backup-device").fill("Laptop")
        source.locator("#cloud-choose").click()
        expect(source.locator("#cloud-folder-name")).to_contain_text("StudyOS Backups")
        source.locator("#cloud-backup").click()
        expect(source.locator("#cloud-status")).to_contain_text("Saved")
        expect(source.locator("#cloud-history .tool-entry")).to_have_count(1)
        packed=source.evaluate("""async()=>{let dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('StudyOS Backups');for await(const [name,h] of dir.entries()){let b=await (await h.getFile()).arrayBuffer();return {name,bytes:Array.from(new Uint8Array(b))}}}""")
        payload={"name":packed["name"],"mimeType":"application/octet-stream","buffer":bytes(packed["bytes"])}
        for _ in range(2):
            target.locator("#backup-file").set_input_files(payload);confirm(target);check(target,"Laptop")
        print("PASS: laptop direct folder backup; tablet repeated full restore with no duplicates or surviving old files")
        seed(target,"Tablet")
        target.locator("#backup-device").fill("Tablet")
        with target.expect_download() as d:target.locator("#cloud-backup").click()
        backup=d.value.path().read_bytes();name=d.value.suggested_filename
        source.evaluate("""async ({name,bytes})=>{let dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('StudyOS Backups');let h=await dir.getFileHandle(name,{create:true});let w=await h.createWritable();await w.write(new Uint8Array(bytes));await w.close()}""",{"name":name,"bytes":list(backup)})
        source.locator("#cloud-refresh").click()
        expect(source.locator("#cloud-history .tool-entry")).to_have_count(2)
        source.locator("#cloud-latest").click();confirm(source);check(source,"Tablet")
        print("PASS: tablet exported backup; laptop refreshed history and restored latest, replacing its old data")
        source.locator("#cloud-history .tool-entry").last.get_by_role("button").click();confirm(source);check(source,"Laptop")
        print("PASS: remembered folder survives restore and older backup remains restorable")
        laptop.close();tablet.close()
finally:
    server.terminate();server.wait()
