import { expect, test } from './fixtures';

const milkyWay = '/ko/galaxies/milky-way';

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

test('주변 항성계 묶음을 확대하고 거리 기준과 비교 대상을 바꾼다', async ({ page }, testInfo) => {
  await page.goto(milkyWay);
  const cluster = page.getByRole('button', { name: /주변 항성계 \d+개/ });
  await expect(cluster).toBeVisible();
  await cluster.click();
  await expect(cluster).toBeHidden();
  await expect(page).toHaveURL(milkyWay);

  const tools = page.getByRole('region', { name: '항성계 탐색' });
  const grouped = tools.getByRole('list', { name: '묶인 항성계' });
  await expect(grouped.getByRole('button', { name: /바너드별/ })).toBeVisible();
  await expect(grouped.getByRole('button', { name: /TRAPPIST/ })).toHaveCount(0);
  await grouped.getByRole('button', { name: /바너드별/ }).click();
  await expect(grouped.getByRole('button', { name: /바너드별/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(milkyWay);
  await tools.getByRole('button', { name: '전체 항성계 보기' }).click();
  const nearby = tools.getByRole('list', { name: '가까운 항성계' });
  const reference = tools.getByLabel('거리 기준 항성계');
  await expect(nearby.getByRole('button').first()).toContainText('알파 센타우리');
  await reference.selectOption('barnard-star');
  await expect(nearby.getByRole('button', { name: /바너드별/ })).toHaveCount(0);
  await expect(nearby.getByRole('button', { name: /태양계/ })).toContainText('5.96광년');
  await tools.getByLabel('태양계와 비교할 항성계').selectOption('sirius');
  await expect(tools.getByRole('columnheader', { name: /시리우스/ })).toBeVisible();
  await expect(tools.getByRole('row', { name: /등록 항성 수/ })).toContainText('2');
  await expect(tools.getByRole('group', { name: /공통 AU 축/ })).toBeVisible();
  await tools.getByRole('combobox', { name: '축척', exact: true }).selectOption('linear');
  await tools.getByText('행성별 반장축 값', { exact: true }).click();
  await expect(tools.getByRole('listitem').filter({ hasText: /해왕성 · / })).toBeVisible();
  await nearby.getByRole('button', { name: /태양계/ }).click();
  await expect(page).toHaveURL(milkyWay);
  await page.getByRole('button', { name: '항성계 탐색', exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('distance-line.png') });
  await page.getByRole('button', { name: '항성계 탐색', exact: true }).click();
  await tools.getByRole('button', { name: '태양계 상세 열기' }).click();
  await expect(page).toHaveURL(/system=solar&target=sun/);
});

test('거리 위치 출처를 확인하고 비교 차트에서 행성 상세로 이동한다', async ({ page }) => {
  await page.goto(milkyWay);
  await page.getByRole('button', { name: /주변 항성계 \d+개/ }).click();
  const tools = page.getByRole('region', { name: '항성계 탐색' });
  await tools
    .getByRole('list', { name: '묶인 항성계' })
    .getByRole('button', { name: /바너드별/ })
    .click();
  await tools.getByText('거리 계산에 사용한 위치 출처').click();
  await expect(tools.getByText('카탈로그 거리 좌표계의 원점')).toBeVisible();
  await expect(tools.getByRole('link', { name: /Exoplanet Archive/ })).toBeVisible();

  await tools.getByLabel('태양계와 비교할 항성계').selectOption('trappist-1');
  const chart = tools.getByRole('group', { name: /공통 AU 축/ });
  await chart.getByRole('button', { name: /TRAPPIST-1 e 궤도 선택/ }).press('Enter');
  const open = tools.getByRole('button', { name: 'TRAPPIST-1 e 상세 열기' });
  await expect(open).toBeVisible();
  await expect(tools.getByText(/TRAPPIST-1 e · 0\.02925 AU/).filter({ visible: true })).toBeVisible();
  await open.click();
  await expect(page).toHaveURL(/system=trappist-1&target=trappist-1-e/);
});

test('모바일 화면에서 은하 확대 프레임 시간을 기록한다', async ({ page }, testInfo) => {
  test.skip(process.env.MEASURE_GALAXY !== '1', 'Run with MEASURE_GALAXY=1 to collect frame timings.');
  const measurements = [];
  for (const showLabels of [true, false, true, false, true, false]) {
    await page.goto(`${milkyWay}?profileGalaxy=1`);
    const cluster = page.getByRole('button', { name: /주변 항성계 \d+개/ });
    await expect(cluster).toBeVisible();
    await page.waitForTimeout(750);
    if (!showLabels) await page.getByRole('button', { name: '천체 라벨', exact: true }).click();
    const samples = page.evaluate(() => {
      performance.clearMeasures('galaxy-label-layout');
      const frames: number[] = [];
      const begin = performance.now();
      return new Promise<number[]>((resolve) => {
        const next = (timestamp: number) => {
          frames.push(timestamp);
          if (timestamp - begin < 1600) requestAnimationFrame(next);
          else resolve(frames.slice(1).map((time, index) => time - frames[index]));
        };
        requestAnimationFrame(next);
      });
    });
    await page.mouse.move(190, 360);
    for (let i = 0; i < 5; i++) {
      await page.mouse.wheel(0, -100);
      await page.waitForTimeout(110);
    }
    // Keep the same camera transition for the labels-off measurements.
    await page
      .locator('button')
      .filter({ hasText: /주변 항성계 \d+개/ })
      .evaluate((button: HTMLButtonElement) => button.click());
    await expect(page).toHaveURL(`${milkyWay}?profileGalaxy=1`);
    const ordered = (await samples).sort((a, b) => a - b);
    const percentile = (p: number) => ordered[Math.min(ordered.length - 1, Math.floor(ordered.length * p))];
    const layout = await page.evaluate(() =>
      performance
        .getEntriesByName('galaxy-label-layout')
        .map(({ duration }) => duration)
        .sort((a, b) => a - b),
    );
    expect(layout.length).toBeGreaterThan(0);
    measurements.push({
      layoutP95Ms: layout[Math.floor(layout.length * 0.95)],
      showLabels,
      frames: ordered.length,
      p50Ms: percentile(0.5),
      p95Ms: percentile(0.95),
      over33Ms: ordered.filter((value) => value > 33.4).length,
    });
  }
  await testInfo.attach('mobile-galaxy-frame-times.json', { body: JSON.stringify(measurements, null, 2), contentType: 'application/json' });
  console.log(JSON.stringify(measurements));
});
