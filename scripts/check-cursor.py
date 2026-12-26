"""Check actual busy-cursor pixels above ordinary and native top-layer surfaces."""
import io
import os
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173')
OUT = Path('artifacts/cursor')
OUT.mkdir(parents=True, exist_ok=True)


def settle(page):
    page.evaluate('''() => new Promise(resolve => requestAnimationFrame(() =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))))''')


def add_surface(page, kind):
    page.evaluate('''kind => {
        const surface = document.createElement(kind === 'dialog' ? 'dialog' : 'div');
        surface.dataset.cursorSurface = kind;
        if (kind === 'popover') surface.popover = 'auto';
        Object.assign(surface.style, {
            position: 'fixed', inset: '0', margin: 'auto', width: '240px', height: '180px',
            padding: '0', border: '0', zIndex: '2147483646', background: 'rgb(40, 40, 40)',
        });
        const button = document.createElement('button');
        button.textContent = '加载中';
        button.setAttribute('aria-busy', 'true');
        Object.assign(button.style, {
            width: '100%', height: '100%', border: '0', background: 'rgb(40, 40, 40)',
        });
        surface.append(button);
        document.body.append(surface);
        if (kind === 'popover') surface.showPopover();
        if (kind === 'dialog') surface.showModal();
        button.focus();
        window.cursorTestClicks = 0;
        button.onclick = () => window.cursorTestClicks++;
    }''', kind)
    settle(page)


def assert_cursor_pixels(page, name, x, y):
    cursor = page.locator('.animated-busy-cursor')
    expect(cursor).to_be_visible()
    page.wait_for_function('''() => {
        const cursor = document.querySelector('.animated-busy-cursor');
        return cursor?.complete && cursor.naturalWidth === 32;
    }''')
    settle(page)
    box = cursor.bounding_box()
    assert box == {'x': x - 16, 'y': y - 16, 'width': 32, 'height': 32}, box
    # Hit testing skips the cursor, so DOM order alone cannot detect this bug.
    # Compare rendered pixels with the same image hidden to prove it is above the surface.
    visible = page.screenshot(clip=box)
    cursor.evaluate('el => el.style.visibility = "hidden"')
    hidden = page.screenshot(clip=box)
    cursor.evaluate('el => el.style.removeProperty("visibility")')
    difference = ImageChops.difference(Image.open(io.BytesIO(visible)).convert('RGB'),
                                     Image.open(io.BytesIO(hidden)).convert('RGB'))
    assert difference.getbbox(), f'Cursor covered by {name}'
    page.screenshot(path=str(OUT / f'{name}.png'))
    assert page.evaluate('''() => document.activeElement ===
        [...document.querySelectorAll('[data-cursor-surface]')].at(-1).querySelector('button')''')
    page.mouse.click(x, y)
    assert page.evaluate('window.cursorTestClicks') == 1, 'Cursor intercepted a click'


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        headless=True, args=['--no-sandbox'],
    )
    for theme, width, motion in [('dark', 1440, 'no-preference'), ('light', 320, 'reduce')]:
        context = browser.new_context(viewport={'width': width, 'height': 900},
                                      color_scheme=theme, reduced_motion=motion)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(BASE, wait_until='networkidle')
        x, y = width // 2, 450
        add_surface(page, 'ordinary')
        page.mouse.move(x, y)
        assert_cursor_pixels(page, f'{theme}-ordinary', x, y)
        # Open each new top-layer surface without moving an already visible cursor.
        add_surface(page, 'popover')
        assert_cursor_pixels(page, f'{theme}-popover', x, y)
        assert page.locator('[data-cursor-surface="popover"]').evaluate('el => el.matches(":popover-open")')
        add_surface(page, 'dialog')
        assert_cursor_pixels(page, f'{theme}-dialog', x, y)
        # Nested modal, then closing it, must keep the cursor above the remaining modal.
        add_surface(page, 'dialog')
        assert_cursor_pixels(page, f'{theme}-nested-dialog', x, y)
        page.locator('[data-cursor-surface="dialog"]').last.evaluate('el => { el.close(); el.remove() }')
        page.locator('[data-cursor-surface="dialog"] button').focus()
        page.evaluate('window.cursorTestClicks = 0')
        assert_cursor_pixels(page, f'{theme}-dialog-restored', x, y)
        extension = 'png' if motion == 'reduce' else 'gif'
        assert page.locator('.animated-busy-cursor').get_attribute('src').endswith(f'/busy.{extension}')
        # Busy-state changes and dismissals are detected with a stationary mouse.
        button = page.locator('[data-cursor-surface="dialog"] button')
        button.evaluate('el => el.removeAttribute("aria-busy")')
        expect(page.locator('.animated-busy-cursor')).to_have_count(0)
        assert not page.locator('body').evaluate('el => el.classList.contains("has-animated-busy-cursor")')
        button.evaluate('el => el.classList.add("is-loading")')
        expect(page.locator('.animated-busy-cursor')).to_be_visible()
        page.keyboard.press('Escape')
        expect(page.locator('[data-cursor-surface="dialog"]')).not_to_be_visible()
        page.evaluate('''() => document.querySelectorAll('[data-cursor-surface]').forEach(el => el.remove())''')
        expect(page.locator('.animated-busy-cursor')).to_have_count(0)
        assert not page.locator('body').evaluate('el => el.classList.contains("has-animated-busy-cursor")')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors, errors
        context.close()
    browser.close()
print('Busy cursor: ordinary surfaces, popovers, nested dialogs, clicks/focus, dismissal, dark/light, narrow screen and reduced motion passed.')
