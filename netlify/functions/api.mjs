import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import base from '../data/products.mjs';
const STATUS=['baru','diproses','selesai','batal'];
const env=process.env, COLS=['photos','prices','products','site','stock'];
const json=(o,s=200)=>Response.json(o,{status:s,headers:{'cache-control':'no-store'}});
const mac=b=>crypto.createHmac('sha256',env.AUTH_SECRET).update(b).digest('base64url');
const same=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y)};
const phone=v=>String(v||'').replace(/\D/g,'').replace(/^0/,'62');
function session(u){const b=Buffer.from(JSON.stringify({...u,exp:Date.now()+(u.r==='admin'?12:720)*36e5})).toString('base64url');return json({token:b+'.'+mac(b),user:u})}
function who(req){try{const [b,s]=(req.headers.get('authorization')||'').slice(7).split('.');if(!same(s,mac(b)))return null;const u=JSON.parse(Buffer.from(b,'base64url'));return u.exp>Date.now()?u:null}catch{return null}}

async function adjust(db,ch){
  for(let i=0;i<6;i++){
    const c=await db.getWithMetadata('col_stock',{type:'json'}); if(!c) return {held:[]};
    const s=c.data, held=[];
    for(const [id,d] of ch){ if(!Object.hasOwn(s,id)) continue; const n=s[id].qty+d; if(n<0) return {short:id,left:s[id].qty}; s[id]={qty:n}; held.push([id,-d]) }
    if(!held.length||(await db.setJSON('col_stock',s,{onlyIfMatch:c.etag})).modified) return {held}
  }
  return {busy:true}
}
const rid=()=>Date.now().toString(36)+crypto.randomBytes(3).toString('hex');
const log=(db,u,k,text)=>db.setJSON('log_'+rid(),{at:Date.now(),uid:u.u,by:u.n,role:u.r,k,text});
const all=async(db,prefix,max)=>{const {blobs}=await db.list({prefix});return Promise.all(blobs.map(b=>b.key).sort().reverse().slice(0,max).map(async key=>({key,...await db.get(key,{type:'json'})})))};
const html=v=>String(v).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
async function product(db,id){
  const add=await db.get('col_products',{type:'json'})||{}, x=base.find(p=>p[3]===id);
  return Object.hasOwn(add,id)?add[id]:x&&{name:x[0],price:x[1],unit:x[2]};
}
export default async req=>{
  const path=new URL(req.url).pathname, M=req.method;
  try{
    const db=getStore({name:'apotek',consistency:'strong'});
    if((env.AUTH_SECRET||'').length<32) return json({error:'AUTH_SECRET belum diatur (min. 32 karakter)'},500);
    let m;
    const origin=new URL(req.url).origin;
    if(path==='/api/ping') return json({ok:true});
    if(M==='GET'&&(m=path.match(/^\/_blob\/(\w+)$/))){
      const v=await db.get('img_'+m[1],{type:'arrayBuffer'});
      return v?new Response(v,{headers:{'content-type':'image/jpeg','x-content-type-options':'nosniff','cache-control':'public,max-age=31536000,immutable'}}):json({error:'not found'},404)}
    const pm=M==='GET'&&path.match(/^\/p\/([\w-]+)$/);
    if(pm){
      const id=pm[1], n=await product(db,id); if(!n) return Response.redirect(new URL('/',req.url),302);
      const [ph,pr]=await Promise.all(['col_photos','col_prices'].map(async k=>await db.get(k,{type:'json'})||{}));
      const o=new URL(req.url).origin, img=o+(ph[id]?.assetId?'/_blob/'+ph[id].assetId:'/favicon.png');
      const t=html(n.name), d=html('Rp '+Number(pr[id]?.price||n.price).toLocaleString('id-ID')+' per '+n.unit+' - Apotek Ronggolawe');
      return new Response(`<!doctype html><meta charset="utf-8"><title>${t}</title><meta property="og:type" content="website"><meta property="og:site_name" content="Apotek Ronggolawe"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:image" content="${img}"><meta property="og:url" content="${o}/p/${id}"><meta name="twitter:card" content="summary_large_image"><a href="/#p-${id}">Lihat ${t}</a><script>location.replace('/#p-${id}')</script>`,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}})}
    if(M==='POST'&&(path==='/api/login'||path==='/api/register')){
      const b=await req.json(), id=phone(b.u);
      const norm=v=>String(v||'').trim().replace(/\s+/g,' ').toLowerCase();
      const n=String(b.n||'').trim().replace(/\s+/g,' ').slice(0,60), valid=n&&/^\d{9,15}$/.test(id);
      if(path==='/api/register'){
        if(!valid) return json({error:'Isi nama lengkap dan nomor WhatsApp yang benar'},400);
        const r=await db.setJSON('user_'+id,{n},{onlyIfNew:true});
        if(!r.modified) return json({error:'Nomor sudah terdaftar, silakan masuk'},409);
        return session({u:id,n,r:'buyer'})}
      if(b.role==='admin'){
        const aw=phone(env.ADMIN_WA);
        // nomor toko tampil publik, jadi tidak boleh dipakai sebagai kunci admin
        if(!env.ADMIN_NAME||!/^\d{9,15}$/.test(aw)||aw==='6282233732525') return json({error:'Atur ADMIN_NAME dan ADMIN_WA (bukan nomor toko) di Netlify'},500);
        if(valid&&same(norm(n),norm(env.ADMIN_NAME))&&same(id,aw)) return session({u:'admin',n:env.ADMIN_NAME,r:'admin'});
        const ad=valid&&await db.get('admin_'+id,{type:'json'});
        if(ad&&norm(ad.n)===norm(n)) return session({u:'a'+id,n:ad.n,r:'admin'});
      }else{
        const x=valid&&await db.get('user_'+id,{type:'json'});
        if(x&&norm(x.n)===norm(n)) return session({u:id,n:x.n,r:'buyer'});
      }
      return json({error:'Nama atau nomor WhatsApp tidak cocok'},401)}
    m=path.match(/^\/api\/col\/(\w+)(?:\/([\w-]+))?$/);
    if(m&&!COLS.includes(m[1])) return json({error:'not found'},404);
    if(m&&!m[2]&&M==='GET') return json(await db.get('col_'+m[1],{type:'json'})||{});
    const u=who(req);
    if(!u) return json({error:'Silakan login'},401);
    if(u.r==='admin'&&u.u!=='admin'&&!await db.get('admin_'+u.u.slice(1),{type:'json'})) return json({error:'Akses admin sudah dicabut'},401);
    if(path==='/api/orders'&&M==='POST'){
      const b=await req.json(), list=Array.isArray(b.items)?b.items:[];
      if(!list.length||list.length>50) return json({error:'Isi keranjang 1 sampai 50 produk'},400);
      const [prices,added]=await Promise.all(['col_prices','col_products'].map(async k=>await db.get(k,{type:'json'})||{}));
      if(new Set(list.map(x=>x.id)).size!==list.length) return json({error:'Produk ganda di keranjang'},400);
      const items=[];
      for(const {id,q} of list){
        const x=base.find(p=>p[3]===id), n=Object.hasOwn(added,id)?added[id]:x&&{name:x[0],price:x[1],unit:x[2]};
        if(!n||!Number.isInteger(q)||q<1||q>999) return json({error:'Produk atau jumlah tidak valid'},400);
        items.push({id,name:n.name,unit:n.unit,q,price:prices[id]?.price||n.price})}
      const id=Date.now().toString(36)+crypto.randomBytes(3).toString('hex');
      const o={id,uid:u.u,buyer:u.n,at:Date.now(),status:'baru',note:String(b.note||'').slice(0,300),items,total:items.reduce((t,i)=>t+i.price*i.q,0)};
      const st=await adjust(db,list.map(x=>[x.id,-x.q]));
      if(st.short) return json({error:'Stok '+items[list.findIndex(x=>x.id===st.short)].name+' tinggal '+st.left},409);
      if(st.busy) return json({error:'Sedang ramai, coba lagi'},409);
      o.held=st.held;
      try{await db.setJSON('order_'+u.u+'_'+id,o)}catch(e){await adjust(db,st.held);throw e}
      if(st.held.length) await log(db,u,'stok','Pesanan INV-'+id.toUpperCase()+': '+st.held.map(([p,q])=>'stok -'+q+' '+items[list.findIndex(x=>x.id===p)].name).join(', '));
      return json(o)}
    if(path==='/api/orders'&&M==='GET'){
      const {blobs}=await db.list({prefix:u.r==='admin'?'order_':'order_'+u.u+'_'});
      const keys=blobs.map(x=>x.key).sort((x,y)=>y.split('_').pop().localeCompare(x.split('_').pop())).slice(0,u.r==='admin'?1000:200);
      const orders=(await Promise.all(keys.map(k=>db.get(k,{type:'json'})))).filter(Boolean);
      const buyers=u.r==='admin'?(await db.list({prefix:'user_'})).blobs.length:undefined;
      return json({orders,buyers})}
    if(u.r!=='admin') return json({error:'Khusus admin'},403);
    if(path==='/api/logs'&&M==='GET') return json(await all(db,'log_',300));
    const am=path.match(/^\/api\/admins(?:\/(\d+))?$/);
    if(am){
      if(u.u!=='admin') return json({error:'Khusus admin utama'},403);
      if(M==='GET') return json((await all(db,'admin_',50)).map(x=>({u:x.key.slice(6),n:x.n})));
      if(M==='POST'){
        const b=await req.json(), id=phone(b.u), n=String(b.n||'').trim().replace(/\s+/g,' ').slice(0,60);
        if(!n||!/^\d{9,15}$/.test(id)||id==='6282233732525') return json({error:'Isi nama dan nomor rahasia (bukan nomor toko)'},400);
        if(!(await db.setJSON('admin_'+id,{n},{onlyIfNew:true})).modified) return json({error:'Nomor sudah jadi admin'},409);
        await log(db,u,'admin','Menambah admin '+n); return json({ok:true})}
      if(M==='DELETE'&&am[1]){const x=await db.get('admin_'+am[1],{type:'json'}); await db.delete('admin_'+am[1]); await log(db,u,'admin','Menghapus admin '+(x?.n||'')); return json({ok:true})}
    }
    if(path==='/api/upload'&&M==='POST'){
      const buf=await req.arrayBuffer(), h=new Uint8Array(buf.slice(0,3));
      if(buf.byteLength>3e6||h[0]!==255||h[1]!==216) return json({error:'Harus JPEG maksimal 3 MB'},400);
      const id=crypto.randomBytes(8).toString('hex'); await db.set('img_'+id,buf); return json({id})}
    if(m&&m[2]&&(M==='PUT'||M==='DELETE')){
      const key='col_'+m[1], val=M==='PUT'?await req.json():null;
      if(val&&m[1]==='stock'&&!(Number.isInteger(val.qty)&&val.qty>=0&&val.qty<=100000)) return json({error:'Stok harus angka 0 sampai 100000'},400);
      if(val&&m[1]==='site'&&m[2]==='pay'&&!(Array.isArray(val.accounts)&&val.accounts.length<=5)) return json({error:'Maksimal 5 rekening'},400);
      for(let i=0;i<5;i++){
        const cur=await db.getWithMetadata(key,{type:'json'}), col=cur?.data||{};
        const old=col[m[2]];
        if(val) col[m[2]]=val; else delete col[m[2]];
        const r=await db.setJSON(key,col,cur?{onlyIfMatch:cur.etag}:{onlyIfNew:true});
        if(r.modified){
          const c=m[1], name=c==='site'?m[2]:(await product(db,m[2]))?.name||m[2];
          const text=c==='stock'?`Stok ${name}: ${old?.qty??'bebas'} -> ${val?.qty??'bebas'}`:c==='prices'?`Harga ${name}: ${old?.price??'awal'} -> ${val?.price??'awal'}`:c==='photos'?'Foto produk '+name:c==='products'?'Data produk '+name:name==='pay'?'Info pembayaran diubah':'Foto '+name+' diubah';
          await log(db,u,c==='stock'?'stok':c,text); return json({ok:true})}}
      return json({error:'Sedang ramai, coba lagi'},409)}
    if(M==='PUT'&&(m=path.match(/^\/api\/orders\/([^/]+)\/(\w+)$/))){
      const key='order_'+decodeURIComponent(m[1])+'_'+m[2], b=await req.json(), c=await db.getWithMetadata(key,{type:'json'});
      if(!c) return json({error:'Pesanan tidak ditemukan'},404);
      const next={...c.data}, did=[], dead=c.data.status==='batal';
      if(b.status!==undefined){ if(dead||!STATUS.includes(b.status)) return json({error:'Status tidak bisa diubah'},409); next.status=b.status; did.push('status '+b.status) }
      if(b.paid!==undefined){ if(dead) return json({error:'Pesanan sudah batal'},409); next.paid=b.paid===true; next.paidAt=next.paid?Date.now():null; next.paidBy=u.n; did.push(next.paid?'LUNAS':'BELUM DIBAYAR') }
      if(b.proof!==undefined){ if(!/^[a-f0-9]{16}$/.test(b.proof)) return json({error:'Bukti tidak valid'},400); next.proof=b.proof; did.push('upload bukti transfer') }
      if(!(await db.setJSON(key,next,{onlyIfMatch:c.etag})).modified) return json({error:'Pesanan baru saja berubah, muat ulang'},409);
      await log(db,u,'pesanan','INV-'+m[2].toUpperCase()+': '+did.join(', '));
      if(b.status==='batal'&&c.data.held?.length){
        if((await adjust(db,c.data.held)).busy) return json({error:'Dibatalkan, tetapi stok belum kembali. Perbarui manual.'},409);
        await log(db,u,'stok','Batal INV-'+m[2].toUpperCase()+': stok dikembalikan '+c.data.held.map(([p,q])=>'+'+q+' '+(c.data.items.find(i=>i.id===p)?.name||p)).join(', '))}
      return json({ok:true})}
    return json({error:'not found'},404);
  }catch(e){console.error(e);return json({error:'Kesalahan server'},500)}
};
export const config={path:['/api/*','/_blob/*','/p/*']};
