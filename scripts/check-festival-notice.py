"""Exercise real holiday cycles, persistence, dialogs, links and responsive notices."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
OUT = Path('artifacts/festival-notice')
OUT.mkdir(parents=True, exist_ok=True)
DATES = [
    ('new-year', '2027-01-01', '元旦'),
    ('spring-festival', '2027-02-06', '春节'),
    ('qingming', '2027-04-05', '清明'),
    ('labor-day', '2027-05-01', '劳动节'),
    ('duanwu', '2027-06-09', '端午'),
    ('qixi', '2027-08-08', '七夕'),
    ('mid-autumn', '2027-09-15', '中秋'),
    ('national-day', '2027-10-01', '国庆节'),
    ('chongyang', '2027-10-08', '重阳'),
    ('dongzhi', '2027-12-22', '冬至'),
]


def at(page, date):
    page.clock.set_fixed_time(f'{date}T12:00:00+08:00')


def refresh_day(page, date):
    at(page, date)
    # The production visibility listener refreshes dates; no component internals are changed.
    page.evaluate('document.dispatchEvent(new Event("visibilitychange"))')


def visible(page, festival=None):
    notice = page.locator('.festival-notice')
    expect(notice).to_be_visible()
    if festival:
        expect(notice).to_have_attribute('data-festival', festival)
    page.wait_for_function('!document.querySelector(".festival-notice").getAnimations().length')
    return notice


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
        args=['--no-sandbox'],
    )
    errors = []

    def context_for(theme='dark', palette='fufu-blue', width=1440, height=900, language='zh-CN', motion='no-preference'):
        context = browser.new_context(viewport={'width': width, 'height': height},
                                      color_scheme=theme, reduced_motion=motion,
                                      timezone_id='America/Los_Angeles')
        context.add_init_script(f'localStorage.setItem("homepage-theme", "{theme}");'
                                f'localStorage.setItem("homepage-palette", "{palette}");'
                                f'localStorage.setItem("homepage-language", "{language}")')
        return context

    def open_at(context, date, path='/'):
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        at(page, date)
        page.goto(BASE + path, wait_until='networkidle')
        return page

    # Every actual holiday supplies the requested date, art, summary, verse and two actions.
    for festival, date, name in DATES:
        context = context_for()
        page = open_at(context, date)
        notice = visible(page, festival)
        expect(notice.locator('h2')).to_have_text('今日' + name)
        expect(notice.locator('.festival-notice-today time')).to_have_attribute('datetime', date)
        expect(notice.locator('.festival-notice-date time')).to_have_attribute('datetime', date)
        expect(notice.get_by_role('img')).to_have_attribute('aria-label', name + '主题插画')
        assert len(notice.locator('.festival-notice-description').inner_text()) > 30
        assert len(notice.locator('.festival-notice-poem p').inner_text()) >= 10
        assert '《' in notice.locator('cite').inner_text()
        assert notice.locator('.festival-notice-actions > *').count() == 2
        link = notice.get_by_role('link', name='了解更多')
        assert link.get_attribute('href').startswith('https://zh.wikipedia.org/zh-cn/')
        expect(link).to_have_attribute('target', '_blank')
        expected_key = f'{festival}:{date}'
        assert page.evaluate('id => localStorage.getItem("homepage-festival-notice:" + id)', festival) == expected_key
        expect(notice.get_by_role('button', name='我知道了')).to_be_focused()
        page.screenshot(path=str(OUT / f'{festival}.png'))
        notice.get_by_role('button', name='我知道了').click()
        expect(notice).not_to_be_visible()
        page.reload(wait_until='networkidle')
        expect(page.locator('.festival-notice')).not_to_be_visible()
        # A second tab shares the same browser's cycle decision.
        other = open_at(context, date, '/tool')
        expect(other.locator('.festival-notice')).not_to_be_visible()
        context.close()

    # One cross-year cycle survives midnight, repeated refreshes, and SPA navigation.
    context = context_for()
    page = open_at(context, '2026-12-29')
    notice = visible(page, 'new-year')
    expect(notice.locator('h2')).to_have_text('元旦将至')
    expect(notice.locator('.festival-notice-date time')).to_have_attribute('datetime', '2027-01-01')
    refresh_day(page, '2027-01-01')
    expect(notice.locator('h2')).to_have_text('今日元旦')
    refresh_day(page, '2027-01-03')
    expect(notice.locator('h2')).to_have_text('元旦时节')
    assert notice.evaluate('el => el.open'), 'Date refresh must not dismiss an unread notice'
    notice.get_by_role('button', name='我知道了').click()
    expect(notice).not_to_be_visible()
    page.locator('.desktop-nav a[href="/tool"]').click()
    page.wait_for_url('**/tool')
    expect(page.locator('.festival-notice')).not_to_be_visible()
    page.reload(wait_until='networkidle')
    expect(page.locator('.festival-notice')).not_to_be_visible()
    refresh_day(page, '2027-01-04')
    expect(page.locator('.festival-notice')).to_have_count(0)
    refresh_day(page, '2027-12-29')
    notice = visible(page, 'new-year')
    expect(notice).to_have_attribute('data-period', 'new-year:2028-01-01')
    context.close()

    # The existing priority applies, and the next distinct holiday can still notify.
    context = context_for()
    page = open_at(context, '2025-10-06')
    notice = visible(page, 'national-day')
    notice.get_by_role('button', name='我知道了').click()
    expect(notice).not_to_be_visible()
    refresh_day(page, '2025-10-08')
    visible(page, 'mid-autumn')
    context.close()

    # Learning more opens the real configured URL and consumes the same one-time reminder.
    context = context_for()
    context.route('https://zh.wikipedia.org/**', lambda route: route.fulfill(body='<h1>Wiki link test</h1>'))
    page = open_at(context, '2027-06-09')
    notice = visible(page)
    link = notice.get_by_role('link', name='了解更多')
    expected_url = link.get_attribute('href')
    with page.expect_popup() as popup_info:
        link.click()
    popup = popup_info.value
    popup.wait_for_load_state()
    assert popup.url == expected_url
    popup.close()
    expect(notice).not_to_be_visible()
    page.reload(wait_until='networkidle')
    expect(page.locator('.festival-notice')).not_to_be_visible()
    context.close()

    # Wait behind an existing modal and restore its former focus after Escape.
    context = context_for()
    context.add_init_script('''document.addEventListener('DOMContentLoaded', () => {
        const dialog = document.createElement('dialog'); dialog.id = 'existing-dialog';
        dialog.innerHTML = '<button>Existing interaction</button>';
        document.body.append(dialog); dialog.showModal();
    }, {once: true})''')
    page = open_at(context, '2027-09-15')
    expect(page.locator('.festival-notice')).to_have_count(1)
    expect(page.locator('.festival-notice')).not_to_be_visible()
    page.locator('#existing-dialog').evaluate('el => {el.close(); el.remove()}')
    visible(page)
    page.keyboard.press('Escape')
    expect(page.locator('.festival-notice')).not_to_be_visible()
    context.close()

    # Session storage is a fallback; with all storage denied, memory covers the current visit.
    for deny_session in [False, True]:
        context = browser.new_context(viewport={'width': 390, 'height': 844})
        context.add_init_script('Object.defineProperty(window, "localStorage", {get() {throw new Error("denied")}})')
        if deny_session:
            context.add_init_script('Object.defineProperty(window, "sessionStorage", {get() {throw new Error("denied")}})')
        page = open_at(context, '2027-02-06')
        notice = visible(page)
        if deny_session:
            expect(notice.get_by_role('status')).to_contain_text('本次访问不会重复提示')
        notice.get_by_role('button', name='我知道了').click()
        expect(notice).not_to_be_visible()
        refresh_day(page, '2027-02-07')
        expect(notice).not_to_be_visible()
        if not deny_session:
            page.reload(wait_until='networkidle')
            expect(page.locator('.festival-notice')).not_to_be_visible()
        context.close()

    # Off-window visits and decoration-only previews never load or show the notice.
    for path in ['/', '/?festival=off', '/?festival=qixi']:
        context = context_for()
        page = open_at(context, '2026-12-26', path)
        expect(page.locator('.festival-notice')).to_have_count(0)
        assert not page.evaluate('performance.getEntriesByType("resource").some(r => /FestivalNotice|noticeContent/.test(r.name))')
        context.close()
    context = context_for()
    page = open_at(context, '2027-01-01', '/?festival=off')
    expect(page.locator('.festival-notice')).to_have_count(0)
    context.close()
    context = context_for()
    page = open_at(context, '2027-01-01', '/?festival=constructor')
    visible(page, 'new-year')
    context.close()
    context = context_for()
    page = open_at(context, '2026-12-26', '/?festival=qixi&festival-notice=preview')
    visible(page, 'qixi')
    assert page.evaluate('localStorage.getItem("homepage-festival-notice:qixi")') is None
    context.close()

    # Six themes, short narrow screens, English prose, original verse and reduced motion.
    for theme in ['dark', 'light']:
        for palette in ['fufu-blue', 'hutao-red', 'nahida-green']:
            context = context_for(theme, palette, width=320, height=640, language='en', motion='reduce')
            page = open_at(context, '2027-01-01')
            notice = visible(page)
            expect(notice.locator('h2')).to_have_text('Today is New Year')
            expect(notice.locator('.festival-notice-poem p')).to_contain_text('千门万户')
            box = notice.bounding_box()
            assert box['x'] >= 15 and box['x'] + box['width'] <= 305, box
            assert box['y'] >= 15 and box['y'] + box['height'] <= 625, box
            for action in notice.locator('.festival-notice-actions > *').all():
                expect(action).to_be_visible()
                assert action.bounding_box()['height'] >= 44
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert notice.evaluate('el => el.getAnimations().length') == 0
            page.screenshot(path=str(OUT / f'{theme}-{palette}-320.png'))
            notice.get_by_role('button', name='Got it').click()
            expect(notice).not_to_be_visible()
            context.close()
    assert not errors, errors
    browser.close()
print('Festival notices: ten holidays, cross-year cycles, one-time browser persistence, overlaps, dates, art, verse, Wiki links, modal deferral, Escape, storage fallbacks, six themes, English and narrow/reduced motion passed.')
