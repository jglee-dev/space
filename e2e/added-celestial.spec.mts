import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const milkyWay = '/ko/galaxies/milky-way';
const details = (page: Page) => page.locator('section[aria-labelledby="body-name"]');

async function search(page: Page, query: string, result: RegExp) {
  await page.getByRole('button', { name: '천체·영역 찾기' }).click();
  const panel = page.getByRole('region', { name: '천체·영역 찾기' });
  await panel.getByRole('searchbox').fill(query);
  await panel.getByRole('button', { name: result }).click();
}

test('밀집천체 열 개의 3D 장면과 GW170817 재생 구간을 탐색한다', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(milkyWay);
  const nearby = [
    ['MAXI J1820+070', /MAXI J1820/, 'maxi-j1820-070'],
    ['FRB 200428', /SGR 1935/, 'sgr-1935-2154'],
    ['J1023+0038', /PSR J1023/, 'psr-j1023-0038'],
    ['V404 Cygni', /V404 Cygni/, 'v404-cygni'],
    ['J0030+0451', /PSR J0030/, 'psr-j0030-0451'],
    ['Gaia BH3', /Gaia BH3/, 'gaia-bh3'],
    ['Cir X-1', /Circinus X-1/, 'circinus-x-1'],
    ['1E 1547', /1E 1547/, '1e-1547-5408'],
    ['J0437-4715', /PSR J0437/, 'psr-j0437-4715'],
  ] as const;
  for (const [query, result, id] of nearby) {
    await search(page, query, result);
    await expect(page).toHaveURL(`${milkyWay}?view=object&target=${id}`);
    await expect(details(page).getByRole('heading', { name: result })).toBeVisible();
    await expect(page.locator('main canvas')).toBeVisible();
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  }
  await search(page, 'AT2017gfo', /GW170817/);
  await expect(page).toHaveURL('/ko/galaxies/ngc-4993?view=object&target=gw170817');
  await expect(page.locator('main canvas')).toBeVisible();
  const seek = details(page).getByRole('slider', { name: '모형 재생 위치' });
  await seek.fill('20');
  await expect(details(page)).toContainText('병합 전');
  await seek.fill('88');
  await expect(details(page)).toContainText('병합 후');
  await details(page).getByRole('button', { name: '자동 재생으로 돌아가기' }).click();
});

test('추가 관측 천체의 검색 경로와 3D 장면을 연다', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(milkyWay);
  const entries = [
    ['Sombrero Galaxy', /솜브레로 은하/, '/ko/galaxies/m104', '/m104/webb.webp'],
    ['SNR B0509-67.5', /SNR 0509/, '/ko/galaxies/large-magellanic-cloud?view=object&target=snr-0509', '/snr-0509/hubble-chandra.webp'],
    ['A370', /Abell 370/, '/ko/universe?target=abell-370', ''],
    ['HH212', /HH 212/, `${milkyWay}?view=object&target=hh-212`, '/hh-212/eso.webp'],
    ['NGC1300', /NGC 1300/, '/ko/galaxies/ngc-1300', '/ngc-1300/webb.webp'],
    ['Pismis24', /Pismis 24/, `${milkyWay}?view=object&target=pismis-24`, '/pismis-24/webb.webp'],
    ['Arp220', /Arp 220/, '/ko/universe?target=arp-220', '/arp-220/webb.webp'],
  ] as const;
  for (const [query, result, url, image] of entries) {
    const observation = image && page.waitForResponse((response) => response.url().endsWith(image) && response.ok());
    await search(page, query, result);
    if (observation) await observation;
    await expect(page).toHaveURL(url);
    await expect(details(page).getByRole('heading', { level: 2 })).toBeVisible();
    await expect(page.locator('main canvas')).toBeVisible();
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  }
});

test('베일 성운, 우주 절벽, M74, 초승달 성운 및 Abell S1063을 탐색한다', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(milkyWay);
  const entries = [
    { query: 'Cygnus Loop', result: /베일 성운/, name: '베일 성운', image: '/veil/hubble.webp', url: `${milkyWay}?view=object&target=veil-nebula` },
    { query: 'NGC3324', result: /우주 절벽/, name: '우주 절벽', image: '/ngc-3324/webb.webp', url: `${milkyWay}?view=object&target=ngc-3324` },
    { query: 'NGC6888', result: /초승달 성운/, name: '초승달 성운', image: '/ngc-6888/hubble.webp', url: `${milkyWay}?view=object&target=ngc-6888` },
    { query: 'Phantom Galaxy', result: /유령 은하/, name: 'M74 · NGC 628', image: '/m74/webb.webp', url: '/ko/galaxies/m74' },
    { query: 'RXJ2248', result: /Abell S1063/, name: 'Abell S1063', url: '/ko/universe?target=abell-s1063' },
  ];
  for (const { query, result, name, image, url } of entries) {
    const observation = image && page.waitForResponse((response) => response.url().endsWith(image) && response.ok());
    await search(page, query, result);
    if (observation) await observation;
    await expect(page).toHaveURL(url);
    await expect(details(page).getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.locator('main canvas')).toBeVisible();
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  }
});
