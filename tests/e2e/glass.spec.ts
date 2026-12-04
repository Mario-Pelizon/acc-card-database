import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import type { Database } from '../../src/schema';
const db = JSON.parse(fs.readFileSync('public/data/cards.json', 'utf8')) as Database;

test('abre a grade diretamente e mantém categorias sob ataque e suporte', async ({ page }) => {
  await page.goto('/#explore');
  await expect(page).toHaveURL(/#album$/);
  await expect(page.locator('.sidebar, .mobile-view-nav, .album-heading')).toHaveCount(0);
  const categories = page.getByRole('navigation', { name: 'Categoria de carta' });
  await expect(categories.locator('img')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cartas de suporte', exact: true }).click();
  await categories.getByRole('button', { name: /^Comuns/ }).click();
  await expect(page.locator('.card-tile').first()).toBeVisible();
  await expect(page.locator('.card-caption .type-dot.attack')).toHaveCount(0);
  await expect(page.locator('.active-filters')).toContainText('Comuns');
});

test('Central de Pendências mostra dados reais e navega entre fichas da revisão', async ({ page }) => {
  await page.goto('/#pending');
  const source = db.cards.filter(c => c.issues.length > 0);
  await expect(page.locator('.pending-summary-card').nth(1)).toContainText(String(source.length));
  await page.locator('.pending-summary-card').nth(1).click();
  await expect(page.locator('.pending-list-heading')).toContainText('Revisão de fonte');
  const first = await page.locator('.pending-item-copy > strong').first().textContent();
  await page.locator('.pending-item').first().click();
  await expect(page.locator('.detail-content h2')).toHaveText(first!);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.detail-content h2')).not.toHaveText(first!);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.locator('.pending-summary-card').nth(2).click();
  await expect(page.locator('.pending-list-heading')).toContainText('Páginas ausentes');
  await expect(page.locator('.pending-item')).toHaveCount(db.cards.filter(c => !c.obtainment.en && !c.abilities.length).length);
});

test('Bordas têm comparação documentada e estados cromáticos próprios', async ({ page }) => {
  await page.goto('/#album');
  await page.getByRole('textbox', { name: 'Pesquisar cartas' }).fill('green bomber');
  await page.getByRole('button', { name: 'Ver Green Bomber', exact: true }).click();
  await page.locator('.border-tabs').getByRole('button', { name: 'Dourada', exact: true }).click();
  await expect(page.locator('.detail-layout')).toHaveAttribute('data-border', 'gold');
  await expect(page.locator('.stats')).toContainText('56');
  await page.getByText('Comparar bordas', { exact: true }).click();
  await expect(page.locator('.rarity-table')).toBeVisible();
  await page.locator('.rarity-table').getByRole('button', { name: 'Secreta', exact: true }).click();
  await expect(page.locator('.detail-layout')).toHaveAttribute('data-border', 'secret');
  await expect(page.locator('.stats')).toContainText('896');
});

test('configurações mantém acesso à central de pendências no móvel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.card-tile').first()).toBeVisible();
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  await page.getByRole('button', { name: 'Central de pendências', exact: true }).click();
  await expect(page.locator('.pending-summary-card').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.locator('.view-enter').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  await page.getByRole('button', { name: 'Voltar ao catálogo' }).click();
  await expect(page.locator('.card-tile').first()).toBeVisible();
});

test.describe('pendências de imagem', () => {
  test.use({ serviceWorkers: 'block' });
  test('lista arte ausente e falha observada, e resolve com importação local', async ({ page }) => {
    const noArt = structuredClone(db.cards.find(card => card.name === 'Bald Hero')!);
    const brokenArt = structuredClone(db.cards.find(card => card.name === 'Green Bomber')!);
    const localArt = structuredClone(db.cards.find(card => card.name === 'Poseidon')!);
    localArt.id = 'test-authorized-art';
    localArt.name = 'Arte autorizada de teste';
    localArt.image!.local = null;
    localArt.image!.url = 'http://127.0.0.1:4173/test-authorized-art.png';
    await page.route('**/test-authorized-art.png', route => route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64') }));
    noArt.image!.url = null;
    brokenArt.image!.url = 'http://127.0.0.1:4173/test-missing-art.png';
    await page.route('**/data/cards.json', route => route.fulfill({ json: { ...db, cards: [noArt, brokenArt, localArt] } }));
    await page.route('**/test-missing-art.png', route => route.fulfill({ status: 404, body: 'Missing test image' }));
    await page.goto('/#album');
    await expect(page.getByRole('img', { name: 'Imagem indisponível: Green Bomber', exact: true })).toBeVisible();
    await page.goto('/#pending');
    const tab = page.getByRole('button', { name: /Sem imagem.*Artes ausentes/ });
    await tab.click();
    await expect(page.getByRole('button', { name: 'Revisar Bald Hero', exact: true })).toContainText('Nenhuma arte cadastrada');
    await expect(page.getByRole('button', { name: 'Revisar Green Bomber', exact: true })).toContainText('A arte não carregou');
    await expect(page.getByRole('button', { name: 'Revisar Arte autorizada de teste', exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Configurações', exact: true }).click();
    const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
    await page.getByLabel('Arquivos de artes autorizadas').setInputFiles([noArt, brokenArt].map(card => ({
      name: card.image!.file, mimeType: 'image/png', buffer: image,
    })));
    await expect(page.getByRole('status')).toContainText('2 artes armazenadas');
    await page.getByRole('button', { name: 'Fechar painel' }).click();
    await expect(page.getByText('Nenhuma pendência encontrada')).toBeVisible();
    await expect(tab.locator('.summary-value')).toHaveText('0');
  });
});
