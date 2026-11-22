const fs=require('fs');const S=process.argv[2];
const dec=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
const ss=fs.readFileSync(S+'/xl/xl/sharedStrings.xml','utf8');
const strs=[...ss.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>dec([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x=>x[1]).join('')));
const sh=fs.readFileSync(S+'/xl/xl/worksheets/sheet1.xml','utf8');
const want=['A','B','C','E','F','N','S','T'];const orders=[];
for(const rm of sh.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)){if(rm[1]==='1')continue;const o={};
  for(const cm of rm[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){if(!want.includes(cm[1]))continue;const v=/<v>([\s\S]*?)<\/v>/.exec(cm[3]||'');if(!v)continue;o[cm[1]]=/t="s"/.test(cm[2])?strs[+v[1]]:v[1];}
  orders.push({no:o.A,dt:o.B,store:o.C,ch:(o.E||'').trim(),amt:o.F,st:o.N||'',name:o.S,ph:(o.T||'').replace(/\D/g,'')});}
const n=p=>(p||'').replace(/\D/g,'');const nm=v=>v&&typeof v==='object'?v.name:(v||'');
const yw=JSON.parse(fs.readFileSync(S+'/yw_full.json')),skb=JSON.parse(fs.readFileSync(S+'/skb_full.json'));
const idx=new Map();const add=(p,l)=>{if(!p)return;(idx.get(p)||idx.set(p,[]).get(p)).push(l)};
for(const r of yw){const f=r.cellValuesByFieldId||{};add(n(f.fldJhTtp8uMVaC2UU),{base:'영원 TM A',owner:nm(f.fldIeckVj6avFQJLe),done:nm(f.fldUMp2SCnlcb5Csd),stage:nm(f.fldHyMoH3jAtmSJOs),inflow:String(f.fldlXZFkpEvJZovji||r.createdTime||''),utm:f.fldr9SbgZUIbIhnY5||''})}
for(const r of skb){const f=r.cellValuesByFieldId||{};add(n(f.fldbnmvxehjROiU7F),{base:'SKB 영원 TM A',owner:nm(f.fldnC89ZCGUR6GqSo),done:nm(f.fldd1dH8O0oHM4uUy)||(f.fldz9BIdqOEuyA3XA?'(설치완료 체크)':''),stage:nm(f.fldToJZ3WEfP8KTEx),inflow:String(f.fldrOltsd8uFrdaeX||r.createdTime||''),utm:nm(f.fldVlstauqExCKcg0)})}
const OURS=['인바운드A','SKB'],want_base={'인바운드A':'영원 TM A','SKB':'SKB 영원 TM A'};
const out=[],cnt={};const byCh={};
for(const o of orders){const ours=OURS.includes(o.ch);const ls=idx.get(o.ph)||[];
  const withOwner=ls.filter(l=>l.owner);
  let pick=null;
  const rank=l=>(l.owner?2:0)+(want_base[o.ch]===l.base?1:0);
  if(ls.length)pick=ls.slice().sort((a,b)=>rank(b)-rank(a)||b.inflow.localeCompare(a.inflow))[0];
  let kase=null;
  if(ours){kase=!ls.length?'1. 영원 채널 · Airtable에 연락처 없음':withOwner.length?'2. 영원 채널 · Airtable 담당자 있음':'3. 영원 채널 · Airtable에 있으나 담당자 비어 있음'}
  else if(withOwner.length){kase='4. 다른 채널(또는 미분류) · 우리 담당자 표기'}
  if(!kase)continue;
  cnt[kase]=(cnt[kase]||0)+1;
  if(kase.startsWith('4.')){byCh[o.ch||'미분류']=(byCh[o.ch||'미분류']||0)+1}
  const match=!pick?'':ours?(want_base[o.ch]===pick.base?'일치':'베이스 불일치'):'';
  out.push([kase,o.no,o.dt,o.ch||'(빈 값)',o.st,o.amt,o.name,o.ph.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3'),o.store,pick?pick.owner||'(담당자 없음)':'',pick?pick.base:'',pick?pick.done||'(진행 중)':'',pick?pick.stage:'',pick?pick.inflow.slice(0,16).replace('T',' '):'',pick?pick.utm:'',match,ls.length]);}
out.sort((a,b)=>a[0].localeCompare(b[0])||String(a[9]).localeCompare(String(b[9]))||String(b[2]).localeCompare(String(a[2])));
console.log('정산 주문',orders.length,'목록',out.length);console.log(cnt);console.log('4번 케이스 정산 채널별',byCh);
const mism=out.filter(r=>r[15]==='베이스 불일치').length;console.log('영원 채널인데 Airtable 베이스 불일치',mism);
const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
const head=['케이스','주문번호','주문일시','정산 주문유입채널','주문상태','주문금액','고객명','휴대폰번호','매장명','Airtable 담당자','Airtable 베이스','Airtable 완료 상태','Airtable 진행 단계','Airtable 유입시간','UTM_source','채널·베이스 일치','매칭 리드 수'];
fs.writeFileSync(process.argv[3],'\ufeff'+[head,...out].map(r=>r.map(q).join(',')).join('\r\n'),'utf8');console.log('saved');
