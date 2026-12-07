import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { launchBrowser, openEngine, checkScene, ROOT } from '../scripts/lib/scene.mjs';

const OVERLAY_NAMES = [
  'hud_panel',
  'radar_map',
  'choice_ab',
  'inventory_popup',
  'callout',
  'sfx_text',
  'cinema_bars',
  'captions_short',
  'subtitle_cinema',
  'day_card',
];

async function captureDrawnTexts(page, t) {
  return page.evaluate(async time => {
    const cv = document.getElementById('c');
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const origFillText = ctx.fillText.bind(ctx);
    const drawn = [];
    ctx.fillText = function spyFillText(text, x, y, maxWidth) {
      const str = String(text ?? '').trim();
      if (str && ctx.globalAlpha >= 0.15) {
        const mt = ctx.measureText(str);
        const w = maxWidth != null ? Math.min(mt.width, maxWidth) : mt.width;
        const sizeMatch = /(\d+(?:\.\d+)?)px/.exec(ctx.font || '');
        const fontSize = sizeMatch ? parseFloat(sizeMatch[1]) : 24;
        let lx0, lx1, ly0, ly1;
        if (mt.actualBoundingBoxLeft != null && mt.actualBoundingBoxRight != null && (mt.actualBoundingBoxLeft + mt.actualBoundingBoxRight) > 0) {
          const sx = mt.width > 0 ? w / mt.width : 1;
          lx0 = x - mt.actualBoundingBoxLeft * sx;
          lx1 = x + mt.actualBoundingBoxRight * sx;
        } else {
          const al = ctx.textAlign || 'left';
          lx0 = al === 'center' ? x - w / 2 : (al === 'right' || al === 'end') ? x - w : x;
          lx1 = lx0 + w;
        }
        if (mt.actualBoundingBoxAscent != null && mt.actualBoundingBoxDescent != null && (mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent) > 0) {
          ly0 = y - mt.actualBoundingBoxAscent;
          ly1 = y + mt.actualBoundingBoxDescent;
        } else {
          const bl = ctx.textBaseline || 'alphabetic';
          ly0 = bl === 'top' ? y : bl === 'middle' ? y - fontSize * 0.5 : bl === 'bottom' ? y - fontSize : y - fontSize * 0.8;
          ly1 = ly0 + fontSize;
        }
        const m = ctx.getTransform();
        const pts = [[lx0, ly0], [lx1, ly0], [lx1, ly1], [lx0, ly1]].map(([px, py]) => [
          m.a * px + m.c * py + m.e,
          m.b * px + m.d * py + m.f,
        ]);
        drawn.push({
          text: str,
          x0: Math.min(...pts.map(p => p[0])),
          y0: Math.min(...pts.map(p => p[1])),
          x1: Math.max(...pts.map(p => p[0])),
          y1: Math.max(...pts.map(p => p[1])),
          fillStyle: String(ctx.fillStyle),
        });
      }
      return origFillText(text, x, y, maxWidth);
    };
    try {
      await window.render(time);
    } finally {
      ctx.fillText = origFillText;
    }
    return drawn;
  }, t);
}

async function runTests() {
  // 0. Static file existence, checkScene recognition, determinism & hygiene
  {
    const overlayFiles = [
      'engine/overlays/survival_hud.js',
      'engine/overlays/text.js',
    ];
    for (const rel of overlayFiles) {
      const full = path.join(ROOT, rel);
      assert.ok(fs.existsSync(full), `Missing expected overlay module: ${rel}`);
      const content = fs.readFileSync(full, 'utf8');
      assert.ok(!/\bMath\.random\s*\(/.test(content), `${rel} must not use Math.random()`);
      assert.ok(!/gocnhinkhac|Sổ Tay Kẻ Khờ|Thanh Bình|\bNoir\b/i.test(content), `${rel} contains forbidden reference`);
    }

    const staticScene = {
      width: 1920,
      height: 1080,
      fps: 30,
      theme: 'night',
      shots: [
        {
          start: 0,
          end: 2.0,
          trans: 'cut',
          bg: { set: 'corridor_blackout', time: 'night' },
          els: [
            { type: 'hud_panel', day: 3, time: '22:15', location: 'CHUNG CƯ TẦNG 14', stats: [{ label: 'NƯỚC', val: [34, 20], color: '#38BDF8' }] },
            { type: 'radar_map', title: 'RADAR · TẦNG 14', player: [0.42, 0.5], coneAngle: 0, threats: [{ x: 0.82, y: 0.5 }] },
            { type: 'choice_ab', a: { title: 'Lên sân thượng' }, b: { title: 'Xuống hầm xe' } },
            { type: 'inventory_popup', items: [{ name: 'Nước suối', delta: '+1L', tone: 'green' }] },
            { type: 'callout', ax: 1200, ay: 680, bx: 860, by: 520, title: 'MỰC NƯỚC', text: 'Ngập 1.8m' },
            { type: 'sfx_text', x: 1260, y: 420, text: 'CỘP... CỘP...', tone: 'red' },
            { type: 'cinema_bars', h: 42 },
            { type: 'captions_short', words: [[0, 0.5, 'Ngày'], [0.5, 1.0, 'thứ'], [1.0, 1.5, 'ba']] },
            { type: 'subtitle_cinema', text: 'Hứng được 12 lít nước mưa.' },
            { type: 'day_card', day: 'NGÀY 03', time: '22:15', title: 'MẤT ĐIỆN TOÀN KHU' },
          ],
        },
      ],
    };
    const report = checkScene(staticScene, path.join(ROOT, 'tests/dummy-hud-scene.json'));
    assert.deepStrictEqual(
      report.errors,
      [],
      `checkScene must accept all 10 overlay types with 0 errors, got: ${JSON.stringify(report.errors)}`
    );
    console.log('PASS 1/5: static overlay files, checkScene registration, determinism & hygiene');
  }

  const browser = await launchBrowser();
  try {
    // 1. 16:9 Night scene: hud_panel (clamping [34,-10], [22,18], [80,140], missing val), radar_map, choice_ab, sfx_text, cinema_bars
    {
      const scene16x9 = {
        width: 1920,
        height: 1080,
        fps: 30,
        theme: 'night',
        shots: [
          {
            start: 0,
            end: 3.0,
            bg: { set: 'corridor_blackout', time: 'night', rain: true },
            cam: 'still',
            els: [
              {
                type: 'hero_aovang',
                x: 610,
                y: 860,
                s: 1.0,
                facing: 1,
                pose: 'stand_alert',
                expr: 'sweat',
                hold: 'flashlight',
                beam: true,
              },
              {
                type: 'hud_panel',
                day: 3,
                time: '22:15',
                location: 'CHUNG CƯ TẦNG 14 · MẤT ĐIỆN',
                stats: [
                  { label: 'NƯỚC', val: [34, -10], color: '#38BDF8' },
                  { label: 'PIN ĐÈN', val: [22, 18], color: '#F4B41A' },
                  { label: 'THỂ LỰC', val: [80, 140], color: '#22C55E' },
                  { label: 'NHIỆT', color: '#7DD3FC' }, // missing val -> safely clamped to 0, no NaN
                ],
              },
              {
                type: 'radar_map',
                title: 'RADAR · TẦNG 14',
                player: [0.42, 0.5],
                coneAngle: 0,
                threats: [{ x: 0.83, y: 0.5, label: 'TIẾNG ĐỘNG' }],
              },
              {
                type: 'sfx_text',
                x: 1320,
                y: 420,
                text: 'CỘP... CỘP...',
                rot: -0.07,
                tone: 'red',
                popAt: 0.15,
              },
              {
                type: 'choice_ab',
                a: { title: 'Lên sân thượng hứng nước mưa', sub: 'An toàn hơn · Mất 30% thể lực leo 6 tầng' },
                b: { title: 'Xuống hầm xe tìm thùng nước', sub: 'Đủ nước 5 ngày · Phải đi qua cầu thang có tiếng động' },
                countdown: 5,
                pick: 'a',
                pickAt: 1.6,
              },
              { type: 'cinema_bars', h: 42 },
            ],
          },
        ],
      };

      const page = await openEngine(browser, scene16x9);
      const consoleErrors = [];
      page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

      // Confirm all 10 overlay functions registered in window.ENGINE.O
      const registered = await page.evaluate(names => {
        const O = window.ENGINE && window.ENGINE.O ? window.ENGINE.O : {};
        return names.filter(n => typeof O[n] === 'function');
      }, OVERLAY_NAMES);
      assert.deepStrictEqual(
        registered,
        OVERLAY_NAMES,
        `Missing O.* overlay registrations: ${JSON.stringify(OVERLAY_NAMES.filter(n => !registered.includes(n)))}`
      );

      // Lint at t = 0.05 (choice_ab entrance slideY active), t = 0.5, and t = 2.9 (clamping bounds)
      const lintEnter16 = await page.evaluate(() => window.lint(0.05));
      assert.deepStrictEqual(lintEnter16, [], `16:9 Night scene lint(0.05) during choice_ab entrance must have 0 issues, got: ${JSON.stringify(lintEnter16)}`);
      const drawnEnter16 = await captureDrawnTexts(page, 0.05);
      const enterChoice16 = drawnEnter16.filter(d => d.text.includes('Lên sân thượng') || d.text.includes('Xuống hầm xe') || d.text.includes('An toàn hơn'));
      assert.ok(enterChoice16.length >= 2, '16:9 choice_ab should render during entrance at tl=0.05');
      for (const box of enterChoice16) {
        assert.ok(box.y1 <= 1080 - 42, `16:9 choice_ab during entrance (tl=0.05) must stay above 42px bottom cinema bar, got y1=${box.y1.toFixed(1)}`);
      }

      const lintMid = await page.evaluate(() => window.lint(0.5));
      assert.deepStrictEqual(lintMid, [], `16:9 Night scene lint(0.5) must have 0 issues, got: ${JSON.stringify(lintMid)}`);

      const lintEnd = await page.evaluate(() => window.lint(2.9));
      assert.deepStrictEqual(lintEnd, [], `16:9 Night scene lint(2.9) must have 0 issues, got: ${JSON.stringify(lintEnd)}`);

      // Inspect drawn HUD stat labels at t = 2.95 to verify strict [0, 100] clamping, arrows & <25% alert
      const drawnEnd = await captureDrawnTexts(page, 2.95);
      const textsEnd = drawnEnd.map(d => d.text);
      assert.ok(!textsEnd.some(s => /NaN|-\d+%/.test(s)), `HUD must never render NaN or negative %, got: ${JSON.stringify(textsEnd)}`);
      assert.ok(!textsEnd.some(s => /\b1[0-9]{2}%/.test(s) && !s.startsWith('100%')), `HUD must clamp above 100%, got: ${JSON.stringify(textsEnd)}`);
      assert.ok(textsEnd.some(s => s.includes('0%') && s.includes('▼') && s.includes('!')), `Expected water [34,-10] clamped to "0% ▼ !", got: ${JSON.stringify(textsEnd)}`);
      assert.ok(textsEnd.some(s => s.includes('18%') && s.includes('▼') && s.includes('!')), `Expected battery [22,18] alert "18% ▼ !", got: ${JSON.stringify(textsEnd)}`);
      assert.ok(textsEnd.some(s => s.includes('100%') && s.includes('▲')), `Expected stamina [80,140] clamped to "100% ▲", got: ${JSON.stringify(textsEnd)}`);

      // Byte-identical determinism check
      const det = await page.evaluate(async () => {
        await window.render(0.5);
        const a = document.getElementById('c').toDataURL('image/png');
        await window.render(0.5);
        const b = document.getElementById('c').toDataURL('image/png');
        return a === b;
      });
      assert.strictEqual(det, true, '16:9 HUD scene must be 100% deterministic');
      assert.strictEqual(consoleErrors.length, 0, `16:9 Night console errors: ${consoleErrors.join('; ')}`);

      page.checkError();
      await page.close();
      console.log('PASS 2/5: 16:9 Night HUD clamping [0,100], <25% alert, radar, choice_ab entrance/pick, sfx_text, cinema_bars (0 lint issues)');
    }

    // 2. 16:9 Day scene: callout, subtitle_cinema, inventory_popup, and day_card shot (0 lint issues)
    {
      const sceneDay = {
        width: 1920,
        height: 1080,
        fps: 30,
        theme: 'day',
        shots: [
          {
            start: 0,
            end: 2.0,
            bg: { set: 'rooftop_storm', time: 'day' },
            cam: 'still',
            els: [
              { type: 'hero_aovang', x: 640, y: 840, s: 1.0, facing: 1, pose: 'act_use', expr: 'focused', hold: 'radio' },
              {
                type: 'hud_panel',
                day: 'NGÀY 05',
                time: '11:30',
                location: 'SÂN THƯỢNG TẦNG 20 · SAU BÃO',
                stats: [
                  { label: 'NƯỚC', val: [70, 82], color: '#38BDF8' },
                  { label: 'PIN ĐÈN', val: 65, color: '#F4B41A' },
                  { label: 'THỂ LỰC', val: 58, color: '#22C55E' },
                ],
              },
              {
                type: 'inventory_popup',
                items: [
                  { name: 'Nước mưa lọc', delta: '+12L', tone: 'green' },
                  { name: 'Pin bộ đàm', delta: '-5%', tone: 'red' },
                ],
              },
              {
                type: 'callout',
                ax: 1480,
                ay: 720,
                bx: 1040,
                by: 590,
                title: 'MỰC NƯỚC NGẬP: 1.8M',
                text: 'Không thể đi bộ ra đường',
                tone: 'amber',
              },
              {
                type: 'subtitle_cinema',
                text: '“Hứng được 12 lít nước mưa. Nhưng bộ đàm vừa bắt được tín hiệu từ tòa bên cạnh...”',
              },
              { type: 'cinema_bars', h: 42 },
            ],
          },
          {
            start: 2.0,
            end: 3.5,
            bg: { time: 'night' },
            cam: 'still',
            els: [
              { type: 'day_card', day: 'NGÀY 06', time: '06:00', title: 'TÍN HIỆU TỪ TÒA B', location: 'KHU CHUNG CƯ CÔ LẬP' },
            ],
          },
        ],
      };

      const page = await openEngine(browser, sceneDay);
      const lintDay = await page.evaluate(() => window.lint(0.8));
      assert.deepStrictEqual(lintDay, [], `16:9 Day scene lint(0.8) must have 0 issues, got: ${JSON.stringify(lintDay)}`);

      const lintCard = await page.evaluate(() => window.lint(2.6));
      assert.deepStrictEqual(lintCard, [], `16:9 day_card lint(2.6) must have 0 issues, got: ${JSON.stringify(lintCard)}`);

      page.checkError();
      await page.close();
      console.log('PASS 3/5: 16:9 Day scene (callout, subtitle_cinema, inventory_popup) & day_card (0 lint issues)');
    }

    // 3. 9:16 Shorts scene: hud_panel top safe-zone, inventory_popup, captions_short in y=1260..1440,
    //    auto-yield when choice_ab active at t=2.0..2.6, and resume at t=2.8
    {
      const sampleWords = [
        [0.10, 0.35, 'Ngày'],
        [0.35, 0.60, 'thứ'],
        [0.60, 0.85, 'ba'],
        [0.85, 1.15, 'mất'],
        [1.15, 1.45, 'điện.'],
        [1.50, 1.85, 'Bạn'],
        [1.85, 2.15, 'chọn'],
        [2.15, 2.45, 'lối'],
        [2.45, 2.75, 'nào'],
        [2.75, 3.05, 'bây'],
        [3.05, 3.35, 'giờ?'],
      ];

      const scene9x16 = {
        width: 1080,
        height: 1920,
        fps: 30,
        theme: 'night',
        shots: [
          {
            start: 0,
            end: 3.5,
            bg: { set: 'corridor_blackout', time: 'night', rain: true },
            cam: 'still',
            els: [
              { type: 'hero_aovang', x: 460, y: 1120, s: 1.0, facing: 1, pose: 'stand_alert', expr: 'tense', hold: 'flashlight', beam: true },
              {
                type: 'hud_panel',
                day: 3,
                time: '22:15',
                location: 'TẦNG 14 · MẤT ĐIỆN',
                stats: [
                  { label: 'NƯỚC', val: [34, 24], color: '#38BDF8' },
                  { label: 'PIN ĐÈN', val: [22, 18], color: '#F4B41A' },
                  { label: 'THỂ LỰC', val: [72, 68], color: '#22C55E' },
                ],
              },
              {
                type: 'inventory_popup',
                t0: 0.2,
                dur: 1.4,
                items: [
                  { name: 'Pin dự phòng', delta: '+1', tone: 'green' },
                  { name: 'Nước uống', delta: '-10%', tone: 'red' },
                ],
              },
              {
                type: 'captions_short',
                words: sampleWords,
                maxWords: 5,
                bandY: [1260, 1440],
              },
              {
                type: 'choice_ab',
                t0: 2.0,
                dur: 0.65,
                a: { title: 'Lên sân thượng hứng nước', sub: 'An toàn · Tốn 30% thể lực' },
                b: { title: 'Xuống hầm xe tìm nước', sub: 'Đủ 5 ngày · Có tiếng động lạ' },
                countdown: 4,
              },
              { type: 'cinema_bars', h: 42 }, // auto-disabled on 9:16 unless force: true
            ],
          },
        ],
      };

      const page = await openEngine(browser, scene9x16);
      const consoleErrors = [];
      page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

      // At t = 0.8 (choice_ab NOT active): captions_short renders inside y = 1260..1440, x <= 0.84*W, 0 lint issues
      const lint08 = await page.evaluate(() => window.lint(0.8));
      assert.deepStrictEqual(lint08, [], `9:16 Shorts lint(0.8) must have 0 issues, got: ${JSON.stringify(lint08)}`);

      const drawn08 = await captureDrawnTexts(page, 0.8);
      const captionHits08 = drawn08.filter(d => ['Ngày', 'thứ', 'ba', 'mất', 'điện.'].some(w => d.text.includes(w)));
      assert.ok(captionHits08.length > 0, `Expected captions_short phrase to render at t=0.8, drawn: ${JSON.stringify(drawn08.map(d => d.text))}`);
      for (const box of captionHits08) {
        assert.ok(
          box.y0 >= 1250 && box.y1 <= 1450,
          `captions_short box "${box.text}" must sit inside y=1260..1440, got y=${box.y0.toFixed(1)}..${box.y1.toFixed(1)}`
        );
        assert.ok(
          box.x1 <= 1080 * 0.845,
          `captions_short box "${box.text}" must respect right safe margin (x1 <= 0.84*W), got x1=${box.x1.toFixed(1)}`
        );
      }

      // Verify hud_panel stays inside top safe zone (y0 >= 0.10*1920 = 192)
      const hudBox = drawn08.find(d => d.text.includes('NGÀY 03'));
      assert.ok(hudBox, 'HUD day title should render on 9:16');
      assert.ok(hudBox.y0 >= 1920 * 0.098, `9:16 HUD must sit inside top safe zone (>= 188px), got y0=${hudBox.y0.toFixed(1)}`);

      // At t = 2.2 (choice_ab IS active): captions_short MUST auto-yield, choice_ab inside safe zone, 0 lint issues
      const lint22 = await page.evaluate(() => window.lint(2.2));
      assert.deepStrictEqual(lint22, [], `9:16 Shorts lint(2.2) with choice_ab must have 0 issues, got: ${JSON.stringify(lint22)}`);

      const drawn22 = await captureDrawnTexts(page, 2.2);
      const captionLeak22 = drawn22.filter(d => ['Bạn', 'chọn', 'lối', 'nào'].some(w => d.text === w || d.text.includes('chọn lối')));
      assert.deepStrictEqual(
        captionLeak22,
        [],
        `captions_short MUST auto-yield while choice_ab is active at t=2.2, but drew: ${JSON.stringify(captionLeak22)}`
      );

      const choiceBoxes22 = drawn22.filter(d => d.text.includes('Lên sân thượng') || d.text.includes('Xuống hầm xe'));
      assert.ok(choiceBoxes22.length >= 2, `Expected choice_ab A & B cards to render at t=2.2, got: ${JSON.stringify(drawn22.map(d => d.text))}`);
      for (const box of choiceBoxes22) {
        assert.ok(box.y1 <= 1920 * 0.805, `9:16 choice_ab "${box.text}" must stay <= 0.80*H, got y1=${box.y1.toFixed(1)}`);
        assert.ok(box.x1 <= 1080 * 0.845, `9:16 choice_ab "${box.text}" must stay <= 0.84*W, got x1=${box.x1.toFixed(1)}`);
      }

      // At t = 2.85 (choice_ab ended at 2.65): captions_short resumes cleanly with 0 lint issues
      const lint285 = await page.evaluate(() => window.lint(2.85));
      assert.deepStrictEqual(lint285, [], `9:16 Shorts lint(2.85) after choice_ab ends must have 0 issues, got: ${JSON.stringify(lint285)}`);
      const drawn285 = await captureDrawnTexts(page, 2.85);
      const captionResumed = drawn285.filter(d => ['bây', 'giờ?', 'Bạn', 'chọn', 'lối', 'nào'].some(w => d.text.includes(w)));
      assert.ok(captionResumed.length > 0, `Expected captions_short to resume at t=2.85 after choice_ab ends, drawn: ${JSON.stringify(drawn285.map(d => d.text))}`);

      assert.strictEqual(consoleErrors.length, 0, `9:16 Shorts console errors: ${consoleErrors.join('; ')}`);
      page.checkError();
      await page.close();
      console.log('PASS 4/5: 9:16 Shorts safe-zone HUD, inventory_popup, captions_short (y=1260..1440) & choice_ab auto-yield (0 lint issues)');
    }

    // 4. Regression guards: 9:16 long HUD location (no overlap), choice_ab entrance at tl=0.05, lower-right radar_map clamping
    {
      const sceneEdge9x16 = {
        width: 1080,
        height: 1920,
        fps: 30,
        theme: 'night',
        shots: [
          {
            start: 0,
            end: 2.0,
            bg: { set: 'corridor_blackout', time: 'night' },
            cam: 'still',
            els: [
              {
                type: 'hud_panel',
                day: 'NGÀY 12 · 23:45',
                location: 'CHUNG CƯ CŨ TẦNG 14 · KHU B · MẤT ĐIỆN TOÀN THÀNH PHỐ ĐÊM BÃO SỐ 9 RẤT DÀI',
                stats: [
                  { label: 'NƯỚC', val: 48, color: '#38BDF8' },
                  { label: 'PIN ĐÈN', val: 20, color: '#F4B41A' },
                ],
              },
              {
                type: 'radar_map',
                x: 900,
                y: 1500,
                title: 'RADAR · HẦM B2',
                player: [0.35, 0.5],
                coneAngle: 0,
                threats: [{ x: 0.82, y: 0.5, label: 'NGUY HIỂM' }],
              },
              {
                type: 'choice_ab',
                t0: 1.0,
                y: 1380,
                a: { title: 'Chạy lên cầu thang thoát hiểm', sub: 'An toàn hơn · Mất sức' },
                b: { title: 'Ẩn sau xe tải gần lối ra', sub: 'Nguy hiểm · Tiết kiệm pin' },
                countdown: 5,
              },
            ],
          },
        ],
      };

      const page = await openEngine(browser, sceneEdge9x16);

      // (a) 9:16 hud_panel with very long location + (c) lower-right radar_map (x:900, y:1500) at t=0.5
      const lintRadarHud = await page.evaluate(() => window.lint(0.5));
      assert.deepStrictEqual(
        lintRadarHud,
        [],
        `9:16 long HUD location + lower-right radar_map must have 0 lint issues, got: ${JSON.stringify(lintRadarHud)}`
      );

      const drawn05 = await captureDrawnTexts(page, 0.5);
      const headBox = drawn05.find(d => d.text.includes('NGÀY 12'));
      const locBox = drawn05.find(d => d.text.includes('CHUNG CƯ'));
      assert.ok(headBox && locBox, `Expected both HUD head and truncated location to render, got: ${JSON.stringify(drawn05.map(d => d.text))}`);
      assert.ok(
        headBox.x1 + 8 < locBox.x0,
        `9:16 HUD head (x1=${headBox.x1.toFixed(1)}) must not overlap long location (x0=${locBox.x0.toFixed(1)})`
      );

      const radarBoxes = drawn05.filter(d => d.text.includes('RADAR') || d.text.includes('NGUY HIỂM'));
      assert.ok(radarBoxes.length >= 1, 'Lower-right radar_map should render clamped inside 9:16 safe zone');
      for (const box of radarBoxes) {
        assert.ok(box.x1 <= 1080 * 0.845, `Clamped 9:16 radar_map "${box.text}" must stay <= 0.84*W, got x1=${box.x1.toFixed(1)}`);
        assert.ok(box.y1 <= 1920 * 0.805, `Clamped 9:16 radar_map "${box.text}" must stay <= 0.80*H, got y1=${box.y1.toFixed(1)}`);
      }

      // (b) 9:16 choice_ab during entrance at tl = 0.05 (t = 1.05, t0 = 1.0)
      // Remove radar_map before checking choice_ab alone so they don't intentionally sit at same y
      await page.evaluate(() => {
        window.SCENE.shots[0].els = window.SCENE.shots[0].els.filter(el => el.type !== 'radar_map');
      });
      const lintChoiceEnter = await page.evaluate(() => window.lint(1.05));
      assert.deepStrictEqual(
        lintChoiceEnter,
        [],
        `9:16 choice_ab during entrance (tl=0.05) must have 0 lint issues, got: ${JSON.stringify(lintChoiceEnter)}`
      );

      const drawnEnter9 = await captureDrawnTexts(page, 1.05);
      const choiceEnterBoxes = drawnEnter9.filter(d => d.text.includes('Chạy lên') || d.text.includes('Ẩn sau xe') || d.text.includes('Nguy hiểm'));
      assert.ok(choiceEnterBoxes.length >= 2, '9:16 choice_ab should render during entrance at tl=0.05');
      for (const box of choiceEnterBoxes) {
        assert.ok(box.y1 <= 1920 * 0.805, `9:16 choice_ab during entrance (tl=0.05) must stay <= 0.80*H, got y1=${box.y1.toFixed(1)}`);
        assert.ok(box.x1 <= 1080 * 0.845, `9:16 choice_ab during entrance (tl=0.05) must stay <= 0.84*W, got x1=${box.x1.toFixed(1)}`);
      }

      page.checkError();
      await page.close();
      console.log('PASS 5/5: 9:16 long HUD location spacing, lower-right radar_map clamp & choice_ab tl=0.05 entrance safe-zone (0 lint issues)');
    }

    console.log('ALL HUD & CAPTIONS TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
