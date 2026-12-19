"""Check in-place homepage language switching and responsive English content."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
OUT = Path(__file__).resolve().parent.parent / 'artifacts' / 'language'
OUT.mkdir(parents=True, exist_ok=True)


def goto(page, url, **options):
    page.goto(url, **options)
    page.wait_for_function("Boolean(document.getElementById('app')?.__vue_app__)")


def english(page):
    expect(page.locator('.hero h1')).to_contain_text('Between code and blocks,')
    expect(page.locator('html')).to_have_attribute('lang', 'en')
    expect(page).to_have_title('zxabinbina · Between Code and Blocks')
    expect(page.locator('meta[property="og:locale"]')).to_have_attribute('content', 'en_US')
    assert 'Explore my development projects' in page.locator('meta[name="description"]').get_attribute('content')
    structured = json.loads(page.locator('#site-structured-data').text_content())
    assert all(item['inLanguage'] == 'en' for item in structured['@graph'])


def layout(page, width):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'Page overflow at {width}'
    bounds = page.locator('.header').bounding_box()
    children = page.locator('.header > *, .header-actions > *').evaluate_all('''els => els
      .filter(el => getComputedStyle(el).display !== 'none')
      .map(el => ({name: el.className, left: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right}))''')
    assert all(el['left'] >= bounds['x'] - 1 and el['right'] <= bounds['x'] + bounds['width'] + 1 for el in children), (width, bounds, children)
    assert page.locator('.language-toggle').is_visible(), width
    assert page.locator('.language-toggle').bounding_box()['width'] >= 44


def switch_language(page, toggle='.language-toggle'):
    """Open the language bubble, pick the other language and wait for the bubble to close."""
    page.locator(toggle).click()
    popover = page.locator('.language-popover')
    expect(popover).to_be_visible()
    target = '中文' if page.locator('html').get_attribute('lang') == 'en' else 'English'
    popover.get_by_role('button', name=target, exact=True).click()
    expect(popover).to_have_count(0)


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        headless=True, args=['--no-sandbox'],
    )
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, permissions=['clipboard-read', 'clipboard-write'])
    context.route('**/api/visitor', lambda route: route.fulfill(json={'ip': '192.0.2.1', 'location': None}))
    page = context.new_page()
    errors, audio_requests = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: audio_requests.append(request.url) if request.resource_type == 'media' else None)
    goto(page, BASE + '/?source=language-test#world')
    expect(page.locator('.hero h1')).to_contain_text('在代码与方块之间')
    original = page.url
    canonical = page.locator('link[rel="canonical"]').get_attribute('href')
    page.evaluate("window.homeBeforeLanguage = document.querySelector('.home-main')")
    switch_language(page)
    english(page)
    assert page.url == original
    assert page.locator('link[rel="canonical"]').get_attribute('href') == canonical
    assert page.evaluate("window.homeBeforeLanguage === document.querySelector('.home-main')")
    assert page.locator('#projects .project-card').count() == 4
    assert 'Team project' in page.locator('.project-core').inner_text()
    assert 'Friends & AI assistants' in page.locator('#company').inner_text()
    assert 'Built with code and love' in page.locator('.footer').inner_text()
    page.locator('.address-button').click()
    expect(page.locator('.toast-message')).to_have_text('Server address copied')
    assert page.evaluate('navigator.clipboard.readText()') == 'play.mcyzw.top'
    switch_language(page)
    expect(page.locator('.toast-message')).to_have_text('服务器地址已复制')
    expect(page).to_have_title('a彬彬a · 在代码与方块之间')
    assert page.url == original
    switch_language(page)
    page.reload()
    english(page)
    assert page.url == original
    assert not audio_requests, audio_requests

    # The preference follows navigation; Gaze is deliberately kept in Chinese.
    page.locator('.desktop-nav a[href="/project"]').click()
    expect(page.locator('.directory-toolbar')).to_be_visible()
    expect(page.locator('html')).to_have_attribute('lang', 'en')
    assert 'zxabinbina' in page.title()
    page.get_by_role('searchbox').fill('teleport anchors')
    expect(page.locator('.project-card')).to_have_count(1)
    expect(page.locator('.project-card')).to_contain_text('YouzaiWorldCore')
    goto(page, BASE + '/projects/gaze')
    expect(page.locator('html')).to_have_attribute('lang', 'zh-CN')
    expect(page.locator('.gaze-brand')).to_contain_text('中文')
    assert '中文' in page.title()
    expect(page.get_by_role('button', name='主题设置', exact=True)).to_be_visible()
    goto(page, BASE)
    english(page)

    for theme in ['dark', 'light']:
        for palette in ['fufu-blue', 'hutao-red']:
            page.evaluate('([theme, palette]) => { localStorage.setItem("homepage-theme", theme); localStorage.setItem("homepage-palette", palette) }', [theme, palette])
            page.reload()
            english(page)
            for width in [320, 360, 390, 480, 481, 560, 768, 900, 901, 1024, 1050, 1051, 1440]:
                page.set_viewport_size({'width': width, 'height': 900})
                page.wait_for_timeout(80)
                layout(page, width)
            for width in [390, 1440]:
                page.set_viewport_size({'width': width, 'height': 1000})
                for section in ['about', 'projects', 'world', 'company', 'contact']:
                    page.locator('#' + section).scroll_into_view_if_needed()
                page.evaluate('scrollTo({top: 0, behavior: "instant"})')
                page.wait_for_timeout(750)
                page.screenshot(path=str(OUT / f'{theme}-{palette}-{width}.png'), full_page=True)

    page.set_viewport_size({'width': 320, 'height': 844})
    page.get_by_role('button', name='Open menu', exact=True).click()
    expect(page.locator('#mobile-nav a').first).to_be_focused()
    page.get_by_role('navigation', name='Mobile navigation').get_by_role('link', name='About', exact=True).click()
    page.wait_for_url('**/#about')
    expect(page.locator('#mobile-nav')).to_have_count(0)
    page.get_by_role('button', name='Open menu', exact=True).click()
    page.keyboard.press('Escape')
    expect(page.get_by_role('button', name='Open menu', exact=True)).to_be_focused()
    page.get_by_role('button', name='Theme settings', exact=True).click()
    panel = page.get_by_role('dialog', name='Theme settings')
    expect(panel.get_by_role('button', name='Furina Blue', exact=True)).to_be_visible()
    expect(panel.get_by_role('button', name='System', exact=True)).to_be_visible()
    box = panel.bounding_box()
    assert box['x'] >= 0 and box['x'] + box['width'] <= 320
    page.keyboard.press('Escape')

    # Failed audio/lyrics and empty searches still offer readable English controls.
    page.route('**/api/music/lyrics?*', lambda route: route.fulfill(status=503, json={'error': 'offline'}))
    page.route('**/music.163.com/song/media/outer/url?*', lambda route: route.abort())
    page.get_by_role('button', name='Open NetEase Cloud Music player', exact=True).click()
    expect(page.get_by_role('button', name='Close music player', exact=True)).to_be_visible()
    expect(page.get_by_role('button', name='Play music', exact=True)).to_be_visible(timeout=15000)
    page.evaluate("window.playerBeforeLanguage = document.querySelector('.music-player'); window.audioBeforeLanguage = document.querySelector('audio')")
    switch_language(page)
    # 点击语言气泡属于浮层外操作，会先收起音乐浮层；重新打开后播放器实例必须保持不变。
    page.get_by_role('button', name='打开网易云音乐播放器', exact=True).click()
    expect(page.get_by_role('button', name='关闭音乐播放器', exact=True)).to_be_visible()
    assert page.evaluate("window.playerBeforeLanguage === document.querySelector('.music-player') && window.audioBeforeLanguage === document.querySelector('audio')")
    switch_language(page)
    page.get_by_role('button', name='Open NetEase Cloud Music player', exact=True).click()
    page.get_by_role('button', name='Show or hide playlist', exact=True).click()
    page.get_by_role('searchbox', name='Search playlist', exact=True).fill('no-track-matches-this-123')
    expect(page.locator('.music-empty')).to_have_text('No matching songs. Try another keyword.')
    page.get_by_role('button', name='Close music player', exact=True).click()
    assert not errors, errors

    page.set_viewport_size({'width': 1440, 'height': 1000})
    goto(page, BASE + '/tool')
    expect(page.locator('html')).to_have_attribute('lang', 'en')
    page.get_by_role('searchbox').fill('certificate')
    expect(page.locator('.tool-card').first).to_be_visible()
    goto(page, BASE + '/tools/json-formatter')
    page.locator('textarea').first.fill('{"message":"首页"}')
    expect(page.locator('textarea[readonly]')).to_have_value('{\n  "message": "首页"\n}')
    switch_language(page)
    expect(page.locator('textarea[readonly]')).to_have_value('{\n  "message": "首页"\n}')
    switch_language(page)

    goto(page, BASE + '/games/2048')
    page.locator('.number-board').click()
    page.keyboard.press('ArrowLeft')
    page.wait_for_timeout(500)
    tiles = page.locator('.number-tile').all_text_contents()
    page.evaluate("window.boardBeforeLanguage = document.querySelector('.number-board')")
    switch_language(page)
    assert page.locator('.number-tile').all_text_contents() == tiles
    assert page.evaluate("window.boardBeforeLanguage === document.querySelector('.number-board')")
    switch_language(page)

    book = json.loads((OUT.parents[1] / 'src/books/library.json').read_text())[0]
    goto(page, BASE + '/books/' + book['id'])
    expect(page.locator('.reader-paragraph').first).to_be_visible(timeout=20000)
    expect(page.locator('.reader-identity strong')).to_have_text(book['title'])
    paragraph = page.locator('.reader-paragraph').first.text_content()
    page.evaluate("window.readerBeforeLanguage = document.querySelector('.reader-root')")
    switch_language(page, '.reader-top-actions .language-toggle')
    assert page.locator('.reader-paragraph').first.text_content() == paragraph
    assert page.evaluate("window.readerBeforeLanguage === document.querySelector('.reader-root')")
    switch_language(page, '.reader-top-actions .language-toggle')
    goto(page, BASE + '/book')
    original_card = page.locator('.book-card').filter(has=page.get_by_text(book['title'], exact=True)).first
    assert book['title'] in original_card.locator('.book-card-details').get_attribute('aria-label')

    for path in ['/book', '/games/doudizhu', '/games/junqi', '/tools/standard-chinese-characters', '/projects/rdp-access-auth', '/projects/SPTL']:
        goto(page, BASE + path, wait_until='domcontentloaded')
        page.locator('main').first.wait_for()
        for width in [320, 390, 1440]:
            page.set_viewport_size({'width': width, 'height': 1000})
            page.wait_for_timeout(100)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (path, width, page.evaluate("[...document.querySelectorAll('main *')].filter(el => el.getBoundingClientRect().right > innerWidth + 1).slice(0, 5).map(el => [el.className, el.textContent.slice(0, 60), el.getBoundingClientRect().right])"))

    goto(page, BASE + '/tools/pdf-merge')
    frame = page.frame_locator('.xcpdf-tool iframe')
    expect(frame.locator('html')).to_have_attribute('lang', 'en', timeout=20000)
    page.evaluate("window.pdfFrameBeforeLanguage = document.querySelector('.xcpdf-tool iframe')")
    switch_language(page)
    expect(frame.locator('html')).to_have_attribute('lang', 'zh-CN')
    assert page.evaluate("window.pdfFrameBeforeLanguage === document.querySelector('.xcpdf-tool iframe')")

    # Storage denial must not disable the switch; invalid preferences keep the Chinese default.
    denied = browser.new_context(reduced_motion='reduce', locale='zh-CN', viewport={'width': 390, 'height': 844})
    denied.add_init_script("Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage denied') } })")
    denied.route('**/api/visitor', lambda route: route.fulfill(status=503, json={'error': 'offline'}))
    denied_page = denied.new_page()
    goto(denied_page, BASE)
    switch_language(denied_page)
    english(denied_page)
    expect(denied_page.get_by_role('button', name='Retry', exact=True)).to_be_visible()
    denied_page.evaluate("Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) } })")
    denied_page.locator('.address-button').click()
    expect(denied_page.locator('.toast-message')).to_have_text('Please copy manually: play.mcyzw.top')
    denied_page.evaluate("dispatchEvent(new CustomEvent('site:loading', {detail: {action: 'begin', id: 'language-no-storage'}}))")
    expect(denied_page.locator('.site-loading-title')).to_have_text('Opening the next page')
    denied_page.evaluate("dispatchEvent(new CustomEvent('site:loading', {detail: {action: 'end', id: 'language-no-storage'}}))")
    denied_page.set_viewport_size({'width': 1440, 'height': 1000})
    denied_page.locator('.desktop-nav a[href="/myriad"]').click()
    expect(denied_page.locator('.myriad')).to_have_attribute('lang', 'en', timeout=20000)
    invalid = browser.new_context()
    invalid.add_init_script("localStorage.setItem('homepage-language', 'invalid')")
    invalid_page = invalid.new_page()
    goto(invalid_page, BASE)
    expect(invalid_page.locator('html')).to_have_attribute('lang', 'zh-CN')
    expect(invalid_page.locator('.hero h1')).to_contain_text('在代码与方块之间')
    browser.close()

print('Language switching, URL preservation, persistence, metadata, responsive themes, menus, music and storage failures: passed')
