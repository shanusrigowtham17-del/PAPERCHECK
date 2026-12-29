"""Optional local end-to-end test. Uses its own disposable database."""

from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
import os, sys, subprocess, time, urllib.request

with TemporaryDirectory() as td:
    p = subprocess.Popen(
        [sys.executable, "app.py"],
        env={**os.environ, "NO_BROWSER": "1", "GRADEGUARD_DB": td + "/test.db"},
    )
    try:
        url = "http://127.0.0.1:8765"
        for _ in range(120):
            if p.poll() != None:
                raise RuntimeError("Server failed")
            try:
                urllib.request.urlopen(url, timeout=1)
                break
            except OSError:
                time.sleep(0.5)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=os.environ.get("QA_BROWSER"),
                args=["--no-sandbox", "--disable-gpu"],
            )
            tab = browser.new_page(viewport={"width": 1320, "height": 920})
            errors = []
            tab.on("pageerror", lambda e: errors.append(str(e)))
            tab.set_default_timeout(180000)
            tab.goto(url)
            tab.click("#grade")
            tab.wait_for_selector("#save")
            print(tab.inner_text("#report"), flush=True)
            if os.getenv("QA_IMAGE"):
                tab.screenshot(path=os.environ["QA_IMAGE"], full_page=True)
            tab.locator(".mark").first.fill("1")
            tab.fill("#note", "Teacher note")
            tab.click("#save")
            tab.wait_for_selector("text=Approved")
            tab.reload()
            tab.click('[data-page="history"]')
            tab.click("[data-open]")
            assert tab.input_value("#note") == "Teacher note"
            assert tab.locator(".mark").first.input_value() == "1"
            tab.click('[data-page="lab"]')
            tab.set_input_files(
                "#csv",
                {
                    "name": "test.csv",
                    "mimeType": "text/csv",
                    "buffer": b'answer,human,competitor\n"Commoners paid, nobles did not.",2,1\n"Commoners paid, nobles did not.",0,2\n',
                },
            )
            tab.wait_for_selector("#saveTest")
            assert (
                tab.locator("#comparison tr:nth-child(2) td:nth-child(3)").inner_text()
                == tab.locator(
                    "#comparison tr:nth-child(3) td:nth-child(3)"
                ).inner_text()
            )
            tab.set_viewport_size({"width": 390, "height": 844})
            for page in ["history", "lab", "desk"]:
                tab.click('[data-page="' + page + '"]')
                tab.wait_for_selector("#notice", state="hidden")
                assert tab.evaluate(
                    "document.documentElement.scrollWidth <= innerWidth"
                ), page
            tab.select_option("#example", "reverse")
            tab.click("#grade")
            tab.wait_for_selector("#save")
            print(tab.inner_text("#report"), flush=True)
            if os.getenv("TEST_LLM"):
                tab.click("[data-draft]")
                tab.wait_for_selector("#notice", state="hidden", timeout=360000)
                assert tab.input_value("#note")
                print(tab.input_value("#note"), flush=True)
            assert not errors, errors
            browser.close()
            print("Browser checks passed")
    finally:
        p.terminate()
        p.wait()
