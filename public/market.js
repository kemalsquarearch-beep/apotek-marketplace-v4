(function(){
function get(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}}
function put(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var S=get('sesi',null),C=get('keranjang',{}),subs={};
window.adm=function(){return !!S&&S.user.r==='admin'};
async function api(path,o){o=o||{};o.headers=Object.assign({},o.headers,S?{authorization:'Bearer '+S.token}:{});o.cache='no-store';
 var r=await fetch(path,o),d=await r.json().catch(function(){return{}});
 if(!r.ok){if(r.status===401&&S&&!/login/.test(path))setS(null);throw new Error(d.error||'HTTP '+r.status)}return d}
async function pull(n){var m=await api('/api/col/'+n),s={docs:Object.keys(m).map(function(i){return{id:i,data:function(){return m[i]}}})};subs[n](s)}
var DB={collection:function(n){return{onSnapshot:function(cb,er){subs[n]=cb;pull(n).catch(er)}}},doc:function(p){var n=p.split('/')[0];return{
 set:async function(d){await api('/api/col/'+p,{method:'PUT',body:JSON.stringify(d)});await pull(n)},
 delete:async function(){await api('/api/col/'+p,{method:'DELETE'});await pull(n)}}}};
var UP={upload:function(b){return api('/api/upload',{method:'POST',body:b})}};
window.claude={use:async function(n){return n==='db'?DB:UP}};
window.cartN=function(){return Object.values(C).reduce(function(a,b){return a+b},0)};
window.accLabel=function(){return S?esc(S.user.n.split(' ')[0])+(adm()?'':' (Pembeli)'):'Masuk'};
function setS(s){S=s;put('sesi',s);route(1)}
function modal(h){close();var o=document.createElement('div');o.className='mdl';o.id='mk';o.innerHTML='<div class="mb">'+h+'<div class="pe" id="me"></div></div>';document.body.appendChild(o);return o}
function close(){var o=document.getElementById('mk');if(o)o.remove()}
function btn(a,t,c){return '<button type="button" class="btn '+(c||'')+'" data-act="'+a+'">'+t+'</button>'}
function auth(reg,next,ad){var o=modal('<h3>'+(reg?'Daftar pembeli':'Masuk')+'</h3>'+(reg?'':'<div class="sg"><button type="button" class="btn'+(ad?' o':'')+'" data-r="0">Pembeli</button><button type="button" class="btn'+(ad?'':' o')+'" data-r="1">Admin</button></div>')+'<form><input name="n" placeholder="'+(ad?'Nama Admin':'Nama Lengkap')+'" autocomplete="name" required><input name="u" type="'+(ad?'password':'tel')+'" inputmode="numeric" placeholder="'+(ad?'WhatsApp Admin':'Nomor WhatsApp')+'" required><button class="btn">'+(reg?'Daftar':'Masuk')+'</button></form><div>'+(ad?'':btn('sw',reg?'Sudah punya akun':'Daftar akun baru','o'))+btn('x','Tutup','o')+'</div>');
 o.querySelectorAll('[data-r]').forEach(function(b){b.onclick=function(){auth(false,next,b.dataset.r==='1')}});
 var w=o.querySelector('[data-act=sw]');if(w)w.onclick=function(e){e.stopPropagation();auth(!reg,next)};
 o.querySelector('form').onsubmit=async function(e){e.preventDefault();var d=Object.fromEntries(new FormData(e.target));d.role=ad?'admin':'buyer';try{setS(await api(reg?'/api/register':'/api/login',{method:'POST',body:JSON.stringify(d)}));close();if(next)next()}catch(x){o.querySelector('#me').textContent=x.message}}}
window.askPw=function(cb){adm()?cb():auth(false)};
function items(){return Object.keys(C).map(function(id){return{p:D.find(function(x){return x[3]===id}),q:C[id],id:id}}).filter(function(i){return i.p})}
function badge(){var e=document.getElementById('cc');if(e)e.textContent=cartN()}
function cart(){var t=0,h=items().map(function(i){var s=pr(i.p)*i.q;t+=s;return '<div class="it"><b>'+esc(i.p[0])+'</b><span>'+i.q+' '+esc(i.p[2])+' = '+rp(s)+'</span><span><button data-q="-1" data-id="'+i.id+'">−</button><button data-q="1" data-id="'+i.id+'">+</button></span></div>'}).join('');
 modal('<h3>Keranjang</h3>'+(h?h+'<p><b>Total '+rp(t)+'</b></p><textarea id="al" placeholder="Alamat kirim atau catatan"></textarea>'+btn('buy','Buat pesanan'):'<p>Keranjang masih kosong. Pilih produk lalu tekan + Keranjang.</p>')+btn('x','Tutup','o'))}
function wa(o){return wl('*INVOICE INV-'+o.id.toUpperCase()+'*\nApotek Ronggolawe\nTanggal: '+new Date(o.at).toLocaleString('id-ID')+'\nPembeli: '+o.buyer+' ('+o.uid+')\n\n'+o.items.map(function(i,k){return (k+1)+'. '+i.name+'\n   '+i.q+' '+i.unit+' x '+rp(i.price)+' = '+rp(i.price*i.q)}).join('\n')+'\n\n*Total: '+rp(o.total)+'*\nCatatan: '+(o.note||'-')+'\n\nMohon konfirmasi stok dan pembayaran.')}
function link(u,t){return '<a class="btn" target="_blank" rel="noopener" href="'+esc(u)+'">'+t+'</a>'}
var busy=false;
async function invoice(note){if(busy)return;busy=true;try{
 var o=await api('/api/orders',{method:'POST',body:JSON.stringify({note:note,items:items().map(function(i){return{id:i.id,q:i.q}})})});C={};save();
 modal('<h3>Pesanan tersimpan</h3><p>INV-'+o.id.toUpperCase()+'<br><b>Total '+rp(o.total)+'</b></p><p>Kirim invoice ke admin untuk konfirmasi.</p>'+link(wa(o),'Buka WhatsApp')+btn('x','Tutup','o'))
}catch(x){var m=document.getElementById('me');if(m)m.textContent=x.message;else alert(x.message)}busy=false}
var FD='',ST=['baru','diproses','selesai','batal'],R={orders:[]},F='',T='Ringkasan',PAY={accounts:[]},STK={},SQ='';
var troli='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12h11l2.3-8H6"/></svg>';
window.troli=troli;
function max(id){return STK[id]?STK[id].qty:999}
window.habis=function(id){return !adm()&&max(id)<1?' habis':''};
window.cartBtn=function(id,c){return '<button class="'+c+' tr" data-add="'+id+'" aria-label="Masukkan ke keranjang" title="Masukkan ke keranjang"'+(habis(id)?' disabled':'')+'>'+troli+'</button>'};
window.stokLine=function(id){var s=STK[id];return '<div class="sk">'+(s?(s.qty?'Stok: '+s.qty:'Stok habis'):'Stok: tersedia')+'</div>'};
window.stokInfo=function(id){return STK[id]?'<p><b>'+(STK[id].qty?'Stok: '+STK[id].qty:'Stok habis')+'</b></p>':''};
async function loadStock(){try{STK=await api('/api/col/stock');refresh()}catch(e){}}
document.addEventListener('DOMContentLoaded',loadStock);
document.addEventListener('visibilitychange',function(){if(!document.hidden)loadStock()});
function payBlock(p){return (p.qris?'<img class="qr" alt="QRIS" src="/_blob/'+esc(p.qris)+'">':'')+(p.accounts||[]).map(function(a){return '<div class="rek"><span><small>'+esc(a.bank)+' a.n. '+esc(a.name)+'</small><b>'+esc(a.no)+'</b></span><button type="button" data-copy="'+esc(a.no)+'" aria-label="Salin nomor rekening">'+IC+'</button></div>'}).join('')||'<p>Info pembayaran belum diisi. Tanyakan ke admin.</p>'}
async function fillPay(){var e=document.getElementById('pb');if(!e)return;try{e.innerHTML=payBlock((await api('/api/col/site')).pay||{})}catch(x){e.textContent=x.message}}
document.addEventListener('click',function(e){var b=e.target.closest('[data-copy]');if(b)navigator.clipboard.writeText(b.dataset.copy).then(function(){b.textContent='Tersalin';setTimeout(function(){b.innerHTML=IC},1200)},function(){prompt('Salin nomor ini',b.dataset.copy)})});
function code(o){return 'INV-'+o.id.toUpperCase()}
function wa(o){var g='\n────────────\n';return wl('*INVOICE '+code(o)+'*\nApotek Ronggolawe'+g+'Tanggal : '+new Date(o.at).toLocaleString('id-ID')+'\nPembeli : '+o.buyer+'\nNo. WA : '+o.uid+g+'*DAFTAR PESANAN*\n\n'+o.items.map(function(i,k){return '*['+(k+1)+']* '+i.name+'\nJumlah : *'+i.q+' '+i.unit+'*\nHarga : '+rp(i.price)+'\nSubtotal : '+rp(i.price*i.q)}).join('\n\n')+g+'Jenis produk : '+o.items.length+'\n*TOTAL BAYAR : '+rp(o.total)+'*\nCatatan : '+(o.note||'-')+'\n\nMohon konfirmasi stok dan pembayaran.')}
function link(u,t){return '<a class="btn" target="_blank" rel="noopener" href="'+esc(u)+'">'+t+'</a>'}
var busy=false;
async function invoice(note){if(busy)return;busy=true;try{
 var o=await api('/api/orders',{method:'POST',body:JSON.stringify({note:note,items:items().map(function(i){return{id:i.id,q:i.q}})})});C={};save();loadStock();
 modal('<h3>Pesanan tersimpan</h3><p>'+code(o)+'<br><b>Total '+rp(o.total)+'</b></p><div id="pb">Memuat pembayaran...</div>'+link(wa(o),'Kirim invoice ke WhatsApp')+btn('x','Tutup','o'));fillPay()
}catch(x){loadStock();var m=document.getElementById('me');if(m)m.textContent=x.message;else alert(x.message)}busy=false}
function pay(o,A){var u=o.status==='batal';return '<span class="tag'+(o.paid?' ok':'')+'">'+(u?'BATAL':o.paid?'LUNAS':'BELUM DIBAYAR')+'</span>'+(o.proof?link('/_blob/'+o.proof,'Lihat bukti transfer'):'')+(A&&!u?'<label>Upload bukti transfer<input type="file" accept="image/*" data-proof="'+o.id+'"></label><button data-paid="'+o.id+'">'+(o.paid?'Ubah ke Belum Dibayar':'Tandai LUNAS')+'</button>':'')}
function row(o,A){return '<div class="it">'+pay(o,A)+'<b>'+code(o)+' · '+rp(o.total)+'</b><span>'+new Date(o.at).toLocaleString('id-ID')+(A?' · '+esc(o.buyer)+' ('+esc(o.uid)+')':'')+'</span><span>'+o.items.map(function(i){return '<b>'+i.q+' '+esc(i.unit)+'</b> '+esc(i.name)}).join('<br>')+'</span>'+(o.note?'<span>Catatan: '+esc(o.note)+'</span>':'')+(A?'<select data-o="'+o.id+'"'+(o.status==='batal'?' disabled':'')+'>'+ST.map(function(s){return '<option'+(s===o.status?' selected':'')+'>'+s+'</option>'}).join('')+'</select>'+(/^\d+$/.test(o.uid)?link('https://wa.me/'+o.uid,'Chat pembeli'):''):'<span>Status: <b>'+o.status+'</b></span>'+link(wa(o),'Kirim ke WhatsApp'))+'</div>'}
async function orders(){if(adm()){close();location.hash='dashboard';return}var o=modal('<h3>Memuat pesanan...</h3>'+btn('x','Tutup','o'));try{var r=await api('/api/orders');if(o.isConnected)modal('<h3>Pesanan saya</h3>'+(r.orders.map(function(x){return row(x)}).join('')||'<p>Belum ada pesanan.</p>')+btn('pay','Cara bayar')+btn('x','Tutup','o'))}catch(x){o.querySelector('#me').textContent=x.message}}
function $(i){return document.getElementById(i)}
window.dashboard=function(){app.className='wrap dash';app.onclick=null;app.innerHTML=head()+'<p><a href="#">&larr; Lihat toko</a></p><h2>Dashboard admin</h2><nav class="tabs">'+['Ringkasan','Pesanan','Keuangan','Stok','Pembayaran','Tampilan','Log'].concat(S.user.u==='admin'?['Admin']:[]).map(function(t){return '<button data-tab="'+t+'">'+t+'</button>'}).join('')+'</nav><p id="msg"></p><section id="dc">Memuat...</section>';load()};
async function load(){try{var r=await Promise.all([api('/api/orders'),api('/api/col/stock'),api('/api/col/site')]);R=r[0];STK=r[1];PAY=r[2].pay||{accounts:[]};paint()}catch(x){say(x.message)}}
function say(t){var m=$('msg');if(m)m.textContent=t}
function bars(t,d){var m=Math.max.apply(null,d.map(function(x){return x[1]}).concat(1));return '<div class="box"><h3>'+t+'</h3>'+(d.map(function(x){return '<div class="bar"><span>'+esc(x[0])+'</span><b>'+x[2]+'</b><i style="width:'+(x[1]/m*100)+'%"></i></div>'}).join('')||'<p>Belum ada data.</p>')+'</div>'}
function paint(){var c=$('dc');if(!c)return;var all=R.orders,n=function(s){return all.filter(function(o){return o.status===s})},ok=all.filter(function(o){return o.status!=='batal'});
 app.querySelectorAll('[data-tab]').forEach(function(b){b.className=b.dataset.tab===T?'on':''});
 if(T==='Ringkasan'){var top={},q=Object.values(STK);ok.forEach(function(o){o.items.forEach(function(i){var k=i.name+' ('+i.unit+')';top[k]=(top[k]||0)+i.q})});
  var days=[6,5,4,3,2,1,0].map(function(k){var d=new Date();d.setDate(d.getDate()-k);var v=ok.reduce(function(t,o){return t+(new Date(o.at).toDateString()===d.toDateString()?o.total:0)},0);return [d.toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short'}),v,rp(v)]});
  c.innerHTML='<div class="st">'+[['Omzet (lunas)',rp(sum(ok.filter(function(o){return o.paid})))],['Pesanan baru',n('baru').length],['Diproses',n('diproses').length],['Pembeli',R.buyers],['Stok habis',q.filter(function(s){return !s.qty}).length],['Stok menipis (1-5)',q.filter(function(s){return s.qty>0&&s.qty<6}).length]].map(function(x){return '<div><b>'+x[1]+'</b>'+x[0]+'</div>'}).join('')+'</div>'+bars('Produk terlaris',Object.keys(top).map(function(k){return [k,top[k],top[k]]}).sort(function(x,y){return y[1]-x[1]}).slice(0,8))+bars('Nilai pesanan 7 hari (tanpa batal)',days)+'<small>Dihitung dari 1000 pesanan terbaru.</small>'}
 else if(T==='Pesanan'){c.innerHTML='<select id="fl"><option value="">Semua status</option>'+ST.map(function(s){return '<option'+(s===F?' selected':'')+'>'+s+'</option>'}).join('')+'</select>'+((F?n(F):all).map(function(o){return row(o,true)}).join('')||'<p>Belum ada pesanan.</p>')}
 else if(T==='Keuangan'){var g={omzet:['Total Omzet',ok.filter(function(o){return o.paid})],belum:['Total Belum Dibayar',ok.filter(function(o){return !o.paid})],lunas:['Total Lunas',ok.filter(function(o){return o.paid})]};
  if(FD){c.innerHTML='<button data-fin="">&larr; Kembali</button><h3>'+g[FD][0]+': '+rp(sum(g[FD][1]))+' ('+g[FD][1].length+' transaksi)</h3>'+(g[FD][1].map(function(o){return row(o,true)}).join('')||'<p>Belum ada transaksi.</p>')}
  else{var k=Object.keys(g);c.innerHTML='<div class="st">'+k.map(function(x){return '<button data-fin="'+x+'"><b>'+rp(sum(g[x][1]))+'</b>'+g[x][0]+' ('+g[x][1].length+')</button>'}).join('')+'</div>'+bars('Diagram keuangan',k.map(function(x){return [g[x][0],sum(g[x][1]),rp(sum(g[x][1]))]}))+'<small>Omzet dihitung dari pesanan LUNAS (1000 pesanan terbaru).</small>'}}
 else if(T==='Log'){c.innerHTML='<h3>Log aktivitas</h3><div id="lg">Memuat...</div>';logs()}
 else if(T==='Admin'){c.innerHTML='<div class="box"><h3>Tambah admin</h3><input id="an" placeholder="Nama admin"><input id="au" inputmode="numeric" placeholder="Nomor WhatsApp rahasia"><button data-add-admin>Tambah</button></div><div id="al2">Memuat...</div>';admins()}
 else if(T==='Stok'){c.innerHTML='<p>Kosong = tidak dibatasi. 0 = habis.</p><input id="sq" placeholder="Cari produk" value="'+esc(SQ)+'"><div id="sl"></div><h3>Riwayat stok</h3><div id="lg">Memuat...</div>';stockList();logs('stok')}
 else if(T==='Pembayaran'){c.innerHTML='<div class="box"><h3>QRIS</h3>'+(PAY.qris?'<img class="qr" alt="QRIS" src="/_blob/'+esc(PAY.qris)+'">':'')+'<input type="file" id="qf" accept="image/*"></div><div class="box"><h3>Rekening (maks. 5)</h3>'+PAY.accounts.map(function(a,k){return '<div class="ac">'+[['bank','Nama bank'],['no','Nomor rekening'],['name','Atas nama']].map(function(f){return '<input data-f="'+f[0]+'" placeholder="'+f[1]+'" maxlength="60" value="'+esc(a[f[0]]||'')+'">'}).join('')+'<button data-del="'+k+'">Hapus</button></div>'}).join('')+(PAY.accounts.length<5?'<button data-new>+ Tambah rekening</button> ':'')+'<button data-pay>Simpan</button></div>'}
 else c.innerHTML=[['banner','Foto header (banner)'],['portrait','Foto footer']].map(function(x){return '<div class="box"><h3>'+x[1]+'</h3><input type="file" accept="image/*" data-slot="'+x[0]+'"><span></span></div>'}).join('')}
function sum(l){return l.reduce(function(t,o){return t+o.total},0)}
async function logs(k){try{var l=await api('/api/logs'),e=$('lg');if(e)e.innerHTML=l.filter(function(x){return !k||x.k===k}).map(function(x){return '<div class="it"><b>'+esc(x.by)+(x.role==='admin'?' (admin'+(x.uid==='admin'?' utama':' '+esc(x.uid.slice(-4)))+')':' (pembeli)')+'</b><span>'+esc(x.text)+'</span><small>'+new Date(x.at).toLocaleString('id-ID')+'</small></div>'}).join('')||'<p>Belum ada catatan.</p>'}catch(x){say(x.message)}}
async function admins(){try{var l=await api('/api/admins'),e=$('al2');if(e)e.innerHTML=l.map(function(x){return '<div class="rek"><span><b>'+esc(x.n)+'</b><small>'+esc(x.u)+'</small></span><button data-rm="'+x.u+'">Hapus</button></div>'}).join('')||'<p>Belum ada admin tambahan.</p>'}catch(x){say(x.message)}}
async function setOrder(id,b){var o=R.orders.find(function(x){return x.id===id});await api('/api/orders/'+encodeURIComponent(o.uid)+'/'+id,{method:'PUT',body:JSON.stringify(b)});await load()}
function stockList(){var q=SQ.toLowerCase(),l=D.filter(function(p){return q?p[0].toLowerCase().includes(q):STK[p[3]]}).slice(0,30);$('sl').innerHTML=l.map(function(p){return '<div class="sr"><span>'+esc(p[0])+' <small>'+esc(p[2])+'</small></span><input type="number" min="0" inputmode="numeric" value="'+(STK[p[3]]?STK[p[3]].qty:'')+'"><button data-sv="'+p[3]+'">Simpan</button></div>'}).join('')||'<p>'+(q?'Tidak ditemukan.':'Belum ada stok diatur. Cari produk di atas.')+'</p>'}
function rows(){return Array.from(app.querySelectorAll('.ac')).map(function(r){var a={};r.querySelectorAll('input').forEach(function(i){a[i.dataset.f]=i.value.trim()});return a})}
async function savePay(p){await api('/api/col/site/pay',{method:'PUT',body:JSON.stringify(p)});PAY=p}
async function toJpeg(f){var i=await createImageBitmap(f),s=Math.min(1,1600/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*s;c.height=i.height*s;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);return new Promise(function(r){c.toBlob(r,'image/jpeg',.92)})}
document.addEventListener('click',async function(e){var b=e.target.closest('[data-tab],[data-sv],[data-del],[data-new],[data-pay],[data-fin],[data-paid],[data-add-admin],[data-rm]');if(!b||!adm())return;var d=b.dataset;try{say('');
 if(d.tab){T=d.tab;FD='';load()}
 else if(d.fin!==undefined){FD=d.fin;paint()}
 else if(d.paid){var po=R.orders.find(function(x){return x.id===d.paid});if(confirm(po.paid?'Ubah ke BELUM DIBAYAR?':'Tandai LUNAS?'))await setOrder(d.paid,{paid:!po.paid})}
 else if(d.addAdmin!==undefined){await api('/api/admins',{method:'POST',body:JSON.stringify({n:$('an').value,u:$('au').value})});paint()}
 else if(d.rm){if(confirm('Hapus admin ini?')){await api('/api/admins/'+d.rm,{method:'DELETE'});paint()}}
 else if(d.sv){var v=b.previousElementSibling.value,p='/api/col/stock/'+d.sv;if(v===''){await api(p,{method:'DELETE'});delete STK[d.sv]}else{await api(p,{method:'PUT',body:JSON.stringify({qty:Number(v)})});STK[d.sv]={qty:Number(v)}}b.textContent='Tersimpan'}
 else if(d.pay!==undefined){var l=rows().filter(function(a){return a.no});await savePay({qris:PAY.qris,accounts:l});paint();say('Pembayaran tersimpan.')}
 else{var r=rows();if(d.del!==undefined)r.splice(+d.del,1);else r.push({});PAY.accounts=r;paint();if(d.del!==undefined)say('Tekan Simpan untuk menerapkan.')}
}catch(x){say(x.message)}});
document.addEventListener('input',function(e){if(e.target.id==='sq'){SQ=e.target.value;stockList()}});
document.addEventListener('change',async function(e){var t=e.target;
 if(t.id==='fl'){F=t.value;paint()}
 else if(t.dataset.proof&&t.files[0]){try{say('Mengunggah bukti...');var up=await UP.upload(await toJpeg(t.files[0]));await setOrder(t.dataset.proof,{proof:up.id});say('Bukti tersimpan.')}catch(x){say(x.message)}}
 else if(t.dataset.o){var o=R.orders.find(function(x){return x.id===t.dataset.o});if(t.value==='batal'&&!confirm('Batalkan pesanan ini? Tidak bisa diubah lagi.')){t.value=o.status;return}try{await api('/api/orders/'+encodeURIComponent(o.uid)+'/'+o.id,{method:'PUT',body:JSON.stringify({status:t.value})});load()}catch(x){say(x.message);load()}}
 else if(t.id==='qf'&&t.files[0]){try{say('Mengunggah...');var u=await UP.upload(await toJpeg(t.files[0])),l=rows().filter(function(a){return a.no});await savePay({qris:u.id,accounts:l});paint();say('QRIS tersimpan.')}catch(x){say(x.message)}}
 else if(t.dataset.slot&&t.files[0]){var s=t.nextElementSibling;await doSlot(t.dataset.slot,t.files[0],s);if(s.textContent==='Mengunggah...')s.textContent=' Foto tersimpan.'}});
function save(){put('keranjang',C);badge()}
document.addEventListener('click',function(e){var b=e.target.closest('[data-add],[data-act],[data-q]');if(!b)return;var d=b.dataset;
 if(d.add){if((C[d.add]||0)>=max(d.add)){alert('Stok tidak cukup');return}C[d.add]=(C[d.add]||0)+1;save();b.classList.add('ok');setTimeout(function(){b.classList.remove('ok')},900)}
 else if(d.q){C[d.id]=Math.min(C[d.id]+ +d.q,max(d.id));if(C[d.id]<1)delete C[d.id];save();cart()}
 else if(d.act==='x')close();
 else if(d.act==='cart')cart();
 else if(d.act==='acct'){if(!S)auth(false);else modal('<h3>'+esc(S.user.n)+'</h3><p>'+(adm()?'Admin':'Pembeli')+'</p>'+btn('orders',adm()?'Dashboard':'Pesanan saya')+btn('out','Keluar','o')+btn('x','Tutup','o'))}
 else if(d.act==='out'){close();setS(null)}
 else if(d.act==='buy'){var n=document.getElementById('al').value;if(S)invoice(n);else auth(false,function(){invoice(n)})}
 else if(d.act==='orders')orders();else if(d.act==='pay'){modal('<h3>Cara bayar</h3><div id="pb">Memuat...</div>'+btn('x','Tutup','o'));fillPay()}});
})();
