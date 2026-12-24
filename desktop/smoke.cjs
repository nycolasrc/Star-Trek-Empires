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
    if(mode==='solo') {
      await page.click('[data-panel=news]');
      const history=page.locator('#history');
      assert.equal(await history.evaluate(el=>getComputedStyle(el,'::-webkit-scrollbar-track').backgroundColor),'rgb(16, 39, 60)');
      assert(await history.evaluate(el=>{el.scrollTop=100;return el.scrollTop>0;}));
      await page.click('#news [data-close]');
    }
    await page.click('[data-panel=tools]');
    await page.click('#verify');
    await page.locator('#status').filter({hasText:'Integridade verificada'}).waitFor({timeout:22000});
    assert(await page.evaluate(()=>!!window.client));
    if(mode==='resume') {
      await page.click('#resume');
      await page.waitForSelector('#operation');
      assert(await page.evaluate(()=>Boolean(game?.config)));
      return;
    }
    if(mode==='lan') await page.click('[data-panel=multi]');
    await page.click('#'+mode);
    await page.waitForSelector(mode==='solo'?'#lobby':'#lan');
    assert.equal(await page.isVisible('#home'),false);
    assert.equal(await page.evaluate(()=>typeof window.require),'undefined');
    if(mode==='solo') {
      await page.click('#lobby [data-page=home]');
      await page.waitForSelector('#solo');
      assert.equal(await page.innerText('#status'),'Pronto para jogar');
      await page.click('#solo');
      await page.waitForSelector('#lobby');
      await client.evaluate(({BrowserWindow})=>{
        const win=BrowserWindow.getAllWindows()[0];
        win.focus();
        for(const type of ['keyDown','keyUp']) win.webContents.sendInputEvent({type,keyCode:'Left',modifiers:['alt']});
      });
      await page.waitForSelector('#solo');
      assert.equal(await page.innerText('#status'),'Pronto para jogar');
      await page.click('[data-panel=multi]');
      await page.click('[data-page=network]');
      await page.waitForSelector('#lanEntry input[placeholder*="192.168"]');
      await page.waitForSelector('#lanDiscovery');
      assert(await page.evaluate(()=>typeof window.lanBrowser?.scan==='function'));
      await page.click('#lanBack');
      await page.waitForSelector('#check:visible');
      await page.click('#solo');
      await page.click('#launch');
      await page.waitForSelector('#operation');
      // Verify the actual client renders changing command station frames on a wide view.
      assert(await page.evaluate(async()=>{
        const civ=human().civ;
        const {motion,stationMotion}=prefs;
        const {zoom,goal}=view;
        try {
          if(!stationMotion) return false;
          prefs.motion=false;
          view.zoom=view.goal=.4;
          const key=civ*4;
          const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
          for(let i=0;i<50&&runtime.commandFrames?.get(key)?.fps!==4;i++) await wait(100);
          const slot=runtime.commandFrames?.get(key);
          if(slot?.fps!==4) return false;
          const initial=slot.sprite.toDataURL();
          for(let i=0;i<40;i++) {
            await wait(100);
            if(slot.sprite.toDataURL()!==initial) return true;
          }
          return false;
        } finally {
          prefs.motion=motion;
          Object.assign(view,{zoom,goal});
        }
      }),'Estação sem animação no cliente');
      assert(await page.evaluate(async()=>{
        const ship=unitsOf(human().id).find(u=>u.kind==='scout')||unitsOf(human().id)[0];
        setSelection([ship]);
        refreshHud(true);
        const portrait=()=>document.querySelector('.ship-heading img');
        const before=portrait(),hp=ship.hp;
        await before.decode();
        const initial=before.getBoundingClientRect();
        const values=document.querySelector('.ship-health').textContent;
        try {
          ship.hp=hp-1;
          refreshHud(true);
          const updated=portrait().getBoundingClientRect();
          if(before!==portrait()||updated.x!==initial.x||updated.y!==initial.y||
            document.querySelector('.ship-health').textContent===values) return false;
          const other=unitsOf(human().id).find(u=>u.kind!==ship.kind);
          if(!other) return true;
          setSelection([other]);refreshHud(true);
          await portrait().decode();
          return portrait().src!==before.src;
        } finally {
          ship.hp=hp;setSelection([ship]);
          refreshHud(true);
        }
      }),'Keep the portrait mounted when hull points change');
      const hasCaption=()=>client.evaluate(({BrowserWindow})=>{
        const win=BrowserWindow.getAllWindows()[0];
        return win.getContentBounds().y>win.getBounds().y;
      });
      assert(await hasCaption(),'Window caption must be outside the game');
      for(const fullscreen of [true,false]) {
        await client.evaluate(({BrowserWindow})=>{
          const win=BrowserWindow.getAllWindows()[0];
          win.focus();
          for(const type of ['keyDown','keyUp']) win.webContents.sendInputEvent({type,keyCode:'F11'});
        });
        for(let i=0;i<50;i++){
          if(await client.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isFullScreen())===fullscreen) break;
          await new Promise(resolve=>setTimeout(resolve,100));
        }
        assert.equal(await client.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isFullScreen()),fullscreen);
        assert.equal(await page.locator('#desktopStrip').count(),0);
      }
      assert(await hasCaption(),'Restore caption after F11');
      assert(await page.evaluate(async()=>{
        const initial=await backgroundSnapshot();
        if(!await writeBrowserSave(initial)) return false;
        const newer=JSON.stringify({...JSON.parse(initial),savedAt:Date.now()+5000});
        const previous=storage.get(SAVE_KEY);
        try {
          storage.set(SAVE_KEY,newer);
          if(await readBrowserSave()!==newer) return false;
          storage.set(SAVE_KEY,'invalid');
          return await readBrowserSave()===initial;
        } finally {
          if(previous===null) localStorage.removeItem(SAVE_KEY);
          else storage.set(SAVE_KEY,previous);
        }
      }),'Prefer the newest valid save');
      const seed=await page.evaluate(()=>game.config.seed);
      await page.click('#gameMenu');
      await page.click('[data-cmd="dialog:menu"]');
      await page.waitForSelector('#resume');
      assert.equal(await page.innerText('#status'),'Pronto para jogar');
      await page.click('#resume');
      await page.waitForSelector('#operation');
      assert.equal(await page.evaluate(()=>game.config.seed),seed);
      assert.equal(await page.isVisible('#home'),false);
    }
    if(mode==='lan') {
      assert.equal(await page.evaluate(async()=> (await fetch('/api/lan/info')).status),200);
      await page.waitForSelector('#lanCreate');
    }
  } finally {
    for(const page of client.windows()) await page.evaluate(()=>{const op=document.getElementById('operation');if(op) op.hidden=true;}).catch(()=>{});
    await client.close();
  }
}
launch('solo').then(()=>launch('resume')).then(()=>launch('lan')).catch(e=>{console.error(e);process.exitCode=1;});
