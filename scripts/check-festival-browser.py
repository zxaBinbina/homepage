"""节日装饰层浏览器检查：窗口外静默、装饰在正文之下、氛围粒子与自动效果生效、彩蛋可触发、减少动态效果静态。

用法：先启动构建预览（npm run preview），再执行 python3 scripts/check-festival-browser.py
"""
import asyncio
import os
from pathlib import Path

from playwright.async_api import async_playwright, expect

BASE = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
OUT = Path('artifacts/festival')
OUT.mkdir(parents=True, exist_ok=True)

# 与 src/festival/config.ts 的 FESTIVAL_LOOKS.auto 保持一致：
# 这些节日无需操作即自动播放效果，其余节日只有点击彩蛋才出现粒子。
AUTO_FESTIVALS = {'new-year', 'spring-festival', 'qixi', 'mid-autumn', 'national-day', 'dongzhi'}
FESTIVALS = [
    'new-year',
    'spring-festival',
    'qingming',
    'labor-day',
    'duanwu',
    'qixi',
    'mid-autumn',
    'national-day',
    'chongyang',
    'dongzhi',
]
THEMES = [('dark', 'fufu-blue'), ('light', 'hutao-red')]

NON_TRANSPARENT = '''selector => {
  const canvas = document.querySelector(selector);
  if (!canvas) return -1;
  const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let count = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) count += 1;
  return count;
}'''

HAS_PIXELS = '''selector => {
  const canvas = document.querySelector(selector);
  const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
  return false;
}'''


async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(
            executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'),
            args=['--no-sandbox'],
        )
        errors = []

        async def open(query='', width=1440, height=900, theme='dark', palette='fufu-blue',
                       motion='no-preference'):
            context = await browser.new_context(
                viewport={'width': width, 'height': height},
                color_scheme='light' if theme == 'dark' else 'dark',
                reduced_motion=motion,
            )
            await context.add_init_script(
                f'localStorage.setItem("homepage-theme", "{theme}");'
                f'localStorage.setItem("homepage-palette", "{palette}")'
            )
            page = await context.new_page()
            page.on('pageerror', lambda error: errors.append(str(error)))
            await page.goto(f'{BASE}/{query}', wait_until='networkidle')
            await expect(page.locator('#site-loading')).to_be_hidden()
            return context, page

        async def pixels(page, selector):
            return await page.evaluate(NON_TRANSPARENT, selector)

        # ── 窗口外：当前日期不在任何节日窗口，页面保持常态 ──
        context, page = await open()
        assert await page.locator('.festival').count() == 0, '窗口外不应渲染装饰层'
        assert await page.locator('.festival-egg').count() == 0, '窗口外不应渲染彩蛋按钮'
        baseline = await page.locator('.hero-title h1').bounding_box()
        await context.close()

        # ── 调试覆盖 off：强制关闭 ──
        context, page = await open('?festival=off')
        assert await page.locator('.festival').count() == 0
        await context.close()

        for festival in FESTIVALS:
            for theme, palette in THEMES:
                context, page = await open(f'?festival={festival}', theme=theme, palette=palette)
                layer = page.locator('.festival')
                await expect(layer).to_have_attribute('data-festival', festival)
                assert await page.locator('.festival-corner').count() == 4
                assert await page.locator('.festival-ribbon').count() == 1
                assert await page.locator('.festival-canvas--ambient').count() == 1
                assert await page.locator('.festival-canvas--burst').count() == 1

                # 装饰层不参与布局：首屏标题位置与无装饰时一致（入场动画存在亚像素抖动，容差 1px）。
                box = await page.locator('.hero-title h1').bounding_box()
                for key in ('x', 'y', 'width', 'height'):
                    assert abs(box[key] - baseline[key]) <= 1, (festival, theme, palette, key, box)

                # 装饰层禁用指针事件并位于正文之下。
                style = await layer.evaluate(
                    'el => ({ pointer: getComputedStyle(el).pointerEvents, z: getComputedStyle(el).zIndex })'
                )
                assert style['pointer'] == 'none', style
                assert style['z'] == '-1', style
                body_bg = await page.evaluate('() => getComputedStyle(document.body).backgroundColor')
                assert body_bg in ('rgba(0, 0, 0, 0)', 'transparent'), body_bg

                # 氛围粒子持续绘制。
                assert await pixels(page, '.festival-canvas--ambient') > 0, '氛围粒子未绘制'

                # 银河仅在七夕出现。
                galaxy = page.locator('.festival-galaxy')
                if festival == 'qixi':
                    assert await galaxy.is_visible(), '七夕应显示银河'
                else:
                    assert not await galaxy.is_visible(), '其他节日不应显示银河'

                # 自动效果：需要的节日无需操作即出现粒子，安静节日保持空画布。
                if festival in AUTO_FESTIVALS:
                    await page.wait_for_function(
                        HAS_PIXELS, arg='.festival-canvas--burst', timeout=9000)
                else:
                    await page.wait_for_timeout(1200)
                    assert await pixels(page, '.festival-canvas--burst') == 0, '安静节日不应自动播放'
                await page.screenshot(path=str(OUT / f'{festival}-{theme}-{palette}.png'))
                await context.close()

            # ── 彩蛋：点击后出现提示并播放对应粒子 ──
            context, page = await open(f'?festival={festival}')
            egg = page.locator('.festival-egg')
            await expect(egg).to_have_attribute('data-festival', festival)
            assert await egg.evaluate('el => getComputedStyle(el).color') == 'rgba(0, 0, 0, 0)'
            await egg.click()
            toast = page.locator('.festival-toast')
            await expect(toast).to_be_visible()
            await expect(toast).to_have_attribute('role', 'status')
            await page.wait_for_function(
                '''selector => {
                    const canvas = document.querySelector(selector);
                    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
                    let count = 0;
                    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) count += 1;
                    return count > 300;
                }''',
                arg='.festival-canvas--burst',
                timeout=8000,
            )
            await page.screenshot(path=str(OUT / f'{festival}-egg.png'))
            await context.close()

            # ── 窄屏：角饰收敛，不遮挡正文 ──
            context, page = await open(f'?festival={festival}', width=375, height=780)
            width = await page.locator('.festival-corner--br').evaluate(
                'el => el.getBoundingClientRect().width')
            assert width <= 92, (festival, width)
            overflow = await page.evaluate(
                '() => document.documentElement.scrollWidth - document.documentElement.clientWidth')
            assert overflow <= 0, (festival, overflow)
            await page.screenshot(path=str(OUT / f'{festival}-narrow.png'))
            await context.close()

            # ── 减少动态效果：氛围粒子静态、彩蛋不播放粒子 ──
            context, page = await open(f'?festival={festival}', motion='reduce')
            first = await pixels(page, '.festival-canvas--ambient')
            assert first > 0, '减少动态效果时仍应保留静态装饰'
            await page.wait_for_timeout(800)
            assert first == await pixels(page, '.festival-canvas--ambient'), '减少动态效果时粒子不应运动'
            assert await pixels(page, '.festival-canvas--burst') == 0, '减少动态效果时不应自动播放'
            await page.locator('.festival-egg').click()
            await expect(page.locator('.festival-toast')).to_be_visible()
            assert await pixels(page, '.festival-canvas--burst') == 0, '减少动态效果时彩蛋不播放粒子'
            await context.close()

        assert not errors, errors
        await browser.close()
        print('节日装饰检查通过：十个节日窗口外静默、装饰不改变布局且位于正文之下、'
              '氛围粒子与自动效果生效、彩蛋可触发、减少动态效果为静态帧。 截图：artifacts/festival/',
              flush=True)


asyncio.run(main())
