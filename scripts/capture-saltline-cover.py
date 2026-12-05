"""Capture the supplied game's real harbor scene; no generated or remote art."""
import os
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4175').rstrip('/')
out = Path('artifacts/saltline')
out.mkdir(parents=True, exist_ok=True)
assets = Path('public/images/games')
assets.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader'],
    )
    page = browser.new_page(viewport={'width': 1280, 'height': 720}, device_scale_factor=1, bypass_csp=True)
    page.goto(base + '/game-assets/saltline/runtime.html?q=low&noaudio=1&shot=1&step=1', wait_until='domcontentloaded')
    page.wait_for_function('window.__ready || window.__fatal', timeout=60000)
    assert page.evaluate('window.__ready && !window.__fatal')
    # The overlay is excluded from the image. Geometry, lighting and weapon are
    # drawn by the game's unmodified WebGL renderer, at its original spawn.
    page.add_style_tag(content='#ui, #boot, #fatal { display:none !important; }')
    page.locator('#view').screenshot(path=str(out / 'cover-source.png'))
    print(page.evaluate('({camera:window.__G.camera.position.toArray(),quality:window.__G.quality.name})'), flush=True)
    browser.close()

with Image.open(out / 'cover-source.png') as source:
    image = source.convert('RGB')
    image.save(assets / 'saltline-cover.webp', 'WEBP', quality=86, method=6)
    image.resize((640, 360), Image.Resampling.LANCZOS).save(assets / 'saltline-cover-small.webp', 'WEBP', quality=84, method=6)
print('Captured Saltline real gameplay cover at 1280x720 and 640x360.')
