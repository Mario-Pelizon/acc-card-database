import {test,expect} from '@playwright/test';
import fs from 'node:fs';
const before=JSON.parse(fs.readFileSync('tests/fixtures/cards-before-war.json','utf8'));
const base={query:'',filters:{},sort:'name-asc',group:'auto',size:'medium',page:1,language:'pt'};
test('preserva nomes e seleção lunar sem redistribuir imagens do jogo',async({page})=>{
 await page.addInitScript(p=>localStorage.setItem('acc:preferences',JSON.stringify(p)),{...base,filters:{categories:['Moon Cycle Cards']}});
 await page.goto('/#album');const nav=page.getByRole('navigation',{name:'Luas específicas'});await expect(nav.locator('img')).toHaveCount(0);await expect(nav.getByRole('button',{name:/Harvest Moon/})).toBeVisible();
 
 await expect(page.locator('.catalog-moon-group').first()).toHaveAttribute('aria-label','Harvest Moon');await expect(page.getByRole('region',{name:'Full Moon',exact:true})).toBeVisible();
 await page.setViewportSize({width:1920,height:1080});await page.screenshot({path:'reports/simple-catalog/moons.png'});
 await nav.getByRole('button',{name:/Blood Moon/}).click();await expect(page.locator('.catalog-moon-group')).toHaveCount(0);await expect(page.locator('.card-tile')).toHaveCount(3);
});
test('exibe alternativa para artes omitidas e conserva marcadores e traduções',async({page})=>{
 await page.route('https://static.wikia.nocookie.net/**',r=>r.abort());await page.addInitScript(p=>localStorage.setItem('acc:preferences',JSON.stringify(p)),{...base,filters:{collections:['Holy Palace']},group:'collections'});
 await page.goto('/#album');await expect(page.locator('.card-tile')).toHaveCount(8);
 await expect(page.getByRole('img',{name:'Imagem indisponível: Poseidon',exact:true})).toBeVisible();
 await page.setViewportSize({width:1920,height:1080});await page.screenshot({path:'reports/simple-catalog/holy-palace.png'});
 await page.getByRole('button',{name:'Ver Poseidon',exact:true}).click();const dialog=page.getByRole('dialog');await expect(dialog.getByText('Não se aplica',{exact:true})).toHaveCount(2);await expect(dialog.locator('.effect-text').first()).toContainText('para 10');await expect(dialog.getByText('Effect Cap',{exact:true})).toBeVisible();await expect(dialog.getByRole('link',{name:'Captura original'})).toHaveCount(0);await expect(dialog.getByText(/Capturas e artes omitidas/)).toBeVisible();await page.screenshot({path:'reports/simple-catalog/poseidon.png'});
 await dialog.getByRole('button',{name:'EN',exact:true}).click();await expect(dialog.locator('.effect-text').first()).toContainText('cap to 10');
});
test('base antiga importada mantém correções e estado sem imagem offline',async({page,context})=>{
 test.setTimeout(60000);await page.route('https://static.wikia.nocookie.net/**',r=>r.abort());await page.goto('/#album');await expect(page.locator('.card-tile').first()).toBeVisible();
 await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Arquivo de base JSON').setInputFiles({name:'base-anterior.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(before))});await expect(page.getByRole('status')).toContainText('627 cartas importadas');await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('textbox',{name:'Pesquisar cartas'}).fill('Poseidon');await expect(page.getByRole('img',{name:'Imagem indisponível: Poseidon',exact:true})).toBeVisible();
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;await new Promise<void>(resolve=>{if(navigator.serviceWorker.controller)resolve();else navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(),{once:true})})});
 await context.setOffline(true);await page.reload();await expect(page.getByRole('img',{name:'Imagem indisponível: Poseidon',exact:true})).toBeVisible();await page.getByRole('button',{name:'Ver Poseidon',exact:true}).click();await expect(page.getByRole('dialog').locator('.effect-text').first()).toContainText('para 10');await context.setOffline(false);
});
