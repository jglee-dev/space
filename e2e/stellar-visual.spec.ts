import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const milkyWay = '/ko/galaxies/milky-way';

async function countWindPixels(page: Page, screenshot: Buffer, warm: boolean, inner: number, outer: number) {
  return page.evaluate(
    async ({ png, warm, inner, outer }) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const { width, height, data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let pixels = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const radiusSquared = (x - width / 2) ** 2 + (y - height / 2) ** 2;
          if (radiusSquared < inner ** 2 || radiusSquared > outer ** 2) continue;
          const index = (y * width + x) * 4;
          const [red, green, blue] = data.subarray(index, index + 3);
          if (warm ? red > 47 && red - blue > 18 && red - green > 8 : blue > 51 && blue - red > 18 && green > 36) pixels++;
        }
      }
      return pixels;
    },
    { png: screenshot.toString('base64'), warm, inner, outer },
  );
}

for (const [id, warm, surfaceEdge] of [
  ['betelgeuse', true, 151],
  ['rigel-a', false, 192],
] as const) {
  test(`${id}의 항성풍은 회전 후에도 보이고 지도에서 서서히 작아진다`, async ({ page }, testInfo) => {
    await page.goto(`${milkyWay}?view=object&target=${id}`);
    await expect(page.locator('main canvas')).toBeVisible();
    await page.getByRole('button', { name: '시뮬레이션 일시정지' }).click();

    const capture = async (name: string) => {
      const png = await page.screenshot({ clip: { x: 480, y: 210, width: 480, height: 480 } });
      await testInfo.attach(name, { body: png, contentType: 'image/png' });
      return png;
    };

    const front = await capture('detail-front');
    expect(await countWindPixels(page, front, warm, surfaceEdge, 224)).toBeGreaterThan(100);
    await page.mouse.move(660, 430);
    await page.mouse.down();
    await page.mouse.move(770, 466, { steps: 8 });
    await page.mouse.up();
    const side = await capture('detail-turned');
    expect(await countWindPixels(page, side, warm, surfaceEdge, 224)).toBeGreaterThan(100);

    await page.mouse.move(720, 450);
    await expect
      .poll(
        async () => {
          await page.mouse.wheel(0, 530);
          return new URL(page.url()).search;
        },
        { intervals: [135], timeout: 12_000 },
      )
      .toBe(`?focus=${id}`);
    await expect(page.getByRole('group', { name: '화면 거리 축척' })).toContainText('화면 축척');
    const overview = await capture('map-handoff');
    const overviewWind = await countWindPixels(page, overview, warm, 96, 217);
    expect(overviewWind).toBeGreaterThan(100);

    for (let step = 0; step < 5; step++) {
      await page.mouse.wheel(0, 430);
      await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    }
    const far = await capture('map-zoomed-out');
    expect(await countWindPixels(page, far, warm, 96, 217)).toBeLessThan(overviewWind * 0.4);
  });
}

test('백조자리 X-1을 축소해도 화면 바깥에 푸른 고리가 생기지 않는다', async ({ page }) => {
  await page.goto(`${milkyWay}?focus=cygnus-x-1`);
  await expect(page.getByRole('group', { name: '화면 거리 축척' })).toContainText('화면 축척');
  await page.mouse.move(720, 450);
  for (let group = 0; group < 4; group++) {
    for (let step = 0; step < 3; step++) {
      await page.mouse.wheel(0, 140);
      await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    }
    const png = await page.screenshot({ clip: { x: 345, y: 75, width: 750, height: 750 } });
    expect(await countWindPixels(page, png, false, 200, 360)).toBeLessThan(700);
  }
});

async function sceneMetrics(page: Page, png: Buffer) {
  return page.evaluate(async (source) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    image.close();
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    const metrics = { white: 0, warm: 0, blue: 0, violet: 0, edgeBlue: 0, lit: 0, center: 0 };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const offset = (y * width + x) * 4;
        const red = data[offset],
          green = data[offset + 1],
          blue = data[offset + 2];
        if (red > 147 && green > 172 && blue > 183) metrics.white++;
        if (red > 86 && red - blue > 30 && green - blue > 13) metrics.warm++;
        if (blue > 75 && blue - red > 24 && green > 36) {
          metrics.blue++;
          if (blue > 150 && green > 90 && (x < width * 0.055 || x > width * 0.945)) metrics.edgeBlue++;
        }
        if (red > 43 && blue - green > 26 && red - green > 13) metrics.violet++;
        if (Math.max(red, green, blue) > 54) metrics.lit++;
        if (Math.abs(x - width / 2) < 42 && Math.abs(y - height / 2) < 42) metrics.center += (red + green + blue) / (3 * 84 * 84);
      }
    }
    return metrics;
  }, png.toString('base64'));
}

test.describe('세로 화면 시각 회귀', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  const instant = '2026-12-02T00:21:32.000Z';
  const scenes = [
    { label: '게 펄서의 입자 고리', path: `${milkyWay}?view=object&target=crab-pulsar`, check: (m: Awaited<ReturnType<typeof sceneMetrics>>) => m.violet > 1200 && m.white < 600 },
    {
      label: 'M31V 동반성 가림',
      path: '/ko/galaxies/andromeda?system=m31v-j00443610-4129194&target=m31v-secondary',
      check: (m: Awaited<ReturnType<typeof sceneMetrics>>) => m.center > 150 && m.white < 53000,
    },
    {
      label: '백조자리 X-1의 동반성 잘림',
      path: `${milkyWay}?view=object&target=cygnus-x-1`,
      check: (m: Awaited<ReturnType<typeof sceneMetrics>>) => m.blue > 500 && m.warm > 300 && m.edgeBlue < 480,
    },
    { label: '판도라 은하단의 렌즈 호 대비', path: '/ko/universe?target=abell-2744', check: (m: Awaited<ReturnType<typeof sceneMetrics>>) => m.lit > 180 },
    { label: '베누의 표면 대비', path: `${milkyWay}?system=solar&target=bennu`, asset: '/bennu-nasa.glb', check: (m: Awaited<ReturnType<typeof sceneMetrics>>) => m.center > 29 && m.lit > 400 },
  ];
  for (const { label, path, check, asset } of scenes) {
    test(label, async ({ page }, testInfo) => {
      await page.clock.setFixedTime(new Date(instant));
      await page.route('**/api/time', (route) => route.fulfill({ json: { now: Date.parse(instant) } }));
      const loaded = asset && page.waitForResponse((response) => response.ok() && response.url().endsWith(asset));
      await page.goto(`${path}&date=${encodeURIComponent(instant)}`);
      if (loaded) await loaded;
      await page.getByRole('button', { name: '시뮬레이션 일시정지' }).tap();
      const canvas = await page.locator('main canvas').boundingBox();
      if (!canvas) throw new Error('Scene not mounted');
      const capture = () => page.screenshot({ clip: { x: canvas.x, y: Math.round(canvas.y + canvas.height * 0.17), width: canvas.width, height: Math.floor(canvas.height * 0.66) } });
      let metrics: Awaited<ReturnType<typeof sceneMetrics>> | undefined;
      try {
        await expect
          .poll(async () => {
            metrics = await sceneMetrics(page, await capture());
            return check(metrics);
          })
          .toBe(true);
      } finally {
        await testInfo.attach(label, { body: await capture(), contentType: 'image/png' });
        if (metrics) await testInfo.attach('scene metrics', { body: JSON.stringify(metrics), contentType: 'application/json' });
      }
    });
  }
});
