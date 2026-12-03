const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=__dirname,tools=path.join(root,'tools');
globalThis.Big=require(path.join(tools,'vendor/big.js'));
globalThis.ExcelJS=require(path.join(tools,'vendor/exceljs.min.js'));
const word=(str,x,top,width=str.length*4)=>({str,width,height:8,transform:[1,0,0,8,x,900-top-6.4]});
const codes=['CN','TR','DE',''];
const main=[word('ДЕКЛАРАЦИЯ НА ТОВАРЫ',10,5),word('12345/010126/0000001',10,25)];
codes.forEach((code,index)=>{const top=300+index*125;main.push(word('32',315,top,9),word('Товар',330,top,18),word(String(index+1),315,top+15,4),word('1234567890',343,top+15,40),word('1. ТЕСТОВЫЙ ТОВАР',67,top+25),word('34',343,top+55,8));if(code)main.push(word(code,343,top+68,8));});
globalThis.pdfjsLib={GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({numPages:1,getPage:async()=>({getTextContent:async()=>({items:main}),getViewport:()=>({height:900}),cleanup(){}}),destroy:async()=>{}})})};
(async()=>{
 const {parseDeclaration}=await import(pathToFileURL(path.join(tools,'accounting-engine.js')));
 const {makeReport}=await import(pathToFileURL(path.join(tools,'excel-report.js')));
 const {makeReport:before}=await import(pathToFileURL(path.resolve(root,'../../backups/accounting-origin-before-20261203-150509/tools/excel-report.js')));
 const catalog=JSON.parse(fs.readFileSync(path.join(tools,'payment-types.json'))),profiles=JSON.parse(fs.readFileSync(path.join(tools,'templates.json')));
 const data=await parseDeclaration({name:'origin-test.pdf',size:0,arrayBuffer:async()=>new ArrayBuffer(0)},catalog);
 assert.deepEqual(data.items.map(item=>item.origin),codes,'Graph34 origin stays per item');
 data.metadata.departureCode='US';data.metadata.departure='UNITED STATES';data.metadata.originName='WRONG HEADER COUNTRY';
 data.items.forEach(item=>item.originName='WRONG LEGACY NAME');
 for(const profile of profiles){
  const a=new ExcelJS.Workbook(),b=new ExcelJS.Workbook();await a.xlsx.load(await makeReport(data,profile,catalog));await b.xlsx.load(await before(data,profile,catalog));
  const sheet=a.getWorksheet(profile.sheet),old=b.getWorksheet(profile.sheet),col=profile.id==='detailed'?36:profile.id==='classic'?23:31;
  codes.forEach((code,i)=>{
   const expected=profile.id==='detailed'?['КИТАЙ','ТУРЦИЯ','ГЕРМАНИЯ',''][i]:code;
   assert.equal(sheet.getCell(profile.headerRow+i+1,col).value||'',expected);
   if(profile.id==='detailed')assert.equal(sheet.getCell(profile.headerRow+i+1,81).value||'',code);
  });
  for(let row=1;row<=sheet.rowCount;row++)for(let c=1;c<=profile.headers.length;c++){
   if(profile.id==='detailed'&&(c===81||c===36&&row>profile.headerRow))continue;
   assert.deepEqual(sheet.getCell(row,c).value,old.getCell(row,c).value,`${profile.id} ${row}:${c} changed`);
  }
 }
 console.log('PASS graph34 CN/TR/DE/missing, Russian AJ + code CC, all 3 exports, no header substitution, all unrelated cells and formulas unchanged');
})().catch(error=>{console.error(error);process.exitCode=1});
