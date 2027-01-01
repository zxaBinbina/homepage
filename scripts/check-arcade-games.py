"""Verify the three GitHub games through the built site's normal entry points."""
import os

from playwright.sync_api import expect, sync_playwright

base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')


def load_embedded(page):
    page.get_by_role('button', name='载入游戏', exact=True).click()
    frame = page.locator('.embedded-stage iframe')
    expect(frame).to_have_attribute('sandbox', 'allow-scripts')
    expect(frame).not_to_have_attribute('inert', '')
    return frame.content_frame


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
    desktop.add_init_script('Math.random = () => 0.3')
    page = desktop.new_page()
    page.add_locator_handler(page.locator('.festival-notice[open]'), lambda notice: notice.locator('button').click())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base + '/game')
    cards = page.locator('.game-card')
    expect(cards).to_have_count(26)
    filters = page.get_by_role('radiogroup', name='游戏分类')
    puzzle = filters.get_by_role('radio', name='益智解谜')
    puzzle.click()
    expect(puzzle).to_be_checked()
    expect(page).to_have_url(base + '/game?category=puzzle')
    expect(cards).to_have_count(7)
    expect(page.locator('.games-directory-meta [role="status"]')).to_have_text('7 款游戏')
    assert set(cards.evaluate_all('(links) => links.map((link) => link.getAttribute("href"))')) == {
        '/games/2048', '/games/minesweeper', '/games/sudoku', '/games/huarongdao',
        '/games/cube-composer', '/games/drift-dock', '/games/handle',
    }
    filters.get_by_role('radio', name='益智解谜').press('ArrowRight')
    board_category = filters.get_by_role('radio', name='棋牌对弈')
    expect(board_category).to_be_checked()
    expect(board_category).to_be_focused()
    expect(cards).to_have_count(8)
    board_category.press('Home')
    expect(filters.get_by_role('radio', name='全部')).to_be_checked()
    expect(page).to_have_url(base + '/game')
    expect(cards).to_have_count(26)
    filters.get_by_role('radio', name='体育竞速').click()
    cards.and_(page.locator('[href="/games/monochrome-race"]')).click()
    expect(page).to_have_url(base + '/games/monochrome-race')
    page.go_back()
    expect(page).to_have_url(base + '/game?category=sports')
    expect(cards).to_have_count(2)
    expect(filters.get_by_role('radio', name='体育竞速')).to_be_checked()
    filters.get_by_role('radio', name='全部').click()
    expect(cards).to_have_count(26)
    for game in ('drift-dock', 'elematter', 'monochrome-race'):
        image = cards.and_(page.locator(f'[href="/games/{game}"]')).locator('img')
        image.scroll_into_view_if_needed()
        assert image.evaluate('async (el) => { await el.decode(); return el.naturalWidth === 768 }')

    page.evaluate('window.headerProbe = document.querySelector(".header")')
    cards.and_(page.locator('[href="/games/drift-dock"]')).click()
    expect(page).to_have_title('冰面泊位 · 小游戏 · a彬彬a')
    expect(page.locator('.embedded-stage iframe')).to_have_count(0)
    with page.expect_event('worker', predicate=lambda worker: worker.url.startswith('blob:null/')):
        drift = load_embedded(page)
    expect(drift.locator('html')).to_have_attribute('lang', 'zh-CN')
    expect(drift.get_by_role('heading', name='冰面泊位', exact=True)).to_be_visible()
    expect(drift.locator('[data-music-toggle]').first).to_have_attribute('aria-pressed', 'false')
    drift.get_by_role('button', name='玩法说明', exact=True).click()
    expect(drift.locator('#modal-help')).to_contain_text('染色格')
    drift.get_by_role('button', name='知道了', exact=True).click()
    drift.get_by_role('button', name='选择关卡', exact=True).click()
    expect(drift.locator('.chapter')).to_have_count(7)
    expect(drift.locator('.level-btn')).to_have_count(148)
    assert drift.locator('body').evaluate('''() => {
        const names = window.__driftdock.levels.map(({ name }) => name)
        return names.every(name => /[\u4e00-\u9fff]/.test(name) && !/[a-z]/i.test(name))
            && names[123] === '绝对零度' && names.at(-1) === '晨光归港'
    }''')
    drift.get_by_role('button', name='返回首页', exact=True).click()
    drift.get_by_role('button', name='开始游戏', exact=True).click()
    if drift.locator('#modal-help').is_visible():
        drift.locator('#btn-help-close').click()
    board = drift.locator('#board')
    board.press('ArrowRight')
    expect(drift.locator('#modal-win')).to_be_visible()
    expect(drift.get_by_role('heading', name='满星入泊！')).to_be_visible()
    drift.get_by_role('button', name='下一关', exact=True).click()
    expect(drift.locator('#hud-name')).to_have_text('转过弯角')
    board.press('ArrowDown')
    expect(drift.locator('#hud-moves')).to_have_text('1')
    drift.locator('#btn-hint').click()
    expect(drift.locator('#btn-hint')).to_be_enabled()
    expect(drift.locator('#tip')).to_contain_text('提示：将高亮的方块向右滑动')
    page.get_by_role('button', name='网页全屏', exact=True).click()
    expect(page.locator('.game-frame-dialog:modal')).to_be_visible()
    board.press('Escape')
    expect(page.get_by_role('button', name='网页全屏', exact=True)).to_be_focused()
    expect(drift.locator('#hud-moves')).to_have_text('1')
    drift.get_by_role('button', name='撤销（Z）', exact=True).press('Enter')
    expect(drift.locator('#hud-moves')).to_have_text('0')

    page.get_by_role('link', name='全部游戏', exact=True).click()
    cards.and_(page.locator('[href="/games/elematter"]')).click()
    assert page.evaluate('window.headerProbe === document.querySelector(".header")')
    tower = load_embedded(page)
    expect(tower.locator('.d-fragments')).to_have_text('500')
    tower.locator('.tile:not(.path)').nth(30).click()
    earth = tower.get_by_role('button', name='建造土塔')
    earth.hover()
    expect(tower.locator('.build-type')).to_have_text('土塔')
    expect(tower.locator('.build-dmg')).to_have_text('中 · 对风元素 +50%')
    expect(tower.locator('.build-rng')).to_have_text('中')
    earth.click()
    expect(tower.locator('.d-fragments')).to_have_text('300')
    tower.locator('.t-wrap').first.click()
    tower.get_by_role('button', name='升级塔').hover()
    expect(tower.locator('.tower-label')).to_have_text('升级至 2 级')
    tower.get_by_role('button', name='回收塔').hover()
    expect(tower.locator('.tower-label')).to_have_text('回收 75%')
    tower.locator('.tower-menu-wrap').click(position={'x': 10, 'y': 180})
    tower.locator('.b-play').click()
    expect(tower.locator('.d-wave')).to_contain_text('1 /')
    tower.locator('.b-send').click()
    expect(tower.locator('.d-wave')).to_contain_text('2 /')
    page.get_by_role('button', name='暂停', exact=True).click()
    expect(page.get_by_role('button', name='继续', exact=True)).to_be_focused()
    tick = tower.locator('body').evaluate('() => g.play.tick')
    page.wait_for_timeout(120)
    assert tower.locator('body').evaluate('() => g.play.tick') == tick
    page.get_by_role('button', name='继续', exact=True).click()
    page.get_by_role('button', name='网页全屏', exact=True).click()
    expect(tower.locator('.d-wave')).to_contain_text('2 /')
    page.keyboard.press('Escape')
    expect(page.get_by_role('button', name='网页全屏', exact=True)).to_be_focused()
    mode = page.get_by_label('游戏模式', exact=True)
    expect(mode).to_have_value('campaign')
    mode.select_option('endless')
    expect(tower.locator('.d-wave')).to_have_text('0 / ∞')
    expect(tower.locator('.d-fragments')).to_have_text('500')
    expect(tower.locator('.t-wrap')).to_have_count(0)
    tower.locator('.b-play').click()
    expect(tower.locator('.d-wave')).to_have_text('1 / ∞')
    tower.locator('.b-send').click()
    expect(tower.locator('.d-wave')).to_have_text('2 / ∞')
    expect(tower.locator('.b-send')).to_have_attribute('aria-disabled', 'true')
    assert tower.locator('.b-send').evaluate('button => { button.click(); return g.play.wave }') == 2
    # Simulate clearing waves to exercise the real progression without a lengthy playthrough.
    checkpoints = tower.locator('body').evaluate('''() => {
        const state = g.play
        const checkpoints = []
        for (let i = 0; i < 58; i++) {
            state.activeWaves.empty()
            state.enemies.collection.forEach(enemy => enemy.dom.enemy.remove())
            state.enemies.empty()
            state.updateWaves()
            if (state.wave === 41 || state.wave === 60) {
                const current = state.activeWaves.getAt(0)
                checkpoints.push({
                    wave: current.num + 1, next: state.waves.length,
                    interval: current.tickMax, bosses: current.enemies.collection.filter(e => e.isBoss).length,
                })
            }
            if (state.won || !state.activeWaves.length) break
        }
        return checkpoints
    }''')
    assert checkpoints == [
        {'wave': 41, 'next': 1, 'interval': 12, 'bosses': 0},
        {'wave': 60, 'next': 1, 'interval': 12, 'bosses': 4},
    ]
    expect(tower.locator('.d-wave')).to_have_text('60 / ∞')
    expect(tower.locator('#result')).to_be_hidden()
    tower.locator('body').evaluate('() => { g.play.lives = 1; g.play.removeLife() }')
    expect(tower.locator('#result p')).to_have_text('防线失守，坚持到第60波。')
    tower.get_by_role('button', name='重新开始', exact=True).click()
    expect(tower.locator('.d-wave')).to_have_text('0 / ∞')
    expect(mode).to_have_value('endless')
    mode.select_option('campaign')
    expect(tower.locator('.d-wave')).to_have_text('0 / 40')
    page.get_by_role('link', name='全部游戏', exact=True).click()
    expect(page.locator('.embedded-stage iframe')).to_have_count(0)

    cards.and_(page.locator('[href="/games/monochrome-race"]')).click()
    page.clock.install()
    page.get_by_role('button', name='开始比赛').click()
    track = page.locator('.monochrome-race')
    for _ in range(4):
        track.press('ArrowLeft')
    page.clock.run_for(4800)
    expect(track.locator('dd').first).not_to_have_text('0')
    page.get_by_role('button', name='暂停', exact=True).click()
    expect(page.get_by_role('button', name='继续比赛')).to_be_focused()
    time = track.locator('dd').last.inner_text()
    page.clock.run_for(1300)
    expect(track.locator('dd').last).to_have_text(time)
    page.get_by_role('button', name='网页全屏', exact=True).click()
    expect(page.get_by_role('button', name='继续比赛')).to_be_visible()
    page.keyboard.press('Escape')
    page.get_by_role('button', name='继续比赛').click()
    for _ in range(3):
        track.press('ArrowRight')
    page.clock.run_for(4800)
    expect(track.get_by_role('status')).to_contain_text('撞车了')
    page.get_by_role('button', name='再跑一局').click()
    expect(track.locator('dd').first).to_have_text('0')
    expect(track.locator('dd').nth(1)).not_to_have_text('0')
    assert not errors, errors
    desktop.close()

    mobile = browser.new_context(
        viewport={'width': 320, 'height': 740},
        is_mobile=True,
        has_touch=True,
        color_scheme='light',
        reduced_motion='reduce',
    )
    page = mobile.new_page()
    page.add_locator_handler(page.locator('.festival-notice[open]'), lambda notice: notice.locator('button').click())
    page.goto(base + '/game?category=invalid')
    filters = page.get_by_role('radiogroup', name='游戏分类')
    expect(filters.get_by_role('radio', name='全部')).to_be_checked()
    expect(page.locator('.game-card')).to_have_count(26)
    filters.get_by_role('radio', name='策略塔防').tap()
    expect(page.locator('.game-card')).to_have_count(1)
    expect(page.locator('.game-card h2')).to_have_text('四元素塔防')
    assert filters.evaluate('''(group) => {
        const items = [...group.querySelectorAll('button')].map((button) => button.getBoundingClientRect())
        return new Set(items.map((item) => item.top)).size > 1
            && items.every((item) => item.height >= 44 && item.right <= innerWidth)
    }''')
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    page.goto(base + '/games/drift-dock')
    drift = load_embedded(page)
    assert drift.locator('#screen-title').evaluate('''(screen) => {
        const toggles = screen.querySelector('.corner-toggles').getBoundingClientRect()
        const logo = screen.querySelector('.logo').getBoundingClientRect()
        return toggles.bottom <= logo.top && logo.left >= 0 && logo.right <= innerWidth
    }''')
    drift.get_by_role('button', name='开始游戏', exact=True).tap()
    if drift.locator('#modal-help').is_visible():
        drift.locator('#btn-help-close').tap()
    assert drift.locator('.controls').evaluate('''(controls) => [...controls.querySelectorAll('button')].every(button => {
        const box = button.getBoundingClientRect()
        return box.height >= 44 && box.left >= 0 && box.right <= innerWidth
    })''')
    block = drift.locator('#board .block').first
    block.scroll_into_view_if_needed()
    box = block.bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    cdp = mobile.new_cdp_session(page)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + 95, 'y': y}]})
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    expect(drift.locator('#modal-win')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')

    page.goto(base + '/games/elematter')
    tower = load_embedded(page)
    assert tower.locator('body').evaluate('() => document.documentElement.scrollWidth > innerWidth')
    tower.locator('.tile:not(.path)').nth(30).tap()
    tower.get_by_role('button', name='建造土塔').tap()
    expect(tower.locator('.d-fragments')).to_have_text('300')
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    page.set_viewport_size({'width': 844, 'height': 390})
    page.get_by_role('button', name='网页全屏', exact=True).tap()
    expect(page.locator('.game-frame-dialog:modal')).to_be_visible()
    dimensions = tower.locator('.g').evaluate('''(board) => new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const box = board.getBoundingClientRect()
            resolve([box.width, box.height, innerWidth, innerHeight])
        }))
    })''')
    board_width, board_height, frame_width, frame_height = dimensions
    assert board_width <= frame_width + 1 and board_height <= frame_height + 1, dimensions
    expect(tower.locator('.d-fragments')).to_have_text('300')

    page.set_viewport_size({'width': 320, 'height': 740})
    page.goto(base + '/games/monochrome-race')
    page.get_by_role('button', name='开始比赛').tap()
    canvas = page.locator('.race-track canvas')
    before = canvas.evaluate("(el) => el.getContext('2d').getImageData(81, 341, 79, 18).data.join()")
    page.get_by_role('button', name='向右').tap()
    assert canvas.evaluate("(el) => el.getContext('2d').getImageData(81, 341, 79, 18).data.join()") != before
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    print('Arcade games passed: real play, worker hints, tower placement, racing scores, pause, fullscreen, and 320px touch.')
