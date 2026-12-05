"""Saltline: real WebGL gameplay, iframe lifecycle, fullscreen, themes and touch."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
out = Path('artifacts/saltline')
out.mkdir(parents=True, exist_ok=True)

def check_touch(browser, dpr):
    phone = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, reduced_motion='reduce', device_scale_factor=dpr)
    page = phone.new_page()
    page.goto(base + '/games/saltline', wait_until='networkidle')
    page.get_by_role('button', name='网页全屏', exact=True).tap()
    page.get_by_role('button', name='载入游戏', exact=True).tap()
    expect(page.locator('.saltline-launch')).to_have_count(0, timeout=60000)
    frame = page.frame_locator('.saltline-frame')
    game = page.locator('.saltline-frame').element_handle().content_frame()
    game.wait_for_function('window.__ready || window.__fatal', timeout=60000)
    frame.locator('[data-act="deploy"]').tap(timeout=60000)
    game.evaluate('window.__G.game.start({skipIntro:true})')
    game.wait_for_function('window.__G.input.touch')
    page.set_viewport_size({'width': 844, 'height': 390})
    game.wait_for_function('innerWidth >= 800 && innerHeight < 390')
    expect(frame.locator('.touch')).to_be_visible()
    expect(frame.locator('.t-fire')).to_be_visible(timeout=60000)
    expect(frame.locator('.t-reload')).to_be_visible()
    expect(frame.locator('.t-jump')).to_be_visible()
    ammo = game.evaluate('window.__G.weapon.ammo')
    rect = frame.locator('.t-fire').bounding_box()
    assert rect['x'] >= 0 and rect['y'] >= 0
    assert rect['x'] + rect['width'] <= 845 and rect['y'] + rect['height'] <= 391
    cdp = phone.new_cdp_session(page)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': rect['x'] + rect['width']/2, 'y': rect['y'] + rect['height']/2}]})
    page.wait_for_timeout(1000)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    game.wait_for_function(f'window.__G.weapon.ammo < {ammo}', timeout=60000)
    game.wait_for_function('getComputedStyle(document.querySelector(".hud")).opacity === "1"')
    page.screenshot(path=str(out / 'touch-landscape.png'))
    page.get_by_role('button', name='退出全屏', exact=True).tap()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    phone.close()

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader'],
    )
    dpr = float(os.environ.get('HOMEPAGE_SALTLINE_DPR', '1'))
    section = os.environ.get('HOMEPAGE_SALTLINE_SECTION', 'all')
    if section == 'touch':
        check_touch(browser, dpr)
        browser.close()
        print('Saltline touch controls, orientation and fullscreen passed.')
        raise SystemExit(0)
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce', device_scale_factor=dpr)
    page = context.new_page()
    errors, requests = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: requests.append(request.url))
    page.goto(base + '/game', wait_until='networkidle')
    expect(page.locator('.game-card')).to_have_count(23)
    page.evaluate('window.headerProbe = document.querySelector(".header")')
    page.locator('.game-card[href="/games/saltline"]').click()
    expect(page.get_by_role('heading', name='Saltline 盐线', exact=True, level=1)).to_be_visible()
    expect(page.locator('.saltline-credit')).to_contain_text('许可待确认')
    assert page.locator('.saltline-frame').count() == 0
    assert not any('/game-assets/saltline/' in url for url in requests)
    assert page.evaluate('window.headerProbe === document.querySelector(".header")')
    assert page.title() == 'Saltline 盐线 · 小游戏 · a彬彬a'
    expect(page.locator('link[rel="canonical"]')).to_have_attribute('href', 'https://zxabinbina.cc.cd/games/saltline')

    page.get_by_role('button', name='载入游戏', exact=True).click()
    frame = page.frame_locator('.saltline-frame')
    expect(frame.locator('[data-act="deploy"]')).to_be_visible(timeout=60000)
    expect(page.locator('.saltline-launch')).to_have_count(0, timeout=60000)
    game = page.locator('.saltline-frame').element_handle().content_frame()
    game.wait_for_function('window.__ready || window.__fatal', timeout=60000)
    assert game.evaluate('window.__ready && !window.__fatal')
    assert game.evaluate('window.__G.renderer.getContext().getParameter(window.__G.renderer.getContext().VERSION)').startswith('WebGL 2')
    assert not any('fonts.googleapis.com' in url or 'fonts.gstatic.com' in url for url in requests)
    assert game.evaluate('(() => { try { localStorage.getItem("probe"); return false } catch { return true } })()')
    print('Saltline: real WebGL boot and isolated local runtime passed.', flush=True)

    # A fullscreen transition must preserve the exact JS context and run state.
    game.evaluate('window.fullscreenProbe = window.__G')
    page.get_by_role('button', name='网页全屏', exact=True).click()
    expect(page.locator('.saltline-dialog')).to_have_class('game-viewport is-fullscreen saltline-dialog game-frame-dialog game-fullscreen-dialog')
    assert game.evaluate('window.fullscreenProbe === window.__G')
    assert page.locator('.saltline-dialog').evaluate('(el) => el.matches(":modal")')
    page.get_by_role('button', name='退出全屏', exact=True).click()
    assert game.evaluate('window.fullscreenProbe === window.__G')
    assert not page.locator('.saltline-dialog').evaluate('(el) => el.matches(":modal")')
    assert page.locator('.game-fullscreen-toggle').evaluate('(el) => document.activeElement === el')

    # Run the real game, skip its cinematic via the game's normal start API, then
    # use the documented keyboard controls to move and fire (no mock game engine).
    frame.locator('[data-act="deploy"]').click()
    game.evaluate('window.__G.game.start({skipIntro:true})')
    game.wait_for_function('window.__G.game.state === "playing"')
    position = game.evaluate('[window.__G.player.pos.x, window.__G.player.pos.z]')
    page.keyboard.down('w')
    page.wait_for_timeout(600)
    page.keyboard.up('w')
    assert game.evaluate('[window.__G.player.pos.x, window.__G.player.pos.z]') != position
    ammo = game.evaluate('window.__G.weapon.ammo')
    page.keyboard.down('Enter')
    page.wait_for_timeout(500)
    page.keyboard.up('Enter')
    assert game.evaluate('window.__G.weapon.ammo') < ammo
    page.get_by_role('button', name='暂停', exact=True).click()
    game.wait_for_function('window.__G.game.state === "paused"')
    expect(frame.locator('[data-s="paused"]')).to_be_visible()

    page.get_by_role('button', name='网页全屏', exact=True).click()
    frame.locator('[data-act="resume"]').focus()
    page.keyboard.press('Escape')
    expect(page.get_by_role('button', name='网页全屏', exact=True)).to_be_visible()
    assert game.evaluate('window.fullscreenProbe === window.__G')
    page.screenshot(path=str(out / 'desktop.png'), full_page=True)
    print('Saltline: movement, firing, pause and fullscreen context preservation passed.', flush=True)

    # The original game's settings and holdout mode remain usable.
    frame.locator('[data-s="paused"] [data-act="settings"]').click()
    expect(frame.locator('.panel')).to_be_visible()
    frame.locator('#s-sens').evaluate('(el) => {el.value="1.5";el.dispatchEvent(new Event("input", {bubbles:true}))}')
    expect(frame.locator('[data-o="sens"]')).to_contain_text('1.50')
    frame.locator('[data-act="fullscreen"]').click()
    expect(page.get_by_role('button', name='退出全屏', exact=True)).to_be_visible()
    assert game.evaluate('window.fullscreenProbe === window.__G')
    page.get_by_role('button', name='退出全屏', exact=True).click()
    frame.locator('[data-act="close-panel"]').click()
    game.evaluate('window.__G.game.start({skipIntro:true,mode:"holdout"})')
    game.wait_for_function('window.__G.game.run.mode === "holdout" && window.__G.game.state === "playing"')
    page.get_by_role('button', name='暂停', exact=True).click()
    page.get_by_role('button', name='重新载入', exact=True).click()
    try:
        expect(page.locator('.saltline-launch')).to_have_count(0, timeout=60000)
    except AssertionError:
        probe = page.locator('.saltline-frame').element_handle().content_frame()
        print(probe.evaluate('({fatal:window.__fatal,ready:window.__ready,boot:document.querySelector("#boot-msg")?.textContent,classes:document.querySelector("#boot")?.className,errors:window.__errors?.slice(-3)})'), flush=True)
        raise
    game = page.locator('.saltline-frame').element_handle().content_frame()
    assert game.evaluate('window.fullscreenProbe === undefined && window.__G.game.state === "title"')
    print('Saltline: settings, holdout and reload passed.', flush=True)

    # Verify failure display and retry using the runtime's real fatal channel.
    game.evaluate('window.__fatal = "WebGL context unavailable"')
    expect(page.locator('.saltline-launch [role="alert"]')).to_be_visible()
    expect(page.locator('.saltline-frame')).to_have_attribute('inert', '')
    page.locator('.saltline-launch').get_by_role('button', name='重新载入').click()
    expect(page.locator('.saltline-launch')).to_have_count(0, timeout=60000)
    print('Saltline: fatal feedback and retry passed.', flush=True)
    game = page.locator('.saltline-frame').element_handle().content_frame()
    # Gameplay was checked above. Stop rendering while checking shell geometry
    # to avoid repeatedly compiling full-resolution shaders in software WebGL.
    game.evaluate('window.__G.renderer.setAnimationLoop(null)')

    # Themes / 320px affect the shell; the game keeps its original scene palette.
    for theme in ['dark', 'light']:
        for palette in ['fufu-blue', 'hutao-red']:
            page.evaluate('([theme,palette]) => {document.documentElement.dataset.theme=theme;document.documentElement.dataset.palette=palette}', [theme, palette])
            for width in [320, 390, 768, 1440]:
                page.set_viewport_size({'width': width, 'height': 900})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (theme, palette, width)
                page.get_by_role('button', name='网页全屏', exact=True).click()
                rect = page.locator('.saltline-stage').bounding_box()
                assert rect['x'] >= 0 and rect['y'] >= 0 and rect['x'] + rect['width'] <= width + 1
                assert rect['y'] + rect['height'] <= 901
                page.get_by_role('button', name='退出全屏', exact=True).click()
            game.evaluate('window.__G.render.resize(); window.__G.render.frame(0)')
            page.evaluate('window.scrollTo({top:0,behavior:"instant"})')
            page.screenshot(path=str(out / f'{theme}-{palette}.png'), full_page=True)

    page.locator('.tool-back').click()
    expect(page.locator('.games-grid')).to_be_visible()
    assert page.locator('.saltline-frame').count() == 0
    assert page.locator('dialog:modal').count() == 0
    assert not page.evaluate('document.documentElement.classList.contains("game-fullscreen-open")')
    assert page.evaluate('window.headerProbe === document.querySelector(".header")')
    assert not errors, errors
    context.close()

    if section != "desktop":
        check_touch(browser, dpr)
    browser.close()

print('Saltline desktop WebGL, movement/fire, settings, holdout, fullscreen preservation, retry, cleanup and themes passed.' + (' Touch also passed.' if section == 'all' else ''))
