'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase';

type Row = Record<string, any>;
type Tab = 'overview'|'products'|'materials'|'customers'|'expenses'|'freezer';
const db=createClient();
const sections: {id:Tab;label:string;icon:string}[]=[
 {id:'overview',label:'Dashboard',icon:'⌂'},{id:'products',label:'Products',icon:'▣'},
 {id:'materials',label:'Raw Materials',icon:'▤'},{id:'customers',label:'Customers',icon:'♙'},
 {id:'expenses',label:'Expenses',icon:'₹'},{id:'freezer',label:'Freezer Log',icon:'❄'}
];
const money=(v:number)=>new Intl.NumberFormat('en-LK',{style:'currency',currency:'LKR',maximumFractionDigits:2}).format(Number(v||0));
export default function Home(){
 const [user,setUser]=useState<any>(null),[role,setRole]=useState(''),[tab,setTab]=useState<Tab>('overview');
 const [rows,setRows]=useState<Row[]>([]),[counts,setCounts]=useState<Record<string,number>>({});
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [form,setForm]=useState<Row>({});
 const canManage=['admin','manager'].includes(role);
 const load=useCallback(async()=>{
  if(!user)return;
  setLoading(true);setMessage('');
  const table=tab==='products'?'products':tab==='materials'?'raw_materials':tab==='customers'?'customers':tab==='expenses'?'expenses':tab==='freezer'?'freezer_logs':null;
  if(table){
   const sortKey=table==='expenses'?'expense_date':table==='freezer_logs'?'logged_at':'created_at';
   const {data,error}=await db.from(table).select('*').order(sortKey,{ascending:false}).limit(100);
   if(error)setMessage(error.message);else setRows(data||[]);
  }else{
   const names=['products','raw_materials','customers','expenses','production_batches','sales_invoices'];
   const results=await Promise.all(names.map(n=>db.from(n).select('*',{count:'exact',head:true})));
   const c:Record<string,number>={};names.forEach((n,i)=>c[n]=results[i].count||0);setCounts(c);
   const {data,error}=await db.from('expenses').select('amount_lkr').limit(500);
   if(error)setMessage(error.message);else setCounts(prev=>({...prev,expense_total:(data||[]).reduce((s,r)=>s+Number(r.amount_lkr||0),0)}));
   setRows([]);
  }
  setLoading(false);
 },[user,tab]);
 useEffect(()=>{let sub:any;db.auth.getUser().then(async({data})=>{setUser(data.user);if(data.user){const p=await db.from('profiles').select('role,full_name').eq('id',data.user.id).maybeSingle();setRole(p.data?.role||'sales');}});const a=db.auth.onAuthStateChange((_e,s)=>setUser(s?.user||null));sub=a.data.subscription;return()=>sub.unsubscribe()},[]);
 useEffect(()=>{if(user)load()},[user,load]);
 const signOut=async()=>{await db.auth.signOut();setUser(null)};
 const save=async(e:React.FormEvent)=>{
  e.preventDefault();setBusy(true);setMessage('');
  const map:Record<string,string>={products:'products',materials:'raw_materials',customers:'customers',expenses:'expenses',freezer:'freezer_logs'};
  const table=map[tab];if(!table){setBusy(false);return}
  const payload={...form};
  delete payload.id;delete payload.created_at;
  if(tab==='products'){payload.size_ml=Number(payload.size_ml);payload.retail_price_lkr=Number(payload.retail_price_lkr||0);payload.wholesale_price_lkr=Number(payload.wholesale_price_lkr||0)}
  if(tab==='expenses')payload.amount_lkr=Number(payload.amount_lkr);
  if(tab==='freezer'&&payload.temperature_c!=='')payload.temperature_c=Number(payload.temperature_c);
  const {error}=await db.from(table).insert(payload);
  if(error)setMessage(error.message);else{setMessage('Saved successfully.');setForm({});await load()}
  setBusy(false);
 };
 const remove=async(id:string)=>{
  if(!canManage||!confirm('Delete this record?'))return;
  const map:Record<string,string>={products:'products',materials:'raw_materials',customers:'customers',expenses:'expenses',freezer:'freezer_logs'};
  const {error}=await db.from(map[tab]).delete().eq('id',id);setMessage(error?.message||'Record deleted.');await load();
 };
 if(!user)return <main className="login-shell"><section className="login-card"><div className="logo-mark">RF</div><p className="eyebrow">BUSINESS MANAGEMENT SYSTEM</p><h1>RF ICE POPS ERP</h1><p className="muted">Secure staff sign in</p><Login/></section></main>;
 const title=sections.find(s=>s.id===tab)?.label||'Dashboard';
 return <main className="erp">
  <aside className="sidebar"><div className="side-brand"><div className="logo-mark small">RF</div><div><b>RF ICE POPS</b><small>ERP SYSTEM</small></div></div><nav>{sections.map(s=><button key={s.id} className={tab===s.id?'nav active':'nav'} onClick={()=>{setTab(s.id);setForm({});setMessage('')}}><span>{s.icon}</span>{s.label}</button>)}</nav><div className="side-foot"><small>Signed in as</small><b>{user.email}</b><small>{role.toUpperCase()}</small><button className="logout" onClick={signOut}>Sign out</button></div></aside>
  <section className="main"><header className="header"><div><small>RF ICE POPS / MANAGEMENT</small><h1>{title}</h1></div><div className="user-chip">{user.email}</div></header>
  {message&&<div className="notice">{message}</div>}
  {tab==='overview'?<><div className="intro"><h2>Welcome back</h2><p>Business overview · Sri Lankan Rupees (LKR)</p></div><div className="stats">
   {[[ 'Products',counts.products||0,'▣'],['Raw materials',counts.raw_materials||0,'▤'],['Customers',counts.customers||0,'♙'],['Sales invoices',counts.sales_invoices||0,'▧'],['Production batches',counts.production_batches||0,'⚙'],['Expenses recorded',money(counts.expense_total||0),'₹']].map(([a,b,c])=><article className="stat" key={String(a)}><span>{c}</span><small>{a}</small><strong>{b}</strong></article>)}
  </div><div className="panel"><h3>Business modules</h3><p>Start by adding your products, raw materials and customers. Sales, production posting and accounting workflows will be enabled after stock and transaction validation.</p><div className="quick">{sections.slice(1).map(s=><button key={s.id} onClick={()=>setTab(s.id)}>{s.icon} {s.label} →</button>)}</div></div></>:<div className="workspace">
   <div className="panel"><div className="panel-title"><div><h3>Add {title.slice(0,-1)||title}</h3><p>Enter the details and save to your cloud database.</p></div></div>
   <form className="data-form" onSubmit={save}>
   {tab==='products'&&<><label>Product name<input required value={form.name||''} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Mango Fruit Pop"/></label><label>Category<select required value={form.category||'fruit_pop'} onChange={e=>setForm({...form,category:e.target.value})}><option value="fruit_pop">Fruit Pops</option><option value="milk_pop">Milk Pops</option></select></label><label>Flavour<input value={form.flavour||''} onChange={e=>setForm({...form,flavour:e.target.value})} placeholder="Mango"/></label><label>Size (ml)<input required type="number" min="1" step="0.01" value={form.size_ml||''} onChange={e=>setForm({...form,size_ml:e.target.value})}/></label><label>Retail price (LKR)<input type="number" min="0" step="0.01" value={form.retail_price_lkr??''} onChange={e=>setForm({...form,retail_price_lkr:e.target.value})}/></label><label>Wholesale price (LKR)<input type="number" min="0" step="0.01" value={form.wholesale_price_lkr??''} onChange={e=>setForm({...form,wholesale_price_lkr:e.target.value})}/></label></>}
   {tab==='materials'&&<><label>Material name<input required value={form.name||''} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Sugar"/></label><label>SKU<input value={form.sku||''} onChange={e=>setForm({...form,sku:e.target.value})}/></label><label>Unit<input required value={form.unit||''} onChange={e=>setForm({...form,unit:e.target.value})} placeholder="kg / L / pcs"/></label><label>Reorder level<input type="number" min="0" step="0.001" value={form.reorder_level??0} onChange={e=>setForm({...form,reorder_level:e.target.value})}/></label></>}
   {tab==='customers'&&<><label>Customer name<input required value={form.name||''} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Phone<input value={form.phone||''} onChange={e=>setForm({...form,phone:e.target.value})}/></label><label>Address<input value={form.address||''} onChange={e=>setForm({...form,address:e.target.value})}/></label><label>Customer type<select value={form.customer_type||'wholesale'} onChange={e=>setForm({...form,customer_type:e.target.value})}><option value="wholesale">Wholesale</option><option value="retail">Retail</option></select></label></>}
   {tab==='expenses'&&<><label>Expense category<input required value={form.category||''} onChange={e=>setForm({...form,category:e.target.value})} placeholder="Transport / Electricity"/></label><label>Description<input value={form.description||''} onChange={e=>setForm({...form,description:e.target.value})}/></label><label>Amount (LKR)<input required type="number" min="0.01" step="0.01" value={form.amount_lkr||''} onChange={e=>setForm({...form,amount_lkr:e.target.value})}/></label><label>Payment method<select value={form.payment_method||'cash'} onChange={e=>setForm({...form,payment_method:e.target.value})}><option value="cash">Cash</option><option value="bank">Bank</option><option value="card">Card</option><option value="other">Other</option></select></label></>}
   {tab==='freezer'&&<><label>Temperature (°C)<input type="number" step="0.1" value={form.temperature_c||''} onChange={e=>setForm({...form,temperature_c:e.target.value})} placeholder="-18"/></label><label>Notes<input value={form.notes||''} onChange={e=>setForm({...form,notes:e.target.value})}/></label></>}
   <button className="primary" disabled={busy}>{busy?'Saving…':'Save record'}</button>
   </form></div>
   <div className="panel"><div className="panel-title"><div><h3>{title} list</h3><p>Latest 100 records</p></div><button className="refresh" onClick={load}>↻ Refresh</button></div>
   {loading?<p>Loading…</p>:rows.length===0?<p className="empty">No records yet. Add your first record above.</p>:<div className="table-wrap"><table><thead><tr>{Object.keys(rows[0]).filter(k=>!['id','created_at'].includes(k)).slice(0,7).map(k=><th key={k}>{k.replaceAll('_',' ')}</th>)}{canManage&&<th>Action</th>}</tr></thead><tbody>{rows.map(r=><tr key={r.id}>{Object.keys(r).filter(k=>!['id','created_at'].includes(k)).slice(0,7).map(k=><td key={k}>{String(r[k]??'—')}</td>)}{canManage&&<td><button className="delete" onClick={()=>remove(r.id)}>Delete</button></td>}</tr>)}</tbody></table></div>}</div>
  </div>}
  <footer>RF ICE POPS ERP · Private business workspace · LKR</footer></section></main>;
}
function Login(){const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[info,setInfo]=useState('');async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setInfo('');const {error}=await db.auth.signInWithPassword({email,password});if(error)setError(error.message);setBusy(false)}async function reset(){setError('');setInfo('');if(!email){setError('Enter your account email first.');return}setBusy(true);const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:`${window.location.origin}/reset-password`});if(error)setError(error.message);else setInfo('Password reset link sent. Check your inbox and spam folder.');setBusy(false)}return <form onSubmit={submit}><label>Email address<input type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy}>{busy?'Please wait…':'Sign in'}</button><button type="button" className="refresh" disabled={busy} onClick={reset}>Forgot password?</button>{error&&<p className="message">{error}</p>}{info&&<p className="message">{info}</p>}<small>Staff accounts are managed by the administrator.</small></form>}
