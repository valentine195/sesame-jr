import { test, expect } from '@playwright/test';
import { placeBlock } from './placement';
test('block tools follow hover, focus and touch selection; direct removal is undoable', async ({page}, info) => {
  await page.goto('/');
  await expect(page.getByLabel('Program name')).toHaveValue(/.+/);
  await page.getByRole('button',{name:'My programs'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'New program',exact:false}).click();
  await placeBlock(page,'Add Forward');
  await placeBlock(page,'Add Backward');
  const first=page.locator('.placed-block').first(), second=page.locator('.placed-block').nth(1);
  const tools=first.locator('.block-tools');
  await page.getByLabel('Program name').focus();
  await page.mouse.move(5,5);
  await expect(tools).toHaveCSS('opacity','0');
  if(info.project.name==='ipad') {
    await first.locator('.block').tap();
    await page.getByLabel('Program name').focus();
    await expect(tools).toHaveCSS('opacity','1');
    await expect(second.locator('.block-tools')).toHaveCSS('opacity','0');
  } else {
    await first.hover();
    await expect(tools).toHaveCSS('opacity','1');
    // The hovered block need not be selected for ordering to affect the right block.
    await first.getByLabel(/^Block actions for/).click();
    await page.mouse.move(5,5);
    await expect(tools).toHaveCSS('opacity','1');
    await first.getByRole('button',{name:'Move selected block later'}).click();
    await expect(page.locator('.workspace .block').first()).toContainText('Backward');
  }
  const target=page.locator('.placed-block').last();
  await target.getByRole('button',{name:'Remove block',exact:true}).focus();
  await expect(target.locator('.block-tools')).toHaveCSS('opacity','1');
  await page.screenshot({path:`test-results/block-tools-${info.project.name}.png`,fullPage:true});
  await target.getByRole('button',{name:'Remove block',exact:true}).click();
  await expect(page.locator('.workspace .block')).toHaveCount(1);
  await page.getByRole('button',{name:'Undo last change'}).click();
  await expect(page.locator('.workspace .block')).toHaveCount(2);
});
