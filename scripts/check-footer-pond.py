"""Check the shared footer pond's rendering, preferences and cleanup with Playwright."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser_theme import set_theme_mode, wait_theme_settled

BASE = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
OUT = Path('artifacts/footer-pond')
OUT.mkdir(parents=True, exist_ok=True)
PROBE = '''() => {
    window.pondDraws = {total: 0, detached: 0, fish: [], previous: [], jumps: 0, crest: 38};
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function(...args) {
        if (this.canvas.classList.contains('footer-pond-canvas')) {
            window.pondDraws.total++;
            const fish = window.pondDraws.fish.slice(0, window.pondDraws.fish.length / 2);
            fish.forEach((current, index) => {
                if (window.pondDraws.previous[index]?.y >= 38 && current.y < 38)
                    window.pondDraws.jumps++;
            });
            window.pondDraws.previous = fish;
            window.pondDraws.fish = [];
            if (!this.canvas.isConnected) window.pondDraws.detached++;
        }
        return clear.apply(this, args);
    };
    const translate = CanvasRenderingContext2D.prototype.translate;
    CanvasRenderingContext2D.prototype.translate = function(x, y) {
        const matrix = this.getTransform();
        if (this.canvas.classList.contains('footer-pond-canvas') && matrix.e === 0 && matrix.f === 0)
            window.pondDraws.fish.push({x, y});
        return translate.call(this, x, y);
    };
    const stroke = CanvasRenderingContext2D.prototype.stroke;
    CanvasRenderingContext2D.prototype.stroke = function(...args) {
        const result = stroke.apply(this, args);
        if (this.canvas.classList.contains('footer-pond-canvas') && this.canvas.clientWidth) {
            const ratio = this.canvas.width / this.canvas.clientWidth;
            const pixels = this.getImageData(0, Math.round(28 * ratio), this.canvas.width, Math.round(12 * ratio));
            for (let x = 0; x < pixels.width; x += Math.max(1, Math.round(12 * ratio))) {
                for (let y = 0; y < pixels.height; y++) {
                    if (pixels.data[(y * pixels.width + x) * 4 + 3] >= 254) {
                        window.pondDraws.crest = Math.min(window.pondDraws.crest, 28 + y / ratio);
                        break;
                    }
                }
            }
        }
        return result;
    };
}'''


def count(page):
    return page.evaluate('window.pondDraws.total')


def static(page):
    # Let native root color transitions and the final Canvas repaint finish first.
    page.wait_for_function('''() => !document.documentElement.getAnimations()
        .some(animation => animation.playState === 'running' || animation.pending)''')
    page.evaluate('''async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
    }''')
    before = count(page)
    page.wait_for_timeout(250)
    assert count(page) == before, 'Hidden or reduced-motion pond kept drawing'


def show_pond(page):
    page.locator('.site-footer').scroll_into_view_if_needed()
    expect(page.locator('.footer-pond-canvas')).to_be_visible()
    page.wait_for_timeout(100)


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        headless=True, args=['--no-sandbox'],
    )
    context = browser.new_context(viewport={'width': 1440, 'height': 900}, color_scheme='dark')
    context.add_init_script('(' + PROBE + ')()')
    context.route('**/api/visitor', lambda route: route.fulfill(json={
        'ip': '2001:db8:1234:5678:90ab:cdef:1234:5678', 'location': '中国 Fujian Sanming',
    }))
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE + '/?festival=off', wait_until='networkidle')
    static(page)
    show_pond(page)
    before = count(page)
    page.wait_for_timeout(250)
    assert count(page) > before, 'Visible pond did not animate'
    page.wait_for_function('window.pondDraws.jumps >= 2', timeout=15000)
    page.wait_for_function('window.pondDraws.crest <= 33', timeout=5000)
    expect(page.locator('.footer-pond button')).to_have_count(0)
    page.evaluate('window.scrollTo({top: 0, behavior: "instant"})')
    static(page)
    show_pond(page)
    page.evaluate('''() => {
        Object.defineProperty(document, 'hidden', {value: true, configurable: true});
        document.dispatchEvent(new Event('visibilitychange'));
    }''')
    static(page)
    page.evaluate('''() => {
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
    }''')
    before = count(page)
    page.wait_for_timeout(150)
    assert count(page) > before
    page.emulate_media(reduced_motion='reduce')
    static(page)

    # A static Canvas must still follow every theme and palette.
    for palette in ['芙芙蓝', '胡桃红', '草神绿']:
        page.get_by_role('button', name='主题设置', exact=True).click()
        page.get_by_role('button', name=palette, exact=True).click()
        page.keyboard.press('Escape')
        wait_theme_settled(page)
        for mode in ['dark', 'light']:
            set_theme_mode(page, mode)
            show_pond(page)
            static(page)
            assert page.evaluate('''() => {
                const canvas = document.querySelector('.footer-pond-canvas');
                const context = canvas.getContext('2d');
                const pixel = Array.from(context.getImageData(0, canvas.height - 1, 1, 1).data);
                const probe = document.createElement('canvas').getContext('2d');
                probe.fillStyle = getComputedStyle(document.querySelector('.footer-pond')).color;
                probe.fillRect(0, 0, 1, 1);
                const water = Array.from(probe.getImageData(0, 0, 1, 1).data);
                return pixel.every((value, index) => Math.abs(value - water[index]) <= 1);
            }'''), (palette, mode, 'Canvas and footer colors disagree')
            for width in [320, 390, 760, 768, 1024, 1440]:
                page.set_viewport_size({'width': width, 'height': 900})
                show_pond(page)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (palette, mode, width)
                assert page.locator('.footer-pond').bounding_box()['height'] == 32
                assert page.locator('.footer-pond-canvas').bounding_box()['height'] == 64
                assert abs(page.locator('.site-footer').bounding_box()['height'] - page.locator('.footer').bounding_box()['height'] - 32) < 1
                expect(page.locator('.footer-pond button')).to_have_count(0)
                # The water itself divides the last section and footer: no solid air strip or border.
                assert page.evaluate('''() => {
                    const contact = document.querySelector('#contact');
                    const footer = document.querySelector('.site-footer');
                    const canvas = document.querySelector('.footer-pond-canvas');
                    const contactBottom = contact.getBoundingClientRect().bottom;
                    const footerTop = footer.getBoundingClientRect().top;
                    return getComputedStyle(contact).borderBottomWidth === '0px'
                        && Math.abs(contactBottom - footerTop - 12) < 1
                        && getComputedStyle(canvas).backgroundColor === 'rgba(0, 0, 0, 0)'
                        && canvas.getContext('2d').getImageData(0, 0, 1, 1).data[3] === 0;
                }'''), (palette, mode, width, 'Water did not meet the last section')
                if width in [320, 1440]:
                    page.screenshot(path=str(OUT / f'{palette}-{mode}-{width}.png'))

    # A click must lift a fish smoothly from its current position, without teleporting.
    page.emulate_media(reduced_motion='no-preference')
    show_pond(page)
    fish = page.evaluate('''() => window.pondDraws.fish
        .map((fish, index) => ({...fish, index}))
        .find(fish => fish.x > 36 && fish.x < innerWidth - 36)''')
    assert fish
    page.locator('.footer-pond').click(position={'x': fish['x'], 'y': 16})
    positions = page.evaluate('''async index => {
        const positions = [window.pondDraws.fish[index].y];
        for (let frame = 0; frame < 100; frame++) {
            await new Promise(requestAnimationFrame);
            positions.push(window.pondDraws.fish[index].y);
        }
        return positions;
    }''', fish['index'])
    assert max(abs(b - a) for a, b in zip(positions, positions[1:])) < 4, positions
    assert min(positions) < fish['y'] - 5, 'Click did not lift a fish'
    assert abs(positions[-1] - fish['y']) < 1.5, 'Fish did not return to its swimming path'

    # Real in-site navigation must dispose the old loop and start the new pond.
    page.locator('.desktop-nav a[href="/project"]').click()
    page.wait_for_url('**/project')
    show_pond(page)
    before = count(page)
    page.wait_for_timeout(150)
    assert count(page) > before
    page.locator('.desktop-nav a[href="/game"]').click()
    page.wait_for_url('**/game')
    show_pond(page)
    before = count(page)
    page.wait_for_timeout(150)
    assert count(page) > before
    assert page.evaluate('window.pondDraws.detached') == 0, 'Unmounted pond kept drawing'
    page.emulate_media(reduced_motion='reduce')
    expect(page.locator('.footer-pond-toggle')).to_have_count(0)
    static(page)
    page.locator('.footer-pond').click(position={'x': 150, 'y': 16})
    static(page)
    page.emulate_media(reduced_motion='no-preference')
    page.get_by_role('button', name='语言', exact=True).click()
    page.get_by_role('button', name='English', exact=True).click()
    expect(page.locator('.footer .brand')).to_have_text('zxabinbina.')
    assert not errors, errors
    context.close()

    # The thin 32px water strip remains tappable on a real touch viewport.
    context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    context.add_init_script('(' + PROBE + ')()')
    page = context.new_page()
    page.goto(BASE + '/?festival=off', wait_until='networkidle')
    show_pond(page)
    fish = page.evaluate('''() => window.pondDraws.fish
        .map((fish, index) => ({...fish, index}))
        .find(fish => fish.x > 36 && fish.x < innerWidth - 36)''')
    assert fish
    box = page.locator('.footer-pond').bounding_box()
    page.touchscreen.tap(box['x'] + fish['x'], box['y'] + 16)
    page.wait_for_function('fish => window.pondDraws.fish[fish.index].y < fish.y - 5', arg=fish)
    context.close()

    # No Canvas support retains the footer's static themed illustration and links.
    context = browser.new_context(viewport={'width': 320, 'height': 844}, reduced_motion='reduce')
    context.add_init_script('HTMLCanvasElement.prototype.getContext = () => null')
    page = context.new_page()
    page.goto(BASE + '/?festival=off', wait_until='networkidle')
    page.locator('.site-footer').scroll_into_view_if_needed()
    expect(page.locator('.footer-pond-fallback')).to_be_visible()
    expect(page.locator('.footer-pond-toggle')).to_have_count(0)
    expect(page.locator('.footer a[href="https://icp.gov.moe/20264016.html"]')).to_be_visible()
    context.close()
    browser.close()

print('Footer pond: larger water waves, water boundary, compact height, frequent automatic jumps, smooth mouse/touch jump, six themes, 320–1440px, offscreen/background, navigation cleanup, reduced motion, English and Canvas fallback passed.')
