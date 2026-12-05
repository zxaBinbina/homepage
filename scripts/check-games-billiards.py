"""Real input regression for billiards, including rotated touch and fullscreen."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
out = Path('artifacts/billiards')
out.mkdir(parents=True, exist_ok=True)


def table_point(page, x, y):
    """Logical cloth coordinates -> actual screen coordinates, including fit."""
    canvas = page.locator('.billiard-canvas')
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    if page.viewport_size['width'] <= 600:
        return box['x'] + (675.1875 - y - 60) / 675.1875 * box['width'], box['y'] + (x + 60) / 1272 * box['height']
    return box['x'] + (x + 60) / 1272 * box['width'], box['y'] + (y + 60) / 675.1875 * box['height']


def fits(page, fullscreen=False):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Horizontal page overflow'
    if fullscreen:
        for selector in ['.billiard-canvas', '.billiard-controls', '.billiard-targets', '.game-restart-actions']:
            rect = page.locator(selector).bounding_box()
            assert rect['x'] >= -1 and rect['y'] >= -1, (selector, rect)
            assert rect['x'] + rect['width'] <= page.viewport_size['width'] + 1, (selector, rect)
            assert rect['y'] + rect['height'] <= page.viewport_size['height'] + 1, (selector, rect)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1100})
    page = context.new_page()
    errors, remote = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: remote.append(request.url) if request.url.startswith('http') and not request.url.startswith(base + '/') else None)
    page.goto(base + '/game', wait_until='networkidle')
    expect(page.locator('.game-card')).to_have_count(23)
    expect(page.locator('.preview-billiards')).to_be_visible()
    page.evaluate('window.billiardHeader = document.querySelector(".header")')
    page.locator('.game-card[href="/games/billiards"]').click()
    expect(page.locator('.game-heading h1')).to_have_text('八球台球')
    expect(page.locator('.desktop-nav [aria-current="page"]')).to_have_text('游戏')
    assert page.evaluate('window.billiardHeader === document.querySelector(".header")')
    expect(page).to_have_title('八球台球 · 小游戏 · a彬彬a')
    canvas = page.locator('.billiard-canvas')
    expect(canvas).to_have_attribute('data-phase', 'placing')
    expect(page.get_by_role('button', name='确认摆球')).to_be_enabled()
    assert page.locator('audio').count() == 0
    # Keyboard placement, charge cancellation, repeat isolation and header scope.
    canvas.focus()
    page.keyboard.press('ArrowLeft')
    page.keyboard.press('Enter')
    expect(canvas).to_have_attribute('data-phase', 'aiming')
    page.keyboard.down(' ')
    page.wait_for_timeout(180)
    expect(canvas).to_have_attribute('data-charging', 'true')
    page.keyboard.press('Escape')
    page.keyboard.up(' ')
    expect(canvas).to_have_attribute('data-shots', '0')
    page.locator('.header .brand').focus()
    before = page.get_by_label('瞄准方向', exact=True).input_value()
    page.keyboard.press('ArrowRight')
    assert page.get_by_label('瞄准方向', exact=True).input_value() == before
    # Pointer capture cancellation cannot release an old shot.
    x, y = table_point(page, 650, 250)
    page.mouse.move(x, y)
    page.mouse.down()
    page.wait_for_timeout(160)
    expect(canvas).to_have_attribute('data-charging', 'true')
    page.keyboard.press('Escape')
    page.mouse.up()
    expect(canvas).to_have_attribute('data-shots', '0')
    # A vertical miss gives the computer ball in hand and an actual worker turn.
    page.get_by_label('瞄准方向', exact=True).fill('90')
    page.get_by_label('击球力量', exact=True).fill('20')
    page.get_by_role('button', name='击球', exact=True).click()
    expect(canvas).to_have_attribute('data-shots', '1')
    expect(canvas).to_have_attribute('data-phase', 'rolling')
    expect(page.get_by_role('button', name='击球', exact=True)).to_be_disabled()
    page.get_by_role('button', name='暂停', exact=True).click()
    expect(page.get_by_text('已暂停', exact=True)).to_be_visible()
    image_before = canvas.evaluate('el => el.toDataURL()')
    page.wait_for_timeout(250)
    assert canvas.evaluate('el => el.toDataURL()') == image_before, 'Paused balls must stay still'
    page.get_by_role('button', name='继续游戏', exact=True).click()
    expect(canvas).to_have_attribute('data-shots', '2', timeout=20000)
    page.get_by_role('button', name='重新开始', exact=True).click()
    page.wait_for_timeout(1100)
    expect(canvas).to_have_attribute('data-shots', '0')
    expect(canvas).to_have_attribute('data-phase', 'placing')
    # Pointer placement and real release-to-shoot.
    page.mouse.click(*table_point(page, 210, 252))
    expect(canvas).to_have_attribute('data-phase', 'aiming')
    page.mouse.move(*table_point(page, 650, 252))
    page.mouse.down()
    page.wait_for_timeout(220)
    page.mouse.up()
    expect(canvas).to_have_attribute('data-shots', '1')
    page.get_by_role('button', name='暂停', exact=True).click()
    page.evaluate('window.billiardCanvas = document.querySelector(".billiard-canvas")')
    page.get_by_role('button', name='网页全屏', exact=True).click()
    expect(page.locator('dialog[open] .billiard-canvas')).to_have_count(1)
    assert page.evaluate('window.billiardCanvas === document.querySelector(".billiard-canvas")'), 'Fullscreen must retain the game instance'
    expect(canvas).to_have_attribute('data-shots', '1')
    for width, height in [(1440, 1000), (1024, 600), (768, 1000), (601, 900), (600, 900), (390, 844), (320, 568), (844, 390), (568, 320)]:
        page.set_viewport_size({'width': width, 'height': height})
        page.wait_for_timeout(180)
        fits(page, fullscreen=True)
    page.set_viewport_size({'width': 1440, 'height': 1100})
    page.get_by_role('button', name='退出全屏', exact=True).focus()
    page.keyboard.press('Escape')
    expect(page.locator('dialog[open]')).to_have_count(0)
    expect(page.get_by_role('button', name='网页全屏', exact=True)).to_be_focused()
    expect(canvas).to_have_attribute('data-shots', '1')
    page.get_by_role('button', name='重新开始', exact=True).click()
    # Every theme, regular/minimum widths, and the transition redrawing path.
    colors = set()
    for palette in ['fufu-blue', 'hutao-red']:
        for theme in ['dark', 'light']:
            page.evaluate('([palette, theme]) => { document.documentElement.dataset.palette = palette; document.documentElement.dataset.theme = theme }', [palette, theme])
            colors.add(canvas.evaluate('el => getComputedStyle(el).getPropertyValue("--billiard-felt")'))
            for width in [320, 390, 600, 601, 768, 1024, 1440]:
                page.set_viewport_size({'width': width, 'height': 1100})
                page.wait_for_timeout(70)
                fits(page)
            page.locator('.billiard-surface').screenshot(path=str(out / f'{palette}-{theme}.png'))
    assert len(colors) == 4, 'The canvas must use all four site themes'
    # Use the actual shared theme panel and inspect a still-table pixel over time.
    sample = '(el) => Array.from(el.getContext("2d").getImageData(Math.round(el.width * .35), Math.round(el.height * .4), 1, 1).data).slice(0, 3)'
    before = canvas.evaluate(sample)
    page.get_by_role('button', name='主题设置', exact=True).click()
    page.get_by_role('button', name='胡桃红', exact=True).click()
    page.get_by_role('button', name='深色', exact=True).click()
    page.wait_for_timeout(100)
    midway = canvas.evaluate(sample)
    page.wait_for_timeout(500)
    after = canvas.evaluate(sample)
    assert before != after and midway != after, 'A resting table must repaint during the shared theme transition'
    page.keyboard.press('Escape')
    # Blur cancels charge and pauses; navigating away cancels all stale work.
    canvas.focus()
    page.keyboard.press('Enter')
    page.keyboard.down(' ')
    page.evaluate('window.dispatchEvent(new Event("blur"))')
    page.keyboard.up(' ')
    expect(canvas).to_have_attribute('data-shots', '0')
    expect(page.get_by_text('已暂停', exact=True)).to_be_visible()
    page.get_by_role('link', name='全部游戏', exact=True).click()
    expect(canvas).to_have_count(0)
    page.wait_for_timeout(1200)
    expect(page.locator('.game-card')).to_have_count(23)
    assert not remote, remote
    assert not errors, errors
    context.close()
    # Genuine touch events on a rotated phone canvas, with reduced motion.
    mobile = browser.new_context(viewport={'width': 390, 'height': 1000}, is_mobile=True, has_touch=True, reduced_motion='reduce')
    page = mobile.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base + '/games/billiards', wait_until='networkidle')
    canvas = page.locator('.billiard-canvas')
    page.touchscreen.tap(*table_point(page, 210, 252))
    expect(canvas).to_have_attribute('data-phase', 'aiming')
    x, y = table_point(page, 650, 252)
    cdp = mobile.new_cdp_session(page)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    page.wait_for_timeout(180)
    expect(canvas).to_have_attribute('data-charging', 'true')
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchCancel', 'touchPoints': []})
    expect(canvas).to_have_attribute('data-charging', 'false')
    expect(canvas).to_have_attribute('data-shots', '0')
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    page.wait_for_timeout(250)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    expect(canvas).to_have_attribute('data-shots', '1')
    page.get_by_role('button', name='暂停', exact=True).click()
    page.get_by_role('button', name='网页全屏', exact=True).click()
    fits(page, fullscreen=True)
    page.get_by_role('button', name='重新开始', exact=True).click()
    page.touchscreen.tap(*table_point(page, 210, 252))
    expect(canvas).to_have_attribute('data-phase', 'aiming')
    x, y = table_point(page, 650, 252)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    page.wait_for_timeout(200)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    expect(canvas).to_have_attribute('data-shots', '1')
    page.get_by_role('button', name='退出全屏', exact=True).click()
    page.locator('.billiard-surface').screenshot(path=str(out / 'phone-portrait.png'))
    assert not errors, errors
    browser.close()
print('Billiards browser checks passed: real pointer/touch/keyboard, worker turns, cancellation, pause, fullscreen, four themes, minimum widths and navigation cleanup.')
