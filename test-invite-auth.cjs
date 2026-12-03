const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const root=__dirname,origin='https://keden44.com';
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [390,1440]){
  let signedIn=false,activations=0;const navigations=[],errors=[];
  const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(route.request().isNavigationRequest())navigations.push(url.pathname);
   if(url.origin==='https://accounts.google.com')return route.fulfill({contentType:'text/javascript',body:'window.google={accounts:{id:{initialize(o){window.fixtureGoogle=o},renderButton(el){el.textContent="Google"}}}}'});
   if(url.origin==='https://www.googletagmanager.com')return route.fulfill({body:''});
   if(url.origin==='https://api.keden44.com'){
    let body={ok:true};const p=url.pathname;
    if(p.endsWith('/register'))Object.assign(body,{accountId:'fixture',deviceSecret:'secret'});
    else if(p.endsWith('/challenge'))body.nonce='nonce';
    else if(p.endsWith('/auth/google'))signedIn=true;
    else if(p.endsWith('/connection')&&signedIn)body.identity={email:'fixture@example.invalid'};
    else if(p.endsWith('/access/invite/preview'))body.invite={name:'Fixture invitation',scopes:['accounting'],accepting:true};
    else if(p.endsWith('/access/invite/activate')){assert.ok(signedIn);activations++;body.scopes=['accounting'];}
    else if(p.endsWith('/access/status'))throw Error('Invitation login must not require paid or trial access before activation');
    return route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
   }
   if(url.origin!==origin)return route.abort();
   const file=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
   if(!file.startsWith(root+path.sep))return route.fulfill({status:403});
   const data=await fs.readFile(file).catch(()=>null);
   return data?route.fulfill({body:data,contentType:file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':'text/javascript'}):route.fulfill({status:404});
  });
  const code='A'.repeat(43);
  await page.goto(origin+'/access-invite/#code='+code);
  await page.getByText('Fixture invitation',{exact:true}).waitFor();
  await page.waitForFunction(()=>document.querySelector('#identity').textContent.includes('Войдите'));
  assert.equal(await page.locator('#activate').isEnabled(),false);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('k44-promo-invite')),code);
  assert.equal(new URL(page.url()).hash,'');
  await page.locator('#login').click();
  await page.locator('#googleSignIn').getByText('Google',{exact:true}).waitFor();
  await page.evaluate(()=>fixtureGoogle.callback({credential:'fixture'}));
  await page.locator('#returnToTool').waitFor({state:'visible'});
  assert.equal(await page.locator('#returnToTool').getAttribute('href'),'/access-invite/');
  await page.locator('#returnToTool').click();
  await page.locator('#activate').waitFor();
  await page.waitForFunction(()=>!document.querySelector('#activate').disabled);
  assert.equal(activations,0,'Login alone must not consume invitation');
  assert.equal(await page.locator('#login').isVisible(),false);
  assert.match(await page.locator('#identity').textContent(),/fixture@example.invalid/);
  await page.locator('#activate').click();
  await page.getByText('Доступ активирован для аккаунта.',{exact:true}).waitFor();
  assert.equal(activations,1);
  assert.equal(await page.locator('#destinations a').getAttribute('href'),'/tools/accounting/');
  assert.equal(navigations.includes('/monitor/'),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:path.resolve(root,'../../tmp/invite-auth-'+width+'.png'),fullPage:true});
  await context.close();
 }}finally{await browser.close()}
 console.log('PASS 390/1440 invitation -> shared Google login -> invitation -> explicit activation -> accounting; no Monitor, code preserved off URL, no subscription prerequisite, no JS errors');
})().catch(error=>{console.error(error);process.exitCode=1});
