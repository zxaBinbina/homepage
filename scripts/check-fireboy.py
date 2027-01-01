"""Exercise the actual SWF in a plugin-free browser, including entry to the tutorial."""
import os
from io import BytesIO
from time import monotonic
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright

base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
path = '/games/fireboy-watergirl-4'
assets = '/game-assets/fireboy-watergirl-4/'

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader'],
    )
    page = browser.new_page(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
    page.add_locator_handler(page.locator('.festival-notice[open]'), lambda notice: notice.locator('button').click())
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') else None)
    page.goto(base + '/game?category=action')
    card = page.locator(f'.game-card[href="{path}"]')
    expect(card).to_contain_text('森林冰火人4')
    card.click()
    expect(page).to_have_title('森林冰火人4 · 小游戏 · a彬彬a')
    stage = page.locator('.embedded-stage')
    frame = stage.locator('iframe')
    for width in [320, 390, 768, 1024, 1440]:
        page.set_viewport_size({'width': width, 'height': 1000})
        page.emulate_media(color_scheme='dark' if width in (390, 1024) else 'light')
        expect(stage).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        box = stage.bounding_box()
        assert abs(box['width'] / box['height'] - 4 / 3) < 0.01
    assert not any(assets in url for url in requests)
    page.get_by_role('button', name='载入游戏', exact=True).click()
    expect(frame).to_have_attribute('sandbox', 'allow-scripts')
    expect(page.locator('.embedded-toolbar').get_by_text('暂停')).to_be_visible(timeout=60000)
    frame.evaluate("el => el.scrollIntoView({block:'center'})")
    original = frame.element_handle().content_frame()

    def screen():
        return Image.open(BytesIO(frame.screenshot())).convert('RGB').resize((640, 480))

    def wait_for_scene(test, name):
        deadline = monotonic() + 40
        while monotonic() < deadline:
            im = screen()
            if test(im):
                return im
            page.wait_for_timeout(300)
        raise AssertionError(f'Game failed to reach {name}')

    def click(x, y):
        box = frame.bounding_box()
        page.mouse.move(box['x'] + box['width'] * x / 640, box['y'] + box['height'] * y / 480)
        page.wait_for_timeout(180)
        page.mouse.down()
        page.wait_for_timeout(100)
        page.mouse.up()

    def gold(im, rect):
        left, top, right, bottom = rect
        pixels = (im.getpixel((x, y)) for y in range(top, bottom) for x in range(left, right))
        return sum(r > 170 and g > 115 and b < 90 for r, g, b in pixels)

    wait_for_scene(lambda im: gold(im, (235, 366, 408, 406)) > 170, 'intro')
    page.wait_for_timeout(500)
    # A first click may only focus the player. Retry while the title screen remains.
    for x in (322, 310, 342):
        click(x, 383)
        page.wait_for_timeout(900)
        if gold(screen(), (235, 366, 408, 406)) < 170:
            break
    wait_for_scene(
        lambda im: gold(im, (235, 273, 408, 312)) > 360
        and gold(im, (235, 366, 408, 406)) > 165 and im.getpixel((90, 335))[0] > 30,
        'menu',
    )
    page.wait_for_timeout(600)
    click(320, 293)
    wait_for_scene(
        lambda im: gold(im, (301, 394, 338, 433)) > 130 and gold(im, (235, 273, 408, 312)) < 50,
        'level map',
    )
    page.wait_for_timeout(600)
    click(318, 414)

    def positions(im):
        # Track the two characters by their fill colors along the tutorial floor.
        pixels = [(x, im.getpixel((x, y))) for y in range(420, 453) for x in range(45, 480)]
        water = [x for x, (r, g, b) in pixels if b > 195 and g > 100 and r < 70]
        fire = [x for x, (r, g, b) in pixels if x > 280 and r > 205 and g < 90 and b < 40]
        return (sum(water) / len(water), sum(fire) / len(fire)) if len(water) > 60 and len(fire) > 60 else None

    first = wait_for_scene(lambda im: positions(im) and gold(im, (100, 410, 250, 442)) > 30, 'tutorial')
    water, fire = positions(first)
    page.wait_for_timeout(850)
    page.keyboard.down('a')
    page.keyboard.down('ArrowRight')
    try:
        wait_for_scene(
            lambda im: (pos := positions(im)) and pos[0] < water - 12 and pos[1] > fire + 12,
            'both characters moving',
        )
    finally:
        page.keyboard.up('ArrowRight')
        page.keyboard.up('a')
    page.keyboard.press('Escape')
    expect(page.get_by_role('button', name='继续', exact=True)).to_be_visible()
    original.wait_for_function("document.querySelector('ruffle-player').ruffle().suspended")
    page.get_by_role('button', name='继续', exact=True).click()
    original.wait_for_function("document.querySelector('ruffle-player').ruffle().isPlaying")
    page.locator('.game-fullscreen-toggle').click()
    expect(page.locator('.game-fullscreen-toggle')).to_have_attribute('aria-pressed', 'true')
    frame.focus()
    page.keyboard.press('Escape')
    expect(page.locator('.game-fullscreen-toggle')).to_have_attribute('aria-pressed', 'false')
    assert not original.is_detached()
    assert original.locator('ruffle-player').evaluate("el => el.ruffle().isPlaying")
    page.get_by_role('button', name='重开', exact=True).click()
    expect(page.locator('.embedded-toolbar').get_by_text('暂停')).to_be_visible(timeout=60000)
    assert original.is_detached()
    page.get_by_role('link', name='全部游戏', exact=True).click()
    expect(stage).to_have_count(0)
    assert all(urlsplit(url).netloc == urlsplit(base).netloc for url in requests), set(requests)
    assert not errors, errors
    browser.close()
    print('Crystal Temple: lazy load, tutorial, both players, pause, fullscreen, restart and cleanup passed.')
