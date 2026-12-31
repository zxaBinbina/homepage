"""Verify the GitHub games through the directory, real gameplay and touch input."""
import os

from playwright.sync_api import expect, sync_playwright

base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:5173').rstrip('/')
snapshot = '(canvas) => canvas.toDataURL()'

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        args=['--no-sandbox'],
    )
    desktop = browser.new_context(
        viewport={'width': 1280, 'height': 960},
        color_scheme='dark',
        reduced_motion='reduce',
    )
    desktop.add_init_script('''(() => {
        const fillText = CanvasRenderingContext2D.prototype.fillText
        window.renderedCanvasText = new Set()
        CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
            window.renderedCanvasText.add(text)
            return fillText.call(this, text, ...args)
        }
    })()''')
    page = desktop.new_page()
    page.add_locator_handler(page.locator('.festival-notice[open]'), lambda notice: notice.locator('button').click())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base + '/game')
    first = page.locator('.game-card[href="/games/cube-composer"]')
    second = page.locator('.game-card[href="/games/stolen-sword"]')
    for link in (first, second):
        image = link.locator('img')
        image.scroll_into_view_if_needed()
        expect(image).to_be_visible()
        assert image.evaluate('async (el) => { await el.decode(); return el.naturalWidth === 768 }')

    page.evaluate('window.headerProbe = document.querySelector(".header")')
    first.click()
    level = page.get_by_label('选择关卡')
    expect(level.locator('option')).to_have_count(55)
    expect(level.locator('optgroup')).to_have_count(6)
    level.select_option('0.3')
    page.get_by_role('button', name='叠一层黄', exact=True).press('Enter')
    page.get_by_role('button', name='移除黄色', exact=True).press('Enter')
    expect(page.get_by_text('图案吻合，已过关。')).to_have_count(0)
    page.get_by_role('button', name='上移第 2 条').click()
    expect(page.get_by_text('图案吻合，已过关。')).to_be_visible()
    page.get_by_role('button', name='网页全屏', exact=True).click()
    expect(page.get_by_text('图案吻合，已过关。')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.get_by_role('button', name='网页全屏', exact=True)).to_be_focused()
    page.get_by_role('button', name='下一关').click()
    expect(level).to_have_value('0.4')
    level.select_option('0.3')
    expect(page.get_by_text('图案吻合，已过关。')).to_be_visible()
    page.get_by_role('button', name='删除第 1 条').click()
    expect(page.get_by_text('图案吻合，已过关。')).to_have_count(0)
    page.get_by_role('button', name='重置指令').click()
    expect(page.locator('.cube-program li')).to_have_count(0)

    page.get_by_role('link', name='全部游戏', exact=True).click()
    second.click()
    assert page.evaluate('window.headerProbe === document.querySelector(".header")')
    iframe = page.locator('.embedded-stage iframe')
    expect(iframe).to_have_count(0)
    runtime_requests = []
    page.on('request', lambda request: runtime_requests.append(request.url)
            if '/game-assets/stolen-sword/' in request.url else None)
    runtime_url = base + '/game-assets/stolen-sword/runtime.html'
    page.route(runtime_url, lambda route: route.abort(), times=1)
    page.clock.install()
    page.get_by_role('button', name='载入游戏', exact=True).click()
    page.clock.fast_forward(13000)
    expect(page.get_by_role('alert')).to_have_text('游戏暂时未能载入。')
    page.get_by_role('button', name='重新载入', exact=True).click()
    pause = page.get_by_role('button', name='暂停', exact=True)
    expect(pause).to_be_visible()
    expect(iframe).to_have_attribute('sandbox', 'allow-scripts')
    canvas = iframe.content_frame.locator('canvas')
    assert canvas.evaluate('(el) => el.width > 0 && el.height > 0')
    page.clock.run_for(2400)
    expect(iframe.content_frame.locator('html')).to_have_attribute('lang', 'zh-CN')
    assert canvas.evaluate("() => window.renderedCanvasText.has('飞剑追影')")
    runtime = page.request.get(runtime_url).text()
    for subtitle in ('找不到偷剑的人', '还是没找到偷剑的人', '不见他的踪影', '未完待续'):
        assert subtitle in runtime
    canvas.click()
    page.clock.run_for(1600)
    pause.click()
    resume = page.get_by_role('button', name='继续', exact=True)
    expect(resume).to_be_focused()
    page.clock.run_for(100)
    paused = canvas.evaluate(snapshot)
    page.clock.run_for(300)
    assert canvas.evaluate(snapshot) == paused
    resume.click()
    page.clock.run_for(300)
    assert canvas.evaluate(snapshot) != paused
    page.get_by_role('button', name='网页全屏', exact=True).click()
    dialog = page.locator('.game-frame-dialog')
    assert dialog.evaluate('(el) => el.matches(":modal")')
    canvas.click()
    page.keyboard.press('Escape')
    expect(page.get_by_role('button', name='网页全屏', exact=True)).to_be_focused()
    assert not dialog.evaluate('(el) => el.matches(":modal")')
    assert runtime_requests == [runtime_url, runtime_url]
    page.get_by_role('link', name='全部游戏', exact=True).click()
    expect(iframe).to_have_count(0)
    assert not errors, errors
    desktop.close()

    mobile = browser.new_context(
        viewport={'width': 320, 'height': 700},
        color_scheme='light',
        has_touch=True,
        is_mobile=True,
        device_scale_factor=1,
        reduced_motion='reduce',
    )
    page = mobile.new_page()
    page.add_locator_handler(page.locator('.festival-notice[open]'), lambda notice: notice.locator('button').click())
    page.goto(base + '/games/cube-composer')
    level = page.get_by_label('选择关卡')
    level.select_option('5.1')
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    for box in page.locator('.cube-wall-board').all():
        assert box.evaluate('(el) => el.scrollWidth === el.clientWidth')
    page.get_by_role('button', name='每列 ×2', exact=True).tap()
    page.get_by_role('button', name='每列 +1', exact=True).tap()
    expect(page.get_by_text('图案吻合，已过关。')).to_be_visible()
    page.goto(base + '/games/stolen-sword')
    page.get_by_role('button', name='载入游戏', exact=True).tap()
    iframe = page.locator('.embedded-stage iframe')
    expect(page.get_by_role('button', name='暂停', exact=True)).to_be_visible()
    canvas = iframe.content_frame.locator('canvas')
    canvas.scroll_into_view_if_needed()
    page.wait_for_timeout(2400)
    canvas.tap()
    page.wait_for_timeout(3400)
    box = canvas.bounding_box()
    assert box and box['width'] > 200 and box['height'] > 280
    x, y = box['x'] + box['width'] * 0.55, box['y'] + box['height'] * 0.55
    client = mobile.new_cdp_session(page)
    scroll = page.evaluate('scrollY')
    before = canvas.evaluate(snapshot)
    client.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    client.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x - 55, 'y': y + 75}]})
    client.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    page.wait_for_timeout(200)
    assert canvas.evaluate(snapshot) != before and page.evaluate('scrollY') == scroll
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    page.get_by_role('button', name='网页全屏', exact=True).tap()
    expect(page.get_by_role('button', name='退出全屏', exact=True)).to_be_visible()
    assert canvas.bounding_box()['width'] <= 320
    print('GitHub games passed: 55 selectable levels, program editing, retry, pause, fullscreen, teardown, and 320px touch.')
