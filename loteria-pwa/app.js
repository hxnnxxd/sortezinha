const L={
 megasena:{nome:'Mega-Sena',max:60,k:6,preco:6,rep:2},
 lotofacil:{nome:'Lotofácil',max:25,k:15,preco:3.5,rep:11},
 quina:{nome:'Quina',max:80,k:5,preco:3,rep:1},
 maismilionaria:{nome:'+Milionária',max:50,k:6,preco:6,rep:2,trevos:true},
 lotomania:{nome:'Lotomania',max:100,k:20,marca:50,preco:3,rep:28,base:1}};
const soma=a=>a.reduce((x,y)=>x+y,0), pares=a=>a.filter(n=>n%2==0).length;

function limpar(json,cfg){
 const d=json.map(c=>({c:+c.concurso,data:c.data||'',d:c.dezenas.map(n=>+n+(cfg.base||0)),t:(c.trevos||[]).map(Number)})).sort((a,b)=>a.c-b.c);
 if(!d.length)throw Error('arquivo vazio');return d;
}
function validar(d,cfg){
 if(!d.every(x=>x.d.length==cfg.k&&x.d.every(n=>n>=1&&n<=cfg.max)&&(!cfg.trevos||x.t.length==2&&x.t.every(n=>n>=1&&n<=6))))throw Error('dados não são desta loteria');return d;
}
/* peso = 50% frequência total + 30% últimos 100 + 20% atraso */
function pesos(d,cfg){
 const freq=lista=>{const f=Array(cfg.max+1).fill(0);lista.forEach(x=>x.d.forEach(n=>f[n]++));const m=lista.length*cfg.k/cfg.max;return f.map(v=>v/m)};
 const t=freq(d),r=freq(d.slice(-100)),esp=cfg.max/cfg.k;
 return t.map((v,n)=>{if(!n)return 0;let a=0;for(let i=d.length-1;i>=0&&!d[i].d.includes(n);i--)a++;
  return .5*v+.3*r[n]+.2*Math.min(a/esp,2)});
}
function sortear(w,k){ // sorteio ponderado sem repetição
 return w.map((p,n)=>[n?Math.random()**(1/(p||.01)):-1,n]).sort((a,b)=>b[0]-a[0]).slice(0,k).map(x=>x[1]).sort((a,b)=>a-b);
}
function trevos(d){ // 2 de 6, ponderados pela frequência
 const f=Array(7).fill(1);f[0]=0;d.forEach(x=>x.t.forEach(n=>f[n]++));
 const m=soma(f)/6;return sortear(f.map(v=>v/m),2);
}
function gerar(d,cfg,qtd){
 const s=d.map(x=>soma(x.d)).sort((a,b)=>a-b),p=d.map(x=>pares(x.d)).sort((a,b)=>a-b);
 const faixa=(a)=>[a[Math.floor(a.length*.1)],a[Math.floor(a.length*.9)]];
 const [s1,s2]=faixa(s),[p1,p2]=faixa(p),w=pesos(d,cfg);
 const ja=new Set(d.map(x=>[...x.d].sort((a,b)=>a-b).join()));
 const jogos=[];let rep=cfg.rep;
 const marca=cfg.marca||cfg.k;
 for(let t=1;jogos.length<qtd&&t<300000;t++){
  if(t%20000==0)rep++;
  const j=sortear(w,marca),S=soma(j),P=pares(j);
  if(cfg.marca?P<22||P>28:S<s1||S>s2||P<p1||P>p2||ja.has(j.join()))continue;
  if(cfg.max>31&&j[j.length-1]<=31)continue; // só "datas": divide mais o prêmio
  if(marca<10&&j.some((n,i)=>j[i+2]==n+2))continue; // 3 seguidos
  if(jogos.some(o=>o.filter(n=>j.includes(n)).length>rep))continue;
  jogos.push(j);
 }
 return jogos;
}
if(typeof document!='undefined'){
 const $=id=>document.getElementById(id),mem={};let texto='';
 const ler=id=>{try{return JSON.parse(localStorage.getItem(id))}catch{return null}};
 const guardar=(id,d)=>{mem[id]=d;try{localStorage.setItem(id,JSON.stringify(d))}catch{}};
 async function historico(id){
  try{
   const r=await fetch('https://loteriascaixa-api.herokuapp.com/api/'+id,{signal:AbortSignal.timeout(30000)});
   if(!r.ok)throw 0;
   const d=validar(limpar(await r.json(),L[id]),L[id]);guardar(id,d);return d;
  }catch{const d=mem[id]||ler(id);if(d)return d;throw Error('Não foi possível baixar o histórico da '+L[id].nome+'. Tente de novo ou importe um arquivo.')}
 }
 let aba='megasena',vez=0;
 const limpaTela=()=>{vez++;texto='';$('saida').innerHTML='';$('status').textContent='';$('copiar').hidden=true;$('copiar').textContent='Copiar jogos';$('gerar').disabled=false};
 document.querySelectorAll('[role=tab]').forEach(t=>t.onclick=()=>{
  aba=t.dataset.id;document.querySelectorAll('[role=tab]').forEach(o=>o.setAttribute('aria-selected',o==t));limpaTela();
 });
 $('gerar').onclick=async()=>{
  const qtd=Number($('qtd').value);limpaTela();
  if(!Number.isInteger(qtd)||qtd<1||qtd>100){$('status').textContent='Digite um número de 1 a 100.';return}
  const id=aba,cfg=L[id],minha=vez;
  $('gerar').disabled=true;$('status').textContent='Baixando histórico…';
  try{
   const d=await historico(id);if(minha!=vez)return;
   const u=d[d.length-1],jogos=gerar(d,cfg,qtd);let html='';
   jogos.forEach((j,i)=>{
    const n=j.map(x=>String(x-(cfg.base||0)).padStart(2,'0'));
    const tv=cfg.trevos?' | trevos '+trevos(d).join(' e '):'';
    texto+=`${cfg.nome} ${i+1}: ${n.join(' ')}${tv}\n`;
    html+=`<article>Jogo ${i+1}<br>${n.map(x=>`<b class="n">${x}</b>`).join('')}${tv}</article>`;
   });
   $('saida').innerHTML=html;$('copiar').hidden=false;
   const custo=(jogos.length*cfg.preco).toFixed(2).replace('.',',');
   $('status').textContent=`${jogos.length} jogos, custo de R$ ${custo}. ${d.length} sorteios, até o concurso ${u.c} (${u.data}).`;
  }catch(e){if(minha!=vez)return;$('status').textContent=e.message}
  $('gerar').disabled=false;
 };
 $('copiar').onclick=()=>navigator.clipboard.writeText(texto).then(()=>$('copiar').textContent='Jogos copiados');
 $('arq').onchange=async e=>{const id=aba;
  try{guardar(id,validar(limpar(JSON.parse(await e.target.files[0].text()),L[id]),L[id]));$('status').textContent='Histórico importado.'}
  catch(err){$('status').textContent='Arquivo inválido: '+err.message}};
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
}else module.exports={L,gerar,trevos};
