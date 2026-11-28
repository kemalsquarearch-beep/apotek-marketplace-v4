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
var ST=['baru','diproses','selesai','batal'],R={orders:[]},F='';
async function orders(){var o=modal('<h3>Memuat pesanan...</h3>'+btn('x','Tutup','o'));try{R=await api('/api/orders');if(o.isConnected)show()}catch(x){o.querySelector('#me').textContent=x.message}}
function show(){var A=adm(),all=R.orders,n=function(s){return all.filter(function(o){return o.status===s})};
 var h='<h3>'+(A?'Dashboard admin':'Pesanan saya')+'</h3>';
 if(A){h+='<div class="st">'+[['Pesanan baru',n('baru').length],['Diproses',n('diproses').length],['Omzet selesai',rp(n('selesai').reduce(function(t,o){return t+o.total},0))],['Pembeli',R.buyers]].map(function(c){return '<div><b>'+c[1]+'</b>'+c[0]+'</div>'}).join('')+'</div><p>Angka pesanan dari 200 pesanan terbaru.</p><label>Foto header (banner)<input type="file" accept="image/*" data-slot="banner"></label><label>Foto footer<input type="file" accept="image/*" data-slot="portrait"></label><span id="us"></span><select id="fl"><option value="">Semua status</option>'+ST.map(function(s){return '<option'+(s===F?' selected':'')+'>'+s+'</option>'}).join('')+'</select>'}
 var L=A&&F?n(F):all;
 h+=L.map(function(o){return '<div class="it"><b>INV-'+o.id.toUpperCase()+' · '+rp(o.total)+'</b><span>'+new Date(o.at).toLocaleString('id-ID')+(A?' · '+esc(o.buyer)+' ('+esc(o.uid)+')':'')+'</span><span>'+o.items.map(function(i){return esc(i.name)+' × '+i.q}).join(', ')+'</span>'+(o.note?'<span>Catatan: '+esc(o.note)+'</span>':'')+(A?'<select data-o="'+o.id+'">'+ST.map(function(s){return '<option'+(s===o.status?' selected':'')+'>'+s+'</option>'}).join('')+'</select>'+(/^\d+$/.test(o.uid)?link('https://wa.me/'+o.uid,'Chat pembeli'):''):'<span>Status: <b>'+o.status+'</b></span>'+link(wa(o),'Kirim ke WhatsApp'))+'</div>'}).join('')||'<p>Belum ada pesanan.</p>';
 modal(h+btn('orders','Muat ulang','o')+btn('x','Tutup','o')).firstChild.classList.add('wide')}
document.addEventListener('change',async function(e){var t=e.target;
 if(t.id==='fl'){F=t.value;show()}
 else if(t.dataset.o){var o=R.orders.find(function(x){return x.id===t.dataset.o});try{await api('/api/orders/'+encodeURIComponent(o.uid)+'/'+o.id,{method:'PUT',body:JSON.stringify({status:t.value})});o.status=t.value;show()}catch(x){t.value=o.status;alert(x.message)}}
 else if(t.dataset.slot&&t.files[0]){var u=document.getElementById('us');await doSlot(t.dataset.slot,t.files[0],u);if(u.textContent==='Mengunggah...')u.textContent='Foto tersimpan.'}});
function save(){put('keranjang',C);badge()}
document.addEventListener('click',function(e){var b=e.target.closest('[data-add],[data-act],[data-q]');if(!b)return;var d=b.dataset;
 if(d.add){C[d.add]=(C[d.add]||0)+1;save();b.textContent='Ditambahkan';setTimeout(function(){b.textContent='+ Keranjang'},900)}
 else if(d.q){C[d.id]+=+d.q;if(C[d.id]<1)delete C[d.id];save();cart()}
 else if(d.act==='x')close();
 else if(d.act==='cart')cart();
 else if(d.act==='acct'){if(!S)auth(false);else modal('<h3>'+esc(S.user.n)+'</h3><p>'+(adm()?'Admin':'Pembeli')+'</p>'+btn('orders',adm()?'Dashboard':'Pesanan saya')+btn('out','Keluar','o')+btn('x','Tutup','o'))}
 else if(d.act==='out'){close();setS(null)}
 else if(d.act==='buy'){var n=document.getElementById('al').value;if(S)invoice(n);else auth(false,function(){invoice(n)})}
 else if(d.act==='orders')orders();});
})();
