import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import base from '../data/products.mjs';
const STATUS=['baru','diproses','selesai','batal'];
const env=process.env, COLS=['photos','prices','products','site'];
const json=(o,s=200)=>Response.json(o,{status:s,headers:{'cache-control':'no-store'}});
const mac=b=>crypto.createHmac('sha256',env.AUTH_SECRET).update(b).digest('base64url');
const same=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y)};
const phone=v=>String(v||'').replace(/\D/g,'').replace(/^0/,'62');
function session(u){const b=Buffer.from(JSON.stringify({...u,exp:Date.now()+(u.r==='admin'?12:720)*36e5})).toString('base64url');return json({token:b+'.'+mac(b),user:u})}
function who(req){try{const [b,s]=(req.headers.get('authorization')||'').slice(7).split('.');if(!same(s,mac(b)))return null;const u=JSON.parse(Buffer.from(b,'base64url'));return u.exp>Date.now()?u:null}catch{return null}}

export default async req=>{
  const path=new URL(req.url).pathname, M=req.method;
  try{
    const db=getStore({name:'apotek',consistency:'strong'});
    if((env.AUTH_SECRET||'').length<32) return json({error:'AUTH_SECRET belum diatur (min. 32 karakter)'},500);
    let m;
    if(path==='/api/ping') return json({ok:true});
    if(M==='GET'&&(m=path.match(/^\/_blob\/(\w+)$/))){
      const v=await db.get('img_'+m[1],{type:'arrayBuffer'});
      return v?new Response(v,{headers:{'content-type':'image/jpeg','x-content-type-options':'nosniff','cache-control':'public,max-age=31536000,immutable'}}):json({error:'not found'},404)}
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
        if(valid&&same(norm(n),norm(env.ADMIN_NAME))&&same(id,aw)) return session({u:'admin',n:'Admin',r:'admin'});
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
    if(path==='/api/orders'&&M==='POST'){
      const b=await req.json(), list=Array.isArray(b.items)?b.items:[];
      if(!list.length||list.length>50) return json({error:'Isi keranjang 1 sampai 50 produk'},400);
      const [prices,added]=await Promise.all(['col_prices','col_products'].map(async k=>await db.get(k,{type:'json'})||{}));
      const items=[];
      for(const {id,q} of list){
        const x=base.find(p=>p[3]===id), n=Object.hasOwn(added,id)?added[id]:x&&{name:x[0],price:x[1],unit:x[2]};
        if(!n||!Number.isInteger(q)||q<1||q>999) return json({error:'Produk atau jumlah tidak valid'},400);
        items.push({name:n.name,unit:n.unit,q,price:prices[id]?.price||n.price})}
      const id=Date.now().toString(36)+crypto.randomBytes(3).toString('hex');
      const o={id,uid:u.u,buyer:u.n,at:Date.now(),status:'baru',note:String(b.note||'').slice(0,300),items,total:items.reduce((t,i)=>t+i.price*i.q,0)};
      await db.setJSON('order_'+u.u+'_'+id,o); return json(o)}
    if(path==='/api/orders'&&M==='GET'){
      const {blobs}=await db.list({prefix:u.r==='admin'?'order_':'order_'+u.u+'_'});
      const keys=blobs.map(x=>x.key).sort((x,y)=>y.split('_').pop().localeCompare(x.split('_').pop())).slice(0,200);
      const orders=(await Promise.all(keys.map(k=>db.get(k,{type:'json'})))).filter(Boolean);
      const buyers=u.r==='admin'?(await db.list({prefix:'user_'})).blobs.length:undefined;
      return json({orders,buyers})}
    if(u.r!=='admin') return json({error:'Khusus admin'},403);
    if(path==='/api/upload'&&M==='POST'){
      const buf=await req.arrayBuffer(), h=new Uint8Array(buf.slice(0,3));
      if(buf.byteLength>3e6||h[0]!==255||h[1]!==216) return json({error:'Harus JPEG maksimal 3 MB'},400);
      const id=crypto.randomBytes(8).toString('hex'); await db.set('img_'+id,buf); return json({id})}
    if(m&&m[2]&&(M==='PUT'||M==='DELETE')){
      const key='col_'+m[1], val=M==='PUT'?await req.json():null;
      for(let i=0;i<5;i++){
        const cur=await db.getWithMetadata(key,{type:'json'}), col=cur?.data||{};
        if(val) col[m[2]]=val; else delete col[m[2]];
        const r=await db.setJSON(key,col,cur?{onlyIfMatch:cur.etag}:{onlyIfNew:true});
        if(r.modified) return json({ok:true})}
      return json({error:'Sedang ramai, coba lagi'},409)}
    if(M==='PUT'&&(m=path.match(/^\/api\/orders\/([^/]+)\/(\w+)$/))){
      const key='order_'+decodeURIComponent(m[1])+'_'+m[2], {status}=await req.json(), o=await db.get(key,{type:'json'});
      if(!o||!STATUS.includes(status)) return json({error:'Pesanan atau status tidak valid'},400);
      await db.setJSON(key,{...o,status}); return json({ok:true})}
    return json({error:'not found'},404);
  }catch(e){console.error(e);return json({error:'Kesalahan server'},500)}
};
export const config={path:['/api/*','/_blob/*']};
