"""Play the 3D worm and verify catalog motion, fullscreen, keyboard and touch."""
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
loopback = urlsplit(base).netloc


def launch(page):
    start = page.get_by_role('button', name='开始游戏', exact=True)
    expect(start).to_be_enabled(timeout=20000)
    return start


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
    )
    context = browser.new_context(viewport={'width': 1280, 'height': 960})
    context.add_init_script('Math.random = () => 0.41')
    page = context.new_page()
    errors, external = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: external.append(request.url)
            if urlsplit(request.url).scheme in ('http', 'https') and urlsplit(request.url).netloc != loopback else None)
    page.goto(base + '/game')
    filters = page.get_by_role('radiogroup', name='游戏分类')
    expect(page.locator('#game-results .game-card')).to_have_count(23)
    animation_probe = page.locator('#game-results').evaluate('''(grid) => {
        const selection = document.querySelector('.game-filters button:nth-of-type(4)')
        return new Promise(resolve => {
            selection.click()
            const end = performance.now() + 800
            function sample() {
                if (selection.getAttribute('aria-checked') === 'true') {
                    const cards = [...grid.querySelectorAll('.game-card')]
                    const moving = cards.flatMap(card => card.getAnimations()).filter(animation =>
                        animation.effect.getTiming().duration === 150)
                    resolve(cards.length === 5 && moving.length > 0 && moving.length <= 5
                        && !grid.querySelector('.game-card[href="/games/chess"]'))
                } else if (performance.now() > end) {
                    resolve(false)
                } else {
                    requestAnimationFrame(sample)
                }
            }
            requestAnimationFrame(sample)
        })
    }''')
    assert animation_probe
    expect(filters.get_by_role('radio', name='休闲街机')).to_be_checked()
    expect(page.locator('#game-results .game-card')).to_have_count(5)
    page.evaluate('''async () => {
        const options = document.querySelectorAll('.game-filters button')
        for (const index of [0, 6, 2, 3]) {
            options[index].click()
            await new Promise(requestAnimationFrame)
        }
    }''')
    expect(filters.get_by_role('radio', name='休闲街机')).to_be_checked()
    expect(page.locator('#game-results .game-card')).to_have_count(5)
    expect(page).to_have_url(base + '/game?category=arcade')
    card = page.locator('.game-card[href="/games/eworm"]')
    cover = card.locator('img')
    cover.scroll_into_view_if_needed()
    assert cover.evaluate('async (el) => { await el.decode(); return el.naturalWidth === 768 }')
    card.click()
    expect(page).to_have_title('贪吃虫 · 小游戏 · a彬彬a')
    start = launch(page)
    field = page.locator('.worm-stage')
    world = page.get_by_role('radiogroup', name='场地')
    skin = page.get_by_role('radiogroup', name='外观')
    world.get_by_role('radio', name='糖果花园').click()
    expect(field).to_have_attribute('data-world', 'candy')
    skin.get_by_role('radio', name='丁香紫').click()
    expect(skin.get_by_role('radio', name='丁香紫')).to_be_checked()
    world.get_by_role('radio', name='晴日草坪').click()

    page.clock.install()
    start.click()
    expect(field).to_be_focused()
    page.clock.run_for(850)
    score = page.locator('.worm-stats dd').first
    expect(score).to_have_text('10 +10')
    expect(page.locator('.worm-stats dd').nth(2)).to_have_text('8')
    expect(page.locator('.worm-map')).to_be_visible()
    assert page.locator('.worm-score-pop').evaluate("(el) => getComputedStyle(el).animationName === 'worm-score-rise'")
    page.keyboard.down('Space')
    page.clock.run_for(500)
    energy = page.locator('.worm-meters progress').first
    assert float(energy.get_attribute('value')) < 100
    page.keyboard.up('Space')
    page.keyboard.press('p')
    expect(page.get_by_role('button', name='继续游戏')).to_be_focused()
    energy_before = energy.get_attribute('value')
    page.clock.run_for(1000)
    assert energy.get_attribute('value') == energy_before
    current_canvas = page.locator('.worm-canvas').element_handle()
    page.get_by_role('button', name='网页全屏', exact=True).click()
    page.clock.run_for(250)
    expect(page.get_by_role('button', name='退出全屏', exact=True)).to_be_visible()
    assert current_canvas.evaluate("(canvas) => canvas === document.querySelector('.worm-canvas')")
    expect(page.get_by_role('button', name='继续游戏')).to_be_visible()
    page.keyboard.press('Escape')
    page.clock.run_for(300)
    expect(page.get_by_role('button', name='网页全屏', exact=True)).to_be_focused()
    page.get_by_role('button', name='继续游戏').click()
    page.clock.run_for(6000)
    expect(page.get_by_role('heading', name='撞到了场地边缘')).to_be_visible()
    expect(page.get_by_role('button', name='再玩一局')).to_be_focused()
    page.get_by_role('button', name='返回菜单').click()
    expect(skin.get_by_role('radio', name='丁香紫')).to_be_checked()
    assert not external, external
    assert not errors, errors
    context.close()

    phone = browser.new_context(viewport={'width': 320, 'height': 740}, color_scheme='light',
                                has_touch=True, is_mobile=True, device_scale_factor=1, reduced_motion='reduce')
    phone.add_init_script('Math.random = () => 0.41')
    page = phone.new_page()
    page.goto(base + '/games/eworm')
    start = launch(page)
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    page.clock.install()
    start.tap()
    page.clock.run_for(700)
    expect(page.locator('.worm-stats dd').first).to_have_text('10 +10')
    assert page.locator('.worm-score-pop').evaluate("(el) => getComputedStyle(el).display === 'none'")
    canvas = page.locator('.worm-canvas')
    canvas.scroll_into_view_if_needed()
    bounds = canvas.bounding_box()
    x = bounds['x'] + bounds['width'] * 0.72
    y = bounds['y'] + bounds['height'] * 0.73
    cdp = phone.new_cdp_session(page)
    initial_scroll = page.evaluate('scrollY')
    before = page.locator('.worm-map canvas').evaluate('(el) => el.toDataURL()')
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y + 24}]})
    page.clock.run_for(200)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    assert page.evaluate('scrollY') == initial_scroll
    assert page.locator('.worm-map canvas').evaluate('(el) => el.toDataURL()') != before
    boost = page.get_by_role('button', name='按住冲刺')
    boost.scroll_into_view_if_needed()
    rect = boost.bounding_box()
    x, y = rect['x'] + rect['width'] / 2, rect['y'] + rect['height'] / 2
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    page.clock.run_for(300)
    expect(boost).to_have_attribute('aria-pressed', 'true')
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    page.clock.run_for(160)
    expect(boost).to_have_attribute('aria-pressed', 'false')
    print('eWorm browser passed: 3D boot, themed game, scoring, boost, pause, collision, fullscreen, catalog motion and 320px touch.')
