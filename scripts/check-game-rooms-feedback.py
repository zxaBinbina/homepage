"""Regressions for room visibility, unread chat, command acknowledgements and native-size fullscreen."""
import ast
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:8796').rstrip('/')
out = Path('artifacts/rooms-feedback')
out.mkdir(parents=True, exist_ok=True)
# Reuse the existing fixture widget without executing its test suite.
source = ast.parse(Path('scripts/check-game-rooms-browser.py').read_text())
widget = next(node.value.value for node in source.body if isinstance(node, ast.Assign)
              and any(isinstance(target, ast.Name) and target.id == 'widget_script' for target in node.targets))
delay_script = '''(() => {
  const Native = window.WebSocket;
  window.WebSocket = class extends Native {
    send(data) {
      if (window.delayNextRoomMove && JSON.parse(data).type === 'move') {
        window.delayNextRoomMove = false;
        setTimeout(() => super.send(data), 1500);
      } else super.send(data);
    }
  };
})();'''

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    errors = []
    contexts = []

    def client(kind='gomoku', width=1440, height=900):
        context = browser.new_context(viewport={'width': width, 'height': height}, reduced_motion='reduce', color_scheme='dark')
        contexts.append(context)
        context.route('https://challenges.cloudflare.com/turnstile/v0/api.js*', lambda route: route.fulfill(content_type='application/javascript', body=widget))
        page = context.new_page()
        page.add_init_script(delay_script)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + '/games/' + ('2048' if kind == 'twenty48' else kind), wait_until='networkidle')
        if kind != 'uno': page.get_by_role('radio', name='朋友联机', exact=True).click()
        return page

    def enter(page, name, code=None):
        if code:
            page.get_by_role('radio', name='加入房间', exact=True).click()
            page.get_by_label('6 位数字房间号', exact=True).fill(code)
        page.get_by_label('你的昵称', exact=True).fill(name)
        page.get_by_role('button', name='测试安全验证', exact=True).click()
        page.get_by_role('button', name='加入房间' if code else '创建房间', exact=True).click()
        expect(page.get_by_role('button', name='我准备好了', exact=True)).to_be_enabled()
        return re.search(r'\d{6}', page.locator('.room-number').inner_text()).group()

    def start(a, b):
        expect(a.locator('.room-seat').nth(1)).to_contain_text('未准备')
        a.get_by_role('button', name='我准备好了', exact=True).click()
        expect(b.locator('.room-seat').first).to_contain_text('已准备')
        b.get_by_role('button', name='我准备好了', exact=True).click()
        try:
            expect(a.get_by_role('button', name='开始对局', exact=True)).to_be_enabled()
        except AssertionError:
            print('Failed preparation:', a.url, a.locator('.room-surface').inner_text(), b.locator('.room-surface').inner_text(), flush=True)
            raise
        a.get_by_role('button', name='开始对局', exact=True).click()
        expect(a.locator('.room-layout')).to_have_class(re.compile('has-game'))

    def chat(page, text):
        if page.locator('.room-chat-toggle').get_attribute('aria-expanded') == 'false': page.locator('.room-chat-toggle').click()
        page.get_by_label('聊天消息', exact=True).fill(text)
        page.get_by_role('button', name='发送消息', exact=True).click()

    def stone(page, at):
        page.locator('.room-board [data-at="' + str(at) + '"]').click()
        page.get_by_role('button', name='确认落子', exact=True).click()

    def visible_status(page):
        result = page.locator('.room-toolbar .strategy-turn').evaluate('''el => {
            const box = el.getBoundingClientRect();
            return {top:box.top,bottom:box.bottom,font:getComputedStyle(el).fontSize,height:innerHeight};
        }''')
        assert result['top'] >= 0 and result['bottom'] <= result['height'], result
        assert float(result['font'].replace('px', '')) >= 16, result

    def fullscreen(page, width, height, screenshot=None):
        page.set_viewport_size({'width':width, 'height':height})
        if not page.locator('.game-fullscreen-dialog[open]').count(): page.get_by_role('button', name='网页全屏', exact=True).click()
        expect(page.locator('.game-fullscreen-dialog')).to_be_visible()
        visible_status(page)
        result = page.evaluate('''() => {
            const fit=document.querySelector('.game-fit-content');
            const buttons=[...document.querySelectorAll('.room-toolbar .game-button')];
            return {transform:getComputedStyle(fit).transform,overflow:document.documentElement.scrollWidth-innerWidth,
                heights:buttons.map(el=>el.getBoundingClientRect().height).filter(height=>height>0)};
        }''')
        assert result['transform'] == 'none' and result['overflow'] <= 0, result
        assert all(height >= 43 for height in result['heights']), result
        if screenshot: page.screenshot(path=str(out / screenshot))

    host, guest = client(), client(width=390, height=844)
    code = enter(host, '房主')
    enter(guest, '朋友', code)
    expect(host.locator('.room-start-hint')).to_contain_text('我准备好了')
    start(host, guest)
    guest.locator('.room-board').scroll_into_view_if_needed()
    visible_status(guest)
    guest.screenshot(path=str(out / 'sticky-status-mobile.png'))

    chat(host, '你能看到新消息吗？')
    expect(guest.locator('.room-unread')).to_contain_text('1')
    expect(guest.locator('.room-chat-preview')).to_contain_text('你能看到新消息吗？')
    guest.locator('.room-chat-toggle').click()
    expect(guest.locator('.room-unread')).to_have_count(0)
    guest.locator('.room-chat-toggle').click()
    for index in range(32):
        chat(host, f'消息 {index:02d}：测试满 30 条后仍能提醒')
        host.wait_for_timeout(70)
    guest.locator('.room-chat-toggle').click()
    expect(guest.locator('.room-chat-log p')).to_have_count(30)
    expect(guest.locator('.room-unread')).to_have_count(0)
    guest.locator('.room-chat-toggle').click()
    chat(host, '第 31 条窗口之外的新消息')
    expect(guest.locator('.room-unread')).to_contain_text('1')
    guest.locator('.room-chat-toggle').click()
    expect(guest.locator('.room-unread')).to_have_count(0)
    guest.locator('.room-chat-log').evaluate('el => { el.scrollTop=0; el.dispatchEvent(new Event("scroll")); }')
    chat(host, '翻看旧消息时不能强制跳到最后')
    expect(guest.locator('.room-chat-latest')).to_contain_text('1 条新消息')
    assert guest.locator('.room-chat-log').evaluate('el=>el.scrollTop') < 5
    guest.locator('.room-chat-latest').click()
    expect(guest.locator('.room-unread')).to_have_count(0)
    print('Unread chat, full message window, visible reading and old-message scroll: passed.', flush=True)

    host.evaluate('window.delayNextRoomMove=true')
    stone(host, 112)
    expect(host.get_by_role('button', name='确认落子', exact=True)).to_be_disabled()
    chat(guest, '这条广播不应解除正在发送的走子锁')
    expect(host.get_by_role('button', name='确认落子', exact=True)).to_be_disabled()
    expect(host.locator('.room-board .strategy-piece')).to_have_count(1)
    stone(guest, 113)
    host.get_by_role('button', name='申请重开', exact=True).click()
    expect(guest.locator('.room-proposal-clock')).to_contain_text('剩余')
    expect(guest.locator('.room-proposal-hint')).to_contain_text('本步仍计时')
    guest.get_by_role('button', name='拒绝', exact=True).click()
    expect(host.locator('.room-proposal')).to_have_count(0)
    host.get_by_role('button', name='申请重开', exact=True).click()
    expect(guest.locator('.room-proposal')).to_be_visible()
    stone(host, 111)
    expect(host.locator('.room-proposal')).to_have_count(0)
    host.get_by_role('button', name='最近事件', exact=True).click()
    expect(host.locator('.room-event-log')).to_contain_text('因继续操作撤销')
    print('Command acknowledgements, consent countdown and cancellation history: passed.', flush=True)

    for width, height in [(1440,900), (844,390), (640,360), (390,844), (320,700)]:
        for theme in ['dark', 'light']:
            for palette in ['fufu-blue', 'hutao-red']:
                host.evaluate('([theme,palette])=>{document.documentElement.dataset.theme=theme;document.documentElement.dataset.palette=palette}', [theme,palette])
                fullscreen(host, width, height, f'fullscreen-{width}-{theme}-{palette}.png' if width in [844,320] else None)
                if host.locator('.room-chat-toggle').get_attribute('aria-expanded') == 'false': host.locator('.room-chat-toggle').click()
                fullscreen(host, width, height)
    host.keyboard.press('Escape')
    host.set_viewport_size({'width':1440,'height':900})
    print('Native-size fullscreen, chat expanded, four themes and five viewport sizes: passed.', flush=True)

    for kind in ['xiangqi', 'chess', 'go', 'doudizhu', 'junqi', 'billiards', 'twenty48', 'uno']:
        print('Checking online game:', kind, flush=True)
        a, b = client(kind), client(kind, 320, 700)
        other_code = enter(a, '房主')
        enter(b, '朋友', other_code)
        start(a, b)
        expect(a.locator('.room-play-area > *').first).to_be_visible()
        fullscreen(a, 844, 390, kind+'-landscape.png')
        a.locator('.room-chat-toggle').click()
        fullscreen(a, 844, 390)
        fullscreen(b, 320, 700, kind+'-portrait.png')
        a.context.close()
        b.context.close()
    print('All nine online games: native-size landscape/portrait controls and chat: passed.', flush=True)

    host.get_by_role('button', name='申请重开', exact=True).click()
    guest.get_by_role('button', name='同意', exact=True).click()
    expect(host.get_by_role('button', name='我准备好了', exact=True)).to_be_enabled()
    host.locator('.room-settings select').first.select_option('30')
    start(host, guest)
    expect(host.locator('.room-clock')).to_have_attribute('data-tone','warning',timeout=26000)
    expect(host.locator('.room-banner')).to_contain_text('超时后电脑会代操作一步')
    expect(host.locator('.room-clock')).to_have_attribute('data-tone','danger',timeout=8000)
    expect(host.locator('.room-banner')).to_contain_text('本步超时',timeout=10000)
    host.screenshot(path=str(out / 'timeout-notice.png'))
    stone(guest, 113)
    expect(host.locator('.room-event-log')).to_contain_text('本步超时')
    saved = host.evaluate("sessionStorage.getItem('homepage-game-room')")
    duplicate = host.context.new_page()
    duplicate.add_init_script("sessionStorage.setItem('homepage-game-room'," + json.dumps(saved) + ")")
    duplicate.goto(base+'/games/gomoku',wait_until='networkidle')
    expect(host.locator('.room-banner [role=alert]')).to_contain_text('其他标签页')
    expect(host.locator('.room-toolbar .strategy-turn')).to_have_text('席位在另一标签页使用')
    host.locator('.room-board').scroll_into_view_if_needed()
    visible_status(host)
    box=host.locator('.room-banner').bounding_box()
    assert box['y'] >= 0 and box['y']+box['height'] <= 900, box
    host.screenshot(path=str(out/'seat-conflict-visible.png'))
    print('Real 30-second warning/timeout, retained history and visible seat-conflict recovery: passed.', flush=True)

    assert not errors, errors
    for context in contexts: context.close()
    browser.close()
