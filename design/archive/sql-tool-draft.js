/* Shelved SQL tool from design/prototype.html (2026-12-03). Not loaded anywhere.
   CSS that went with it:
/* sql * /
.g2b{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)}
.xl{padding:0 12px 16px}
.xs{display:flex;gap:12px;padding:10px 8px;border-radius:8px;outline-offset:0}
.xs[data-c]{cursor:default}.xs.hot{background:var(--sel)}
.xn{flex:none;width:22px;height:22px;border-radius:6px;background:var(--seg);border:1px solid var(--bd);display:inline-flex;align-items:center;justify-content:center;font:500 11.5px/1 "Geist Mono",ui-monospace,monospace;color:var(--mu)}
.xs.hot .xn{background:var(--btn);border-color:var(--btn);color:var(--onbtn)}
.xs.warn .xn{background:var(--warnbg);border-color:transparent;color:var(--warn)}.xs.warn .xn svg{width:14px;height:14px}
.xb{min-width:0}.xg{font-size:11.5px;font-weight:500;color:var(--mu);text-transform:uppercase;letter-spacing:.04em;line-height:16px}
.xt{line-height:21px}.xs ul{margin:4px 0 0;padding-left:18px;line-height:21px}
.xk{margin-left:19px;padding-left:12px;border-left:1px solid var(--bd)}
code{font-family:"Geist Mono",ui-monospace,"SF Mono",Menlo,monospace;font-size:12px;background:var(--seg);border:1px solid var(--bd);padding:0 4px;border-radius:4px;overflow-wrap:anywhere}
.cl{border-radius:3px;transition:background .15s}.cl.hot{background:var(--sel);box-shadow:inset 0 -2px 0 var(--acc)}
.cn{font:500 9.5px/1 "Geist Mono",ui-monospace,monospace;color:var(--acctx);margin-right:2px;user-select:none;vertical-align:super}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}.stats>div{padding:14px 20px}.stats>div+div{border-left:1px solid var(--bd)}
.stats .l{font-size:12px;color:var(--mu)}.stats .v{font:600 18px/26px Geist,Inter,system-ui,sans-serif;letter-spacing:-.01em;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.stats .v.sm{font-size:14px}
.ins{padding:0 20px 14px;display:grid;gap:10px}.ins>div{display:flex;gap:10px;align-items:flex-start;line-height:21px}.ins svg{color:var(--warn);margin-top:3px}
table.pt td{height:auto;padding-top:9px;padding-bottom:9px;white-space:normal;max-width:none;vertical-align:top;overflow:visible}
table.pt th{cursor:default}table.pt tr.slow td{background:color-mix(in srgb,var(--warnbg) 60%,transparent)}
.pn{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.pn b{font-weight:500}.pe{color:var(--mu);font-size:12.5px;line-height:19px;margin-top:2px;max-width:560px}
.tm{display:flex;gap:8px;align-items:center;justify-content:flex-end;white-space:nowrap}
.bar{display:inline-block;width:56px;height:6px;border-radius:3px;background:var(--seg);border:1px solid var(--bd);overflow:hidden}.bar i{display:block;height:100%;background:var(--acc)}
.bq{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;padding-top:4px}.bq .bl+*{margin-bottom:12px}.bq select.in{height:30px;font-size:13px}.bq .row{flex-wrap:wrap}
.bl{font-size:12px;font-weight:500;color:var(--mu)}.bst{display:grid;gap:8px}.bctn{font-size:12px;min-width:76px}
.ck{height:28px;padding:0 10px;border-radius:8px;border:1px solid var(--bd2);background:var(--card);font:400 12.5px/1 "Geist Mono",ui-monospace,monospace;color:var(--tx);transition:background .15s}
.ck:hover{background:var(--seg)}.ck.on{background:var(--sel);border-color:var(--acc);color:var(--acctx)}
.rl{margin:0;padding:0 20px 16px 40px;line-height:22px;color:var(--tx)}.rl li{margin-bottom:4px}
@container tool (max-width:960px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.stats>div:nth-child(3){border-left:0}.stats>div:nth-child(n+3){border-top:1px solid var(--bd)}}
*/

/* ---------- SQL ---------- */
const SQL_SAMPLE=`WITH recent_orders AS (
  SELECT user_id, COUNT(*) AS order_count, SUM(total) AS revenue
  FROM orders
  WHERE created_at >= NOW() - INTERVAL '30 days' AND status <> 'cancelled'
  GROUP BY user_id
)
SELECT u.id, u.full_name, u.email, r.order_count, r.revenue
FROM users u
LEFT JOIN recent_orders r ON r.user_id = u.id
WHERE u.active = true AND u.role IN ('admin', 'editor') AND u.email LIKE '%@northwind.dev'
ORDER BY r.revenue DESC NULLS LAST, u.full_name
LIMIT 25;`;
const SCHEMA_SAMPLE=`CREATE TABLE users (
  id          bigint PRIMARY KEY,
  full_name   text NOT NULL,
  email       text UNIQUE NOT NULL,
  role        text NOT NULL,
  active      boolean DEFAULT true,
  created_at  timestamptz NOT NULL
);

CREATE TABLE orders (
  id          bigint PRIMARY KEY,
  user_id     bigint REFERENCES users(id),
  status      text NOT NULL,
  total       numeric(10,2) NOT NULL,
  created_at  timestamptz NOT NULL
);

CREATE TABLE order_items (
  id          bigint PRIMARY KEY,
  order_id    bigint REFERENCES orders(id),
  product     text NOT NULL,
  quantity    int NOT NULL,
  unit_price  numeric(10,2) NOT NULL
);`;
const PLAN_SAMPLE=JSON.stringify([{"Plan":{"Node Type":"Limit","Startup Cost":2650.1,"Total Cost":2650.16,"Plan Rows":25,"Plan Width":72,"Actual Startup Time":48.8,"Actual Total Time":48.9,"Actual Rows":25,"Actual Loops":1,"Plans":[
 {"Node Type":"Sort","Parent Relationship":"Outer","Startup Cost":2650.1,"Total Cost":2650.2,"Plan Rows":40,"Plan Width":72,"Actual Startup Time":48.7,"Actual Total Time":48.8,"Actual Rows":25,"Actual Loops":1,"Sort Key":["r.revenue DESC NULLS LAST","u.full_name"],"Sort Method":"top-N heapsort","Sort Space Used":31,"Sort Space Type":"Memory","Plans":[
  {"Node Type":"Hash Join","Parent Relationship":"Outer","Join Type":"Right","Startup Cost":245.5,"Total Cost":2648.9,"Plan Rows":40,"Plan Width":72,"Actual Startup Time":46.2,"Actual Total Time":48.1,"Actual Rows":412,"Actual Loops":1,"Hash Cond":"(r.user_id = u.id)","Plans":[
   {"Node Type":"Subquery Scan","Parent Relationship":"Outer","Alias":"r","Startup Cost":2380,"Total Cost":2410,"Plan Rows":3000,"Plan Width":48,"Actual Startup Time":43.1,"Actual Total Time":44.0,"Actual Rows":3120,"Actual Loops":1,"Plans":[
    {"Node Type":"Aggregate","Strategy":"Hashed","Parent Relationship":"Subquery","Startup Cost":2380,"Total Cost":2410,"Plan Rows":3000,"Plan Width":48,"Actual Startup Time":43.0,"Actual Total Time":43.6,"Actual Rows":3120,"Actual Loops":1,"Group Key":["orders.user_id"],"Plans":[
     {"Node Type":"Seq Scan","Parent Relationship":"Outer","Relation Name":"orders","Alias":"orders","Startup Cost":0,"Total Cost":2290,"Plan Rows":17900,"Plan Width":16,"Actual Startup Time":0.02,"Actual Total Time":36.2,"Actual Rows":18240,"Actual Loops":1,"Filter":"((status <> 'cancelled'::text) AND (created_at >= (now() - '30 days'::interval)))","Rows Removed by Filter":231760}]}]},
   {"Node Type":"Hash","Parent Relationship":"Inner","Startup Cost":245,"Total Cost":245,"Plan Rows":40,"Plan Width":40,"Actual Startup Time":2.4,"Actual Total Time":2.4,"Actual Rows":412,"Actual Loops":1,"Peak Memory Usage":41,"Plans":[
    {"Node Type":"Seq Scan","Parent Relationship":"Outer","Relation Name":"users","Alias":"u","Startup Cost":0,"Total Cost":245,"Plan Rows":40,"Plan Width":40,"Actual Startup Time":0.01,"Actual Total Time":2.3,"Actual Rows":412,"Actual Loops":1,"Filter":"(active AND (role = ANY ('{admin,editor}'::text[])) AND (email ~~ '%@northwind.dev'::text))","Rows Removed by Filter":9588}]}]}]}]},"Planning Time":0.9,"Triggers":[],"Execution Time":49.2}],null,2);
const S=Object.assign({view:'query',dialect:'postgres',q:SQL_SAMPLE,plan:PLAN_SAMPLE,schema:SCHEMA_SAMPLE,schemaOpen:false,b:null},store.get('sql',{}));
const saveS=()=>store.set('sql',S);
const DIALECTS={postgres:'PostgreSQL',mysql:'MySQL',sqlite:'SQLite'};
const KW=new Set('SELECT FROM WHERE GROUP BY HAVING ORDER LIMIT OFFSET JOIN LEFT RIGHT FULL INNER OUTER CROSS NATURAL ON USING AS AND OR NOT IN IS NULL LIKE ILIKE BETWEEN EXISTS UNION ALL INTERSECT EXCEPT DISTINCT CASE WHEN THEN ELSE END ASC DESC NULLS FIRST LAST WITH RECURSIVE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE INTERVAL TRUE FALSE OVER PARTITION RETURNING LATERAL FETCH NEXT ROWS ONLY MATERIALIZED WINDOW'.split(' '));
const FN=new Set('COUNT SUM AVG MIN MAX NOW COALESCE LOWER UPPER ROW_NUMBER RANK DENSE_RANK DATE_TRUNC EXTRACT CAST LENGTH ROUND'.split(' '));
const sqlLC=(src,p)=>{const pre=src.slice(0,p).split('\n');return`line ${pre.length}, column ${pre[pre.length-1].length+1}`};

function sqlTokens(src){
 const T=[];let i=0;const n=src.length;
 while(i<n){const c=src[i],s=i;
  if(/\s/.test(c)){while(i<n&&/\s/.test(src[i]))i++;continue}
  if(c==='-'&&src[i+1]==='-'){while(i<n&&src[i]!=='\n')i++;T.push({t:'com',s,e:i});continue}
  if(c==='/'&&src[i+1]==='*'){const j=src.indexOf('*/',i+2);if(j<0)return{ok:false,error:`Unclosed comment at ${sqlLC(src,s)}. Add */ to close it.`};i=j+2;T.push({t:'com',s,e:i});continue}
  if(c==="'"){i++;for(;;){if(i>=n)return{ok:false,error:`Unclosed string at ${sqlLC(src,s)}. Add the closing quote (').`};if(src[i]==="'"){if(src[i+1]==="'"){i+=2;continue}i++;break}i++}T.push({t:'str',s,e:i});continue}
  if(c==='"'||c==='`'){const j=src.indexOf(c,i+1);if(j<0)return{ok:false,error:`Unclosed quoted name at ${sqlLC(src,s)}. Add the closing ${c}.`};i=j+1;T.push({t:'id',s,e:i});continue}
  if(/[0-9]/.test(c)||(c==='.'&&/[0-9]/.test(src[i+1]||''))){while(i<n&&/[0-9.eE]/.test(src[i]))i++;T.push({t:'num',s,e:i});continue}
  if(/[A-Za-z_]/.test(c)){while(i<n&&/[A-Za-z0-9_$]/.test(src[i]))i++;T.push({t:'w',s,e:i});continue}
  if('(),;.'.includes(c)){i++;T.push({t:c,s,e:i});continue}
  const two=src.slice(i,i+2);if(['<>','!=','>=','<=','::','||','->'].includes(two)){i+=2;T.push({t:'op',s,e:i});continue}
  if(c==='$'||c==='?'||c===':'||c==='@'){i++;while(i<n&&/[A-Za-z0-9_]/.test(src[i]))i++;T.push({t:'par',s,e:i});continue}
  i++;T.push({t:'op',s,e:i})}
 T.forEach(t=>{t.v=src.slice(t.s,t.e);t.u=t.v.toUpperCase()});
 const st=[];for(const t of T){if(t.t==='(')st.push(t);if(t.t===')'){if(!st.length)return{ok:false,error:`Unexpected ) at ${sqlLC(src,t.s)}. Remove it or add a matching (.`};st.pop()}}
 if(st.length)return{ok:false,error:`Unclosed ( at ${sqlLC(src,st[st.length-1].s)}. Add the matching ).`};
 return{ok:true,T}}

const sqlList=(a,conj)=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' '+conj+' '+a[a.length-1];

function sqlExplain(src){
 const r=sqlTokens(src);if(!r.ok)return r;
 const T=r.T.filter(t=>t.t!=='com');
 if(!T.length)return{ok:false,error:'Paste a SQL query to explain it.'};
 const txt=(a,b)=>b>a?src.slice(T[a].s,T[b-1].e).replace(/\s+/g,' '):'';
 const span=(a,b)=>({s:T[a].s,e:T[b-1].e});
 const code=s=>`<code>${esc(s)}</code>`;
 const mt=[];{const st=[];T.forEach((t,i)=>{if(t.t==='(')st.push(i);else if(t.t===')'){const o=st.pop();mt[o]=i;mt[i]=o}})}
 const splitTop=(a,b,pred)=>{const out=[];let d=0,s=a;for(let i=a;i<b;i++){const t=T[i];if(t.t==='(')d++;else if(t.t===')')d--;else if(d===0&&pred(i)){out.push([s,i]);s=i+1}}out.push([s,b]);return out.filter(([x,y])=>y>x)};
 const splitAnd=(a,b)=>{const out=[];let d=0,s=a,bw=false;for(let i=a;i<b;i++){const t=T[i];if(t.t==='(')d++;else if(t.t===')')d--;else if(d===0&&t.t==='w'){if(t.u==='BETWEEN')bw=true;else if(t.u==='AND'){if(bw){bw=false;continue}out.push([s,i]);s=i+1}}}out.push([s,b]);return out.filter(([x,y])=>y>x)};
 const val=(a,b)=>{const s=txt(a,b);let m=s.match(/^(now\(\)|current_timestamp|current_date)\s*-\s*interval\s*'?(\d+)\s*([a-z]+?)s?'?$/i);
  if(m)return`${m[2]} ${m[3].toLowerCase()}${m[2]==='1'?'':'s'} ago`;
  if(/^(now\(\)|current_timestamp)$/i.test(s))return'now';if(/^current_date$/i.test(s))return'today';
  return code(s)};
 const AGG={SUM:'sum of',AVG:'average of',MIN:'lowest',MAX:'highest'};
 const expr=(a,b)=>{const n=b-a,s=txt(a,b);if(!n)return'';
  if(n===1&&T[a].v==='*')return'all columns';
  if(n===3&&T[a+1].t==='.'&&T[a+2].v==='*')return`all columns of ${code(T[a].v)}`;
  const f=T[a].u;
  if(T[a].t==='w'&&T[a+1]&&T[a+1].t==='('&&mt[a+1]!=null&&mt[a+1]<b){const c=mt[a+1];const inner=txt(a+2,c);
   let tail='';
   if(c+1<b&&T[c+1].u==='OVER'){const w=txt(c+2,b).replace(/^\(|\)$/g,'');const pm=w.match(/partition by (.+?)(?= order by|$)/i),om=w.match(/order by (.+)$/i);tail=`${pm?` within each ${code(pm[1])}`:''}${om?`${pm?',':''} ordered by ${code(om[1])}`:''}`}
   else if(c+1!==b)return code(s);
   if(f==='COUNT'){if(inner==='*'||inner==='1')return'number of rows'+tail;const dm=inner.match(/^distinct\s+(.+)$/i);return(dm?`number of distinct ${code(dm[1])}`:`number of ${code(inner)} values`)+tail}
   if(AGG[f])return`${AGG[f]} ${code(inner)}`+tail;
   if(f==='ROW_NUMBER')return'row number'+tail;if(f==='RANK'||f==='DENSE_RANK')return'rank'+tail;
   if(f==='COALESCE'){const p=inner.split(/\s*,\s*/);return`${code(p[0])}, or ${code(p.slice(1).join(', '))} when empty`}
   if(f==='LOWER'||f==='UPPER')return`${code(inner)} in ${f.toLowerCase()}case`;
   return code(s)}
  if(f==='CASE')return`a ${code('CASE')} expression`;
  return code(s)};
 const unq=v=>v.replace(/^["`]|["`]$/g,'');
 const alias=(a,b)=>{if(b-a>=3&&T[b-2].u==='AS')return[b-2,unq(T[b-1].v)];
  if(b-a>=2&&(T[b-1].t==='w'||T[b-1].t==='id')&&!KW.has(T[b-1].u)&&['w','id',')','num','str'].includes(T[b-2].t))return[b-1,unq(T[b-1].v)];
  return[b,null]};
 const DATEISH=/(_at|_on|date|time|day)$/i;
 const NEGL={contains:'does not contain','starts with':'does not start with','ends with':'does not end with',is:'is not'};
 const pred=(a,b)=>{
  if(T[a].t==='('&&mt[a]===b-1)return`(${cond(a+1,b-1)})`;
  if(T[a].u==='NOT'&&T[a+1]&&T[a+1].u!=='EXISTS')return`not ${pred(a+1,b)}`;
  if(T[a].u==='EXISTS'||(T[a].u==='NOT'&&T[a+1].u==='EXISTS'))return T[a].u==='NOT'?'no matching row exists in a subquery':'a matching row exists in a subquery';
  if(b-a===1||(b-a===3&&T[a+1].t==='.'))return`${code(txt(a,b))} is true`;
  let d=0;
  for(let i=a+1;i<b;i++){const t=T[i];if(t.t==='(')d++;else if(t.t===')')d--;else if(d===0){
   const L=()=>expr(a,i);const neg=t.u==='NOT';const j=neg?i+1:i;const u=T[j]?T[j].u:'';
   if(t.u==='IS'){const not=T[i+1]&&T[i+1].u==='NOT';const k=not?i+2:i+1;if(T[k]&&T[k].u==='NULL')return`${L()} ${not?'has a value':'is empty (NULL)'}`;return`${L()} is ${not?'not ':''}${val(k,b)}`}
   if(t.t==='op'&&['=','<>','!=','>','>=','<','<='].includes(t.v)){const isD=DATEISH.test(T[i-1].v);
    const w={'=':'is','<>':'is not','!=':'is not','>':isD?'is after':'is greater than','>=':isD?'is on or after':'is at least','<':isD?'is before':'is less than','<=':isD?'is on or before':'is at most'}[t.v];
    return`${L()} ${w} ${val(i+1,b)}`}
   if(u==='IN'&&(neg||t.u==='IN')){const o=j+1;if(!T[o]||T[o].t!=='(')break;const sub=T[o+1]&&T[o+1].u==='SELECT';
    const items=sub?[]:splitTop(o+1,mt[o],k=>T[k].t===',').map(([x,y])=>code(txt(x,y)));
    return`${L()} ${neg?'is not':'is'} ${sub?'in the results of a subquery':'one of '+sqlList(items,'or')}`}
   if(u==='LIKE'||u==='ILIKE'){const pat=T[j+1]&&T[j+1].t==='str'?T[j+1].v.slice(1,-1):null;const ci=u==='ILIKE'?' (ignoring case)':'';
    if(pat!=null){const core=pat.replace(/^%/,'').replace(/%$/,'');if(!/[%_]/.test(core)){const w=pat.length>1&&pat.startsWith('%')&&pat.endsWith('%')?'contains':pat.endsWith('%')?'starts with':pat.startsWith('%')?'ends with':'is';return`${L()} ${neg?NEGL[w]:w} ${code(core)}${ci}`}}
    return`${L()} ${neg?'does not match':'matches'} the pattern ${val(j+1,b)}${ci}`}
   if(u==='BETWEEN'){let k=j+1;while(k<b&&T[k].u!=='AND')k++;return`${L()} is ${neg?'not ':''}between ${val(j+1,k)} and ${val(k+1,b)}`}
  }}
  return code(txt(a,b))};
 const cond=(a,b)=>{const ors=splitTop(a,b,i=>T[i].t==='w'&&T[i].u==='OR');if(ors.length>1)return'either '+ors.map(([x,y])=>splitAnd(x,y).map(([p,q])=>pred(p,q)).join(' and ')).join(', or ');return splitAnd(a,b).map(([x,y])=>pred(x,y)).join(' and ')};
 const condList=(a,b)=>{const ors=splitTop(a,b,i=>T[i].t==='w'&&T[i].u==='OR');if(ors.length>1)return[cond(a,b)];return splitAnd(a,b).map(([x,y])=>pred(x,y))};
 const ctes=new Set();
 const tref=(a,b)=>{
  if(T[a].t==='('){const c=mt[a];const al=b>c+1?unq(T[b-1].v):null;const kids=T[a+1]&&(T[a+1].u==='SELECT'||T[a+1].u==='WITH')?query(a+1,c):[];return{h:`a subquery${al?` named ${code(al)}`:''}`,kids}}
  const[e,al]=alias(a,b);const name=txt(a,e);const isC=ctes.has(name.toLowerCase());
  const bits=[al&&al!==name?`as ${code(al)}`:'',isC?'defined above':''].filter(Boolean);return{h:`${code(name)}${bits.length?` (${bits.join(', ')})`:''}`,kids:[]}};
 const JOINW=['LEFT','RIGHT','FULL','INNER','CROSS','NATURAL'];
 const CL=new Set(['SELECT','FROM','WHERE','GROUP','HAVING','ORDER','LIMIT','OFFSET','UNION','INTERSECT','EXCEPT','JOIN',...JOINW,'RETURNING','SET','VALUES','INSERT','UPDATE','DELETE']);
 function query(a,b){const steps=[];let i=a;
  if(T[i]&&T[i].u==='WITH'){i++;if(T[i]&&T[i].u==='RECURSIVE')i++;
   while(i<b){const ni=i;let k=i+1;if(T[k]&&T[k].t==='(')k=mt[k]+1;if(!T[k]||T[k].u!=='AS')break;k++;if(T[k]&&T[k].u==='NOT')k++;if(T[k]&&T[k].u==='MATERIALIZED')k++;if(!T[k]||T[k].t!=='(')break;const c=mt[k];
    ctes.add(unq(T[ni].v).toLowerCase());
    steps.push({tag:'with',h:`Defines ${code(unq(T[ni].v))}, a named step the main query uses below`,...span(ni,c+1),kids:query(k+1,c)});
    i=c+1;if(T[i]&&T[i].t===',')i++;else break}}
  const segs=[];let d=0;
  for(let k=i;k<b;k++){const t=T[k];if(t.t==='(')d++;else if(t.t===')')d--;else if(d===0&&t.t==='w'&&CL.has(t.u)){const p=T[k-1];
    if(t.u==='JOIN'&&p&&(JOINW.includes(p.u)||p.u==='OUTER'))continue;
    if(JOINW.includes(t.u)&&((p&&JOINW.includes(p.u))||(T[k+1]&&T[k+1].t==='(')))continue;
    if(t.u==='FROM'&&p&&p.u==='DELETE')continue;
    if(t.u==='SET'&&!(segs[0]&&segs[0].kw==='UPDATE'))continue;
    if(t.u==='VALUES'&&!(segs[0]&&segs[0].kw==='INSERT'))continue;
    segs.push({kw:t.u,a:k})}}
  if(!segs.length||segs[0].a!==i){if(i<b)steps.push({tag:'note',h:`This prototype explains SELECT, INSERT, UPDATE and DELETE. ${code(T[i].u)} statements are left as written.`,...span(i,b)});return steps}
  segs.forEach((g,n)=>g.b=n+1<segs.length?segs[n+1].a:b);
  for(const g of segs){const{kw,a:s,b:e}=g;const sp=span(s,e);
   if(kw==='SELECT'){let k=s+1,dist=false;if(T[k]&&T[k].u==='DISTINCT'){dist=true;k++;if(T[k]&&T[k].u==='ON'&&T[k+1])k=mt[k+1]+1}else if(T[k]&&T[k].u==='ALL')k++;
    const items=splitTop(k,e,x=>T[x].t===',').map(([x,y])=>{const[ee,al]=alias(x,y);const dd=expr(x,ee);return al?`${dd} as ${code(al)}`:dd});
    const shown=items.length>8?[...items.slice(0,7),`${items.length-7} more`]:items;
    steps.push({tag:'select',h:`Returns ${dist?'unique combinations of ':''}${sqlList(shown,'and')}`,...sp})}
   else if(kw==='FROM'){const refs=splitTop(s+1,e,x=>T[x].t===',').map(([x,y])=>tref(x,y));
    steps.push({tag:'from',h:`Reads from ${sqlList(refs.map(x=>x.h),'and')}${refs.length>1?' (every combination of their rows)':''}`,...sp,kids:refs.flatMap(x=>x.kids)})}
   else if(kw==='JOIN'||JOINW.includes(kw)){let j=s;const mods=[];while(j<e&&T[j].u!=='JOIN'){mods.push(T[j].u);j++}
    let on=-1,d2=0;for(let x=j+1;x<e;x++){if(T[x].t==='(')d2++;else if(T[x].t===')')d2--;else if(d2===0&&(T[x].u==='ON'||T[x].u==='USING')){on=x;break}}
    const rf=tref(j+1,on<0?e:on);const c=on<0?'columns with the same name match':T[on].u==='USING'?`their ${code(txt(on+1,e).replace(/^\(|\)$/g,''))} values match`:cond(on+1,e);
    const type=mods.includes('LEFT')?'left':mods.includes('RIGHT')?'right':mods.includes('FULL')?'full':mods.includes('CROSS')?'cross':'inner';
    const h={inner:`Joins ${rf.h}, keeping only rows where ${c}`,left:`Adds matching rows from ${rf.h} where ${c}. Rows with no match are kept, with empty values`,right:`Joins ${rf.h} where ${c}, keeping every row of ${rf.h} even without a match`,full:`Joins ${rf.h} where ${c}, keeping unmatched rows from both sides`,cross:`Pairs every row with every row of ${rf.h}`}[type];
    steps.push({tag:type==='inner'?'join':type+' join',h,...sp,kids:rf.kids})}
   else if(kw==='WHERE'){const parts=condList(s+1,e);const dml=['UPDATE','DELETE'].includes(segs[0].kw)?'Only affects rows where':'Keeps rows where';steps.push({tag:'where',h:parts.length>1?`${dml} all of these are true:`:`${dml} ${parts[0]}`,list:parts.length>1?parts:null,...sp})}
   else if(kw==='GROUP'){const k=T[s+1]&&T[s+1].u==='BY'?s+2:s+1;const its=splitTop(k,e,x=>T[x].t===',').map(([x,y])=>code(txt(x,y)));steps.push({tag:'group by',h:`Groups rows by ${sqlList(its,'and')}, giving one row per ${its.length>1?'combination':'value'}`,...sp})}
   else if(kw==='HAVING'){steps.push({tag:'having',h:`Keeps only groups where ${condList(s+1,e).join(' and ')}`,...sp})}
   else if(kw==='ORDER'){const k=T[s+1]&&T[s+1].u==='BY'?s+2:s+1;const its=splitTop(k,e,x=>T[x].t===',').map(([x,y])=>{let z=y,dir='ascending',nl='';
     if((T[z-1].u==='FIRST'||T[z-1].u==='LAST')&&T[z-2]&&T[z-2].u==='NULLS'){nl=T[z-1].u==='LAST'?', empty values last':', empty values first';z-=2}
     if(T[z-1].u==='DESC'){dir='descending';z--}else if(T[z-1].u==='ASC')z--;
     return`${code(txt(x,z))} ${dir}${nl}`});
    steps.push({tag:'order by',h:`Sorts by ${its[0]}${its.length>1?', then '+its.slice(1).join(', then '):''}`,...sp})}
   else if(kw==='LIMIT'){const p=splitTop(s+1,e,x=>T[x].t===',');steps.push({tag:'limit',h:p.length===2?`Skips the first ${code(txt(...p[0]))} rows, then returns at most ${code(txt(...p[1]))}`:`Returns at most ${code(txt(s+1,e))} rows`,...sp})}
   else if(kw==='OFFSET'){steps.push({tag:'offset',h:`Skips the first ${code(txt(s+1,e).replace(/\s*rows?$/i,''))} rows`,...sp})}
   else if(kw==='UNION'||kw==='INTERSECT'||kw==='EXCEPT'){const all=T[s+1]&&T[s+1].u==='ALL';steps.push({tag:kw.toLowerCase()+(all?' all':''),h:{UNION:all?'Appends the rows of the next query, keeping duplicates':'Combines with the rows of the next query, removing duplicates',INTERSECT:'Keeps only rows that the next query also returns',EXCEPT:'Removes rows that the next query returns'}[kw],...span(s,s+(all?2:1))});
    const rest=query(s+(all?2:1),e);steps.push(...rest)}
   else if(kw==='INSERT'){let k=s+1;if(T[k]&&T[k].u==='INTO')k++;const tn=T[k]?T[k].v:'?';k++;let cols='';if(T[k]&&T[k].t==='(')cols=txt(k+1,mt[k]);
    steps.push({tag:'insert',h:`Inserts new rows into ${code(tn)}${cols?`, filling ${sqlList(cols.split(/\s*,\s*/).map(code),'and')}`:''}`,...sp})}
   else if(kw==='VALUES'){const rows=splitTop(s+1,e,x=>T[x].t===',');steps.push({tag:'values',h:`Provides ${rows.length} ${rows.length===1?'row':'rows'} of values`,...sp})}
   else if(kw==='UPDATE'){steps.push({tag:'update',h:`Changes existing rows in ${tref(s+1,e).h}`,...sp})}
   else if(kw==='SET'){const as=splitTop(s+1,e,x=>T[x].t===',').map(([x,y])=>{let q=x;while(q<y&&T[q].v!=='=')q++;return q<y?`${code(txt(x,q))} to ${val(q+1,y)}`:code(txt(x,y))});steps.push({tag:'set',h:`Sets ${sqlList(as,'and')}`,...sp})}
   else if(kw==='DELETE'){let k=s+1;if(T[k]&&T[k].u==='FROM')k++;steps.push({tag:'delete',h:`Deletes rows from ${tref(k,e).h}`,...sp})}
   else if(kw==='RETURNING'){steps.push({tag:'returning',h:`Returns ${code(txt(s+1,e))} from the changed rows`,...sp})}
  }
  if(['UPDATE','DELETE'].includes(segs[0].kw)&&!segs.some(g=>g.kw==='WHERE'))steps.push({tag:'warning',warn:true,h:'There is no WHERE clause, so every row in the table is changed.'});
  return steps}
 try{const stm=splitTop(0,T.length,i=>T[i].t===';');
  const steps=stm.length>1?stm.map(([a,b],n)=>({tag:'statement',h:`Statement ${n+1}`,...span(a,b),kids:query(a,b)})):query(stm[0][0],stm[0][1]);
  return{ok:true,steps,stmts:stm.length}}
 catch(e){return{ok:false,error:'This query uses syntax the prototype can\'t read yet. Check it runs in your database, or simplify it.'}}}

function sqlFormat(src){const r=sqlTokens(src);if(!r.ok)return r;const T=r.T;
 const MAJOR=new Set(['SELECT','FROM','WHERE','HAVING','LIMIT','OFFSET','UNION','INTERSECT','EXCEPT','VALUES','SET','RETURNING','WITH','INSERT','UPDATE','DELETE','GROUP','ORDER']);
 const JW=new Set(['LEFT','RIGHT','FULL','INNER','CROSS','NATURAL','JOIN']);
 let out='',lvl=0,bol=true,glue=false,d=0,clause='',bw=false;const subs=[];
 const nl=(x=0)=>{out=out.replace(/[ \t]+$/,'');if(bol&&out.endsWith('\n'))out=out.slice(0,-1);out+='\n'+'  '.repeat(lvl+x);bol=true};
 const put=(s,space=true)=>{if(!bol&&space&&!glue)out+=' ';out+=s;bol=false;glue=false};
 const base=()=>subs.length?subs[subs.length-1].d:0;
 const multiSel=i=>{let dd=0,c=0;for(let k=i+1;k<T.length;k++){const t=T[k];if(t.t==='(')dd++;else if(t.t===')'){if(!dd)break;dd--}else if(dd===0){if(t.t===','&&dd===0)c++;if(t.t===';'||(t.t==='w'&&MAJOR.has(t.u)))break}}return c>0};
 for(let i=0;i<T.length;i++){const t=T[i],p=T[i-1],nx=T[i+1];const isKw=t.t==='w'&&(KW.has(t.u)||FN.has(t.u));const v=isKw?t.u:t.v;
  if(t.t==='com'){put(t.v);if(t.v.startsWith('--'))nl();continue}
  const top=d===base();
  if(t.t==='('){const isSub=nx&&(nx.u==='SELECT'||nx.u==='WITH');const sp=!!p&&(p.t==='op'||p.t===','||(p.t==='w'&&KW.has(p.u)&&!FN.has(p.u)));put('(',sp);glue=true;d++;if(isSub){subs.push({d,clause});lvl++;nl()}continue}
  if(t.t===')'){if(subs.length&&subs[subs.length-1].d===d){const s=subs.pop();lvl--;clause=s.clause;nl();put(')',false)}else put(')',false);d--;continue}
  if(t.t===','){put(',',false);if(top&&clause==='SELECT'&&selMulti)nl(1);else if(top&&clause==='WITH')nl();continue}
  if(t.t==='.'){put('.',false);glue=true;continue}
  if(t.t===';'){put(';',false);out+='\n';nl();continue}
  if(t.t==='op'&&t.v==='::'){put('::',false);glue=true;continue}
  if(top&&t.t==='w'){
   if(MAJOR.has(t.u)&&!(t.u==='SET'&&clause!=='UPDATE')&&!(t.u==='VALUES'&&clause!=='INSERT')&&!(t.u==='FROM'&&p&&p.u==='DELETE')){
    if(out.trim())nl();put(v);if(!['GROUP','ORDER'].includes(t.u)&&!(t.u==='SET'||t.u==='VALUES'))clause=t.u;else if(t.u==='GROUP'||t.u==='ORDER')clause=t.u;
    if(t.u==='SELECT'){var selMulti=multiSel(i);if(nx&&nx.u==='DISTINCT'){put('DISTINCT');i++}if(selMulti)nl(1)}
    bw=false;continue}
   if(JW.has(t.u)&&!(p&&(JW.has(p.u)||p.u==='OUTER'))&&!(nx&&nx.t==='(')){nl();put(v);clause='JOIN';continue}
   if(t.u==='BETWEEN')bw=true;
   if(t.u==='AND'&&bw){bw=false;put(v);continue}
   if((t.u==='AND'||t.u==='OR')&&['WHERE','HAVING','JOIN'].includes(clause)){nl(1);put(v);continue}
  }
  put(v)}
 return{ok:true,value:out.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim()}}

function sqlHL(src){const r=sqlTokens(src);if(!r.ok)return esc(src);let out='',p=0;
 for(const t of r.T){out+=esc(src.slice(p,t.s));const cls=t.t==='str'?'s':t.t==='num'?'n':t.t==='com'?'nu':t.t==='w'&&(KW.has(t.u))?'k':t.t==='w'&&FN.has(t.u)?'bo':'';out+=cls?`<span class="${cls}">${esc(t.v)}</span>`:esc(t.v);p=t.e}
 return out+esc(src.slice(p))}

function sqlStepsHtml(steps,ctr){return steps.map(st=>{const id=++ctr.n;st.id=id;
 return`<div class="xs${st.warn?' warn':''}"${st.s!=null?` data-c="${id}" tabindex="0"`:''}><span class="xn">${st.warn?ic('alert'):id}</span><div class="xb"><div class="xg">${esc(st.tag)}</div><div class="xt">${st.h}</div>${st.list?`<ul>${st.list.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}</div></div>${st.kids&&st.kids.length?`<div class="xk">${sqlStepsHtml(st.kids,ctr)}</div>`:''}`}).join('')}
function sqlMarked(src,steps){const R=[];const walk=a=>a.forEach(s=>{if(s.s!=null)R.push(s);if(s.kids)walk(s.kids)});walk(steps);
 R.sort((x,y)=>x.s-y.s||y.e-x.e);let out='',pos=0;const stack=[];
 const closeTo=p=>{while(stack.length&&stack[stack.length-1].e<=p){const t=stack.pop();out+=esc(src.slice(pos,t.e));pos=t.e;out+='</span>'}};
 for(const r of R){closeTo(r.s);if(stack.length&&r.e>stack[stack.length-1].e)continue;out+=esc(src.slice(pos,r.s));pos=r.s;out+=`<span class="cl" data-c="${r.id}"><sup class="cn">${r.id}</sup>`;stack.push(r)}
 closeTo(Infinity);return out+esc(src.slice(pos))}
const countSteps=a=>a.reduce((n,s)=>n+1+(s.kids?countSteps(s.kids):0),0);

function renderSQLQuery(m){const r=sqlExplain(S.q);let right,marked,stat;
 if(!S.q.trim()){right=`<div class="empty">Paste a query on the left and each step appears here in plain English.</div>`;marked='';stat='<span>Empty</span>'}
 else if(!r.ok){right=`<div class="err">${ic('alert')}<span>${esc(r.error)}</span></div>`;marked=esc(S.q);stat=`<span class="st-bad">${ic('alert','width:13px;height:13px;vertical-align:-2px')} Can't read this query</span>`}
 else{const ctr={n:0};right=`<div class="xl findable">${sqlStepsHtml(r.steps,ctr)}</div>`;marked=sqlMarked(S.q,r.steps);stat=`<span class="st-ok">${ic('check','width:13px;height:13px;vertical-align:-2px')} Read ${r.stmts>1?r.stmts+' statements':'1 statement'}</span><span>${countSteps(r.steps)} steps</span>`}
 m.innerHTML=`<div class="content g2" style="grid-template-rows:minmax(0,1fr);height:100%"><div class="pane" style="overflow:auto"><div class="ph">Query<span class="sp"><button class="b g" id="xsample" style="height:28px">Sample</button><button class="ib" data-copy="${esc(S.q)}" aria-label="Copy query">${ic('copy')}</button></span></div><textarea class="code" id="xin" spellcheck="false" aria-label="SQL query" style="min-height:180px">${esc(S.q)}</textarea>${S.q.trim()?`<div class="ph" style="border-top:1px solid var(--bd)">Step map<span class="sub">Hover a step to find its SQL</span></div><div class="hlbox findable" id="xmap">${marked}</div>`:''}</div>
 <div class="pane" style="overflow:auto"><div class="ph">In plain English<span class="sub">${DIALECTS[S.dialect]}</span></div>${right}</div></div>
 <div class="status">${stat}<span class="r">Nothing leaves this Mac</span></div>`;
 const xi=$('#xin');let tm;xi.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{S.q=xi.value;saveS();rerender('#xin')},150)};
 $('#xsample').onclick=()=>{S.q=SQL_SAMPLE;saveS();render()};
 let hot=null;const setHot=id=>{if(id===hot)return;m.querySelectorAll('.hot').forEach(x=>x.classList.remove('hot'));hot=id;if(id)m.querySelectorAll(`[data-c="${id}"]`).forEach(x=>x.classList.add('hot'))};
 m.onmouseover=e=>{const el=e.target.closest('[data-c]');setHot(el?el.dataset.c:null)};
 m.onfocusin=e=>{const el=e.target.closest('[data-c]');setHot(el?el.dataset.c:null)};
}

function parsePlan(src){
 if(!src.trim())return{ok:false,error:'Paste the output of EXPLAIN (ANALYZE, FORMAT JSON) to see the plan.'};
 let j;try{j=JSON.parse(src)}catch(e){if(/->|cost=|QUERY PLAN/i.test(src))return{ok:false,error:'This looks like a text plan. The app reads those too; this prototype needs JSON. Run EXPLAIN (ANALYZE, FORMAT JSON) and paste the result.'};return{ok:false,error:'That isn\'t valid JSON. Paste the full EXPLAIN (FORMAT JSON) output, including the outer [ ].'}}
 if(Array.isArray(j))j=j[0];if(j&&j['QUERY PLAN'])j=j['QUERY PLAN'][0];
 if(j&&j.query_block)return{ok:false,error:'This is a MySQL plan. The app reads MySQL plans too; this prototype shows PostgreSQL plans only.'};
 if(!j||!j.Plan)return{ok:false,error:'No "Plan" found. Paste the output of EXPLAIN (FORMAT JSON) from PostgreSQL.'};
 const nodes=[];const analyze=j.Plan['Actual Total Time']!=null;
 const walk=(n,d)=>{const loops=n['Actual Loops']||1;const tot=analyze?(n['Actual Total Time']||0)*loops:(n['Total Cost']||0);const node={n,d,tot,kids:[]};nodes.push(node);(n.Plans||[]).forEach(k=>node.kids.push(walk(k,d+1)));node.self=Math.max(0,tot-node.kids.reduce((a,k)=>a+k.tot,0));return node};
 walk(j.Plan,0);const total=analyze?(j['Execution Time']||nodes[0].tot):nodes[0].tot;
 nodes.forEach(x=>x.pct=total?Math.min(100,x.self/total*100):0);
 const slow=nodes.reduce((a,b)=>b.self>a.self?b:a);
 return{ok:true,j,nodes,analyze,total,slow}}
const planLabel=n=>{let t=n['Node Type'];if(t==='Aggregate')t=n.Strategy==='Hashed'?'HashAggregate':n.Strategy==='Sorted'?'GroupAggregate':'Aggregate';
 if(/Join|Nested Loop/.test(t)&&n['Join Type']&&n['Join Type']!=='Inner')t=t.replace(' Join','')+` ${n['Join Type']} Join`.replace('Nested Loop Join','Nested Loop');
 const rel=n['Relation Name'],al=n.Alias;return t+(rel?` on ${rel}`:'')+(al&&al!==rel?` ${al}`:'')};
function planText(n){const c=s=>`<code>${esc(s)}</code>`;const rel=n['Relation Name']||n.Alias||'';const t=n['Node Type'];
 const fil=n.Filter?`, keeping rows where ${c(n.Filter.replace(/^\(|\)$/g,''))}`:'';
 switch(t){
  case'Seq Scan':return`Reads every row of ${c(rel)}${fil}`+(n['Rows Removed by Filter']?`. ${fmtN(n['Rows Removed by Filter'])} rows were read and thrown away`:'');
  case'Index Scan':case'Index Only Scan':return`Looks up ${c(rel)} using index ${c(n['Index Name']||'?')}${n['Index Cond']?` on ${c(n['Index Cond'])}`:''}${fil}`;
  case'Bitmap Heap Scan':return`Fetches the rows of ${c(rel)} found by the index below${fil}`;
  case'Bitmap Index Scan':return`Finds matching rows in index ${c(n['Index Name']||'?')}`;
  case'Hash Join':case'Merge Join':{const jt=(n['Join Type']||'Inner').toLowerCase();const on=n['Hash Cond']||n['Merge Cond']||n['Join Filter']||'';return`Joins its two inputs (${jt} join) where ${c(on.replace(/^\(|\)$/g,''))}`+(jt==='right'?'. Every row of the second input is kept':jt==='left'?'. Every row of the first input is kept':'')}
  case'Nested Loop':return'For each row of the first input, looks up matching rows in the second';
  case'Hash':return`Builds an in-memory hash table from the rows below${n['Peak Memory Usage']?` (${n['Peak Memory Usage']} kB)`:''}`;
  case'Sort':{const disk=n['Sort Space Type']==='Disk';return`Sorts by ${c((n['Sort Key']||[]).join(', '))}${n['Sort Method']==='top-N heapsort'?', keeping only the top rows':''}${n['Sort Space Used']?` (${n['Sort Space Used']} kB ${disk?'on disk':'in memory'})`:''}`}
  case'Aggregate':return n.Strategy==='Plain'||!n['Group Key']?'Computes totals over all rows':`Groups rows by ${c(n['Group Key'].join(', '))} and computes totals`;
  case'Limit':return`Stops after the first ${fmtN(n['Plan Rows'])} rows`;
  case'Subquery Scan':case'CTE Scan':return`Reads the results of ${c(n['CTE Name']||n.Alias||'a subquery')}`;
  case'Gather':case'Gather Merge':return`Collects rows from ${n['Workers Launched']??n['Workers Planned']??'several'} parallel workers`;
  case'Materialize':return'Keeps the rows below in memory to read them again';
  case'Result':return'Computes values without reading a table';
 }return esc(t)}
const fmtN=x=>Number(x).toLocaleString('en-US');
const fmtMs=x=>x>=100?x.toFixed(0)+' ms':x>=10?x.toFixed(1)+' ms':x.toFixed(2)+' ms';
function planInsights(P){const out=[];const c=s=>`<code>${esc(s)}</code>`;const val=x=>P.analyze?fmtMs(x):fmtN(Math.round(x))+' cost';
 const s=P.slow;out.push(`${c(planLabel(s.n))} takes ${s.pct.toFixed(0)}% of the ${P.analyze?'time':'estimated cost'} (${val(s.self)}).`);
 for(const x of P.nodes){const n=x.n;
  if(n['Node Type']==='Seq Scan'&&n['Rows Removed by Filter']>1000&&n['Rows Removed by Filter']>(n['Actual Rows']||0)*10){const f=n.Filter||'';const m=f.match(/(\w+)\s*(?:>=|<=|>(?!=)|<(?![>=]))/)||f.match(/(\w+)\s*(?:=|<>)/);
   out.push(`${c(planLabel(n))} reads ${fmtN(n['Rows Removed by Filter']+(n['Actual Rows']||0))} rows to keep ${fmtN(n['Actual Rows']||0)}. An index on ${c(`${n['Relation Name']} (${m?m[1]:'…'})`)} could avoid the full scan.`)}
  if(P.analyze&&n['Relation Name']&&n['Plan Rows']&&n['Actual Rows']!=null){const a=Math.max(1,n['Actual Rows']),e=Math.max(1,n['Plan Rows']);const ratio=Math.max(a/e,e/a);
   if(ratio>=10&&Math.abs(a-e)>100)out.push(`${c(planLabel(n))} expected ${fmtN(n['Plan Rows'])} rows but got ${fmtN(n['Actual Rows'])} (${ratio.toFixed(0)}× off). Run ${c('ANALYZE '+n['Relation Name'])} to refresh statistics.`)}
  if(n['Sort Space Type']==='Disk')out.push(`${c(planLabel(n))} spilled ${fmtN(n['Sort Space Used'])} kB to disk. Raising ${c('work_mem')} or sorting fewer rows would keep it in memory.`)}
 return out}
function renderSQLPlan(m){const P=parsePlan(S.plan);let body='',stat;
 if(!P.ok){body=`<div class="pane"><div class="err">${ic('alert')}<span>${esc(P.error)}</span></div></div>`;stat=`<span class="st-bad">${ic('alert','width:13px;height:13px;vertical-align:-2px')} No plan</span>`}
 else{const rows=P.nodes.map(x=>{const n=x.n;const isSlow=x===P.slow;const a=n['Actual Rows'],e=n['Plan Rows'];const ratio=P.analyze&&a!=null?Math.max(Math.max(1,a)/Math.max(1,e),Math.max(1,e)/Math.max(1,a)):1;
   return`<tr${isSlow?' class="slow"':''}><td style="padding-left:${20+x.d*22}px"><div class="pn">${x.d?'<span class="nu">↳</span>':''}<b>${esc(planLabel(n))}</b>${isSlow?'<span class="bd bd-warn">Slowest</span>':''}</div><div class="pe">${planText(n)}</div></td>
   <td class="num"><div class="tm"><span class="mono">${P.analyze?fmtMs(x.self):fmtN(Math.round(x.self))}</span><span class="bar" aria-hidden="true"><i style="width:${x.pct.toFixed(1)}%"></i></span><span class="nu mono" style="width:34px">${x.pct.toFixed(0)}%</span></div></td>
   <td class="num mono">${P.analyze?`${fmtN(a)} <span class="nu">/ ${fmtN(e)}</span>${ratio>=10?` <span class="bd bd-warn">${ratio.toFixed(0)}× off</span>`:''}`:fmtN(e)}</td>
   <td class="num mono">${n['Actual Loops']??'—'}</td><td class="num mono nu">${fmtN(n['Total Cost'])}</td></tr>`}).join('');
  const ins=planInsights(P);const root=P.j.Plan;
  body=`<div class="stats"><div><div class="l">${P.analyze?'Execution time':'Estimated cost'}</div><div class="v">${P.analyze?fmtMs(P.total):fmtN(Math.round(P.total))}</div></div><div><div class="l">Planning time</div><div class="v">${P.j['Planning Time']!=null?fmtMs(P.j['Planning Time']):'—'}</div></div><div><div class="l">Slowest step</div><div class="v sm">${esc(planLabel(P.slow.n))}</div></div><div><div class="l">Rows returned</div><div class="v">${fmtN(root['Actual Rows']??root['Plan Rows'])}</div></div></div>
  <div class="pane"><div class="ph">What to look at<span class="sub">${ins.length}</span></div><div class="ins findable">${ins.map(x=>`<div>${ic('alert')}<span>${x}</span></div>`).join('')}</div></div>
  <div class="pane"><div class="ph">Plan<span class="sub">${P.nodes.length} steps · the most indented run first</span></div><div style="overflow-x:auto"><table class="t pt findable"><thead><tr><th>Step</th><th class="num">${P.analyze?'Own time':'Own cost'}</th><th class="num">Rows${P.analyze?' (actual / est.)':' (est.)'}</th><th class="num">Loops</th><th class="num">Cost</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  stat=`<span class="st-ok">${ic('check','width:13px;height:13px;vertical-align:-2px')} Plan read</span><span>${P.nodes.length} steps</span>${P.analyze?'':'<span>No timings: run with ANALYZE to see real times</span>'}`}
 m.innerHTML=`<div class="content"><div class="pane"><div class="ph">EXPLAIN output<span class="sub">PostgreSQL, JSON format</span><span class="sp"><button class="b g" id="psample" style="height:28px">Sample</button></span></div><textarea class="code" id="pin" spellcheck="false" aria-label="EXPLAIN output" style="min-height:110px;max-height:160px">${esc(S.plan)}</textarea></div>${body}</div>
 <div class="status">${stat}<span class="r">PostgreSQL plan</span></div>`;
 const pi=$('#pin');let tm;pi.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{S.plan=pi.value;saveS();rerender('#pin')},150)};
 $('#psample').onclick=()=>{S.plan=PLAN_SAMPLE;saveS();render()};
}

function parseSchema(src){const tables=[];const re=/create\s+table\s+(?:if\s+not\s+exists\s+)?([\w."`]+)\s*\(/gi;let m;
 while((m=re.exec(src))){let i=re.lastIndex,d=1;const s=i;while(i<src.length&&d){if(src[i]==='(')d++;else if(src[i]===')')d--;i++}
  const body=src.slice(s,i-1);const name=m[1].replace(/["`]/g,'').split('.').pop();const cols=[],fks=[];
  const parts=[];let dd=0,st=0;for(let k=0;k<body.length;k++){const c=body[k];if(c==='(')dd++;else if(c===')')dd--;else if(c===','&&dd===0){parts.push(body.slice(st,k));st=k+1}}parts.push(body.slice(st));
  for(let p of parts){p=p.trim();if(!p)continue;
   const fk=p.match(/foreign\s+key\s*\(\s*["`]?(\w+)["`]?\s*\)\s*references\s+["`]?([\w.]+)["`]?\s*\(\s*["`]?(\w+)/i);if(fk){fks.push({col:fk[1],rt:fk[2].split('.').pop(),rc:fk[3]});continue}
   if(/^(primary|unique|constraint|check|index|key)\b/i.test(p))continue;
   const cm=p.match(/^["`]?(\w+)["`]?\s+(\w+)/);if(!cm)continue;cols.push({name:cm[1],type:cm[2].toLowerCase()});
   const rr=p.match(/references\s+["`]?([\w.]+)["`]?\s*\(\s*["`]?(\w+)/i);if(rr)fks.push({col:cm[1],rt:rr[1].split('.').pop(),rc:rr[2]})}
  tables.push({name,cols,fks})}
 return tables}
function sqlDefaultB(tabs){const t=tabs.find(x=>x.name==='users')||tabs[0];if(!t)return null;
 if(t.name==='users'&&tabs.some(x=>x.name==='orders'))return{from:'users',cols:['users.full_name','users.email','orders.total','orders.created_at'],joins:[{type:'INNER',table:'orders',l:'users.id',r:'orders.user_id'}],where:[{col:'orders.status',op:'=',val:'paid'},{col:'orders.created_at',op:'>=',val:'2026-11-01'}],count:false,order:{col:'orders.total',dir:'DESC'},limit:50};
 return{from:t.name,cols:[],joins:[],where:[],count:false,order:{col:'',dir:'ASC'},limit:100}}
const sqlAlias=(name,used)=>{const a=name.split('_').filter(Boolean).map(w=>w[0]).join('').toLowerCase()||'t';let k=a,n=2;while(used.has(k))k=a+n++;used.add(k);return k};
function sqlBuild(tabs,B,dialect){const byT=Object.fromEntries(tabs.map(t=>[t.name,t]));const used=new Set();const al={};
 const inQ=[...new Set([B.from,...B.joins.map(j=>j.table)])];inQ.forEach(t=>al[t]=sqlAlias(t,used));
 const q=x=>/^[a-z_][a-z0-9_]*$/.test(x)&&!KW.has(x.toUpperCase())?x:dialect==='mysql'?'`'+x+'`':'"'+x+'"';
 const ok=k=>k&&inQ.includes(k.split('.')[0]);
 const ref=k=>{const[t,c]=k.split('.');return`${al[t]}.${q(c)}`};
 const typ=k=>{const[t,c]=k.split('.');const col=byT[t]&&byT[t].cols.find(x=>x.name===c);return col?col.type:'text'};
 const str=v=>`'${String(v).replace(/'/g,"''")}'`;
 const lit=(k,v)=>{v=String(v??'').trim();const ty=typ(k);if(/bool/.test(ty)){const b=/^(true|1|yes|t)$/i.test(v);return dialect==='sqlite'?(b?'1':'0'):(b?'TRUE':'FALSE')}
  if(/int|numeric|decimal|real|double|float|serial|money/.test(ty)&&/^-?\d+(\.\d+)?$/.test(v))return v;return str(v)};
 const cols=B.cols.filter(ok);const sel=cols.map(ref);if(B.count)sel.push('COUNT(*) AS row_count');if(!sel.length)sel.push('*');
 let s='SELECT'+(sel.length>1?'\n  '+sel.join(',\n  '):' '+sel[0]);
 s+=`\nFROM ${q(B.from)} ${al[B.from]}`;
 for(const j of B.joins){if(!byT[j.table])continue;s+=`\n${j.type==='INNER'?'JOIN':j.type+' JOIN'} ${q(j.table)} ${al[j.table]}${ok(j.l)&&ok(j.r)?` ON ${ref(j.l)} = ${ref(j.r)}`:''}`}
 const conds=B.where.filter(w=>ok(w.col)).map(w=>{const c=ref(w.col),v=w.val??'';switch(w.op){
  case'null':return`${c} IS NULL`;case'notnull':return`${c} IS NOT NULL`;
  case'contains':return`${c} ${dialect==='postgres'?'ILIKE':'LIKE'} ${str('%'+v+'%')}`;
  case'starts':return`${c} ${dialect==='postgres'?'ILIKE':'LIKE'} ${str(v+'%')}`;
  case'in':return`${c} IN (${String(v).split(',').map(x=>x.trim()).filter(Boolean).map(x=>lit(w.col,x)).join(', ')||'NULL'})`;
  default:return`${c} ${w.op} ${lit(w.col,v)}`}});
 if(conds.length)s+='\nWHERE '+conds.join('\n  AND ');
 if(B.count&&cols.length)s+='\nGROUP BY '+cols.map(ref).join(', ');
 if(B.order&&(B.order.col==='__count'&&B.count||ok(B.order.col)))s+=`\nORDER BY ${B.order.col==='__count'?'row_count':ref(B.order.col)} ${B.order.dir}`;
 if(B.limit)s+='\nLIMIT '+B.limit;
 return{sql:s+';',inQ,conds:conds.length}}
function sqlSuggestJoin(tabs,B){const inQ=[B.from,...B.joins.map(j=>j.table)];
 for(const t of tabs){if(inQ.includes(t.name))continue;
  for(const f of t.fks)if(inQ.includes(f.rt))return{type:'INNER',table:t.name,l:`${f.rt}.${f.rc}`,r:`${t.name}.${f.col}`};
  for(const qt of inQ){const T2=tabs.find(x=>x.name===qt);for(const f of(T2?T2.fks:[]))if(f.rt===t.name)return{type:'INNER',table:t.name,l:`${qt}.${f.col}`,r:`${t.name}.${f.rc}`}}}
 const other=tabs.find(t=>!inQ.includes(t.name));return other?{type:'INNER',table:other.name,l:'',r:''}:null}
const WOPS=[['=','is'],['<>','is not'],['>','>'],['>=','≥'],['<','<'],['<=','≤'],['contains','contains'],['starts','starts with'],['in','is one of'],['null','is empty'],['notnull','is not empty']];
function renderSQLBuild(m){const tabs=parseSchema(S.schema);const byT=Object.fromEntries(tabs.map(t=>[t.name,t]));
 if(tabs.length&&(!S.b||!byT[S.b.from]))S.b=sqlDefaultB(tabs);
 const B=tabs.length?S.b:null;let main,stat;
 const schemaPane=`<details class="pane" id="bschema" ${S.schemaOpen||!tabs.length?'open':''}><summary class="ph" style="cursor:pointer;list-style:none">Schema<span class="sub">${tabs.length?`${tabs.length} tables: ${esc(tabs.map(t=>t.name).join(', '))}`:'Paste CREATE TABLE statements'}</span><span class="sp"><button class="b g" id="bsample" style="height:28px">Sample</button></span></summary><textarea class="code" id="bsch" spellcheck="false" aria-label="Schema" style="min-height:160px;max-height:260px">${esc(S.schema)}</textarea></details>`;
 if(!B){main=`<div class="pane"><div class="empty">No CREATE TABLE statements found. Paste your schema above, or load the sample.</div></div>`;stat='<span class="st-bad">No tables</span>'}
 else{B.joins=B.joins.filter(j=>byT[j.table]);const out=sqlBuild(tabs,B,S.dialect);const inQ=out.inQ;
  const colOpts=(sel,empty,extra='')=>`${empty?`<option value="">${empty}</option>`:''}${extra}${inQ.map(t=>`<optgroup label="${esc(t)}">${byT[t].cols.map(c=>{const k=t+'.'+c.name;return`<option value="${esc(k)}" ${k===sel?'selected':''}>${esc(c.name)}</option>`}).join('')}</optgroup>`).join('')}`;
  const tabOpts=sel=>tabs.map(t=>`<option ${t.name===sel?'selected':''}>${esc(t.name)}</option>`).join('');
  const sugg=sqlSuggestJoin(tabs,B);
  const ex=sqlExplain(out.sql);
  main=`<div class="g2b g2e" style="display:grid"><div class="pane"><div class="ph">Query<span class="sub">Pick what you need. The SQL updates as you go.</span></div><div class="pb bq">
   <div class="bl">From</div><div class="row"><select class="in" id="bfrom" aria-label="From table">${tabOpts(B.from)}</select></div>
   <div class="bl">Join</div><div class="bst">${B.joins.map((j,i)=>`<div class="row"><select class="in" data-jt="${i}" aria-label="Join type">${[['INNER','Inner join'],['LEFT','Left join'],['RIGHT','Right join'],['FULL','Full join']].map(([v,l])=>`<option value="${v}" ${v===j.type?'selected':''}>${l}</option>`).join('')}</select><select class="in" data-jtab="${i}" aria-label="Join table">${tabOpts(j.table)}</select><span class="nu">on</span><select class="in" data-jl="${i}" aria-label="Join column">${colOpts(j.l,'Column')}</select><span class="nu">=</span><select class="in" data-jr="${i}" aria-label="Matching column">${colOpts(j.r,'Column')}</select><button class="ib" data-jdel="${i}" aria-label="Remove join">${ic('x')}</button></div>`).join('')}${sugg?`<div><button class="b g" id="bjadd" style="height:28px;margin-left:-8px">${ic('plus')}Add join${sugg.l?`<span class="nu" style="font-weight:400">${esc(sugg.table)}</span>`:''}</button></div>`:''}</div>
   <div class="bl">Columns</div><div class="bst">${inQ.map(t=>`<div class="row"><span class="nu bctn">${esc(t)}</span>${byT[t].cols.map(c=>{const k=t+'.'+c.name,on=B.cols.includes(k);return`<button class="ck ${on?'on':''}" data-ck="${esc(k)}" aria-pressed="${on}">${esc(c.name)}</button>`}).join('')}</div>`).join('')}${B.cols.length?'':'<div class="note">None picked: returns every column.</div>'}</div>
   <div class="bl">Where</div><div class="bst">${B.where.map((w,i)=>`<div class="row"><select class="in" data-wc="${i}" aria-label="Condition column">${colOpts(w.col,'Column')}</select><select class="in" data-wo="${i}" aria-label="Condition">${WOPS.map(([v,l])=>`<option value="${v}" ${v===w.op?'selected':''}>${l}</option>`).join('')}</select>${['null','notnull'].includes(w.op)?'':`<input class="in mono" id="bwv${i}" data-wv="${i}" value="${esc(w.val??'')}" aria-label="Value" placeholder="${w.op==='in'?'a, b, c':'Value'}" style="width:150px">`}<button class="ib" data-wdel="${i}" aria-label="Remove condition">${ic('x')}</button></div>`).join('')}<div><button class="b g" id="bwadd" style="height:28px;margin-left:-8px">${ic('plus')}Add condition</button></div></div>
   <div class="bl">Summarize</div><div class="row"><label class="lab">Count rows per picked column <button class="tg ${B.count?'on':''}" id="bcount" aria-label="Count rows" aria-pressed="${B.count}"></button></label></div>
   <div class="bl">Sort</div><div class="row"><select class="in" id="bord" aria-label="Sort by">${colOpts(B.order.col,'No sorting',B.count?`<option value="__count" ${B.order.col==='__count'?'selected':''}>row_count</option>`:'')}</select>${B.order.col?`<div class="seg sm" id="bdir"><button data-d="ASC" class="${B.order.dir==='ASC'?'on':''}">Ascending</button><button data-d="DESC" class="${B.order.dir==='DESC'?'on':''}">Descending</button></div>`:''}</div>
   <div class="bl">Limit</div><div class="row"><input class="in mono" id="blim" type="number" min="1" value="${B.limit||''}" placeholder="No limit" aria-label="Row limit" style="width:110px"></div>
  </div></div>
  <div class="pane"><div class="ph">SQL<span class="sub">${DIALECTS[S.dialect]}</span><span class="sp"><button class="b g" id="bexplain" style="height:28px">Explain this</button><button class="ib" data-copy="${esc(out.sql)}" aria-label="Copy SQL">${ic('copy')}</button></span></div><pre class="findable">${sqlHL(out.sql)}</pre>
   ${ex.ok?`<div class="ph" style="border-top:1px solid var(--bd)">Reads as</div><ol class="rl findable">${ex.steps.map(s=>`<li>${s.h}${s.list?' '+s.list.join('; '):''}</li>`).join('')}</ol>`:''}</div></div>`;
  stat=`<span class="st-ok">${ic('check','width:13px;height:13px;vertical-align:-2px')} ${inQ.length} ${inQ.length===1?'table':'tables'}</span><span>${out.conds} ${out.conds===1?'condition':'conditions'}</span>`}
 m.innerHTML=`<div class="content">${schemaPane}${main}</div><div class="status">${stat}<span class="r">${DIALECTS[S.dialect]}</span></div>`;
 const up=()=>{saveS();render()};
 $('#bschema').ontoggle=e=>{S.schemaOpen=e.target.open;saveS()};
 const bs=$('#bsch');let tm;bs.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{S.schema=bs.value;S.schemaOpen=true;saveS();rerender('#bsch')},200)};
 $('#bsample').onclick=e=>{e.preventDefault();S.schema=SCHEMA_SAMPLE;S.b=null;up()};
 if(!B)return;
 const on=(sel,ev,f)=>m.querySelectorAll(sel).forEach(el=>el[ev]=()=>f(el));
 on('#bfrom','onchange',el=>{S.b={from:el.value,cols:[],joins:[],where:[],count:false,order:{col:'',dir:'ASC'},limit:B.limit||100};up()});
 on('[data-jt]','onchange',el=>{B.joins[+el.dataset.jt].type=el.value;up()});
 on('[data-jtab]','onchange',el=>{const j=B.joins[+el.dataset.jtab];j.table=el.value;j.l='';j.r='';const t=tabs.find(x=>x.name===el.value);const inQ=[B.from,...B.joins.filter(x=>x!==j).map(x=>x.table)];
  for(const f of t.fks)if(inQ.includes(f.rt)){j.l=`${f.rt}.${f.rc}`;j.r=`${t.name}.${f.col}`}up()});
 on('[data-jl]','onchange',el=>{B.joins[+el.dataset.jl].l=el.value;up()});on('[data-jr]','onchange',el=>{B.joins[+el.dataset.jr].r=el.value;up()});
 on('[data-jdel]','onclick',el=>{const j=B.joins.splice(+el.dataset.jdel,1)[0];B.cols=B.cols.filter(k=>!k.startsWith(j.table+'.'));up()});
 on('#bjadd','onclick',()=>{const s=sqlSuggestJoin(tabs,B);if(s)B.joins.push(s);up()});
 on('[data-ck]','onclick',el=>{const k=el.dataset.ck;B.cols=B.cols.includes(k)?B.cols.filter(x=>x!==k):[...B.cols,k];up()});
 on('[data-wc]','onchange',el=>{B.where[+el.dataset.wc].col=el.value;up()});on('[data-wo]','onchange',el=>{B.where[+el.dataset.wo].op=el.value;up()});
 m.querySelectorAll('[data-wv]').forEach(el=>el.oninput=()=>{B.where[+el.dataset.wv].val=el.value;saveS();rerender('#'+el.id)});
 on('[data-wdel]','onclick',el=>{B.where.splice(+el.dataset.wdel,1);up()});
 on('#bwadd','onclick',()=>{B.where.push({col:'',op:'=',val:''});up()});
 on('#bcount','onclick',()=>{B.count=!B.count;if(!B.count&&B.order.col==='__count')B.order.col='';up()});
 on('#bord','onchange',el=>{B.order.col=el.value;up()});on('#bdir button','onclick',el=>{B.order.dir=el.dataset.d;up()});
 const bl=$('#blim');bl.oninput=()=>{B.limit=Math.max(0,parseInt(bl.value)||0);saveS();rerender('#blim')};
 on('#bexplain','onclick',()=>{S.q=sqlBuild(tabs,B,S.dialect).sql;S.view='query';up()});
}
function renderSQL(m){m.onmouseover=null;m.onfocusin=null;({query:renderSQLQuery,plan:renderSQLPlan,build:renderSQLBuild}[S.view]||renderSQLQuery)(m)}

