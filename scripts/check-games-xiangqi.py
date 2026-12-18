"""Xiangqi clicks and optional experience lookup failures; --fixtures also checks every opening hint on Vite dev."""
import argparse
import os
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--fixtures', action='store_true')
args = parser.parse_args()
base = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:5173').rstrip('/')

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        args=['--no-sandbox'],
    )
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce', has_touch=True)
    context.set_default_timeout(5000)
    context.add_init_script('''(() => {
      window.lookupMode = 'normal';
      window.lookups = [];
      const original = window.fetch;
      window.fetch = (url, options = {}) => {
        if (!String(url).startsWith('/api/games/experience?')) return original(url, options);
        const request = { aborted: false, mode: window.lookupMode };
        window.lookups.push(request);
        const response = () => new Response(JSON.stringify({
          move: request.mode === 'number' ? 10 : request.mode === 'valid' ? {from:27,to:36} : null,
          samples: request.mode === 'number' || request.mode === 'valid' ? 20 : 0,
        }), {status: request.mode === 'failure' ? 503 : 200});
        if (!['slow', 'late'].includes(request.mode)) return Promise.resolve(response());
        return new Promise((resolve, reject) => {
          request.resolve = () => resolve(response());
          options.signal?.addEventListener('abort', () => {
            request.aborted = true;
            if (request.mode !== 'late') reject(new DOMException('Aborted', 'AbortError'));
          }, {once:true});
        });
      };
    })()''')
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def visit():
        page.goto(base + '/games/xiangqi', wait_until='networkidle')
        expect(page.locator('.xiangqi-board')).to_be_visible()

    def cell(at):
        return page.locator('.xiangqi-board .board-cell').nth(at)

    def opening(mode='normal'):
        page.evaluate('mode => window.lookupMode = mode', mode)
        cell(54).click()
        expect(cell(45)).to_have_attribute('aria-label', '第 6 行第 1 列：空位，可走到此处')
        cell(45).click()

    def idle():
        expect(page.locator('.strategy-surface')).to_have_attribute('aria-busy', 'false')
        expect(page.locator('.strategy-turn')).to_have_text('轮到你了')
        expect(page.locator('.strategy-error')).to_have_count(0)

    for mode in ['slow', 'failure', 'number', 'valid']:
        visit()
        opening(mode)
        idle()
        if mode == 'slow':
            assert page.evaluate('lookups[0].aborted'), 'Slow experience must fall back before the worker watchdog'
        if mode == 'valid':
            expect(cell(36)).to_contain_text('卒')
            expect(cell(27)).to_have_text('')
        # The next displayed destination must remain clickable after the computer reply.
        page.evaluate("window.lookupMode = 'normal'")
        cell(56).click()
        expect(cell(47)).to_have_attribute('aria-label', '第 6 行第 3 列：空位，可走到此处')
        cell(47).click()
        idle()
    print('Xiangqi: slow/failed experience, incomplete moves, valid experience and the following player turn passed.', flush=True)

    for action in ['undo', 'restart', 'difficulty', 'first', 'navigate']:
        visit()
        opening('late')
        page.wait_for_function('lookups.length === 1')
        page.evaluate("window.lookupMode = 'normal'")
        if action == 'undo':
            page.get_by_role('button', name='悔棋', exact=True).click()
        elif action == 'restart':
            page.get_by_role('button', name='重新开始', exact=True).click()
        elif action == 'difficulty':
            page.get_by_label('电脑难度').select_option('1')
        elif action == 'first':
            page.get_by_role('button', name='机器先手', exact=True).click()
            idle()
        else:
            page.get_by_role('link', name='全部游戏', exact=True).click()
            expect(page.locator('.xiangqi-board')).to_have_count(0)
        assert page.evaluate('lookups[0].aborted'), action + ' did not abort the abandoned lookup'
        before = page.locator('.strategy-piece').all_text_contents()
        page.evaluate('lookups[0].resolve()')
        page.wait_for_timeout(100)
        assert page.locator('.strategy-piece').all_text_contents() == before, 'A stale lookup changed the new game'
        if action != 'navigate':
            idle()
    print('Xiangqi: undo/restart/difficulty/first-player/navigation cancel requests and ignore late results.', flush=True)

    for palette in ['fufu-blue', 'hutao-red']:
        for theme in ['dark', 'light']:
            for width, height in [(1440, 1000), (320, 740)]:
                visit()
                page.set_viewport_size({'width': width, 'height': height})
                page.evaluate('''([palette, theme]) => {
                  document.documentElement.dataset.palette = palette;
                  document.documentElement.dataset.theme = theme;
                }''', [palette, theme])
                cell(54).focus()
                page.keyboard.press('Enter')
                expect(cell(45)).to_have_attribute('aria-label', '第 6 行第 1 列：空位，可走到此处')
                page.keyboard.press('ArrowUp')
                expect(cell(45)).to_be_focused()
                page.keyboard.press('Enter')
                idle()
                page.get_by_role('button', name='悔棋', exact=True).click()
                cell(54).tap()
                cell(45).tap()
                idle()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Horizontal overflow'
    print('Xiangqi: keyboard/touch and all four themes at desktop/320px passed.', flush=True)

    if args.fixtures:
        page.set_viewport_size({'width': 1440, 'height': 1000})
        visit()
        page.evaluate('''() => {
          window.Worker = class { postMessage() {} terminate() {} };
          window.s = document.querySelector('.strategy-surface').__vueParentComponent.setupState;
          window.initial = [...s.board];
        }''')

        def reset():
            page.evaluate('''() => {
              s.cancelTurn(); s.board = [...initial]; s.turn = 1; s.last = null;
              s.quiet = 0; s.positions = [initial.join(',') + ':1']; s.history = [];
            }''')

        moves = []
        for source in page.evaluate('initial.flatMap((piece, i) => piece > 0 ? [i] : [])'):
            reset()
            cell(source).click()
            targets = page.locator('.xiangqi-board .is-target').evaluate_all('''els => els.map(el =>
              [...el.parentElement.querySelectorAll('.board-cell')].indexOf(el))''')
            moves.extend({'from': source, 'to': target} for target in targets)
        assert len(moves) == 44, 'Standard opening has 44 legal moves'
        for move in moves:
            reset()
            cell(move['from']).click()
            target = cell(move['to'])
            target.scroll_into_view_if_needed()
            box = target.bounding_box()
            page.mouse.click(box['x'] + box['width']/2, box['y'] + box['height']/2)
            assert page.evaluate('s.last') == move, 'Displayed target was not clickable: ' + str(move)
        reset()
        print('Xiangqi: every one of the 44 opening hints, including cannon captures, accepts a real mouse click.', flush=True)

    assert not errors, errors
    browser.close()
