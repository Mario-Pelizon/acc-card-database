import { test, expect } from '@playwright/test';

test('filtro lunar preserva nomes sem redistribuir ícones, mantém a largura das cartas e combina com busca', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Luas / }).click();
  const moons = page.getByRole('navigation', { name: 'Luas específicas' });
  await expect(moons.getByRole('button', { name: /^Blood Moon / })).toBeVisible();
  await expect(moons.locator('img')).toHaveCount(0);
  const widths = await page.locator('.catalog-moon-group .card-tile').evaluateAll(elements =>
    elements.map(el => Math.round(el.getBoundingClientRect().width)));
  expect(new Set(widths).size).toBe(1);
  await moons.getByRole('button', { name: /^Blood Moon / }).click();
  await expect(page.locator('.card-tile')).toHaveCount(3);
  await page.getByRole('textbox', { name: 'Pesquisar cartas' }).fill('Blood Flend');
  await expect(page.locator('.card-tile')).toHaveCount(1);
});

test('edita tags, cria e vincula uma tag, filtra e mantém edições após recarregar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Pesquisar cartas' }).fill('Green Bomber');
  await page.getByRole('button', { name: 'Ver Green Bomber', exact: true }).click();
  await page.getByRole('button', { name: 'Editar tags' }).click();
  await page.getByRole('button', { name: 'Remover tag Comuns' }).click();
  await page.getByRole('textbox', { name: 'Nome da tag' }).fill('Minha equipe');
  await page.getByRole('button', { name: 'Criar tag' }).click();
  await page.getByRole('button', { name: 'Salvar tags' }).click();
  await expect(page.getByRole('button', { name: 'Filtrar por Comuns' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Filtrar por Minha equipe' }).click();
  await expect(page.locator('.card-tile')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Limpar filtro Minha equipe' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpar tudo' }).click();
  await page.getByRole('textbox', { name: 'Pesquisar cartas' }).fill('Poseidon');
  await page.getByRole('button', { name: 'Ver Poseidon', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Filtrar por anime One Piece' })).toBeVisible();
  await page.getByRole('button', { name: 'Editar tags' }).click();
  await page.getByLabel('Tag existente').selectOption('custom:minha equipe');
  await page.getByRole('button', { name: 'Vincular', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar tags' }).click();
  await page.getByRole('button', { name: 'Filtrar por Minha equipe' }).click();
  await expect(page.locator('.card-tile')).toHaveCount(2);
});

test('busca por invocação e transformação encontra a base e abre as fichas vinculadas', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('textbox', { name: 'Pesquisar cartas' });
  await search.fill('Cerberus');
  await expect(page.getByRole('button', { name: 'Ver Cerberus', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver Deity Knight Leader', exact: true }).click();
  await page.getByRole('button', { name: /Invocação Cerberus/ }).click();
  await expect(page.getByRole('heading', { name: 'Cerberus', exact: true, level: 2 })).toBeVisible();
  await page.getByRole('button', { name: /Invocação Deity Knight Leader/ }).click();
  await expect(page.getByRole('heading', { name: 'Deity Knight Leader', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await search.fill('Hero of Ten (Big Chill)');
  await page.getByRole('button', { name: 'Ver Hero of Ten', exact: true }).click();
  await page.getByRole('button', { name: /Transformação Hero of Ten \(Big Chill\)/ }).click();
  await expect(page.getByRole('heading', { name: 'Hero of Ten (Big Chill)', exact: true })).toBeVisible();
});

test('filtra por termos do nome e preserva a remoção manual de uma tag automática', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Mais filtros', { exact: true }).click();
  const terms = page.getByLabel('Termos do nome', { exact: true });
  await expect(terms.locator('option[value="name:chimera ant"]')).toHaveCount(0);
  await expect(terms.locator('option[value="name:admiral"]')).toHaveCount(1);
  await expect(terms.locator('option[value="name:hashira"]')).toHaveCount(1);
  await terms.selectOption('name:ascended');
  const target = page.getByRole('button', { name: 'Ver Ascended Galactic Tyrant', exact: true });
  await expect(target).toBeVisible();
  await target.click();
  await expect(page.getByRole('button', { name: 'Filtrar por Tyrant', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Editar tags' }).click();
  await page.getByRole('button', { name: 'Remover tag Ascended', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar tags' }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Limpar filtro Ascended', exact: true })).toBeVisible();
  await expect(target).toHaveCount(0);
  await page.getByRole('button', { name: 'Limpar filtro Ascended', exact: true }).click();
  await page.getByRole('textbox', { name: 'Pesquisar cartas' }).fill('Ascended Galactic Tyrant');
  await target.click();
  await expect(page.getByRole('button', { name: 'Filtrar por Ascended', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Filtrar por Tyrant', exact: true })).toBeVisible();
});
