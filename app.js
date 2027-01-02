"use strict";
let FIRST='2025-01-03',cards={},requestNumber=0
function ordinal(n){return n+([11,12,13].includes(n%100)?'th':({1:'st',2:'nd',3:'rd'}[n%10]||'th'))}
function voteURL([c,date,i]){
 const year=date.slice(0,4),k=year%2?1:2,n=Math.floor((year-1787)/2);
 return c==='H'?'https://clerk.house.gov/evs/'+year+'/roll'+String(i).padStart(3,'0')+'.xml':'https://www.senate.gov/legislative/LIS/roll_call_votes/vote'+n+k+'/vote_'+n+'_'+k+'_'+String(i).padStart(5,'0')+'.htm'
}
function billURL(id,b,n=Math.floor((Number(b[1].slice(0,4))-1787)/2)){return 'https://www.congress.gov/bill/'+ordinal(n)+'-congress/'+(id[0]==='H'?'house':'senate')+'-bill/'+b[0]}
function today(){
 const d=new Date()
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function seat(id,m){return (id[0]==='H'?'House':'Senate')+' · '+({D:'Democrat',R:'Republican',I:'Independent'}[m.party]||m.party)+' · '+m.state+(id[0]==='H'?'-'+(m.district||'AL'):'')}
let db,ids,submitted=false,page=0,chamber='',compare='',view=[],period=FIRST;
const el=id=>document.getElementById(id),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')
const states=Object.fromEntries('AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming|DC District of Columbia|PR Puerto Rico|VI Virgin Islands|AS American Samoa|GU Guam|MP Northern Mariana Islands'.split('|').map(s=>[s.slice(0,2),s.slice(3)]));
const person=id=>Object.hasOwn(incoming,id)?incoming[id]:db.m[id]
function near(a,b){
 if(a.length<4||b.length<4||Math.abs(a.length-b.length)>2)return false
 const rows=[Array.from({length:b.length+1},(_,i)=>i)]
 for(let i=1;i<=a.length;i++){
  const row=rows[i]=[i]
  for(let j=1;j<=b.length;j++){
   row[j]=Math.min(rows[i-1][j]+1,row[j-1]+1,rows[i-1][j-1]+Number(a[i-1]!==b[j-1]))
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],rows[i-2][j-2]+1)
  }
 }
 return rows[a.length][b.length]<=(Math.min(a.length,b.length)>=8?2:1)
}
function surname(id,q){
 const m=person(id),parts=q.trim().split(/[ ,]+/).map(normalize).filter(Boolean)
 if(!parts.length||/\d/.test(q))return false
 const last=normalize(m.last),first=normalize(m.name.split(' ')[0])
 return [parts[0],parts.at(-1)].some(x=>(x===last||near(x,last))&&
 (parts.length===1||parts.some(y=>y!==x&&(first.startsWith(y)||near(y,first)))))
}
function matches(id,query){
 const m=person(id),s=m.state,t=normalize(query),d=s+m.district;
 if(t==='aoc')return id==='HO000172';
 if(/^\d{5}$/.test(t))return (db.z[t]||[]).some(z=>id[0]==='S'?z.slice(0,2)===s:z===d);
 if(states[t.toUpperCase()])return s===t.toUpperCase();
 const dist=t.match(/^([a-z]+)0*(\d+)$/);
 if(dist)return id[0]==='H'&&[normalize(s),normalize(states[s]||'')].includes(dist[1])&&+dist[2]===m.district;
 return [...(m.aliases||[]),m.name,m.name.split(' ')[0]+m.last,m.last,states[s]||'',id.slice(1)].some(x=>normalize(x).includes(t))
}
function home(){
 if(!db)return;
 el('homePage').hidden=false;el('card').hidden=true;el('card').replaceChildren();directory();
}
function directory(){
 if(!db)return;
 const q=el('q').value,party=el('party').value;
 el('results').hidden=!submitted||!normalize(q);
 if(el('results').hidden){el('rows').replaceChildren();el('pager').replaceChildren();return}
 const pool=ids.filter(id=>id!==compare&&(!compare||!incoming[id])&&(!chamber||id[0]===chamber)&&(!party||person(id).party===party));
 const found=pool.filter(id=>matches(id,q)).sort((a,b)=>Number(normalize(person(b).last)===normalize(q))-Number(normalize(person(a).last)===normalize(q)))
 const similar=pool.filter(id=>!found.includes(id)&&surname(id,q))
 if(normalize(q).length>=4)found.push(...similar)
 el('results').dataset.suggested=String(similar.length>0)
 
 const end=Math.max(0,Math.ceil(found.length/12)-1);page=Math.min(page,end);
 el('tabs').innerHTML=['','H','S'].map((c,i)=>'<button class="'+(chamber===c?'on':'')+'" aria-pressed="'+(chamber===c)+'" onclick="chamber=\''+c+'\';resetPage()">'+['All','House','Senate'][i]+'</button>').join('');
 el('count').innerHTML=(compare?'Compare with '+esc(db.m[compare].name)+' <button onclick="compare=\'\';resetPage()">Cancel</button> · ':'')+found.length+(found.length===1?' record':' records')+(similar.length?' · Includes possible surname matches. Check name and state.':'')+(/^\d{5}$/.test(q.trim())?' · Approximate ZIP area, may include multiple districts':'');
 el('rows').innerHTML=found.length?'<div class="row head"><span>Legislator</span><span>Chamber</span><span>Report</span></div>'+found.slice(page*12,page*12+12).map(id=>{
  const m=person(id),url='#'+(compare?compare+',':'')+id+(compare&&period!==FIRST?'/'+period:''),initials=m.name[0]+m.last[0];
  return '<div class=row><div class=person><div class="avatar '+m.party+'">'+esc(initials)+'</div><div><a href="'+url+'">'+esc(m.name)+'</a><small>'+(m.status?esc(m.status)+' · ':'')+esc(seat(id,m).split(' · ').slice(1).join(' · '))+'</small></div></div><span>'+(id[0]==='H'?'House':'Senate')+'</span><button onclick="location.hash=\''+url+'\'">'+(compare?'Compare':m.status?'Profile':'Scorecard')+'</button></div>'
 }).join(''):'<div class=empty>No matching records in this snapshot. <button onclick="clearFilters()">Clear search</button></div>';
 el('pager').innerHTML='<span class=muted>Select a name to open the report.</span>'+(end?'<div><button onclick="move(-1)" '+(!page?'disabled':'')+'>Previous</button> &nbsp; '+(page+1)+' / '+(end+1)+' &nbsp; <button onclick="move(1)" '+(page===end?'disabled':'')+'>Next</button></div>':'')
}
function move(n){page+=n;directory();el('tabs').scrollIntoView()}
function resetPage(){page=0;directory()}
function clearFilters(){
 submitted=false;el('q').value=el('party').value=chamber='';resetPage();hint()
}
function newSearch(){compare='';clearFilters();location.hash='';home();el('q').focus()}
function hint(){
 el('message').textContent=compare?'Choose another legislator to compare with '+db.m[compare].name:db?'Search by last name, partial name, state, district or ZIP code.':'Loading public records…'
}
el('q').oninput=()=>{submitted=normalize(el('q').value).length>=3;chamber=el('party').value='';resetPage();hint()};
el('party').onchange=resetPage;
el('search').onsubmit=e=>{
 e.preventDefault();if(!db)return;
 if(!normalize(el('q').value)){el('message').textContent='Enter a name or location to search.';return}
 submitted=true;resetPage();const a=el('rows').querySelectorAll('a');
 if(a.length===1&&el("results").dataset.suggested!=="true")location.hash=a[0].hash;else el('results').scrollIntoView()
}
function detail(b){
 const a=b[8]
 if(!a)return ''
 return ' · Congress.gov · '+[a.area,a.date&&a.action?a.date+' '+a.action:'',a.versions+' text versions',a.amendments+' amendments',...a.reports].filter(Boolean).join(' · ')
}
function research(id,s){
 const rows=s.portfolio.filter(([b])=>b[8]?.reports.length||b[8]?.floor?.length)
 if(!rows.length)return ''
 return '<details><summary>Committee reports and floor references ('+rows.length+' bills)</summary><p>These sources concern bills this member sponsored or cosponsored. They do not establish an individual position.</p>'+rows.map(([b])=>{
  const a=b[8],url=billURL(id,b,db.congress)
  return '<a target="_blank" rel="noopener" href="'+url+'/all-actions">'+esc((id[0]==='H'?'H.R. ':'S. ')+b[0]+' · '+(a.reports.join(', ')||b[2]))+'</a>'+(a.floor||[]).filter(([date])=>date>=period&&date<=today()).map(([date,pages])=>'<a target="_blank" rel="noopener" href="https://www.govinfo.gov/app/details/CREC-'+date+'">'+esc(date+' · '+pages)+'</a>').join('')
 }).join('')+'</details>'
}
function evidence(id,k,filter=''){
 const s=cards[id],box=el(id+k),bill=k==='effectiveness';
 let list
 if(k==='representation')list=s.v.filter(([i])=>s.rolls[i][6]&&(!filter||s.rolls[i][6]===filter)).map(([i,v,x,topic,scored])=>[s.rolls[i][1],voteURL(s.rolls[i]),s.rolls[i][6]+(s.rolls[i][7]==='Congress.gov'?' · Congress.gov':'')+' · Roll '+s.rolls[i][2]+' · '+v+' · '+(scored?'Scored':'Context only'),(topic?topic+' / ':'')+s.rolls[i][3]])
 else if(k==='consistency'&&s.pledges.length){
  const pairs=s.pledges.filter(t=>!filter||!t.agrees).sort((a,b)=>b.voteDate.localeCompare(a.voteDate))
  box.innerHTML=pairs.map(t=>'<section><strong>'+esc(t.issue)+' · '+(t.agrees?'Aligned':t.origin==='estimate'?'Different':'Departure')+'</strong>'+
   '<a target="_blank" rel="noopener" href="'+esc(t.record)+'">'+esc(t.statementDate)+' · '+esc(t.sourceLabel||'Congressional Record')+' · '+(t.position==='Yea'?'Yes':'No')+'</a>'+
   (t.url!==t.record?'<a target="_blank" rel="noopener" href="'+esc(t.url)+'">Statement source</a>':'')+
   '<a target="_blank" rel="noopener" href="'+esc(t.rollURL)+'">'+esc(t.voteDate)+' · Roll '+t.roll+' · '+esc(t.vote)+'<small>'+esc(s.rolls[t.i][3])+'</small></a></section>').join('')||'<p>All pairs aligned in this sample.</p>'
  box.innerHTML+=research(id,s)
  return
 }
 else if(k==='consistency'){box.innerHTML=research(id,s)||'<p>No matching records in this period.</p>';return}
 else if(k==='productivity')list=s.b.filter(b=>!filter||b[6]+b[7]>0).map(b=>{
 const code='BILLS-'+(db.congress||119)+(id[0]==='H'?'hr':'s')+b[0]+(id[0]==='H'?'ih':'is');
 return [b[1],b[8]?billURL(id,b,db.congress)+'/text':'https://www.govinfo.gov/app/details/'+code,b[6]<0?'Text unavailable':b[6]+b[7]===0?'Excluded':(b[6]+b[7])+' extracted words',b[2]+detail(b)]
 })
 else list=bill?s.portfolio.filter(([b,d,role,law])=>!filter||(filter==='law'?law:role===filter)).map(([b,d,role,law])=>[d,billURL(id,b,db.congress||119),role+' · '+(id[0]==='H'?'H.R. ':'S. ')+b[0]+(law?' · Law '+b[3]:''),b[2]+detail(b)]):s.v.filter(([i,v,x])=>k==='attendance'?(!filter||v==='Not Voting'||s.proxy.has(i)):x>=0&&(!filter||x===1)).map(([i,v,x])=>{
  const r=s.rolls[i];return [r[1],voteURL(r),'Roll '+r[2]+' · '+v+(s.proxy.has(i)?' · Proxy absence':'')+(k==='collaboration'?' · '+(x?'Cross-party':'With party')+' · D '+(r[4]>0?'yes':'no')+' / R '+(r[5]>0?'yes':'no'):''),r[3]]
 });
 box.innerHTML=list.sort((a,b)=>b[0].localeCompare(a[0])).map(([d,url,tag,title])=>'<a href="'+url+'" target=_blank rel=noopener><small>'+esc(d+' · '+tag)+'</small>'+esc(title)+'</a>').join('')||'<p>No matching records in this period.</p>'
}
function sources(id,i){
 const entry=cards[id].reviews?.[i===6?'J':'ethics'];
 const links=i===5?(cards[id].geoSources||[]).map((u,j)=>[['ACS median','ACS quintiles','ACS poverty','ACS insurance','BLS wages'][j],u]):i>5?(entry?.links||[]):[];
 return links.length?'<div class=sources>'+links.map(([text,u])=>'<a target="_blank" rel="noopener" href="'+esc(u)+'">'+esc(text)+'</a>').join('')+'</div>':''
}
function legalDetails(c){
 if(!c.evidence_confidence)return ''
 const civil='pending_litigation' in c;
 const pending=civil?c.pending_litigation:c.pending_adjudication;
 return '<div class="review"><div>Evidence confidence <b>'+c.evidence_confidence+'</b></div><div>Pending '+(civil?'litigation':'adjudication')+' <b>'+(pending?'Yes':c.default_grade?'Undetermined':'None in reviewed records')+'</b></div><div>Qualifying records <b>'+c.qualifying_records+'</b></div></div>'+
 (c.context||[]).map(x=>'<p><strong>'+esc(x.date+' · '+x.reason)+' · Not scored</strong><br>'+esc(x.note)+' <a target="_blank" rel="noopener" href="'+esc(x.url)+'">Source</a></p>').join('')+
 '<p><strong>Member archive searches</strong><br>'+(c.archive_checks?.length?c.archive_checks.map(a=>esc(a.label)+' · '+(a.checked?'Last checked '+esc(a.checked)+(a.page?' · Page '+esc(a.page):'')+' · '+esc(a.count)+' results returned':'No completed check')+(a.retry?' · Refresh unavailable':'')).join('<br>'):'Awaiting a scheduled check for this member.')+'<br>Results are publications, not confirmed cases. Each query returns up to 50 results.</p>'+
 (c.index_checks?.length?'<details><summary>General screening · '+c.index_checks.length+' publication feeds</summary><p>These counts cover published items screened. They do not count cases involving this member. Source dates show when each feed was last checked.</p>'+c.index_checks.map(x=>'<p><a target="_blank" rel="noopener" href="'+esc(x.url)+'">'+esc(x.source)+'</a> · '+x.count+' items · '+esc(x.from)+' to '+esc(x.through)+' · checked '+esc(x.checked)+(x.retry?' · refresh pending':'')+'</p>').join('')+'</details>':'')+
 c.records.map(e=>'<p><a target="_blank" rel="noopener" href="'+esc(e.url)+'">'+esc([(e.dateType==='publication'?'Reported ':'')+e.date,e.jurisdiction,e.authority,e.id].join(' · '))+'</a><br>'+esc(e.description)+' · '+esc(e.outcome.replaceAll('_',' '))+(e.pending?' · Nonfinal':'')+(/^https?:\/\//i.test(e.corroboration)?' · <a href="'+esc(e.corroboration)+'">Supporting record</a>':'')+'</p>').join('')
}
function panel(id){
 const r=cards[id].result,m=db.m[id];
 return '<article class=block><div class=tag>ELECSCORE · TODAY &nbsp; '+esc(r.report_date)+'</div><h1>'+esc(m.name)+'</h1><p>'+esc(seat(id,m))+' · '+ordinal(db.congress||119)+' Congress · Legislative period '+period+' to '+r.records_through+'</p><p class=coverage>'+esc(coverage(db,id[0]))+'</p>'+Object.entries(r.categories).map(([k,c],i)=>{
 const has=i<6&&c.score!==null,opts=i===5?['All topics','Health','Labor and Employment','Taxation']:i===3?['All bills','Enacted','Sponsor','Cosponsor']:['All records',i===0?'Missed only':i===1?'Cross-party only':i===2?'Differences only':'Text counted'];
 const warning=c.default_grade&&c.evidence_confidence==='LIMITED'
 const mark=warning?'<span class="defaultGrade">Incomplete review<small>Default · '+esc(c.score)+'% '+esc(c.grade)+'</small></span>':c.score===null?(i===2?'<small>No comparable actions</small>':'<small>Insufficient evidence</small>'):'<span class=badge><span>'+esc(c.score)+'%</span><b>'+esc(c.grade)+'</b></span>';
 const detail=has?'<select aria-label="Filter '+k+'" onchange="evidence(\''+id+'\',\''+k+'\',this.value)">'+opts.map((o,j)=>'<option value="'+(!j?'':i===5?o:i===3&&j===1?'law':o)+'">'+o+'</option>').join('')+'</select><div class=evidence id="'+id+k+'"></div>':'';
 const basis=i===1&&c.score!==null?' · '+c.basis:i===5?' · ±5%':c.score!==null&&c.basis?c.basis:'';
 return '<details '+(c.notice?'open ':'')+(has?'ontoggle="if(this.open&&!this.dataset.loaded){evidence(\''+id+'\',\''+k+'\');this.dataset.loaded=1}"':'')+'><summary><span>'+esc(c.label)+(basis?'<em class=basis>'+esc(basis.replace(/^ · /,''))+'</em>':'')+'</span>'+mark+'</summary>'+legalDetails(c)+'<p>'+esc(c.analysis)+'</p>'+sources(id,i)+detail+'</details>'
 }).join('')+'<div class=export><button onclick="downloadReport(\''+id+'\')">Download report JSON</button></div></article>'
}
function downloadReport(id){
 const payload=incoming[id]?{report_date:today(),...incoming[id]}:cards[id].result;
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));a.download='ELECSCORE-'+db.congress+'-'+id+'-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function incomingProfile(id){
 const m=incoming[id],term=new Date(m.termStart+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
 el('card').innerHTML=`<div class=actions><button onclick="location.hash=''">Back to search</button><button onclick="share(this)">Copy link</button><button onclick="window.print()">Print / PDF</button></div>
 <article class="block incoming"><div class=tag>ELECSCORE · TODAY ${today()} · INCOMING MEMBER</div>
 <h1>${esc(m.name)}</h1><p>${esc(m.status)} · ${esc(m.stateName)} · ${esc(m.partyName)} Party</p>
 <h2>${esc(m.office)} · ${m.congress}th Congress</h2>
 <p>Term begins ${term}. Profile dated ${esc(m.asOf)}.</p>
 <p class=estimate>This member had no congressional service in the 119th Congress. Voting and legislative grades do not apply to this period.</p>
 <h3>Sources</h3><div class=sources>${m.sources.map(([text,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(text)+'</a>').join('')}</div>
 <button onclick="downloadReport('${id}')">Download profile JSON</button></article>`;
 window.scrollTo(0,0)
}
// Load source coverage and dated notices only after a report is requested.
// No search term or member ID is sent to a publisher.
let publicationCache
async function lookupSources(){
 const file=catalog?.publicationFile,key=vault
 if(!file)return null
 try{
  publicationCache??=unseal(file,key)
  const data=await publicationCache
  if(!Array.isArray(data.notices)||!Array.isArray(data.coverage))return null
  return data
 }catch{publicationCache=null;return null}
}
function memberEvidence(result,id,publications){
 const {categories}=result
 const legal=categories.legal_conduct
 const inPeriod=date=>date<=legal.records_through
 for(const c of [legal,categories.civil_litigation]){
  const history=publications?.archiveChecks?.[id.slice(1)]
  c.archive_checks=(c===legal?['doj','news']:['news']).map(key=>history?.[key]).filter(Boolean)
  c.publications_checked=publications?.checked||null
  const relevant=(publications?.coverage||[]).filter(f=>!['S','H'].includes(f.kind)||(c===legal&&id.startsWith(f.kind)))
  for(const f of relevant){
   const days=Object.keys(f.dates).filter(inPeriod).sort()
   if(!days.length)continue
   c.index_checks.push({source:f.label,url:f.url,checked:f.checked.slice(0,10),retry:!!f.retry,count:days.reduce((sum,d)=>sum+f.dates[d],0),from:days[0],through:days.at(-1)})
  }
  if(!publications)c.analysis+=' Additional publication checks are unavailable for this lookup.'
  else if(publications.stats.unavailable)c.analysis+=' Some publication feeds could not be refreshed. Check the individual source dates.'
  if(c.default_grade)c.basis='LIMITED · Default grade only. No clean record established.'
 }
 for(const o of publications?.notices||[]){
  if(o.id.slice(1)!==id.slice(1)||!inPeriod(o.date)||legal.context.some(x=>x.url===o.url))continue
  legal.context.push({date:o.date,note:o.note,url:o.url,reason:o.source+(o.archived?' · Archived':'')})
 }
 for(const c of [legal,categories.civil_litigation]){
  c.context.sort((a,b)=>b.date.localeCompare(a.date))
  const current=c.context.filter(x=>inPeriod(x.date))
  if(current.length){
   c.notice=current.some(x=>/investigation|reviewing a referral/i.test(x.note)&&/denied/i.test(x.note))?'Investigation reported · Allegations denied':current.some(x=>x.url.includes('ethics.'))?'Ethics correspondence on file':'Additional source records'
   c.basis=c.notice+' · Context only'+(c.default_grade?' · Default grade does not establish a clean record':' · '+c.basis)
  }
  c.basis='Lifetime through '+c.records_through+' · '+c.basis
  result.data_sources_used.push(...c.context.map(x=>x.url),...c.index_checks.map(x=>x.url))
 }
 result.data_sources_used=[...new Set(result.data_sources_used)]
}
async function getCard(data,id,start,sources=lookupSources()){
 const [pack,publications]=await Promise.all([openPeriod(data.periods[start]),sources])
 const src=pack.cards[id]
 const card={...src,rolls:pack.rolls,result:{...src.result,report_date:today(),data_sources_used:src.result.data_sources_used.map(i=>pack.sources[i])},b:src.b.map(i=>pack.bills[i]),portfolio:src.portfolio.map(([i,...rest])=>[pack.bills[i],...rest])}
 card.result.categories={...src.result.categories}
 for(const key of ['legal_conduct','civil_litigation'])card.result.categories[key]=structuredClone(src.result.categories[key])
 memberEvidence(card.result,id,publications)
 card.pledges=card.result.categories.consistency.records
 card.proxy=new Set(card.proxy)
 return card
}
async function route(){
 const token=++requestNumber;cards={}
 if(!db)return;
 const [fragment,p]=location.hash.slice(1).split('/');period=p==='2'&&db.congress===119?'2026-01-01':/^\d{4}-\d\d-\d\d$/.test(p)&&p>=FIRST&&p<=db.date&&Number.isFinite(Date.parse(p))&&new Date(p).toISOString().startsWith(p)?p:FIRST;
 if(!Object.hasOwn(db.periods,period))period=FIRST
 if(Object.hasOwn(incoming,fragment)){
  compare='';view=[];el('homePage').hidden=true;el('card').hidden=false;return incomingProfile(fragment)
 }
 view=[...new Set(fragment.split(',').filter(id=>Object.hasOwn(db.m,id)))].slice(0,2);
 if(!view.length)return home();if(!location.search)history.replaceState(null,'','?term='+db.congress+location.hash);
 compare='';el('homePage').hidden=true;el('card').hidden=false;
 el('card').textContent='Unlocking scorecard…'
 try{
  const sources=lookupSources()
  const results=await Promise.all(view.map(id=>getCard(db,id,period,sources)))
  if(token!==requestNumber)return
  view.forEach((id,i)=>cards[id]=results[i])
 }catch{
  if(token===requestNumber)el('card').innerHTML='<p>Scorecard unavailable. <button onclick="route()">Retry</button> <a href="#">Back to search</a></p>'
  return
 }
 el('card').innerHTML='<div class=actions><button onclick="location.hash=\'\'">Back to search</button><label class=start>Period <select id=periodChoice>'+Object.keys(db.periods).map(d=>'<option value="'+d+'" '+(d===period?'selected':'')+'>'+(d===FIRST?'Full term':'From '+d)+'</option>').join('')+'</select></label><button onclick="startCompare()">Compare</button><button onclick="share(this)">Copy link</button><button onclick="window.print()">Print / PDF</button></div><div class=cards>'+view.map(panel).join('')+'</div>';
 el('periodChoice').onchange=e=>location.hash=view.join(',')+'/'+e.target.value
 if(view.length===1)crossPicker()
 window.scrollTo(0,0)
}
function startCompare(){compare=view[0];clearFilters();location.hash='';home();el('q').focus()}
async function share(btn){if(!location.search)history.replaceState(null,'','?term='+db.congress+location.hash);try{await navigator.clipboard.writeText(location.href);btn.textContent='Link copied'}catch{prompt('Copy this scorecard link',location.href)}}
const termYear=n=>1787+2*n
function activeTerm(time=new Date()){
 const n=Math.floor((time.getUTCFullYear()-1787)/2)
 return n-Number(+time<Date.UTC(termYear(n),0,3,17))
}
const termLabel=n=>ordinal(n)+' Congress · '+termYear(n)+'–'+(termYear(n)+1)
function coverage(data,c){
 const n=data.congress||119
 if(n===118)return 'Partial roll calls · '+[...c||'HS'].map(k=>(k==='H'?'House ':'Senate ')+data.counts[k]+' of '+data.limits[k].reduce((a,b)=>a+b,0)).join(' · ')+'. Vote-based grades use this sample.'
 const status=data.checks||{}
 const checks=[...c||'HS'].map(k=>(k==='H'?'House':'Senate')+' rolls '+(status[k+'votes']||(n===119?'2026-12-30':'pending'))+' · bills '+(status[k+'bills']||(n===119?'2026-12-30':'pending')))
 return checks.join('  /  ')+(data.official?' · Congress.gov checked '+data.official.date+' · '+data.official.missing+' roster IDs awaiting mapping':'')+(data.congressFeed?' · Congress.gov bill details '+data.congressFeed.total.toLocaleString()+' of '+data.billCount.toLocaleString()+' · Last run '+data.congressFeed.attempt.slice(0,16).replace('T',' ')+' UTC · '+data.congressFeed.deferred+' deferred':'')+(data.disputes?' · GovInfo differences under review':'')+(n>119?' · Text and policy reviews pending.':'')
}
async function loadTerm(n){
 if(!catalog.terms[n])throw Error('Term pending')
 return catalog.terms[n]
}
function options(except){
 let html=''
 for(const n of Object.keys(catalog.terms).map(Number).sort((a,b)=>b-a))if(n!==except)html+='<option value="'+n+'">'+termLabel(n)+(n===activeTerm()?' · Current':'')+'</option>'
 return html
}
function crossPicker(){
 const host=document.createElement('div')
 host.className='cross'
 host.innerHTML='<label>Compare this member across terms <select id=otherTerm><option value="">Select Congress</option>'+options(db.congress)+'</select></label><div id=crossTable aria-live=polite></div>'
 el('card').querySelector('.actions').after(host)
 const picker=el('otherTerm'),target=el('crossTable'),id=view[0]
 picker.onchange=async()=>{
  const n=+picker.value
  target.textContent=n?'Loading earlier records…':''
  if(!n)return
  try{
   const other=await loadTerm(n)
   if(+picker.value!==n)return
   const key=[id,(id[0]==='H'?'S':'H')+id.slice(1)].find(k=>other.m[k])
   if(!key){target.textContent='No record for this member in the selected Congress.';return}
   const [a,b]=(await Promise.all([period===FIRST?cards[id]:getCard(db,id,FIRST),getCard(other,key,termYear(n)+'-01-03')])).map(c=>c.result)
   if(+picker.value!==n)return
   const cell=c=>c.default_grade&&c.evidence_confidence==='LIMITED'?(c.notice?esc(c.notice)+' · ':'')+'Incomplete review · Default 100% A':c.score===null?'No score':esc(c.score)+'% '+esc(c.grade)+(c.estimated?' · Estimate':'')+(c.evidence_confidence?' · '+c.evidence_confidence:'')
   target.innerHTML='<p>Full terms through '+a.records_through+' and '+b.records_through+'. Legal Conduct and Civil Litigation use the same lifetime history through '+a.categories.legal_conduct.records_through+' in both columns.</p><table><thead><tr><th>Category</th><th>'+ordinal(db.congress)+'</th><th>'+ordinal(n)+'</th></tr></thead><tbody>'+Object.keys(a.categories).map(k=>'<tr><th>'+esc(a.categories[k].label)+'</th><td>'+cell(a.categories[k])+'</td><td>'+cell(b.categories[k])+'</td></tr>').join('')+'</tbody></table><p>'+esc(coverage(other,key[0]))+' LIMITED legal defaults may reflect missing searches.</p><a href="?term='+n+'#'+key+'">Open '+termLabel(n)+' scorecard</a>'
  }catch{target.textContent='Records for this term are not available yet.'}
 }
}
async function start(){
 const params=new URLSearchParams(location.search),current=Math.max(...Object.keys(catalog.terms))
 const selected=+params.get('term'),n=catalog.terms[selected]?selected:(location.hash&&current>119?119:current)
 const picker=el('termPicker')
 picker.innerHTML=options();picker.value=n
 picker.onchange=()=>switchTerm(picker.value)
 el('termTitle').textContent='U.S. CONGRESS   /   '+termYear(n)+'–'+(termYear(n)+1)
 FIRST=termYear(n)+'-01-03';period=FIRST
 incoming=n===119?catalog.elected:{}
 el('govLink').href='https://www.govinfo.gov/bulkdata/BILLSTATUS/'+n
 try{
  db=await loadTerm(n)
  if(!Object.keys(db.z||{}).length){db.z={};el('q').placeholder='Name, state or district'}
  ids=[...Object.keys(db.m),...Object.keys(incoming)].sort((a,b)=>person(a).last.localeCompare(person(b).last))
  if(!selected&&location.hash)history.replaceState(null,'','?term='+n+location.hash)
  el('go').disabled=false;hint()
  el('stamp').textContent='Snapshot · '+db.date
  el('coverage').hidden=true;el('coverage').textContent=''
  el('scope').textContent=termLabel(n)+' · '+Object.keys(db.m).length+' member records, '+db.rollCount.toLocaleString()+' roll calls and '+db.billCount.toLocaleString()+' bills. '+coverage(db)
  window.onhashchange=route;route()
 }catch{
  el('message').innerHTML='Records for this Congress are pending or temporarily unavailable. <a href="?term='+(n>118?n-1:119)+'">Open '+termLabel(n>118?n-1:119)+'</a>'
  el('scope').textContent='No snapshot available for '+termLabel(n)+'.'
 }
}

if(typeof location!=='undefined'){
 const initial=activeTerm()
 setInterval(()=>{
  if(activeTerm()!==initial){
   if(!location.search&&!location.hash)location.reload()
   else if(!el('rollover')){
    const link=document.createElement('a')
    link.id='rollover';link.href='/';link.textContent='Open '+termLabel(activeTerm())
    document.querySelector('main').prepend(link)
   }
  }
 },60000)
}

let vault,catalog,incoming={},lastFile,lastPack
const encryptedFiles=new Map()
async function bytes(name){
 if(encryptedFiles.has(name))return encryptedFiles.get(name)
 const res=await fetch(name,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
 if(!res.ok)throw Error('File unavailable')
 const data=new Uint8Array(await res.arrayBuffer())
 if(/^[a-f0-9]{24}\.bin$/.test(name)&&data.length<20000000){
  let total=data.length
  for(const chunk of encryptedFiles.values())total+=chunk.length
  for(const [k,chunk] of encryptedFiles){
   if(total<=20000000)break
   encryptedFiles.delete(k)
   total-=chunk.length
  }
  encryptedFiles.set(name,data)
 }
 return data
}
async function unseal(name,key,raw){
 raw??=await bytes(name)
 let compressed
 try{compressed=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12),additionalData:new TextEncoder().encode(name)},key,raw.slice(12))}catch(e){encryptedFiles.delete(name);throw e}
 return new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
function openPeriod(name){
 if(!name)throw Error('Missing period')
 if(lastFile===name)return lastPack
 lastFile=name
 lastPack=unseal(name,vault).catch(err=>{if(lastFile===name)lastFile=null;throw err})
 return lastPack
}
function signOut(){
 encryptedFiles.clear();publicationCache=null;lastFile=null
 vault=catalog=lastPack=db=null
 cards={};incoming={};ids=[];requestNumber++
 el('card').replaceChildren();el('rows').replaceChildren()
 document.body.classList.add('locked')
 location.replace(location.pathname)
}
async function switchTerm(n,hash=''){
 if(!catalog.terms[n])return
 requestNumber++;compare='';clearFilters()
 history.replaceState(null,'','?term='+n+hash)
 await start()
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="?term="]')
 if(a&&catalog&&!e.ctrlKey&&!e.metaKey){
  e.preventDefault();switchTerm(new URL(a.href).searchParams.get('term'),a.hash)
 }
})
window.addEventListener('pageshow',e=>{if(e.persisted)signOut()})
function mask(hide){
 el('phrase').type=hide?'password':'text'
 el('reveal').textContent=hide?'Show':'Hide'
 el('reveal').setAttribute('aria-pressed',String(!hide))
}
el('reveal').onclick=()=>mask(el('phrase').type==='text')
el('unlock').onsubmit=async e=>{
 e.preventDefault()
 const btn=el('unlock').querySelector('.gold'),field=el('phrase'),notice=el('notice')
 if(btn.disabled)return
 btn.disabled=true
 notice.removeAttribute('data-error')
 notice.textContent='Unlocking reports…'
 mask(true)
 let message='Open this site over HTTPS in a current version of Chrome, Safari, Edge or Firefox.'
 try{
  if(!globalThis.crypto?.subtle||typeof DecompressionStream!=='function')throw Error()
  const raw=new TextEncoder().encode(field.value.trim())
  const material=await crypto.subtle.importKey('raw',raw,'PBKDF2',false,['deriveKey'])
  raw.fill(0)
  message='The site could not download the encrypted reports. Check your connection and reload.'
  const suffix=typeof releaseId==='string'?'?v='+releaseId:''
  const [salt,encrypted]=await Promise.all([bytes('salt.bin'+suffix),bytes('catalog.bin'+suffix)])
  message='The report files are incomplete or from different updates. Reload the page to get the latest version.'
  if(salt.length!==16||encrypted.length<29)throw Error()
  if(suffix){
   const digest=await crypto.subtle.digest('SHA-256',new Uint8Array([...salt,...encrypted]))
   if(Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')!==releaseId)throw Error()
  }
  message='This browser could not prepare the secure unlock. Try an updated browser.'
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,{name:'AES-GCM',length:256},false,['decrypt'])
  message='This browser could not open the report catalog. Reload the page or try an updated browser.'
  try{catalog=await unseal('catalog.bin',key,encrypted)}catch(error){
   if(error.name==='OperationError')message='Passphrase does not match. Use the reviewer passphrase saved in GitHub. Check capitalization with Show.'
   throw error
  }
  field.value=''
  vault=key
  await start()
  document.body.classList.remove('locked')
  if(!location.hash)el('q').focus()
 }catch{
  notice.dataset.error='true';notice.textContent=message
  field.focus();field.select()
 }finally{btn.disabled=false}
}

const releaseId="ca16c8eaf0bbc5ea7904a7644cf8ea3e770a1418819e2fe98b03b12b752764f9"
