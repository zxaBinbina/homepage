"""Exercise new puzzles, chapter transitions and the complete tower-defense campaign."""
import json
import os
from pathlib import Path
import subprocess

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('HOMEPAGE_TEST_URL', 'http://127.0.0.1:4173').rstrip('/')
OUT = Path('artifacts/game-levels')
OUT.mkdir(parents=True, exist_ok=True)
solutions = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', '''
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { parseLevel } from './third_party/github-games/drift-dock/src/engine.js';
import { solve } from './third_party/github-games/drift-dock/src/solver.js';
const bundle = await build({entryPoints:['src/games/cubeComposer.ts'],bundle:true,write:false,format:'esm'});
const {cubeChapters,sameWall}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const cube=[];
for(const [c, chapter] of cubeChapters.entries())for(const level of chapter.levels.slice([4,4,5,3,5,4][c])){
 const queue=[{wall:level.initial,program:[]}],seen=new Set([level.initial.join(',')]);let program;
 for(let i=0;i<queue.length&&i<10000;i++){
  const node=queue[i];if(sameWall(node.wall,level.target)){program=node.program;break;}
  for(const [label,transform] of chapter.rules){
   const wall=transform(node.wall),key=wall.join(',');
   if(!wall.length||wall.some(col=>col.length>8)||seen.has(key))continue;
   seen.add(key);queue.push({wall,program:[...node.program,label]});
  }
 }
 if(!program)throw Error(level.id);cube.push({id:level.id,program});
}
const drift=JSON.parse(readFileSync('src/games/arcade/driftDockLevels.json')).levels.map(level=>({id:level.id,name:level.name,par:level.par,moves:solve(parseLevel(level)).moves}));
console.log(JSON.stringify({cube,drift}));
'''], text=True))

# Only the test response exposes this probe; published assets have no level-skip API.
SWORD_PROBE = '''
window.__swordLevels = {
 get state() { return {count:stages_default.length, stage:$stageIndex.$, wave:$stageWave.$,
   waves:$stage.$[KEY_STAGE_WAVES].length, enemies:enemies.length,
   positions:enemies.map(e=>[e.p.x,e.p.y,e[KEY_ENEMY_HEALTH]])}; },
 start(index) { $isGameStarted.$=true;setStage(index); },
 clear() { enemies.splice(0);player.p.y=player.s.y/2;player.v.x=player.v.y=0; },
 die() { $health.$=0; }
};
'''

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('HOMEPAGE_BROWSER', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    context = browser.new_context(viewport={'width': 1280, 'height': 960}, reduced_motion='reduce', color_scheme='dark')
    page = context.new_page()
    page.add_locator_handler(page.locator('.festival-notice[open]'), lambda notice: notice.locator('button').click())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE + '/games/cube-composer')
    select = page.locator('#cube-level')
    expect(select.locator('option')).to_have_count(55)
    for index, level in enumerate(solutions['cube']):
        select.select_option(level['id'])
        for label in level['program']:
            page.get_by_role('button', name=label, exact=True).click()
        expect(page.get_by_text('图案吻合，已过关。')).to_be_visible()
        if index % 5 == 4:
            page.set_viewport_size({'width': 320 if index % 2 else 1280, 'height': 960})
            page.evaluate("document.documentElement.dataset.theme = 'light'")
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            for board in page.locator('.cube-wall-board').all():
                assert board.evaluate('(el)=>el.scrollWidth===el.clientWidth')
            page.screenshot(path=str(OUT / f'cube-{level["id"]}.png'))
    print('New Cube Composer levels: all 30 solved through visible controls.', flush=True)

    page.set_viewport_size({'width': 1280, 'height': 960})
    page.goto(BASE + '/games/drift-dock')
    page.get_by_role('button', name='载入游戏', exact=True).click()
    drift = page.locator('iframe').content_frame
    expect(drift.get_by_role('button', name='选择关卡', exact=True)).to_be_visible()
    drift.get_by_role('button', name='选择关卡', exact=True).click()
    expect(drift.locator('.level-btn')).to_have_count(148)
    for index, level in enumerate(solutions['drift']):
        drift.locator('body').evaluate('(_el,i)=>window.__driftdock.startLevel(i)', 124 + index)
        if drift.locator('#modal-help').is_visible():
            drift.locator('#btn-help-close').click()
        board = drift.locator('#board')
        for move_index, move in enumerate(level['moves']):
            block = board.locator(f'.block[data-x="{move["x"]}"][data-y="{move["y"]}"]')
            block.click()
            board.press({'up': 'ArrowUp', 'down': 'ArrowDown', 'left': 'ArrowLeft', 'right': 'ArrowRight'}[move['dir']])
            expect(drift.locator('#hud-moves')).to_have_text(str(move_index + 1))
        expect(drift.locator('#modal-win')).to_be_visible()
        expect(drift.locator('#win-stars .on')).to_have_count(3)
        assert drift.locator('body').evaluate('()=>window.__driftdock.state.moves') == level['par']
        if index in (5, 11, 17, 23):
            page.screenshot(path=str(OUT / f'drift-{index + 1}.png'))
            print(f'Drift Dock: {index + 1}/24 new levels passed.', flush=True)
        drift.locator('#btn-next').click()
    print('New Drift Dock levels: all 24 solved at their three-star targets with keyboard input.', flush=True)

    def sword_response(route):
        response = route.fetch()
        source = response.text()
        assert source.count('notify("ready");') == 1
        route.fulfill(response=response, body=source.replace('notify("ready");', SWORD_PROBE + 'notify("ready");'))

    page.route('**/game-assets/stolen-sword/runtime.html', sword_response)
    page.clock.install()
    page.goto(BASE + '/games/stolen-sword')
    page.get_by_role('button', name='载入游戏', exact=True).click()
    sword = page.locator('iframe').content_frame
    canvas = sword.locator('canvas')
    expect(page.get_by_role('button', name='暂停', exact=True)).to_be_visible()
    state = lambda: canvas.evaluate('()=>window.__swordLevels.state')
    assert state()['count'] == 6
    canvas.evaluate('()=>window.__swordLevels.start(3)')
    for chapter in (3, 4):
        for wave in range(6):
            page.clock.run_for(3000)
            current = state()
            assert (current['stage'], current['wave'], current['waves']) == (chapter, wave, 6), current
            assert current['enemies'] >= 2 and all(health > 0 for x, y, health in current['positions']), current
            if chapter == 3 and wave == 1:
                canvas.evaluate('()=>window.__swordLevels.die()')
                page.clock.run_for(4500)
                assert (state()['stage'], state()['wave']) == (chapter, wave), state()
            canvas.evaluate('()=>window.__swordLevels.clear()')
        page.clock.run_for(700)
        canvas.click()
        page.clock.run_for(1200)
    page.clock.run_for(3000)
    assert state()['stage'] == 5, state()
    print('Stolen Sword: 12 new encounters, death checkpoints and transitions back to the mountain verified.', flush=True)
    page.clock.resume()

    page.goto(BASE + '/games/elematter')
    page.get_by_role('button', name='载入游戏', exact=True).click()
    tower = page.locator('iframe').content_frame
    expect(tower.locator('.d-wave')).to_have_text('0 / 40')
    tower.locator('.b-play').click()
    # Run the real rules faster, spending only the normal starting/earned fragments.
    tower.locator('body').evaluate('''()=>{
      arcadeBridge.paused=true;
      g.audio.play=()=>{};
      const s=g.play;
      const path=s.pathTiles.collection;
      const ranked=s.baseTiles.collection.map(tile=>({tile,score:path.reduce((n,p)=>{
        const distance=Math.hypot(tile.col-p.col,tile.row-p.row);
        return n+(distance<2.35?(2.35-distance)/(1+p.col*0.01+p.row*0.01):0);
      },0)})).sort((a,b)=>b.score-a.score);
      window.__towerBot={ranked,ticks:0};
    }''')
    for _ in range(30):
        result = tower.locator('body').evaluate('''()=>{
          const s=g.play,bot=window.__towerBot;
          for(let tick=0;tick<10000&&!s.won&&s.lives>0;tick++,bot.ticks++){
            if(tick%60===0){
              const upgrade=s.towers.collection.find(t=>t.lvl<2 && t.upgradable);
              if(upgrade){
                s.lastClickedTowerId=upgrade.guid;
                s.onTowerButtonClick({target:document.querySelector('[data-action="upgrade"]')});
              }else{
                const candidate=bot.ranked.find(({tile})=>!s.towers.collection.some(t=>t.col===tile.col&&t.row===tile.row));
                const type=['f','f','w','f','a','f','w','e'][s.towers.length%8];
                if(candidate&&s.fragments>=g.data.towers[type].stats[0].cst){
                  s.lastClickedTile=candidate.tile;s.showBuildMenu(candidate.tile);
                  s.onBuildButtonClick({target:document.querySelector('[data-type="'+type+'"]')});
                }
              }
            }
            if(s.fragments<0)throw Error('Bot exceeded the normal budget');
            s.step();
          }
          return {won:s.won,lives:s.lives,wave:s.wave,fragments:s.fragments,towers:s.towers.length,ticks:bot.ticks};
        }''')
        if result['won'] or result['lives'] <= 0:
            break
    assert result['won'] and result['wave'] == 40 and result['lives'] > 0, result
    tower.locator('body').evaluate('()=>g.play.draw()')
    expect(tower.locator('#result')).to_be_visible()
    page.screenshot(path=str(OUT / 'elematter-victory.png'))
    print(f'Elematter: 40 waves won with normal funds and {result["lives"]} lives remaining.', flush=True)

    # Check new content in English on a narrow light page without recreating the game.
    page.goto(BASE + '/games/cube-composer')
    select = page.locator('#cube-level')
    select.select_option('5.9')
    page.get_by_role('button', name='每列平方', exact=True).click()
    program_count = page.locator('.cube-program li').count()
    page.locator('.language-toggle').click()
    page.get_by_role('button', name='English', exact=True).click()
    expect(page.locator('html')).to_have_attribute('lang', 'en')
    expect(select).to_have_value('5.9')
    assert page.locator('.cube-program li').count() == program_count
    expect(page.locator('.game-guide-tips')).to_contain_text('55 levels')
    page.set_viewport_size({'width': 320, 'height': 740})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.screenshot(path=str(OUT / 'cube-english-320.png'))
    assert not errors, errors
    browser.close()
print('Expanded game levels passed. Screenshots: artifacts/game-levels/')
