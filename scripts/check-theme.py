"""Check explicit/automatic themes and the unified theme panel's palette group."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright, expect
from browser_theme import set_theme_mode, wait_theme_settled

BASE = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
OUT = Path(__file__).resolve().parent.parent / 'artifacts/theme'
OUT.mkdir(parents=True, exist_ok=True)
COLORS = {
    ('fufu-blue', 'dark'): '#141521', ('fufu-blue', 'light'): '#f4f6fa',
    ('hutao-red', 'dark'): '#3a1b19', ('hutao-red', 'light'): '#fcf0e1',
    ('nahida-green', 'dark'): '#2e2f23', ('nahida-green', 'light'): '#f1f3e8',
}
PALETTES = [('fufu-blue', '芙芙蓝'), ('hutao-red', '胡桃红'), ('nahida-green', '草神绿')]
errors = []
results = []


def assert_theme(page, mode, effective, palette='fufu-blue'):
    expect(page.locator('html')).to_have_attribute('data-theme-mode', mode)
    expect(page.locator('html')).to_have_attribute('data-theme', effective)
    expect(page.locator('html')).to_have_attribute('data-palette', palette)
    # The single theme button keeps data-mode but now uses a fixed Palette icon.
    button = page.locator('.theme-toggle')
    expect(button).to_have_attribute('data-mode', mode)
    expect(button).to_have_attribute('aria-label', '主题设置')
    expect(button.locator('.lucide-palette-icon')).to_have_count(1)
    expect(page.locator('meta[name="theme-color"]')).to_have_attribute('content', COLORS[(palette, effective)])


def assert_nahida_title_contrast(page):
    # Include the brightest/darkest possible hero glow, rather than checking the bare canvas.
    ratios = page.evaluate('''() => {
        const style = getComputedStyle(document.documentElement);
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d');
        const rgba = name => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = style.getPropertyValue(name).trim();
            ctx.fillRect(0, 0, 1, 1);
            return Array.from(ctx.getImageData(0, 0, 1, 1).data);
        };
        const luminance = rgb => rgb.slice(0, 3).map(value => {
            const v = value / 255;
            return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
        const bg = rgba('--bg'), glow = rgba('--ambient-glow'), alpha = glow[3] / 255;
        const backdrop = bg.slice(0, 3).map((v, i) => v * (1 - alpha) + glow[i] * alpha);
        const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        return ['start', 'mid', 'end'].map(stop => {
            const text = luminance(rgba('--title-gradient-' + stop));
            return Math.min(contrast(text, luminance(bg)), contrast(text, luminance(backdrop)));
        });
    }''')
    assert all(ratio >= 3 for ratio in ratios), ('Nahida hero title below large-text AA', ratios)


def settled_popup(page):
    wait_theme_settled(page)
    expect(page.locator('.palette-popover')).to_be_visible()
    page.wait_for_function("!document.querySelector('.palette-popover').classList.contains('palette-popover-enter-active')")
    # Scope to the palette group: the panel now also contains a mode group with its own thumb.
    page.wait_for_function('''() => {
        const group = document.querySelector('.palette-popover [aria-label="配色方案"]');
        const a = group.querySelector('[aria-pressed=true]').getBoundingClientRect();
        const b = group.querySelector('.seg__thumb').getBoundingClientRect();
        return ['x','y','width','height'].every(k => Math.abs(a[k]-b[k]) < 1);
    }''')


def popup_bounds(page, width):
    settled_popup(page)
    # Browser resize events and Vue's position update finish after set_viewport_size.
    page.wait_for_function('''width => {
        const box = document.querySelector('.palette-popover').getBoundingClientRect();
        return innerWidth === width && box.x >= 15 && box.right <= width - 15;
    }''', arg=width)
    box = page.locator('.palette-popover').bounding_box()
    assert box['x'] >= 15 and box['x'] + box['width'] <= width - 15, (width, box)
    boxes = [page.get_by_role('button', name=name, exact=True).bounding_box() for _, name in PALETTES]
    for previous, current in zip(boxes, boxes[1:]):
        assert abs(previous['y'] - current['y']) < 1
        assert current['x'] >= previous['x'] + previous['width'] - 1
        assert abs(previous['width'] - current['width']) < 1
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        args=['--no-sandbox'],
    )
    context = browser.new_context(color_scheme='dark', viewport={'width': 1440, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE, wait_until='networkidle')
    assert_theme(page, 'auto', 'dark')
    page.emulate_media(color_scheme='light')
    assert_theme(page, 'auto', 'light')
    # Three modes are now chosen from the panel's mode group instead of a cycling button.
    set_theme_mode(page, 'dark')
    assert_theme(page, 'dark', 'dark')
    page.emulate_media(color_scheme='dark')
    page.emulate_media(color_scheme='light')
    assert_theme(page, 'dark', 'dark')
    set_theme_mode(page, 'light')
    assert_theme(page, 'light', 'light')
    page.emulate_media(color_scheme='dark')
    assert_theme(page, 'light', 'light')
    set_theme_mode(page, 'auto')
    assert_theme(page, 'auto', 'dark')
    assert page.evaluate('localStorage.getItem("homepage-theme")') == 'auto'
    page.reload(wait_until='networkidle')
    assert_theme(page, 'auto', 'dark')
    page.emulate_media(color_scheme='light')
    assert_theme(page, 'auto', 'light')
    results.append('Three-mode selection via unified panel, live OS updates and auto persistence passed')
    print(results[-1], flush=True)

    # Keep the same popup and focus during repeated selections; measure the actual moving thumb.
    trigger = page.get_by_role('button', name='主题设置', exact=True)
    trigger.click()
    settled_popup(page)
    page.evaluate('window.palettePopup = document.querySelector(".palette-popover")')
    page.get_by_role('button', name='胡桃红', exact=True).click()
    expect(trigger).to_have_attribute('aria-expanded', 'true')
    expect(page.get_by_role('button', name='胡桃红', exact=True)).to_be_focused()
    assert page.evaluate('window.palettePopup === document.querySelector(".palette-popover")')
    assert_theme(page, 'auto', 'light', 'hutao-red')
    settled_popup(page)
    samples = page.evaluate('''async () => {
        const group = document.querySelector('.palette-popover [aria-label="配色方案"]');
        const thumb = group.querySelector('.seg__thumb'), values = [];
        values.push(thumb.getBoundingClientRect().x);
        group.querySelector('button').click();
        const start = performance.now();
        while (performance.now() - start < 360) {
            await new Promise(requestAnimationFrame);
            values.push(thumb.getBoundingClientRect().x);
        }
        return values;
    }''')
    assert abs(samples[0] - samples[-1]) > 40
    assert any(samples[-1] + 2 < x < samples[0] - 2 for x in samples)
    assert page.evaluate('window.palettePopup === document.querySelector(".palette-popover")')
    page.get_by_role('button', name='芙芙蓝', exact=True).focus()
    page.keyboard.press('ArrowRight')
    expect(page.get_by_role('button', name='胡桃红', exact=True)).to_be_focused()
    expect(trigger).to_have_attribute('aria-expanded', 'true')
    page.keyboard.press('Escape')
    expect(page.locator('.palette-popover')).to_have_count(0)
    expect(trigger).to_be_focused()
    trigger.click()
    settled_popup(page)
    page.mouse.click(4, 500)
    expect(page.locator('.palette-popover')).to_have_count(0)
    trigger.click()
    settled_popup(page)
    trigger.click()
    expect(page.locator('.palette-popover')).to_have_count(0)
    trigger.click()
    settled_popup(page)
    # The trigger is also the theme-toggle button; Enter toggles the open panel closed.
    page.locator('.theme-toggle').focus()
    page.keyboard.press('Enter')
    expect(page.locator('.palette-popover')).to_have_count(0)
    results.append('Horizontal animated selection, retained popup/focus, arrows, outside click, trigger and Escape passed')
    print(results[-1], flush=True)

    for mode in ['dark', 'light']:
        set_theme_mode(page, mode)
        trigger.click()
        for palette, name in PALETTES:
            page.get_by_role('button', name=name, exact=True).click()
            for width in [320, 390, 759, 761, 768, 1024, 1050, 1051, 1440]:
                page.set_viewport_size({'width': width, 'height': 900})
                popup_bounds(page, width)
                if width in [320, 1440]:
                    page.screenshot(path=str(OUT / f'{palette}-{mode}-{width}.png'))
            assert_theme(page, mode, mode, palette)
            if palette == 'nahida-green':
                assert_nahida_title_contrast(page)
        page.keyboard.press('Escape')
    page.emulate_media(reduced_motion='reduce')
    trigger.click()
    page.get_by_role('button', name='芙芙蓝', exact=True).click()
    settled_popup(page)
    assert page.locator('.palette-popover [aria-label="配色方案"] .seg__thumb').evaluate(
        'el => getComputedStyle(el).transitionDuration.split(",").every(duration => parseFloat(duration) <= 0.001)')
    page.keyboard.press('Escape')
    expect(page.locator('.palette-popover')).to_have_count(0)
    results.append('Three palettes in dark/light, 320–1440px resizing and reduced motion passed')
    print(results[-1], flush=True)

    set_theme_mode(page, 'auto')
    for route in ['/tool', '/game', '/projects/rdp-access-auth', '/projects/gaze', '/']:
        # Exercise the same SPA navigation handler used by links, keeping shared state alive.
        page.evaluate('''path => {
            const link = document.createElement('a'); link.href = path;
            document.body.append(link); link.click(); link.remove();
        }''', route)
        page.wait_for_url(BASE + route)
        expect(page.locator('.theme-toggle')).to_have_count(1)
        page.emulate_media(color_scheme='dark')
        assert_theme(page, 'auto', 'dark')
        page.emulate_media(color_scheme='light')
        assert_theme(page, 'auto', 'light')
    context.close()
    results.append('Shared automatic mode across homepage, tools, games, RDP and Gaze passed')
    print(results[-1], flush=True)

    # Block application modules, then inspect the inline first-paint state before Vue can run.
    for saved, system, palette in [
        (None, 'dark', 'fufu-blue'), (None, 'light', 'fufu-blue'),
        ('dark', 'light', 'hutao-red'), ('light', 'dark', 'fufu-blue'),
        ('auto', 'light', 'hutao-red'), ('auto', 'dark', 'hutao-red'),
        ('invalid', 'light', 'fufu-blue'), ('blocked', 'light', 'fufu-blue'),
        ('dark', 'light', 'nahida-green'), ('light', 'dark', 'nahida-green'),
        ('auto', 'dark', 'nahida-green'),
    ]:
        context = browser.new_context(color_scheme=system)
        if saved == 'blocked':
            context.add_init_script("Object.defineProperty(window, 'localStorage', {get() { throw new Error('storage blocked') }})")
        elif saved is not None:
            context.add_init_script(f'localStorage.setItem("homepage-theme", {json.dumps(saved)}); localStorage.setItem("homepage-palette", {json.dumps(palette)})')
        view = context.new_page()
        view.on('pageerror', lambda error: errors.append(str(error)))
        view.route('**/*.js', lambda route: route.abort())
        view.goto(BASE, wait_until='load')
        mode = saved if saved in ('dark', 'light') else 'auto'
        effective = mode if mode != 'auto' else system
        expect(view.locator('html')).to_have_attribute('data-theme-mode', mode)
        expect(view.locator('html')).to_have_attribute('data-theme', effective)
        expect(view.locator('meta[name="theme-color"]')).to_have_attribute('content', COLORS[(palette, effective)])
        view.unroute('**/*.js')
        view.reload(wait_until='networkidle')
        assert_theme(view, mode, effective, palette)
        if saved == 'blocked':
            set_theme_mode(view, 'dark')
            assert_theme(view, 'dark', 'dark')
            set_theme_mode(view, 'auto')
            assert_theme(view, 'auto', 'light')
        context.close()
    results.append('First-paint/runtime parity, old preferences, invalid preference and blocked storage passed')
    print(results[-1], flush=True)
    assert not errors, errors
    browser.close()
    (OUT / 'checks.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
