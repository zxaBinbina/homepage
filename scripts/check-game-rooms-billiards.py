"""Two independent players against the real local Workers/SQLite/WebSocket fixture."""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:8796').rstrip('/')
out = Path('artifacts/rooms/billiards')
out.mkdir(parents=True, exist_ok=True)
widget = """window.turnstile={render(el,o){const b=document.createElement('button');b.type='button';b.textContent='测试安全验证';b.onclick=()=>o.callback((o.action==='room_join'?'join-':'create-')+Date.now());el.replaceChildren(b);return '1'},remove(){},reset(){}}"""
probe = """(() => {
  const Native = window.WebSocket;
  window.WebSocket = class extends Native {
    constructor(...args) { super(...args); this.addEventListener('message', e => {
      try { const v = JSON.parse(e.data); if (v.type === 'state' && v.room.kind === 'billiards') window.billiardRoom = v.room; } catch {}
    }); }
  };
})();"""


def table_point(page, x, y):
    canvas = page.locator('.billiard-online .billiard-canvas')
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    if page.viewport_size['width'] <= 600:
        return box['x'] + (675.1875 - y - 60) / 675.1875 * box['width'], box['y'] + (x + 60) / 1272 * box['height']
    return box['x'] + (x + 60) / 1272 * box['width'], box['y'] + (y + 60) / 675.1875 * box['height']


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    errors, contexts = [], []

    def client(width=1440, touch=False):
        context = browser.new_context(viewport={'width': width, 'height': 1000}, has_touch=touch, is_mobile=touch)
        context.route('https://challenges.cloudflare.com/turnstile/v0/api.js*', lambda route: route.fulfill(content_type='application/javascript', body=widget))
        context.add_init_script(probe)
        contexts.append(context)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + '/games/billiards', wait_until='networkidle')
        page.get_by_role('radio', name='朋友联机', exact=True).click()
        return page

    host, guest = client(), client(390, True)
    host.get_by_label('你的昵称', exact=True).fill('台球房主')
    host.get_by_role('button', name='测试安全验证').click()
    host.get_by_role('button', name='创建房间', exact=True).click()
    expect(host.locator('.room-number')).to_be_visible()
    code = re.search(r'\d{6}', host.locator('.room-number').inner_text()).group()
    guest.get_by_role('radio', name='加入房间', exact=True).click()
    guest.get_by_label('你的昵称', exact=True).fill('台球朋友')
    guest.get_by_label('6 位数字房间号', exact=True).fill(code)
    guest.get_by_role('button', name='测试安全验证').click()
    guest.get_by_role('button', name='加入房间', exact=True).click()
    expect(guest.locator('.room-number')).to_contain_text(code)

    def start():
        host.get_by_role('button', name='我准备好了', exact=True).click()
        guest.get_by_role('button', name='我准备好了', exact=True).click()
        host.get_by_role('button', name='开始对局', exact=True).click()
        for page in [host, guest]: expect(page.locator('.billiard-online .billiard-canvas')).to_be_visible()

    start()
    hc, gc = host.locator('.billiard-online .billiard-canvas'), guest.locator('.billiard-online .billiard-canvas')
    expect(guest.get_by_role('button', name='确认摆球', exact=True)).to_be_disabled()
    hc.focus()
    host.keyboard.press('Enter')
    for canvas in [hc, gc]: expect(canvas).to_have_attribute('data-phase', 'aiming')
    host.get_by_label('瞄准方向', exact=True).fill('90')
    host.get_by_label('击球力量', exact=True).fill('1')
    host.get_by_role('button', name='击球', exact=True).click()
    for page, canvas in [(host, hc), (guest, gc)]:
        expect(canvas).to_have_attribute('data-shots', '1')
        expect(canvas).to_have_attribute('data-replaying', 'true')
        expect(page.get_by_role('button', name='击球', exact=True)).to_be_disabled()
        expect(page.get_by_role('button', name='申请重开', exact=True)).to_be_disabled()
    first_image = hc.evaluate('el => el.toDataURL()')
    host.wait_for_timeout(120)
    assert hc.evaluate('el => el.toDataURL()') != first_image, 'The shared shot must move on the actual canvas'
    host.get_by_role('button', name='房间聊天', exact=False).click()
    host.get_by_role('textbox', name='聊天消息', exact=True).fill('这一杆，慢慢来。')
    host.get_by_role('button', name='发送消息').click()
    for canvas in [hc, gc]:
        expect(canvas).to_have_attribute('data-replaying', 'false', timeout=15000)
        expect(canvas).to_have_attribute('data-phase', 'placing')
        expect(canvas).to_have_attribute('data-turn', '1')
    assert host.evaluate('window.billiardRoom.game.billiards') == guest.evaluate('window.billiardRoom.game.billiards')
    assert guest.evaluate('window.billiardRoom.chat[0].text') == '这一杆，慢慢来。'

    # Genuine phone touch in the scaled fullscreen scene; cancellation sends no move.
    guest.get_by_role('button', name='网页全屏', exact=True).click()
    guest.touchscreen.tap(*table_point(guest, 500, 200))
    for canvas in [hc, gc]: expect(canvas).to_have_attribute('data-phase', 'aiming')
    x, y = table_point(guest, 500, 400)
    cdp = guest.context.new_cdp_session(guest)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    guest.wait_for_timeout(100)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchCancel', 'touchPoints': []})
    expect(gc).to_have_attribute('data-charging', 'false')
    expect(gc).to_have_attribute('data-shots', '1')
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    guest.wait_for_timeout(250)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    for canvas in [hc, gc]: expect(canvas).to_have_attribute('data-shots', '2')
    # Refresh while rolling: server keeps the settled shot and the authenticated seat.
    seat_id = guest.evaluate('window.billiardRoom.selfId')
    guest.reload(wait_until='networkidle')
    gc = guest.locator('.billiard-online .billiard-canvas')
    expect(gc).to_have_attribute('data-shots', '2')
    expect(gc).to_have_attribute('data-replaying', 'false')
    expect(gc).to_have_attribute('data-phase', 'placing')
    expect(gc).to_have_attribute('data-turn', '0')
    assert guest.evaluate('window.billiardRoom.selfId') == seat_id
    assert host.evaluate('window.billiardRoom.game.billiards') == guest.evaluate('window.billiardRoom.game.billiards')
    expect(guest.get_by_role('radio', name='朋友联机', exact=True)).to_have_attribute('aria-checked', 'true')
    guest.locator('.room-surface').screenshot(path=str(out / 'phone-portrait.png'))
    host.get_by_role('button', name='悔棋', exact=True).click()
    expect(guest.locator('.room-proposal')).to_contain_text('申请悔棋')
    guest.get_by_role('button', name='同意', exact=True).click()
    for canvas in [hc, gc]: expect(canvas).to_have_attribute('data-shots', '0')
    expect(host.get_by_role('button', name='击球', exact=True)).to_be_enabled()
    expect(guest.get_by_role('button', name='击球', exact=True)).to_be_disabled()

    # A refused restart preserves the table; approval returns everyone to preparation.
    host.get_by_role('button', name='申请重开', exact=True).click()
    guest.get_by_role('button', name='拒绝', exact=True).click()
    expect(host.locator('.room-proposal')).to_have_count(0)
    expect(hc).to_have_attribute('data-shots', '0')
    host.get_by_role('button', name='申请重开', exact=True).click()
    guest.get_by_role('button', name='同意', exact=True).click()
    for page in [host, guest]:
        expect(page.locator('.billiard-online')).to_have_count(0)
        expect(page.get_by_role('button', name='我准备好了', exact=True)).to_be_visible()
    start()
    hc = host.locator('.billiard-online .billiard-canvas')
    for palette in ['fufu-blue', 'hutao-red']:
        for theme in ['dark', 'light']:
            host.evaluate('([palette,theme])=>{document.documentElement.dataset.palette=palette;document.documentElement.dataset.theme=theme}', [palette, theme])
            for width in [320, 390, 600, 601, 768, 1024, 1440]:
                host.set_viewport_size({'width': width, 'height': 1000})
                host.wait_for_timeout(70)
                assert host.evaluate('document.documentElement.scrollWidth <= innerWidth'), (palette, theme, width)
            host.locator('.room-surface').screenshot(path=str(out / f'{palette}-{theme}.png'))
    for width, height in [(320, 568), (390, 844), (768, 1000), (1440, 1000), (844, 390)]:
        host.set_viewport_size({'width': width, 'height': height})
        host.get_by_role('button', name='网页全屏', exact=True).click()
        assert host.locator('.game-fit-content').evaluate('el => getComputedStyle(el).transform') == 'none', 'Room controls must not shrink with the table'
        for selector in ['.billiard-canvas', '.billiard-controls', '.game-restart-actions']:
            # The responsive room keeps controls at native size; game content
            # may scroll on short screens instead of shrinking the entire UI.
            host.locator(selector).scroll_into_view_if_needed()
            box = host.locator(selector).bounding_box()
            assert box['x'] >= -1 and box['y'] >= -1 and box['x'] + box['width'] <= width + 1 and box['y'] + box['height'] <= height + 1, (selector, box, width, height)
        assert host.locator('.billiard-fire').bounding_box()['height'] >= 43
        host.get_by_role('button', name='退出全屏', exact=True).click()
        expect(host.locator('.game-fullscreen-dialog')).not_to_be_visible()
    host.set_viewport_size({'width': 1440, 'height': 1000})
    host.get_by_role('button', name='离开房间', exact=True).click()
    host.get_by_role('button', name='确认离开', exact=True).click()
    expect(host.get_by_role('radio', name='单机对战', exact=True)).to_have_attribute('aria-checked', 'true')
    expect(guest.locator('.billiard-online .game-result')).to_contain_text('这局你赢了')
    guest.get_by_role('button', name='离开房间', exact=True).click()
    guest.get_by_role('button', name='确认离开', exact=True).click()
    for page in [host, guest]: expect(page.locator('.billiard-online')).to_have_count(0)
    assert not errors, errors
    for context in contexts: context.close()
    browser.close()
print('Billiards multiplayer browser passed: two real sessions, shared shot/turn, phone touch/fullscreen, refresh during rolling, consent, four themes, seven widths and leave cleanup. Turnstile is mocked only by this fixture.')
