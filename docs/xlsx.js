/* Leitura local de tabelas XLSX. Nunca avalia fórmulas ou endereços externos. */
async function lerXlsx(file, tipo='vendas') {
  const reject = message => { throw new Error(message) };
  const check = (ok,message='Planilha XLSX incompleta ou inválida.') => { if(!ok)reject(message) };
  check(file.size <= 6000000, 'Arquivo muito grande. Divida a planilha em partes menores.');
  const bytes = new Uint8Array(await file.arrayBuffer()), dv = new DataView(bytes.buffer);
  const u16 = i=>dv.getUint16(i,true), u32 = i=>dv.getUint32(i,true);
  const decode = b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
  let end = bytes.length-22;
  while(end>=0 && end>=bytes.length-65557 && u32(end)!==0x06054b50)end--;
  check(end>=0 && u32(end)===0x06054b50 && u16(end+10)<=1200,'Use XLSX sem senha ou CSV.');
  const files = new Map();
  for(let i=0,p=u32(end+16);i<u16(end+10);i++){
    check(u32(p)===0x02014b50 && !(u16(p+8)&1));
    const n=u16(p+28),name=decode(bytes.subarray(p+46,p+46+n));
    files.set(name,{method:u16(p+10),compressed:u32(p+20),size:u32(p+24),pos:u32(p+42)});
    p+=46+n+u16(p+30)+u16(p+32);
  }
  let remaining=16000000;
  async function xml(name){
    const part=files.get(name);
    check(part && u32(part.pos)===0x04034b50);
    const {method,compressed,size,pos}=part;
    check(size<=remaining && [0,8].includes(method),'Planilha muito complexa. Salve a aba como CSV.');
    remaining-=size;
    const start=pos+30+u16(pos+26)+u16(pos+28);
    check(start+compressed<=bytes.length);
    let data=bytes.subarray(start,start+compressed);
    if(method===8){
      check(typeof DecompressionStream==='function','Use CSV neste navegador.');
      const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const reader=stream.getReader(),out=new Uint8Array(size);
      let offset=0;
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        if(offset+value.length>size){await reader.cancel();reject('Tamanho de planilha inválido.')}
        out.set(value,offset);offset+=value.length;
      }
      check(offset===size);data=out;
    }
    check(data.length===size);
    const raw=decode(data);
    check(!/<!DOCTYPE|<!ENTITY/i.test(raw));
    const doc=new DOMParser().parseFromString(raw,'application/xml');
    check(!doc.getElementsByTagName('parsererror').length);
    return doc;
  }
  const all=(el,t)=>Array.from(el.getElementsByTagNameNS('*',t));
  const text=el=>all(el,'t').map(x=>x.textContent).join('');
  const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const book=await xml('xl/workbook.xml'), rel=await xml('xl/_rels/workbook.xml.rels');
  const sheets=all(book,'sheet').filter(s=>!['hidden','veryHidden'].includes(s.getAttribute('state')));
  const matches={estoque:['estoque','produtos'],servicos:['servicos'],contas:['contas','despesas','financeiro'],vendas:['vendas'],clientes:['clientes'],fornecedores:['fornecedores']};
  const selected=sheets.find(s=>(matches[tipo]||[tipo]).includes(norm(s.getAttribute('name')))) || (sheets.length===1?sheets[0]:null);
  check(selected,'Há várias abas. Renomeie a aba desejada para '+tipo+' ou envie somente essa aba.');
  const ref=selected.getAttribute('r:id')||Array.from(selected.attributes).find(x=>x.localName==='id')?.value;
  const link=all(rel,'Relationship').find(x=>x.getAttribute('Id')===ref);
  check(link && !link.hasAttribute('TargetMode'));
  const target=link.getAttribute('Target').replace(/^\/|^\.\//,'');
  check(/^(xl\/)?worksheets\/[\w.-]+\.xml$/.test(target));
  const sheet=await xml(target.startsWith('xl/')?target:'xl/'+target);
  const shared=files.has('xl/sharedStrings.xml')?all(await xml('xl/sharedStrings.xml'),'si').map(text):[];
  const rows=[];
  for(const row of all(sheet,'row')){
    const cells=[];
    for(const c of all(row,'c')){
      const v=all(c,'v')[0]?.textContent||'',type=c.getAttribute('t');
      check(!all(c,'f').length,'A planilha contém fórmulas. Cole apenas os valores antes de importar.');
      check(type!=='e','Corrija as células com erro no Excel.');
      const value=type==='s'?shared[Number(v)]:type==='inlineStr'?text(c):v;
      if(value===undefined||!String(value).trim())continue;
      const letters=(c.getAttribute('r')||'').match(/^[A-Z]+/)?.[0];
      const col=letters?[...letters].reduce((n,ch)=>26*n+ch.charCodeAt(0)-64,0)-1:cells.length;
      check(col<128,'Use no máximo 128 colunas.');
      while(cells.length<=col)cells.push('');
      cells[col]=String(value).trim();
    }
    if(cells.length)rows.push(cells);
  }
  if(/^GiroZelo\s*\//i.test((rows[0]?.[0]||'').trim()))rows.splice(0,2);
  check(rows.length>1,'A aba selecionada precisa de cabeçalho e dados.');
  const start1904=['1','true'].includes(all(book,'workbookPr')[0]?.getAttribute('date1904'));
  const dates=rows[0].map(h=>/^(data|vencimento|prazo|validade)/.test(norm(h)));
  for(const row of rows.slice(1)){
    check(row.length<=rows[0].length,'Há valores em colunas sem cabeçalho.');
    while(row.length<rows[0].length)row.push('');
    row.forEach((v,i)=>{
      if(dates[i] && /^\d{4,5}(\.\d+)?$/.test(v))
        row[i]=new Date((Math.floor(+v)-(start1904?24107:25569))*86400000).toISOString().slice(0,10);
    });
  }
  return rows;
}
