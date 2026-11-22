const fs=require('fs');const S=process.argv[2];
const dec=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
const ss=fs.readFileSync(S+'/xl/xl/sharedStrings.xml','utf8');
const strs=[...ss.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>dec([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x=>x[1]).join('')));
const sh=fs.readFileSync(S+'/xl/xl/worksheets/sheet1.xml','utf8');
const want=['A','B','C','E','F','N','S','T','X'];const orders=[];
for(const rm of sh.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)){if(rm[1]==='1')continue;const o={};
  for(const cm of rm[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){if(!want.includes(cm[1]))continue;const v=/<v>([\s\S]*?)<\/v>/.exec(cm[3]||'');if(!v)continue;o[cm[1]]=/t="s"/.test(cm[2])?strs[+v[1]]:v[1];}
  orders.push({no:o.A,dt:o.B,store:o.C,ch:o.E||'미분류',amt:o.F,st:o.N||'',name:o.S,ph:(o.T||'').replace(/\D/g,''),inst:o.X||''});}
const n=p=>(p||'').replace(/\D/g,'');const nm=v=>v&&typeof v==='object'?v.name:(v||'');
const yw=JSON.parse(fs.readFileSync(S+'/yw_full.json')),skb=JSON.parse(fs.readFileSync(S+'/skb_full.json'));
const idx=new Map();const add=(p,l)=>{if(!p)return;(idx.get(p)||idx.set(p,[]).get(p)).push(l)};
for(const r of yw){const f=r.cellValuesByFieldId||{};add(n(f.fldJhTtp8uMVaC2UU),{base:'영원 TM A',owner:nm(f.fldIeckVj6avFQJLe),done:nm(f.fldUMp2SCnlcb5Csd),stage:nm(f.fldHyMoH3jAtmSJOs),inflow:f.fldlXZFkpEvJZovji||r.createdTime,follow:f.fldLxAzbbxbjCvV24||''})}
for(const r of skb){const f=r.cellValuesByFieldId||{};add(n(f.fldbnmvxehjROiU7F),{base:'SKB 영원 TM A',owner:nm(f.fldnC89ZCGUR6GqSo),done:nm(f.fldd1dH8O0oHM4uUy)||(f.fldz9BIdqOEuyA3XA?'설치완료':''),stage:nm(f.fldToJZ3WEfP8KTEx),inflow:f.fldrOltsd8uFrdaeX||r.createdTime,follow:f.fldvHmO1S0zbFOv88||''})}
const payOrders=orders.filter(o=>!o.st.startsWith('취소(설치전')&&o.st!=='입금 대기중');
const CONV=new Set(['결제 완료','설치완료']);
let matched=0,notIn=0;const out=[];const bucket={};
for(const o of payOrders){const ls=idx.get(o.ph);if(!ls){notIn++;continue}matched++;
  const conv=ls.some(l=>CONV.has(l.done)),open=ls.filter(l=>!l.done);
  const k=conv?'전환 처리됨':open.length?'진행 중(완료 상태 비어 있음)':'종료(실패·무효·기타)';bucket[k]=(bucket[k]||0)+1;
  if(!conv&&open.length){const l=open.sort((a,b)=>String(b.inflow).localeCompare(String(a.inflow)))[0];
    out.push({o,l,n:ls.length})}}
console.log('결제 주문',payOrders.length,'| Airtable에 없음',notIn,'| 매칭',matched,bucket);
const by={};out.forEach(x=>{const k=(x.l.owner||'미배정');by[k]=(by[k]||0)+1});console.log('진행 중 목록',out.length,by);
const byCh={};out.forEach(x=>byCh[x.o.ch]=(byCh[x.o.ch]||0)+1);console.log(byCh);
out.sort((a,b)=>(a.l.owner||'~').localeCompare(b.l.owner||'~')||String(b.o.dt).localeCompare(String(a.o.dt)));
const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
const head=['담당자','주문번호','주문일시','주문유입채널','주문상태','주문금액','고객명','휴대폰번호','매장명','Airtable 베이스','Airtable 진행 단계','Airtable 유입시간','팔로업 예정','매칭 리드 수'];
const lines=[head.map(q).join(',')];
for(const {o,l,n:cnt} of out)lines.push([l.owner||'미배정',o.no,o.dt,o.ch,o.st,o.amt,o.name,o.ph.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3'),o.store,l.base,l.stage,String(l.inflow).slice(0,16).replace('T',' '),String(l.follow).slice(0,10),cnt].map(q).join(','));
const dest=process.argv[3];fs.writeFileSync(dest,'\ufeff'+lines.join('\r\n'),'utf8');console.log('saved',dest);
