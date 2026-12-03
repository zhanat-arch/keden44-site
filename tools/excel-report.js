import {dec,money,sum,SP} from './pdf-core.js';
import {costOf} from './costing.js';
import {declarationHeading,correctionNotice} from './report-heading.js';
import {invoiceDate,displayInvoiceDate} from './accounting-fields.js';
import {quantityUnitCode} from './unit-classifier.js?v=classifiers-20261127';
import {COUNTRY_CLASSIFIER,originCountryCode,originCountryName} from './country-classifier.js?v=origin-20261203';
const maps={
 classic:['dtNumber','regime','transport','transportMode','sender','receiver',null,'declarant','financial','delivery','currency','exchangeRate',null,null,'number','tnved','name','departure','departureCode','destination','destinationCode','tradeCountry','origin','net','unit','extraQuantity','invoiceValue','customsValue','statValue','fee',null,'duty','exportDuty','excise','vat','vatRate','conditionalFee',null,'conditionalDuty','conditionalExportDuty','conditionalExcise','conditionalVat','conditionalVatRate'],
 extended:['dtNumber','regime','packages','transport','transportMode','sender','receiver',null,'declarant','financial','delivery','currency','exchangeRate',null,null,'number','tnved','name','description','quantity','manufacturer','brand','model','article','serial','departure','departureCode','destination','destinationCode','tradeCountry','origin','net','gross','unit','extraQuantity','invoiceValue','customsValue','statValue','fee',null,'duty','exportDuty','dutyRate','excise','exciseRate','vat','vatRate','conditionalFee',null,'conditionalDuty','conditionalExportDuty',null,'conditionalExcise',null,'conditionalVat','conditionalVatRate','mos'],
 detailed:['number',null,'tnved',null,'name','quantity','unit','unitName','gross','net','invoiceValue','exchangeRate','invoiceKzt','customsValue','feeRate','fee','dutyRate','duty','exciseRate','excise','vatRate','vat','specialRate','special','antidumpingRate','antidumping',null,'otherSpecial','nonVat','cost','unitCost','costNoVat',null,'article','manufacturer','origin','dutyCode','specialCode','antidumpingCode',null,'dtNumber','unitPrice',null,'trademark','brand','model','serial','invoice','invoiceDate','statValue','procedure',null,null,null,null,null,null,null,null,'exciseCode','sender','receiver',null,null,null,null,null,null,null,null,'regime','customsOffice','documentDate','documentSerial','currencyCode','departure','invoiceReferences']
};
const numeric=new Set(['number','packages','transportMode','exchangeRate','quantity','net','gross','extraQuantity','invoiceValue','customsValue','statValue','fee','duty','exportDuty','excise','vat','special','antidumping','conditionalFee','conditionalDuty','conditionalExportDuty','conditionalExcise','conditionalVat','invoiceKzt','nonVat','cost','unitCost','costNoVat','unitPrice']);
export async function makeReport(data,profile,catalog){
 const wb=new globalThis.ExcelJS.Workbook();wb.creator='KEDEN44';const sheet=wb.addWorksheet(profile.sheet),totals=wb.addWorksheet('Итоги платежей'),raw=wb.addWorksheet('Платежи 47'),notes=wb.addWorksheet('Проверка');
 const kind=p=>catalog.codes[p.code]||{family:'unknown',name:'Неизвестный вид платежа',review:true};
 const payments=data.items.flatMap(i=>i.payments.map(p=>({...p,item:i.number}))),m=data.metadata;
 const base={dtNumber:m.dtNumber,regime:m.regime?.replace(' ','-'),packages:m.packages,transport:m.borderTransport,transportMode:m.transportMode,sender:m.sender,receiver:m.receiver,financial:m.financial,declarant:m.declarant,delivery:m.delivery,currency:m.currency,currencyCode:catalog.currencies[m.currency]||null,exchangeRate:m.exchangeRate,departure:m.departure,departureCode:m.departureCode,destination:m.destination,destinationCode:m.destinationCode,tradeCountry:m.tradeCountry,documentDate:m.documentDate};
 const tax=(item,family,paid=true)=>money(sum(item.payments.filter(p=>kind(p).family===family&&(paid?['ИУ','ВУ'].includes(p.sp):!['ИУ','ВУ'].includes(p.sp))).map(p=>p.amount)));
 const rates=(item,family,paid=true)=>[...new Set(item.payments.filter(p=>kind(p).family===family&&(paid?['ИУ','ВУ'].includes(p.sp):!['ИУ','ВУ'].includes(p.sp))).map(p=>p.rate.replace(/\s+%/g,'%')))].join('; ')||null;
 const currencyKeys=new Set(['fee','duty','exportDuty','excise','vat','special','otherSpecial','antidumping','conditionalFee','conditionalDuty','conditionalExportDuty','conditionalExcise','conditionalVat','invoiceValue','customsValue','statValue','invoiceKzt','nonVat','cost','unitCost','costNoVat','unitPrice']);
 sheet.getCell('A1').value=declarationHeading(m.dtNumber,m.correctionNumber);
 sheet.getCell('A1').alignment={wrapText:true,vertical:'middle'};sheet.getRow(1).height=m.correctionNumber?48:24;
 const generator={text:'Отчёт создан в KEDEN44 · https://keden44.com/tools/accounting/',hyperlink:'https://keden44.com/tools/accounting/'};
 const creditRow=profile.id==='detailed'?7:1;
 const creditCell=sheet.getCell(creditRow,profile.id==='detailed'?1:7);creditCell.value=generator;creditCell.font={name:'Arial',size:10,color:{argb:'FF125FBA'},underline:true};
 sheet.mergeCells(creditRow,profile.id==='detailed'?1:7,creditRow,profile.id==='detailed'?8:15);
 if(profile.id!=='detailed')sheet.mergeCells('A1:F1');
 for(const ws of [totals,raw,notes])ws.headerFooter.oddHeader='&LKEDEN44 · https://keden44.com/tools/accounting/';
 totals.getCell('A1').value=generator;
 if(profile.graphHeaders)sheet.getRow(2).values=profile.graphHeaders;else{sheet.getCell('A3').value='Процедура: '+(m.regime||'');sheet.getCell('A4').value='Общая таможенная стоимость: '+(m.totalCustoms||'');sheet.getCell('A5').value='Валюта: '+(m.currency||'');}
 sheet.getRow(profile.headerRow).values=profile.headers;
 const [office,,serial]=(m.dtNumber||'').split('/');
 for(const [index,item] of data.items.entries()){
  const v={...base,...item,unit:profile.id==='detailed'?quantityUnitCode(item.unitName,catalog):item.extraUnit||null,customsOffice:office,documentSerial:serial};
  v.originCode=originCountryCode(item.origin);
  v.originName=originCountryName(item.origin);
  if(v.description)v.description=v.description.replace(/(^|\s)ГРУППА\s+ТОВАРОВ\s+1\s*:\s*/giu,'$1').trim();
  if(item.invoices?.length){v.invoice=item.invoices.map(i=>i.number).join('\n');v.invoiceDate=item.invoices.length===1&&invoiceDate(item.invoices[0].date)?new Date(invoiceDate(item.invoices[0].date)+'T00:00:00Z'):item.invoices.map(i=>displayInvoiceDate(i.date)).join('\n');}
  if(invoiceDate(v.documentDate))v.documentDate=new Date(invoiceDate(v.documentDate)+'T00:00:00Z');
  // The legacy separate special-duty column is ambiguous; never duplicate a protective duty into it.
  v.otherSpecial=item.payments.length&&item.payments.every(p=>!['special','compensation','unknown'].includes(kind(p).family))?0:null;
  for(const[key,family]of[['fee','fee'],['duty','importDuty'],['exportDuty','exportDuty'],['excise','excise'],['vat','vat'],['special','special'],['antidumping','antidumping']]){v[key]=item.payments.length?tax(item,family):null;const ck='conditional'+key[0].toUpperCase()+key.slice(1);v[ck]=item.payments.length?tax(item,family,false):null;v[key+'Rate']=rates(item,family);}
  v.conditionalVatRate=rates(item,'vat',false);
  for(const[key,family]of[['dutyCode','importDuty'],['specialCode','special'],['antidumpingCode','antidumping'],['exciseCode','excise']])v[key]=[...new Set(item.payments.filter(p=>kind(p).family===family).map(p=>p.code))].join('; ')||null;
  if(item.invoiceValue!=null&&m.exchangeRate!=null){v.invoiceKzt=money(dec(item.invoiceValue).times(m.exchangeRate));if(item.quantity&&dec(item.quantity).gt('0'))v.unitPrice=money(dec(v.invoiceKzt).div(item.quantity));}
  if(item.payments.length&&item.payments.every(p=>!kind(p).review&&kind(p).family!=='unknown'))v.nonVat=money(sum(item.payments.filter(p=>['ИУ','ВУ'].includes(p.sp)&&kind(p).family!=='vat').map(p=>p.amount)));
  const calculatedCost=costOf(item,catalog);v.cost=calculatedCost?.total??null;v.costNoVat=calculatedCost?.noVat??null;v.unitCost=calculatedCost?.unit??null;
  const keys=profile.headers.map((header,c)=>header==='Страна происхождения'?'originName':header==='Буквенный код страны происхождения (графа 34 декларации)'?'originCode':profile.id==='detailed'&&header==='Количество в дополнительной единице измерения (графа 41 декларации)'?'extraQuantity':profile.id==='detailed'&&header==='Код дополнительной единицы измерения (графа 41 декларации)'?'extraUnit':header==='МНР D0129'?'mnrD0129':header==='МНР D0122'?'mnrD0122':profile.id==='detailed'&&header==='Характеристики товара (графа 31)'?'characteristics':/инвойс|г[ррафа. ]*44/i.test(header)?/дата/i.test(header)?'invoiceDate':/номер/i.test(header)?'invoice':'invoiceReferences':maps[profile.id][c]);
  const r=profile.headerRow+index+1;sheet.getRow(r).values=keys.map(key=>{const value=v[key];return value==null?null:value instanceof Date||typeof value==='number'?value:numeric.has(key)?Number(value):String(value);});
  for(let c=0;c<profile.headers.length;c++){const key=keys[c];sheet.getCell(r,c+1).numFmt=v[key] instanceof Date?'dd.mm.yyyy':currencyKeys.has(key)?'#,##0.00':numeric.has(key)?key==='number'||key==='packages'||key==='transportMode'?'0':'0.00####':'@';}
 }
 raw.addRow(['Товар','Код платежа','База','Ставка','Сумма','СП','Группа','Страница PDF','Вид платежа','Наименование кода']);
 for(const p of payments)raw.addRow([p.item,p.code,p.base==null?null:Number(p.base),p.rate,Number(p.amount),p.sp,SP[p.sp]?.[0]||'Неизвестный СП',p.page,catalog.families[kind(p).family]||'Неизвестный вид',kind(p).name]);
 raw.getColumn(2).numFmt='@';for(const c of [3,5])raw.getColumn(c).numFmt='#,##0.00';raw.getColumn(4).numFmt='@';
 totals.getCell('A2').value='Итоги платежей по ДТ';totals.getCell('A2').font={name:'Arial',size:14,bold:true};totals.getCell('A3').value='ДТ '+(m.dtNumber||'не определена')+(m.correctionNumber?` · По данным КДТ №${m.correctionNumber}`:'');totals.getCell('A4').value=data.complete?'Суммы по графе 47, KZT':'Предварительные итоги: проверьте полноту разбора';
 totals.getRow(5).values=['Категория','СП','Сумма, ₸'];
 const groups=[['Всего оплачено до выпуска','ИУ',['ИУ']],['Всего зачётом','ЗН',['ЗН']],['Всего отсрочено / рассрочено','ОП, ОЧ, РП',['ОП','ОЧ','РП']],['Всего оплачено после выпуска','ВУ',['ВУ']],['Условно начислено (справочно)','УН, УР',['УН','УР']],['Прочие способы — проверить','Прочие СП',null]];
 const known=new Set(['ИУ','ВУ','ЗН','УН','УР','ОП','ОЧ','РП']),end=Math.max(2,payments.length+1),er=`'Платежи 47'!$E$2:$E$${end}`,fr=`'Платежи 47'!$F$2:$F$${end}`,br=`'Платежи 47'!$B$2:$B$${end}`;
 groups.forEach(([label,codes,methods],i)=>{const r=6+i,matching=payments.filter(p=>methods?methods.includes(p.sp):!known.has(p.sp));totals.getCell(r,1).value=label;totals.getCell(r,2).value=codes;totals.getRow(r).hidden=i>0&&!matching.length;if(!payments.length)return;const result=Number(money(sum(matching.map(p=>p.amount))));const selectedMethods=methods||[...new Set(matching.map(p=>p.sp))];const formula='ROUND('+(selectedMethods.map(sp=>`SUMIFS(${er},${fr},"${sp}")`).join('+')||'0')+',2)';totals.getCell(r,3).value={formula,result};});
 totals.getCell('A19').value='По каждому виду и способу платежа';totals.getRow(20).values=['Платёж','СП','Сумма, ₸','Способ платежа'];
 const keys=[...new Set(payments.filter(p=>!['УН','УР'].includes(p.sp)).map(p=>p.code+'|'+p.sp))].sort();
 keys.forEach((key,i)=>{const[code,sp]=key.split('|'),r=21+i;totals.getRow(r).values=[code+' '+(catalog.codes[code]?.name||'Неизвестный вид'),sp,null,SP[sp]?.[0]||'Проверить способ'];totals.getCell(r,3).value={formula:`ROUND(SUMIFS(${er},${br},"${code}",${fr},B${r}),2)`,result:Number(money(sum(payments.filter(p=>p.code===code&&p.sp===sp).map(p=>p.amount))))};});
 const summaryEnd=21+keys.length;
 if(!keys.length)totals.getCell('A21').value=payments.length?'Денежные платежи и зачёт отсутствуют; условные начисления — на листе «Платежи 47».':'Платежи не извлечены: итоги не определены';
 totals.columns=[{width:54},{width:22},{width:24},{width:46}];totals.getColumn(3).numFmt='#,##0.00';
 notes.addRows([['KEDEN44',generator],['Источник',data.filename],['Проверка извлечения',data.complete?'Замечаний к извлечению данных не найдено':'Есть замечания к извлечению данных'],['Товаров',data.items.length],['Замечания по этой ДТ',data.warnings.length?'См. строки ниже':'Нет'],...data.warnings.map(w=>['Проверить по PDF',w]),[],['Общая справка','Не является замечанием к этой ДТ. Наличие УН, ЗН и других способов платежа определяется только по строкам загруженной ДТ.'],['Способ платежа (СП)','СП не подтверждает фактическое списание денег или остаток задолженности.'],['Классификатор СП',data.source.sp],['Внутренний идентификатор','В выгрузке оставляется пустым.']]);notes.columns=[{width:28},{width:100}];
 if(m.correctionNumber)notes.addRow(['По данным КДТ',correctionNotice(m.correctionNumber)]);
 for(const ws of [sheet,raw,notes,totals]){ws.views=[{showGridLines:false}];ws.eachRow(row=>{row.height=24;row.eachCell(cell=>{if(!cell.font?.size)cell.font={name:'Arial',size:10};cell.alignment={...cell.alignment,vertical:'middle'};});});}
 if(m.correctionNumber)sheet.getRow(1).height=48;
 const costCount=data.items.filter(item=>costOf(item,catalog)).length;
 notes.addRows([[],['Расчёт по этой ДТ',`Рассчитано товаров: ${costCount} из ${data.items.length}. При неизвестных платежах или недостатке данных стоимость остаётся пустой.`],['База расчёта','Таможенная стоимость из графы 45 ДТ, в тенге. Курс повторно не применяется; транспорт из ДТС, включённый в графу 45, повторно не добавляется.'],['Стоимость без НДС','Графа 45 + платежи без НДС со СП ИУ, ВУ, ОП, ОЧ, РП и фактически уплаченной частью УМ.'],['Стоимость с НДС','Стоимость без НДС + НДС по тем же способам платежа. НДС также указан отдельно. Это расчётная сумма с НДС, а не подтверждение бухгалтерской себестоимости.'],['Исключения','УН, УР и ЗН не включаются. При РП оплаченная часть УМ того же платежа повторно не прибавляется. Отсрочка и рассрочка учитываются как обязательства, не как подтверждение оплаты.'],['Область применения','Упрощённая оценка по ДТ, в том числе при бесплатной поставке, а не оценка принятия к бухгалтерскому учёту. Не подтверждает оплату и не включает внешние расходы, отсутствующие в ДТ.'],['Цена по инвойсу','Фактурная стоимость в тенге и цена единицы по инвойсу пересчитаны по курсу графы 23 для справки. Для расчётной стоимости используется графа 45.'],['Макет отчёта','Нужен другой макет из данных ДТ? Пришлите пример в поддержку: https://t.me/keden44_monitor_bot?start=support']]);
 if(profile.id==='detailed')notes.addRow(['NTIN и GTIN','В используемом макете PDF ДТ поля NTIN и GTIN отсутствуют. Если эти коды нужны для складского учёта или загрузки в 1С, заполните соответствующие столбцы отчёта вручную.']);
 notes.addRow(['Страна происхождения','Русское название определяется по коду графы 34 каждого товара, по таможенному классификатору стран мира КГД. Страна отправления и общая страна из шапки его не заменяют. В конце подробного отчёта отдельно сохранён буквенный код.']);
 notes.addRow(['Классификатор стран',`${COUNTRY_CLASSIFIER.basis}. ${COUNTRY_CLASSIFIER.source}. Загружен ${COUNTRY_CLASSIFIER.retrievedAt}.`]);
 for(const item of data.items)if(!originCountryName(item.origin))notes.addRow(['Проверить страну происхождения',`Товар №${item.number}: ${item.origin?'код «'+item.origin+'» не найден в классификаторе':'не извлечён код графы 34'}. Название страны оставлено пустым.`]);
 notes.addRow(['Единицы измерения','Количество и наименование основной единицы берутся из графы 31; код определяется по классификатору МКЕИ. Неизвестная единица не угадывается. В конце нового отчёта добавлены справочные код и количество дополнительных единиц из графы 41 декларации: они могут понадобиться для учёта, но не заменяют основную единицу. При пустой графе 41 оба поля остаются пустыми.']);
 notes.addRow(['Справочники',`Единицы: ${catalog.unitSource||'не указан'}. Валюты ISO 4217: ${catalog.currencySource||'не указан'} (публикация ${catalog.currencyPublished||'не указана'}).`]);
 if(profile.id==='detailed')for(const item of data.items)if(item.unitName&&!quantityUnitCode(item.unitName,catalog))notes.addRow(['Проверить единицу',`Товар №${item.number}: «${item.unitName}» не сопоставлено с классификатором. Основной код единицы оставлен пустым.`]);
 if(m.currency&&!base.currencyCode)notes.addRow(['Проверить валюту',`Код валюты «${m.currency}» не найден в справочнике ISO 4217. Числовой код оставлен пустым.`]);
 notes.eachRow(row=>{row.height=48;row.eachCell(cell=>{cell.alignment={wrapText:true,vertical:'middle'};});});
 sheet.columns.forEach(c=>c.width=18);sheet.getColumn(profile.id==='detailed'?5:profile.id==='classic'?17:18).width=44;sheet.getRow(profile.headerRow).height=64;
 const originCodeColumn=profile.headers.indexOf('Буквенный код страны происхождения (графа 34 декларации)')+1;
 if(originCodeColumn)sheet.getColumn(originCodeColumn).width=28;
 const nameColumn=profile.id==='detailed'?5:profile.id==='classic'?17:18;
 const characteristicsColumn=profile.id==='detailed'?profile.headers.indexOf('Характеристики товара (графа 31)')+1:0;
 for(let r=profile.headerRow+1;r<=profile.headerRow+data.items.length;r++){const cell=sheet.getCell(r,nameColumn);cell.alignment={...cell.alignment,wrapText:true};const invoiceLines=profile.headers.reduce((max,h,c)=>/инвойс|г[ррафа. ]*44/i.test(h)?Math.max(max,String(sheet.getCell(r,c+1).text||'').split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/17)),0)):max,0);sheet.getRow(r).height=Math.max(36,Math.min(409,Math.max(Math.ceil(String(cell.value||'').length/38),invoiceLines)*13));}
 for(let c=0;c<profile.headers.length;c++)if(/инвойс|г[ррафа. ]*44/i.test(profile.headers[c]))sheet.getColumn(c+1).alignment={wrapText:true,vertical:'middle'};
 if(characteristicsColumn){
  sheet.getColumn(characteristicsColumn).width=72;
  for(let r=profile.headerRow+1;r<=profile.headerRow+data.items.length;r++){
   const cell=sheet.getCell(r,characteristicsColumn),row=sheet.getRow(r);
   cell.alignment={wrapText:true,vertical:'top'};
   row.height=Math.min(409,Math.max(row.height,Math.ceil(cell.text.length/60)*14+8));
  }
 }
 for(const[ws,r]of[[sheet,profile.headerRow],[raw,1],[totals,5],[totals,20]])ws.getRow(r).eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFE8EEF5'}};c.font={name:'Arial',size:10,bold:true};c.alignment={wrapText:true,vertical:'middle'};});
 raw.columns.forEach(c=>c.width=22);for(let r=21;r<summaryEnd;r++){totals.getRow(r).height=r>=21+keys.length?48:34;totals.getRow(r).eachCell(cell=>{cell.alignment={wrapText:true,vertical:'middle'};});}totals.getRow(6).font={name:'Arial',size:10,bold:true};
 return wb.xlsx.writeBuffer();
}
