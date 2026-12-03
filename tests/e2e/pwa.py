# The site as a PWA (dist/site): its service worker installs; the manifest
# names the app and its icons; offline, the page reloads, checks and runs;
# a new version waits until the user's Reload, then comes in; the About
# card says offline is ready. The standalone file registers nothing and
# asks for no manifest.
import os, re, time, json, shutil, tempfile
from playwright.sync_api import sync_playwright
from serve import serve
root = tempfile.mkdtemp()
site = os.path.join(root, "site")
shutil.copytree("dist/site", site)
serve(site, 8131)
serve("dist", 8132)
HELLO = 'import Base\n\ndef main() -> IO(Unit):\n  IO.print("offline hello")\n'
def check(label, ok, *more):
    print(("ok   " if ok else "!! FAIL ") + label, *[str(m)[:300] for m in more])
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, locale="en-US")
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto("http://localhost:8131/"); page.wait_for_selector("#verdict", timeout=30000)
    page.wait_for_function("navigator.serviceWorker.controller !== null", timeout=30000)
    check("the service worker controls the page", True)
    man = page.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
    check("the manifest: name, standalone, icons 192 and 512, maskable", man["short_name"] == "Bend" and man["display"] == "standalone"
          and {"192x192", "512x512"} <= {i["sizes"] for i in man["icons"]} and any(i["purpose"] == "maskable" for i in man["icons"]), man["name"])
    icons_ok = page.evaluate("Promise.all(['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'].map(u => fetch(u).then(r => r.ok && r.headers.get('content-type').includes('image'))))")
    check("the icons are there", all(icons_ok), icons_ok)
    cdp = ctx.new_cdp_session(page)
    inst = cdp.send("Page.getInstallabilityErrors")
    check("Chrome: installable", inst.get("installabilityErrors") == [], inst)
    page.click("#btn-about"); time.sleep(0.4)
    about = page.inner_text(".versions")
    check("About: offline ready, the storage, how to install", "Offline" in about and "ready" in about and "Storage" in about, about)
    page.click(".sheet-head button"); time.sleep(0.2)
    # offline: the page reloads from the cache, checks and runs
    ctx.set_offline(True)
    page.reload(); page.wait_for_selector("#verdict", timeout=30000)
    page.evaluate("""(code) => { const ta = document.querySelector('#ed-ta'); ta.focus(); ta.select(); document.execCommand('insertText', false, code); }""", HELLO)
    page.wait_for_selector("#verdict[data-state=ok]", timeout=60000)
    page.click("#run")
    for _ in range(80):
        if "offline hello" in page.locator("#log").inner_text(): break
        time.sleep(0.25)
    check("offline: checked and run", "offline hello" in page.locator("#log").inner_text())
    ctx.set_offline(False)
    # a new version: it waits, and comes in on Reload
    html = open(os.path.join(site, "index.html")).read()
    open(os.path.join(site, "index.html"), "w").write(html.replace("<title>Bend 2 pocket workshop</title>", "<title>Bend 2 pocket workshop v2</title>"))
    sw = open(os.path.join(site, "sw.js")).read()
    open(os.path.join(site, "sw.js"), "w").write(re.sub(r'bend-workshop-[0-9a-f]+"', 'bend-workshop-v2new000000"', sw, 1))
    page.reload(); page.wait_for_selector("#verdict", timeout=30000)
    page.wait_for_selector(".toast:has-text('A new version')", timeout=30000)
    check("the new version waits: the old page still", page.title() == "Bend 2 pocket workshop", page.title())
    page.locator(".toast button", has_text="Reload").click()
    page.wait_for_function("document.title.endsWith('v2')", timeout=30000)
    check("Reload: the new version", page.title().endswith("v2"))
    caches = page.evaluate("caches.keys()")
    check("the old cache gone", caches == ["bend-workshop-v2new000000"], caches)
    for e in errs: print("!!", e[:300])
    # the standalone file: nothing registered, no manifest asked for
    page2 = b.new_context(viewport={"width": 1280, "height": 800}).new_page()
    asked = []
    page2.on("request", lambda r: asked.append(r.url))
    page2.goto("http://localhost:8132/index.html"); page2.wait_for_selector("#verdict", timeout=30000); time.sleep(1.5)
    regs = page2.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.length)")
    net = [u for u in asked if not u.startswith(("blob:", "data:"))]
    check("standalone: no worker, no manifest, nothing asked", regs == 0 and net == ["http://localhost:8132/index.html"], regs, net)
    b.close()
