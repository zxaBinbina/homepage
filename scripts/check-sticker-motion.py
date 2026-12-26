"""Sample rendered filter colors throughout sticker hover and exit transitions."""
import os

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')


def sample(sticker):
    return sticker.evaluate('''async el => {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d'), frames = [], start = performance.now();
        while (performance.now() - start < 380) {
            await new Promise(requestAnimationFrame);
            const filter = getComputedStyle(el).filter;
            const colors = filter.match(/(?:rgba?\\([^)]*\\)|color\\([^)]*\\)|oklab\\([^)]*\\))/g) || [];
            frames.push({filter, colors: colors.map(color => {
                context.clearRect(0, 0, 1, 1); context.fillStyle = color;
                context.fillRect(0, 0, 1, 1);
                return Array.from(context.getImageData(0, 0, 1, 1).data);
            })});
        }
        return frames;
    }''')


def assert_green(frames, label):
    assert len(frames) >= 6, (label, 'Missing transition frames')
    for frame in frames:
        assert frame['colors'], frame
        for red, green, blue, alpha in frame['colors']:
            if alpha >= 2:
                assert green >= red and green >= blue, (label, 'Non-green shadow', frame)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        args=['--no-sandbox'],
    )
    for theme in ['dark', 'light']:
        context = browser.new_context(color_scheme=theme, viewport={'width': 1440, 'height': 900})
        context.add_init_script(f'localStorage.setItem("homepage-theme", "{theme}");'
                                'localStorage.setItem("homepage-palette", "nahida-green")')
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        for path, selectors in [('/', ['.hero-sticker', '#projects .site-sticker', '.contact-sticker']),
                                ('/project', ['.directory-heading .site-sticker']),
                                ('/404', ['.error-sticker'])]:
            page.goto(BASE + path, wait_until='networkidle')
            for selector in selectors:
                sticker = page.locator(selector)
                sticker.scroll_into_view_if_needed()
                page.wait_for_function('selector => {const el = document.querySelector(selector); return el.complete && el.naturalWidth > 0}', arg=selector)
                sticker.hover()
                enter = sample(sticker)
                assert_green(enter, (theme, path, selector, 'enter'))
                page.mouse.move(0, 0)
                leave = sample(sticker)
                assert_green(leave, (theme, path, selector, 'leave'))
                assert len({frame['filter'] for frame in leave}) >= 6, 'Exit must still fade smoothly'
                assert sticker.evaluate('el => getComputedStyle(el).translate') == 'none'
        # Switching from Hu Tao to Nahida must also keep subsequent hover/exit green.
        page.goto(BASE, wait_until='networkidle')
        page.locator('.theme-toggle').click()
        page.get_by_role('button', name='胡桃红', exact=True).click()
        page.get_by_role('button', name='草神绿', exact=True).click()
        page.keyboard.press('Escape')
        page.wait_for_function('!document.documentElement.getAnimations().some(a => a.id === "theme-colors")')
        page.wait_for_function('!document.querySelector(".hero-sticker").getAnimations().length')
        sticker = page.locator('.hero-sticker')
        sticker.hover()
        assert_green(sample(sticker), (theme, 'switched', 'enter'))
        page.mouse.move(0, 0)
        assert_green(sample(sticker), (theme, 'switched', 'leave'))
        assert not errors, errors
        context.close()
    context = browser.new_context(color_scheme='light', reduced_motion='reduce',
                                  viewport={'width': 320, 'height': 900})
    context.add_init_script('localStorage.setItem("homepage-palette", "nahida-green")')
    page = context.new_page()
    page.goto(BASE, wait_until='networkidle')
    sticker = page.locator('.hero-sticker')
    sticker.hover()
    assert_green(sample(sticker), 'reduced motion')
    assert sticker.evaluate('el => el.getAnimations().length') == 0
    assert sticker.evaluate('el => getComputedStyle(el).translate') == 'none'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    expect(sticker).to_be_visible()
    context.close()
    browser.close()
print('Sticker motion: green hover/exit frames, smooth fade, homepage/directory/error stickers, dark/light, palette switching and 320px reduced motion passed.')
