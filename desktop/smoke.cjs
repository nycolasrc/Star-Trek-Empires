const {_electron}=require('playwright-core');
const path=require('node:path');
const assert=require('node:assert/strict');
async function launch(mode) {
  const client=await _electron.launch({executablePath:path.resolve('dist/win-unpacked/Star Trek Empires.exe'),timeout:30000});
  try {
    const page=await client.firstWindow();
    page.setDefaultTimeout(15000);
    await page.waitForSelector('#solo');
    page.on("pageerror",e=>console.error(e.message));
    await page.click('#verify');
    await page.locator('#status').filter({hasText:'Integridade verificada'}).waitFor({timeout:22000});
    assert(await page.evaluate(()=>!!window.client));
    await page.click('#'+mode);
    await page.waitForSelector('#home');
    assert.equal(await page.evaluate(()=>typeof window.require),'undefined');
    if(mode==='solo') {
      await page.click('.hero-lan');
      await page.waitForSelector('#lanEntry input[placeholder*="192.168"]');
      await page.click('#lanBack');
      await page.click('.hero-tools button:has-text("Launcher")');
      await page.waitForSelector('#check:visible');
    }
    if(mode==='lan') {
      assert.equal(await page.evaluate(async()=> (await fetch('/api/lan/info')).status),200);
      await page.click('.hero-lan');
      await page.waitForSelector('#lanCreate');
    }
  } finally {await client.close();}
}
launch('solo').then(()=>launch('lan')).catch(e=>{console.error(e);process.exitCode=1;});
