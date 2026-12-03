# A string over several lines (Bend reads it to its closing quote): one
# string span in the editor, nothing inside it taken for a keyword, a
# comment or a name; a quote left open colours only its own line; rename
# leaves the string alone; Enter's indentation ignores a bracket in it.
import time
from playwright.sync_api import sync_playwright
from serve import serve
serve("dist", 8123)
CODE = 'import Base\n\ndef note() -> String:\n  "first line, def\n# not a comment\nthird (line) note"\n\ndef main() -> String:\n  note()\n'
def check(label, ok, *more):
    print(("ok   " if ok else "!! FAIL ") + label, *[str(m)[:300] for m in more])
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_context(viewport={"width": 1280, "height": 800}, locale="en-US").new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto("http://localhost:8123/index.html"); page.wait_for_selector("#verdict", timeout=30000)
    page.evaluate("""(code) => { const ta = document.querySelector('#ed-ta'); ta.focus(); ta.select(); document.execCommand('insertText', false, code); }""", CODE)
    page.wait_for_selector("#verdict[data-state=ok]", timeout=30000); time.sleep(0.3)
    strs = page.evaluate("[...document.querySelectorAll('#ed-hl .tk-str')].map(s => s.textContent)")
    check("one string span over the three lines", strs == ['"first line, def\n# not a comment\nthird (line) note"'], strs)
    inside = page.evaluate("""[...document.querySelectorAll('#ed-hl .tk-com, #ed-hl .tk-kw')].map(s => s.textContent)""")
    check("nothing in it a comment or a keyword", "# not a comment" not in inside and inside.count("def") == 2, inside)
    # a quote left open: its line only
    page.evaluate("""() => { const ta = document.querySelector('#ed-ta'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); document.execCommand('insertText', false, '# x\\n"open\\ndef z() -> Nat:\\n  1n\\n'); }"""); time.sleep(0.4)
    strs2 = page.evaluate("[...document.querySelectorAll('#ed-hl .tk-str')].map(s => s.textContent)")
    check("an open quote colours its line only", strs2[-1] == '"open' and page.evaluate("[...document.querySelectorAll('#ed-hl .tk-kw')].some(s => s.textContent === 'def' && s.nextSibling && /z/.test(s.nextSibling.textContent + (s.nextElementSibling ? s.nextElementSibling.textContent : '')))"), strs2[-1:])
    page.evaluate("""(code) => { const ta = document.querySelector('#ed-ta'); ta.focus(); ta.select(); document.execCommand('insertText', false, code); }""", CODE)
    page.wait_for_selector("#verdict[data-state=ok]", timeout=30000); time.sleep(0.3)
    # rename note: the word "note" in the string stays
    pos = page.evaluate("document.querySelector('#ed-ta').value.indexOf('def note') + 5")
    page.evaluate("(p) => { const ta = document.querySelector('#ed-ta'); ta.focus(); ta.setSelectionRange(p, p); }", pos); time.sleep(0.4)
    page.locator(".sig-row").first.click(); time.sleep(0.3)
    page.locator(".sheet .btn", has_text="Rename").first.click(); time.sleep(0.3)
    page.locator(".sheet input").last.fill("memo"); time.sleep(0.3)
    page.locator(".sheet .btn", has_text="Rename everywhere").click(); time.sleep(1.5)
    code = page.evaluate("document.querySelector('#ed-ta').value")
    check("rename: the defs renamed, the string's word kept", "def memo()" in code and "  memo()" in code and "third (line) note\"" in code, code)
    # Enter right after the string: the ( in it does not count
    at = page.evaluate("document.querySelector('#ed-ta').value.indexOf('note\"') + 5")
    page.evaluate("(p) => { const ta = document.querySelector('#ed-ta'); ta.focus(); ta.setSelectionRange(p, p); }", at)
    page.keyboard.press("Enter"); time.sleep(0.2)
    line = page.evaluate("() => { const ta = document.querySelector('#ed-ta'); const v = ta.value; const a = ta.selectionStart; return v.slice(v.lastIndexOf('\\n', a - 1) + 1, a); }")
    check("Enter after it: the line's indentation, not under a bracket", line == "", repr(line))
    for e in errs: print("!!", e[:300])
    b.close()
