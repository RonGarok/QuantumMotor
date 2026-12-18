let THREE = null;
try { THREE = await import('three'); }
catch (error) { console.warn('Three.js indisponible : les vues 3D seront désactivées.', error); }

const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const state={view:'overview',bloch:{theta:0,phi:0},qubits:2,gates:[],selectedQubit:0,circuitState:null};
function navigate(view){state.view=view;$$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+view));$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$('#crumb').textContent=view.toUpperCase();if(view==='laboratory')bloch3D?.resize();if(view==='physics')wave3D?.resize();if(view==='classical'){drawProjectile();simulateOscillator();simulateOrbit();}if(view==='matter')drawAtom();if(view==='light'){updateLight();drawRefraction();drawLens()}if(view==='chemistry'){drawMolecule();drawReaction()}}
$$('[data-view]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.view)));
$$('[data-goto]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.goto)));
const c=(re=0,im=0)=>({re,im}), add=(a,b)=>c(a.re+b.re,a.im+b.im), sub=(a,b)=>c(a.re-b.re,a.im-b.im), mul=(a,b)=>c(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re), scale=(a,k)=>c(a.re*k,a.im*k), conj=a=>c(a.re,-a.im), abs2=a=>a.re*a.re+a.im*a.im, phase=a=>Math.atan2(a.im,a.re), expi=t=>c(Math.cos(t),Math.sin(t));
const SQRT2=Math.sqrt(2);
const GATES={H:[[c(1/SQRT2),c(1/SQRT2)],[c(1/SQRT2),c(-1/SQRT2)]],X:[[c(0),c(1)],[c(1),c(0)]],Y:[[c(0),c(0,-1)],[c(0,1),c(0)]],Z:[[c(1),c(0)],[c(0),c(-1)]],S:[[c(1),c(0)],[c(0),c(0,1)]],T:[[c(1),c(0)],[c(0),expi(Math.PI/4)]]};
function applySingle(vec,n,q,mat){const step=1<<q;for(let base=0;base<vec.length;base+=step*2)for(let j=0;j<step;j++){const i=base+j,k=i+step,a=vec[i],b=vec[k];vec[i]=add(mul(mat[0][0],a),mul(mat[0][1],b));vec[k]=add(mul(mat[1][0],a),mul(mat[1][1],b))}return vec}
function applyRotation(vec,n,q,axis,angle){const co=Math.cos(angle/2),si=Math.sin(angle/2);let m;if(axis==='X')m=[[c(co),c(0,-si)],[c(0,-si),c(co)]];if(axis==='Y')m=[[c(co),c(-si)],[c(si),c(co)]];if(axis==='Z')m=[[expi(-angle/2),c(0)],[c(0),expi(angle/2)]];return applySingle(vec,n,q,m)}
function applyGate(vec,n,g){if(GATES[g.name])return applySingle(vec,n,g.q,GATES[g.name]);if(g.name==='RX'||g.name==='RY'||g.name==='RZ')return applyRotation(vec,n,g.q,g.name[1],g.angle??Math.PI/2);const a=1<<g.q,b=1<<g.target;for(let i=0;i<vec.length;i++){if(g.name==='CNOT'&&(i&a)&&!(i&b)){const j=i^b;[vec[i],vec[j]]=[vec[j],vec[i]]}else if(g.name==='CZ'&&(i&a)&&(i&b))vec[i]=scale(vec[i],-1);else if(g.name==='SWAP'&&(i&a)&&!(i&b)){const j=i^a^b;[vec[i],vec[j]]=[vec[j],vec[i]]}}return vec}
function simulateCircuit(){const n=state.qubits,vec=Array.from({length:1<<n},(_,i)=>c(i===0?1:0));state.gates.forEach(g=>applyGate(vec,n,g));state.circuitState=vec;return vec}
function probs(vec){return vec.map(abs2)}
function renderCircuit(){const board=$('#circuit-board');board.innerHTML='';for(let q=0;q<state.qubits;q++){const row=document.createElement('div');row.className='circuit-wire';const label=document.createElement('button');label.className='wire-label';label.textContent='q'+q;label.style.cssText='border:0;background:none;cursor:pointer';label.title='Sélectionner le qubit';label.style.color=state.selectedQubit===q?'#69e3e7':'#9babc0';label.onclick=()=>{state.selectedQubit=q;renderCircuit()};row.append(label);const line=document.createElement('div');line.className='wire-line';row.append(line);const gates=state.gates.filter(g=>g.q===q||g.target===q);gates.forEach(g=>{const slot=document.createElement('div');slot.className='gate-slot';const chip=document.createElement('button');chip.className='gate-chip';chip.textContent=g.name;chip.title='Cliquer pour retirer';chip.onclick=()=>{state.gates=state.gates.filter(x=>x!==g);renderCircuit()};slot.append(chip);row.append(slot)});board.append(row)}$('#circuit-summary').textContent=state.qubits+' QUBITS · '+state.gates.length+' GATES';if(!state.gates.length){const hint=document.createElement('div');hint.className='empty-circuit';hint.textContent='Sélectionne un fil puis ajoute des portes avec la palette.';board.append(hint)}}
function showCircuitResults(vec){const out=$('#circuit-results');const p=probs(vec);out.innerHTML='<div class="state-result">'+vec.map((a,i)=>'<div>|'+i.toString(2).padStart(state.qubits,'0')+'⟩ &nbsp; <strong>'+a.re.toFixed(3)+(a.im<0?' − ':' + ')+Math.abs(a.im).toFixed(3)+'i</strong><br><span style="color:#71869b">P = '+(p[i]*100).toFixed(2)+'%</span></div>').join('')+'</div>'}
function runCircuit(){const v=simulateCircuit();showCircuitResults(v);drawMeasurements(v)}
function drawMeasurements(vec){const shots=Number($('#shot-count').value),p=probs(vec),counts=Array(p.length).fill(0);for(let s=0;s<shots;s++){let r=Math.random(),sum=0;for(let i=0;i<p.length;i++){sum+=p[i];if(r<=sum){counts[i]++;break}}}const chart=$('#measurement-chart');chart.innerHTML='';counts.forEach((n,i)=>{if(n===0&&p[i]===0)return;const item=document.createElement('div');item.className='bar-item';const pct=n/shots*100;const fill=document.createElement('div');fill.className='bar-fill';fill.style.height=Math.max(pct,1)+'%';const val=document.createElement('small');val.textContent=n;const label=document.createElement('label');label.textContent=i.toString(2).padStart(state.qubits,'0');item.append(val,fill,label);chart.append(item)})}
$('#gate-palette').addEventListener('click',e=>{const b=e.target.closest('button[data-gate]');if(!b)return;const name=b.dataset.gate,q=state.selectedQubit,target=(q+1)%state.qubits;if(['CNOT','CZ','SWAP'].includes(name)&&state.qubits<2)return;state.gates.push({name,q,target});renderCircuit()});
$('#qubit-count').addEventListener('change',e=>{state.qubits=Number(e.target.value);state.gates=[];state.selectedQubit=0;state.circuitState=null;$('#analysis-qubit').innerHTML=Array.from({length:state.qubits},(_,q)=>'<option value="'+q+'">q'+q+'</option>').join('');renderCircuit();$('#circuit-results').textContent='Exécute le circuit pour afficher le vecteur d’état et les probabilités.';$('#measurement-chart').innerHTML='<div class="empty-circuit">La distribution des mesures apparaîtra ici.</div>';$('#density-output').textContent='Exécute un circuit puis lance l’analyse pour calculer la matrice densité réduite.'});
$('#circuit-clear').onclick=()=>{state.gates=[];renderCircuit();$('#circuit-results').textContent='Circuit effacé.'};
$('#circuit-reset').onclick=()=>{state.gates=[];renderCircuit();runCircuit()};
$('#circuit-run').onclick=runCircuit;
$('#circuit-measure').onclick=()=>drawMeasurements(state.circuitState||simulateCircuit());



/* Two-qubit Grover search with a phase oracle and diffusion operator. */
$('#grover-run').onclick=()=>{
  const marked=$('#grover-target').value,bit0=Number(marked[1]),bit1=Number(marked[0]);
  state.qubits=2;$('#qubit-count').value='2';state.selectedQubit=0;
  const gates=[{name:'H',q:0},{name:'H',q:1}];
  if(bit0===0)gates.push({name:'X',q:0});if(bit1===0)gates.push({name:'X',q:1});
  gates.push({name:'CZ',q:0,target:1});
  if(bit0===0)gates.push({name:'X',q:0});if(bit1===0)gates.push({name:'X',q:1});
  gates.push({name:'H',q:0},{name:'H',q:1},{name:'X',q:0},{name:'X',q:1},{name:'CZ',q:0,target:1},{name:'X',q:0},{name:'X',q:1},{name:'H',q:0},{name:'H',q:1});
  state.gates=gates;state.circuitState=null;
  $('#analysis-qubit').innerHTML='<option value="0">q0</option><option value="1">q1</option>';
  $('#dephase-rate').value='0';$('#dephase-value').textContent='0 %';
  renderCircuit();runCircuit();analyzeDensity();
  const result=probs(state.circuitState),targetIndex=parseInt(marked,2);
  $('#grover-output').innerHTML='<strong>Résultat idéal</strong><p>Probabilité de mesurer '+marked+' : <strong>'+((result[targetIndex]||0)*100).toFixed(4)+' %</strong>.</p><p>Le circuit complet est chargé dans le concepteur : tu peux retirer ou ajouter des portes et relancer la simulation.</p>';
};

/* Advanced analysis: one-qubit reduced density matrix and phase damping. */
function reducedDensity(vec,n,q,dephase=0){
  let r00=c(0),r11=c(0),r01=c(0);const mask=1<<q;
  for(let i=0;i<vec.length;i++){if(i&mask)continue;const j=i|mask;r00=add(r00,mul(vec[i],conj(vec[i])));r11=add(r11,mul(vec[j],conj(vec[j])));r01=add(r01,mul(vec[i],conj(vec[j])));}
  r01=scale(r01,1-dephase);const r10=conj(r01);
  const purity=r00.re*r00.re+r11.re*r11.re+2*abs2(r01),z=clamp(r00.re-r11.re,-1,1),x=2*r01.re,y=-2*r01.im;
  const disc=Math.sqrt(Math.max(0,(r00.re-r11.re)**2+4*abs2(r01))),l1=clamp((1+disc)/2,0,1),l2=clamp((1-disc)/2,0,1);
  const entropy=[l1,l2].reduce((s,v)=>s+(v>1e-14?-v*Math.log2(v):0),0);
  return {r00,r01,r10,r11,purity,entropy,x,y,z};
}
function analyzeDensity(){
  const vec=state.circuitState||simulateCircuit(),q=Number($('#analysis-qubit').value),p=Number($('#dephase-rate').value)/100,d=reducedDensity(vec,state.qubits,q,p);
  const fmt=a=>a.re.toFixed(4)+(a.im<0?' − ':' + ')+Math.abs(a.im).toFixed(4)+'i';
  $('#density-output').innerHTML='<div class="density-matrix"><div class="matrix-label">ρ =</div><div class="matrix-grid"><span>'+d.r00.re.toFixed(4)+'</span><span>'+fmt(d.r01)+'</span><span>'+fmt(d.r10)+'</span><span>'+d.r11.re.toFixed(4)+'</span></div></div><div class="density-metrics"><div><small>PURITY Tr(ρ²)</small><strong>'+d.purity.toFixed(5)+'</strong></div><div><small>VON NEUMANN ENTROPY</small><strong>'+d.entropy.toFixed(5)+' bit</strong></div><div><small>BLOCH x / y / z</small><strong>'+d.x.toFixed(3)+' / '+d.y.toFixed(3)+' / '+d.z.toFixed(3)+'</strong></div></div><div class="density-class">'+(d.purity>0.99999?'État réduit pur':d.purity<0.50001?'État fortement mélangé':'État réduit mixte')+'</div>';
}
$('#density-analyze').onclick=analyzeDensity;
$('#analysis-qubit').addEventListener('change',analyzeDensity);
$('#dephase-rate').addEventListener('input',e=>{$('#dephase-value').textContent=e.target.value+' %';analyzeDensity()});
function loadPreset(kind){
  if(kind==='bell'){state.qubits=Math.max(2,state.qubits);$('#qubit-count').value=String(state.qubits);state.gates=[{name:'H',q:0},{name:'CNOT',q:0,target:1}];}
  if(kind==='ghz'){state.qubits=Math.max(3,state.qubits);$('#qubit-count').value=String(state.qubits);state.gates=[{name:'H',q:0},{name:'CNOT',q:0,target:1},{name:'CNOT',q:1,target:2}];}
  if(kind==='plus')state.gates=Array.from({length:state.qubits},(_,q)=>({name:'H',q}));
  if(kind==='zero')state.gates=[];
  state.selectedQubit=0;state.circuitState=null;
  $('#analysis-qubit').innerHTML=Array.from({length:state.qubits},(_,q)=>'<option value="'+q+'">q'+q+'</option>').join('');
  renderCircuit();runCircuit();analyzeDensity();
}
$('#preset-bell').onclick=()=>loadPreset('bell');
$('#preset-ghz').onclick=()=>loadPreset('ghz');
$('#preset-plus').onclick=()=>loadPreset('plus');
$('#preset-zero').onclick=()=>loadPreset('zero');
$('#circuit-export').onclick=()=>{
  const data={format:'QuantumMotorCircuit',version:1,qubits:state.qubits,gates:state.gates};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='quantummotor-circuit.json';a.click();URL.revokeObjectURL(url);
};
$('#circuit-import-trigger').onclick=()=>$('#circuit-import-file').click();
$('#circuit-import-file').addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(data.format!=='QuantumMotorCircuit'||data.version!==1||!Number.isInteger(data.qubits)||data.qubits<1||data.qubits>8||!Array.isArray(data.gates)||data.gates.length>500)throw new Error('Format non reconnu.');
    const allowed=['H','X','Y','Z','S','T','RX','RY','RZ','CNOT','CZ','SWAP'];
    for(const g of data.gates){if(!allowed.includes(g.name)||!Number.isInteger(g.q)||g.q<0||g.q>=data.qubits)throw new Error('Porte ou qubit invalide.');if(['CNOT','CZ','SWAP'].includes(g.name)&&(!Number.isInteger(g.target)||g.target<0||g.target>=data.qubits||g.target===g.q))throw new Error('Cible de porte invalide.');}
    state.qubits=data.qubits;$('#qubit-count').value=String(data.qubits);state.gates=data.gates.map(g=>({...g}));state.selectedQubit=0;
    $('#analysis-qubit').innerHTML=Array.from({length:state.qubits},(_,q)=>'<option value="'+q+'">q'+q+'</option>').join('');
    renderCircuit();runCircuit();analyzeDensity();
  }catch(err){$('#circuit-results').textContent='Import impossible : '+err.message;}
  e.target.value='';
});

/* Crank–Nicolson solver for the 1D time-dependent Schrödinger equation.
   Reduced units: hbar = m = 1. Complex tridiagonal Thomas algorithm. */
const N=180,XMIN=-8,XMAX=8,DX=(XMAX-XMIN)/(N-1),DT=.003;
const wave={re:new Float64Array(N),im:new Float64Array(N),time:0,running:false,steps:1};
function potential(x,type){if(type==='harmonic')return .5*x*x*.32;if(type==='barrier')return Math.abs(x)<.65?5:0;if(type==='well')return Math.abs(x)>5?30:0;if(type==='double')return .16*(x*x-5)**2;return 0}
function initWave(){const type=$('#wave-packet').value,sigma=Number($('#wave-width').value),k=Number($('#wave-momentum').value);for(let i=0;i<N;i++){const x=XMIN+i*DX;let amp,phaseFactor;if(type==='ground'){amp=Math.exp(-.16*x*x/2);phaseFactor=0}else if(type==='excited'){amp=x*Math.exp(-.16*x*x/2);phaseFactor=0}else{amp=Math.exp(-((x+3)**2)/(4*sigma*sigma));phaseFactor=k*x}wave.re[i]=amp*Math.cos(phaseFactor);wave.im[i]=amp*Math.sin(phaseFactor)}normalizeWave();wave.time=0;updateWaveMetrics();renderWave()}
function normalizeWave(){let sum=0;for(let i=0;i<N;i++)sum+=(wave.re[i]**2+wave.im[i]**2)*DX;const f=1/Math.sqrt(sum||1);for(let i=0;i<N;i++){wave.re[i]*=f;wave.im[i]*=f}}
function solveWaveStep(){const type=$('#potential-type').value,off=1/(2*DX*DX),m=N-2;const ar=new Float64Array(m),ai=new Float64Array(m),br=new Float64Array(m),bi=new Float64Array(m),cr=new Float64Array(m),ci=new Float64Array(m),rr=new Float64Array(m),ri=new Float64Array(m);const h=DT/2,offR=0,offI=-h*off;for(let j=0;j<m;j++){const i=j+1,x=XMIN+i*DX,v=potential(x,type),d=1/(DX*DX)+v;ar[j]=offR;ai[j]=offI;br[j]=1;bi[j]=h*d;cr[j]=offR;ci[j]=offI;const hr=wave.re[i],hi=wave.im[i],lr=wave.re[i-1],li=wave.im[i-1],ur=wave.re[i+1],ui=wave.im[i+1];const diagR=1,diagI=-h*d;const diag=mul(c(diagR,diagI),c(hr,hi)),left=mul(c(0,-offI),c(lr,li)),right=mul(c(0,-offI),c(ur,ui));rr[j]=diag.re+left.re+right.re;ri[j]=diag.im+left.im+right.im}
  for(let i=1;i<m;i++){const den=c(br[i-1],bi[i-1]),factor=mul(c(-ar[i],-ai[i]),c(den.re/(den.re*den.re+den.im*den.im),-den.im/(den.re*den.re+den.im*den.im)));const prev=c(rr[i-1],ri[i-1]),bprev=c(br[i-1],bi[i-1]);const prod=mul(factor,prev),cp=mul(factor,c(cr[i-1],ci[i-1]));br[i]+=cp.re;bi[i]+=cp.im;rr[i]-=prod.re;ri[i]-=prod.im;cr[i]=c(cr[i],ci[i]).re;ci[i]=c(cr[i],ci[i]).im}
  const solR=new Float64Array(m),solI=new Float64Array(m);let z=mul(c(rr[m-1],ri[m-1]),c(br[m-1]/(br[m-1]**2+bi[m-1]**2),-bi[m-1]/(br[m-1]**2+bi[m-1]**2)));solR[m-1]=z.re;solI[m-1]=z.im;
  for(let i=m-2;i>=0;i--){const rhs=sub(c(rr[i],ri[i]),mul(c(cr[i],ci[i]),c(solR[i+1],solI[i+1])));const den=c(br[i],bi[i]);z=mul(rhs,c(den.re/(den.re*den.re+den.im*den.im),-den.im/(den.re*den.re+den.im*den.im)));solR[i]=z.re;solI[i]=z.im}
  for(let j=0;j<m;j++){wave.re[j+1]=solR[j];wave.im[j+1]=solI[j]}wave.re[0]=wave.im[0]=wave.re[N-1]=wave.im[N-1]=0;wave.time+=DT;
}
function waveNorm(){let n=0;for(let i=0;i<N;i++)n+=(wave.re[i]**2+wave.im[i]**2)*DX;return n}
function updateWaveMetrics(){$('#wave-time').textContent='t = '+wave.time.toFixed(3);$('#metric-time').textContent=wave.time.toFixed(3);$('#metric-norm').textContent=waveNorm().toFixed(4)}
function renderWave(){wave3D?.update()}
$('#wave-play').onclick=()=>{wave.running=!wave.running;$('#wave-play').innerHTML=wave.running?'Ⅱ &nbsp; PAUSE':'▶ &nbsp; PLAY'};
$('#wave-step').onclick=()=>{wave.running=false;$('#wave-play').innerHTML='▶ &nbsp; PLAY';for(let i=0;i<Number($('#wave-speed').value);i++)solveWaveStep();renderWave();updateWaveMetrics()};
$('#wave-reset').onclick=()=>{wave.running=false;$('#wave-play').innerHTML='▶ &nbsp; PLAY';initWave()};
$('#wave-apply').onclick=()=>{wave.running=false;$('#wave-play').innerHTML='▶ &nbsp; PLAY';initWave()};
[['wave-width','width-value',v=>Number(v).toFixed(2)],['wave-momentum','momentum-value',v=>Number(v).toFixed(2)],['wave-speed','speed-value',v=>v+'×']].forEach(([id,out,fmt])=>$('#'+id).addEventListener('input',e=>$('#'+out).textContent=fmt(e.target.value)));
$('#potential-type').addEventListener('change',()=>{renderWave()});


/* Classical projectile: RK4 integration with quadratic air drag. */
const projDefaults={speed:30,angle:45,gravity:9.81,mass:.2,drag:.47};
function calcProjectile(){
 const v0=+$('#proj-speed').value,a=+$('#proj-angle').value*Math.PI/180,g=+$('#proj-gravity').value,m=+$('#proj-mass').value,cd=+$('#proj-drag').value,dt=.005,k=.5*1.225*cd*.001/m;
 const force=s=>{const v=Math.hypot(s.vx,s.vy);return {x:s.vx,y:s.vy,vx:-k*v*s.vx,vy:-g-k*v*s.vy}};
 const plus=(s,d,t)=>({x:s.x+t*d.x,y:s.y+t*d.y,vx:s.vx+t*d.vx,vy:s.vy+t*d.vy});
 let s={x:0,y:0,vx:v0*Math.cos(a),vy:v0*Math.sin(a)},prev=s,pts=[{x:0,y:0}],hmax=0,t=0;
 while(s.y>=0&&t<120){prev={...s};const p=force(s),q=force(plus(s,p,dt/2)),r=force(plus(s,q,dt/2)),u=force(plus(s,r,dt));s={x:s.x+dt*(p.x+2*q.x+2*r.x+u.x)/6,y:s.y+dt*(p.y+2*q.y+2*r.y+u.y)/6,vx:s.vx+dt*(p.vx+2*q.vx+2*r.vx+u.vx)/6,vy:s.vy+dt*(p.vy+2*q.vy+2*r.vy+u.vy)/6};t+=dt;hmax=Math.max(hmax,s.y);pts.push({x:s.x,y:Math.max(0,s.y)});}
 const f=prev.y/(prev.y-s.y||1),range=prev.x+(s.x-prev.x)*f,time=t-dt+dt*f,impact=Math.hypot(prev.vx+(s.vx-prev.vx)*f,prev.vy+(s.vy-prev.vy)*f);pts[pts.length-1]={x:range,y:0};return {pts,range,hmax,time,impact};
}
function drawProjectile(){const c=$('#projectile-canvas');if(!c||!c.getBoundingClientRect().width)return;const b=c.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2),w=Math.max(300,b.width),h=Math.max(220,b.height);c.width=w*d;c.height=h*d;const x=c.getContext('2d');x.scale(d,d);const s=calcProjectile(),p={l:42,r:16,t:20,b:30},mx=Math.max(10,s.range*1.12),my=Math.max(5,s.hmax*1.25),sx=(w-p.l-p.r)/mx,sy=(h-p.t-p.b)/my;x.clearRect(0,0,w,h);x.strokeStyle='#24384a';x.fillStyle='#8497aa';x.font='10px monospace';for(let i=0;i<=5;i++){const xx=p.l+i*(w-p.l-p.r)/5,yy=h-p.b-i*(h-p.t-p.b)/5;x.beginPath();x.moveTo(xx,p.t);x.lineTo(xx,h-p.b);x.moveTo(p.l,yy);x.lineTo(w-p.r,yy);x.stroke();x.fillText((mx*i/5).toFixed(0)+'m',xx-9,h-8);if(i)x.fillText((my*i/5).toFixed(0),4,yy+3);}x.strokeStyle='#69e3e7';x.lineWidth=2.5;x.beginPath();s.pts.forEach((v,i)=>{const xx=p.l+v.x*sx,yy=h-p.b-v.y*sy;i?x.lineTo(xx,yy):x.moveTo(xx,yy)});x.stroke();$('#proj-range').textContent=s.range.toFixed(2)+' m';$('#proj-height').textContent=s.hmax.toFixed(2)+' m';$('#proj-time').textContent=s.time.toFixed(2)+' s';$('#proj-impact').textContent=s.impact.toFixed(2)+' m/s';}
const projControls=[['proj-speed','proj-speed-value',v=>v+' m/s'],['proj-angle','proj-angle-value',v=>v+'°'],['proj-gravity','proj-gravity-value',v=>Number(v).toFixed(2)+' m/s²'],['proj-mass','proj-mass-value',v=>Number(v).toFixed(2)+' kg'],['proj-drag','proj-drag-value',v=>Number(v).toFixed(2)]];
projControls.forEach(([id,out,fmt])=>$('#'+id).addEventListener('input',e=>{$('#'+out).textContent=fmt(e.target.value);drawProjectile()}));
$('#projectile-reset').onclick=()=>{Object.entries(projDefaults).forEach(([k,v])=>$('#proj-'+k).value=v);projControls.forEach(([id,out,fmt])=>$('#'+out).textContent=fmt($('#'+id).value));drawProjectile()};
window.addEventListener('resize',()=>{if(state.view==='classical')drawProjectile()});


/* Atomic structure and Standard Model reference explorer. */
const atomicSymbols='H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
const commonNames='Hydrogène Hélium Lithium Béryllium Bore Carbone Azote Oxygène Fluor Néon Sodium Magnésium Aluminium Silicium Phosphore Soufre Chlore Argon Potassium Calcium Scandium Titane Vanadium Chrome Manganèse Fer Cobalt Nickel Cuivre Zinc Gallium Germanium Arsenic Sélénium Brome Krypton'.split(' ');
const orbitals=[[1,0],[2,0],[2,1],[3,0],[3,1],[4,0],[3,2],[4,1],[5,0],[4,2],[5,1],[6,0],[4,3],[5,2],[6,1],[7,0],[5,3],[6,2],[7,1]];
function shellCounts(e){const a=Array(7).fill(0);let n=e;for(const [s,l] of orbitals){const k=Math.min(n,2*(2*l+1));a[s-1]+=k;n-=k;if(n<=0)break;}return a.filter((v,i,b)=>v||b.slice(i+1).some(Boolean));}
function drawAtom(){
 const z=+$('#element-select').value+1,charge=+$('#ion-charge').value,e=Math.max(0,z-charge),shells=shellCounts(e),canvas=$('#atom-canvas');
 if(!canvas)return;
 const rect=canvas.getBoundingClientRect();
 if(!rect.width||!rect.height)return;
 const d=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,rect.width),h=Math.max(1,rect.height);
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
 const ctx=canvas.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
 const names=['K','L','M','N','O','P','Q'];
 const compact=w<360,cx=compact?w*.34:w*.29,cy=h*.5;
 const maxR=Math.max(28,Math.min(w*(compact?.24:.23),h*.39));
 const step=maxR/Math.max(shells.length,1);
 shells.forEach((count,i)=>{
   const radius=step*(i+1);
   ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);
   ctx.strokeStyle='#9bb4c9';ctx.lineWidth=1.35;ctx.stroke();
   const phase=-Math.PI/2+i*.23;
   for(let k=0;k<count;k++){
     const angle=phase+2*Math.PI*k/count,ex=cx+radius*Math.cos(angle),ey=cy+radius*Math.sin(angle);
     ctx.beginPath();ctx.arc(ex,ey,Math.max(2.4,Math.min(3.8,w/100)),0,Math.PI*2);
     ctx.fillStyle='#087e9b';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();
   }
 });
 const nucleusR=Math.max(13,Math.min(22,9+Math.sqrt(z)*1.15));
 ctx.beginPath();ctx.arc(cx,cy,nucleusR,0,Math.PI*2);ctx.fillStyle='#7857bd';ctx.fill();
 ctx.fillStyle='#fff';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(atomicSymbols[z-1],cx,cy);
 const lx=compact?Math.min(cx+maxR+8,w-75):Math.max(cx+maxR+18,w*.59);
 ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle='#52657d';ctx.font='bold 11px sans-serif';
 ctx.fillText('COUCHES',lx,Math.max(15,cy-shells.length*12.5-18));
 shells.forEach((count,i)=>{
   const yy=cy+(i-(shells.length-1)/2)*25;
   ctx.fillStyle='#087e9b';ctx.beginPath();ctx.arc(lx+3,yy,3,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#203650';ctx.font='bold 11px sans-serif';ctx.fillText(names[i]||('n='+(i+1)),lx+11,yy);
   ctx.fillStyle='#52657d';ctx.font='11px sans-serif';ctx.fillText(count+' e⁻',lx+40,yy);
 });
 ctx.fillStyle='#718096';ctx.font='9px sans-serif';
 ctx.fillText('Noyau : '+z+' p⁺',lx,Math.min(h-10,cy+shells.length*12.5+25));
 const name=commonNames[z-1]||('Élément '+z);
 $('#atom-facts').innerHTML='<div><small>NUMÉRO ATOMIQUE Z</small><strong>'+z+'</strong></div><div><small>PROTONS DANS LE NOYAU</small><strong>'+z+'</strong></div><div><small>ÉLECTRONS</small><strong>'+e+'</strong></div><div><small>RÉPARTITION PAR COUCHE (K → Q)</small><strong>'+shells.join(' · ')+'</strong></div><div><small>ÉLÉMENT</small><strong>'+name+' ('+atomicSymbols[z-1]+')</strong></div>';
 $('#ion-result').textContent=(charge===0?'Atome neutre':'Ion')+' : '+z+' protons, '+e+' électrons, charge '+(charge>0?'+':'')+charge+'. Les points bleus représentent les électrons sur les couches K, L, M…';
}
atomicSymbols.forEach((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(i+1)+' · '+s+(commonNames[i]?' — '+commonNames[i]:'');$('#element-select').append(o)});
$('#element-select').addEventListener('change',drawAtom);$('#ion-charge').addEventListener('change',drawAtom);
const particles=[
['u','Up quark','Quark · génération 1','≈ 2.2 MeV/c²','+2/3','1/2','forte, faible, électromagnétique'],['d','Down quark','Quark · génération 1','≈ 4.7 MeV/c²','−1/3','1/2','forte, faible, électromagnétique'],['c','Charm quark','Quark · génération 2','≈ 1.27 GeV/c²','+2/3','1/2','forte, faible, électromagnétique'],['s','Strange quark','Quark · génération 2','≈ 93 MeV/c²','−1/3','1/2','forte, faible, électromagnétique'],['t','Top quark','Quark · génération 3','≈ 173 GeV/c²','+2/3','1/2','forte, faible, électromagnétique'],['b','Bottom quark','Quark · génération 3','≈ 4.18 GeV/c²','−1/3','1/2','forte, faible, électromagnétique'],['e⁻','Électron','Lepton · génération 1','0.511 MeV/c²','−1','1/2','faible, électromagnétique'],['νe','Neutrino électronique','Lepton · génération 1','masse non déterminée précisément','0','1/2','faible'],['μ⁻','Muon','Lepton · génération 2','105.66 MeV/c²','−1','1/2','faible, électromagnétique'],['νμ','Neutrino muonique','Lepton · génération 2','masse non déterminée précisément','0','1/2','faible'],['τ⁻','Tau','Lepton · génération 3','1.777 GeV/c²','−1','1/2','faible, électromagnétique'],['ντ','Neutrino tauique','Lepton · génération 3','masse non déterminée précisément','0','1/2','faible'],['γ','Photon','Boson de jauge','0 (sans masse)','0','1','électromagnétique'],['g','Gluon','Boson de jauge','0 (sans masse)','0','1','forte'],['W⁺','Boson W','Boson de jauge','≈ 80.4 GeV/c²','+1','1','faible'],['Z⁰','Boson Z','Boson de jauge','≈ 91.2 GeV/c²','0','1','faible'],['H⁰','Boson de Higgs','Boson scalaire','≈ 125.1 GeV/c²','0','0','champ de Higgs'],['G','Graviton','Hypothétique — hors Modèle standard','inconnue','0','2 attendu','gravitation (non détecté)']];
particles.forEach((p,i)=>{const o=document.createElement('option');o.value=i;o.textContent=p[0]+' — '+p[1];$('#particle-select').append(o)});
function showParticle(){const p=particles[+$('#particle-select').value||0];$('#particle-symbol').textContent=p[0];$('#particle-name').textContent=p[1];$('#particle-family').textContent=p[2];$('#particle-facts').innerHTML=[['MASSE',p[3]],['CHARGE ÉLECTRIQUE',p[4]+' e'],['SPIN',p[5]],['INTERACTIONS',p[6]]].map(([a,b])=>'<div><small>'+a+'</small><strong>'+b+'</strong></div>').join('');}
$('#particle-select').addEventListener('change',showParticle);


/* Damped harmonic oscillator, integrated with fourth-order Runge-Kutta. */
function simulateOscillator(){
 if(!$('#oscillator-canvas')?.getBoundingClientRect().width)return;
 const m=+$('#osc-mass').value,k=+$('#osc-k').value,c=+$('#osc-damping').value,dt=.01,total=12;
 const deriv=s=>({x:s.v,v:-(c*s.v+k*s.x)/m}),plus=(s,d,t)=>({x:s.x+t*d.x,v:s.v+t*d.v});
 let s={x:1.5,v:0},pts=[s],energy0=.5*m*s.v*s.v+.5*k*s.x*s.x;
 for(let t=0;t<total;t+=dt){const a=deriv(s),b=deriv(plus(s,a,dt/2)),d=deriv(plus(s,b,dt/2)),e=deriv(plus(s,d,dt));s={x:s.x+dt*(a.x+2*b.x+2*d.x+e.x)/6,v:s.v+dt*(a.v+2*b.v+2*d.v+e.v)/6};if(Math.round(t/dt)%5===0)pts.push({...s});}
 const cv=$('#oscillator-canvas'),box=cv.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=Math.max(300,box.width),h=Math.max(220,box.height);cv.width=w*dpr;cv.height=h*dpr;const ctx=cv.getContext('2d');ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);ctx.strokeStyle='#24384a';ctx.fillStyle='#8497aa';ctx.font='10px monospace';for(let i=0;i<=4;i++){const y=20+i*(h-50)/4;ctx.beginPath();ctx.moveTo(36,y);ctx.lineTo(w-12,y);ctx.stroke();}ctx.strokeStyle='#69e3e7';ctx.lineWidth=2;ctx.beginPath();pts.forEach((p,i)=>{const x=36+i*(w-48)/(pts.length-1),y=h/2-p.x*(h*.27/1.5);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();$('#osc-period').textContent=(2*Math.PI*Math.sqrt(m/k)).toFixed(3)+' s';$('#osc-energy').textContent=energy0.toFixed(3)+' J';
}
const oscControls=[['osc-mass','osc-mass-value',v=>Number(v).toFixed(1)+' kg'],['osc-k','osc-k-value',v=>v+' N/m'],['osc-damping','osc-damping-value',v=>Number(v).toFixed(2)]];
oscControls.forEach(([id,out,fmt])=>$('#'+id).addEventListener('input',e=>{$('#'+out).textContent=fmt(e.target.value);simulateOscillator()}));
$('#osc-run').onclick=simulateOscillator;

/* Two-body orbital motion using velocity-Verlet in kilometres and seconds. */
function simulateOrbit(){
 if(!$('#orbit-canvas')?.getBoundingClientRect().width)return;
 const r0=+$('#orbit-radius').value,v0=+$('#orbit-speed').value,mu=+$('#orbit-mu').value,dt=5;
 let x=r0,y=0,vx=0,vy=v0,ax=-mu/(r0*r0),ay=0,pts=[{x,y}],maxR=r0;
 for(let i=0;i<3600;i++){const nx=x+vx*dt+.5*ax*dt*dt,ny=y+vy*dt+.5*ay*dt*dt,rr=Math.hypot(nx,ny);if(rr<6378||rr>1e7)break;const nax=-mu*nx/(rr*rr*rr),nay=-mu*ny/(rr*rr*rr);vx+=.5*(ax+nax)*dt;vy+=.5*(ay+nay)*dt;x=nx;y=ny;ax=nax;ay=nay;maxR=Math.max(maxR,rr);if(i%3===0)pts.push({x,y});}
 const radius=Math.hypot(x,y),speed=Math.hypot(vx,vy),energy=.5*speed*speed-mu/radius,cv=$('#orbit-canvas'),box=cv.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=Math.max(300,box.width),h=Math.max(220,box.height);cv.width=w*dpr;cv.height=h*dpr;const ctx=cv.getContext('2d');ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);const scale=Math.min((w-50)/(2*maxR*1.08),(h-50)/(2*maxR*1.08)),cx=w/2,cy=h/2;ctx.strokeStyle='#24384a';ctx.beginPath();ctx.arc(cx,cy,6378*scale,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#aa8bff';ctx.beginPath();ctx.arc(cx,cy,Math.max(4,6378*scale),0,Math.PI*2);ctx.fill();ctx.strokeStyle='#69e3e7';ctx.lineWidth=2;ctx.beginPath();pts.forEach((p,i)=>{const px=cx+p.x*scale,py=cy-p.y*scale;i?ctx.lineTo(px,py):ctx.moveTo(px,py)});ctx.stroke();$('#orbit-altitude').textContent=(radius-6378).toFixed(1)+' km';$('#orbit-energy').textContent=energy.toFixed(3)+' km²/s² · '+(energy<0?'BOUND':'UNBOUND');
}
const orbitControls=[['orbit-radius','orbit-radius-value',v=>v+' km'],['orbit-speed','orbit-speed-value',v=>Number(v).toFixed(1)+' km/s'],['orbit-mu','orbit-mu-value',v=>Number(v).toFixed(0)+' km³/s²']];
orbitControls.forEach(([id,out,fmt])=>$('#'+id).addEventListener('input',e=>{$('#'+out).textContent=fmt(e.target.value);simulateOrbit()}));
$('#orbit-run').onclick=simulateOrbit;
window.addEventListener('resize',()=>{if(state.view==='classical'){simulateOscillator();simulateOrbit()}});

/* Three.js rendering */
function makeScene(containerId){const el=$('#'+containerId);if(!el)return null;if(!THREE){el.innerHTML='<div class="empty-circuit">Bibliothèque 3D indisponible. Les modules de calcul 2D restent utilisables.</div>';return null}const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(42,1,.1,100);let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch(error){el.innerHTML='<div class="empty-circuit">WebGL indisponible : active l’accélération graphique pour utiliser la visualisation 3D.</div>';return null}renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(el.clientWidth,el.clientHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;el.append(renderer.domElement);scene.add(new THREE.AmbientLight(0x9bc7df,1.8));const light=new THREE.PointLight(0x66e4ed,35);light.position.set(3,5,5);scene.add(light);let frame;const resize=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)};const ro=new ResizeObserver(resize);ro.observe(el);return{el,scene,camera,renderer,resize,ro,render(){renderer.render(scene,camera)},dispose(){ro.disconnect();renderer.dispose();el.innerHTML=''}}}
let wave3D=null,bloch3D=null;
function setupWave3D(){const s=makeScene('wave-canvas');if(!s)return null;s.camera.position.set(0,5,13);s.camera.lookAt(0,1,0);const grid=new THREE.GridHelper(16,16,0x294253,0x172b3a);grid.position.y=-.15;s.scene.add(grid);const geometry=new THREE.BufferGeometry(),positions=new Float32Array(N*3),colors=new Float32Array(N*3);geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({vertexColors:true}));s.scene.add(line);const potGeo=new THREE.BufferGeometry(),potPos=new Float32Array(N*3);potGeo.setAttribute('position',new THREE.BufferAttribute(potPos,3));const potLine=new THREE.Line(potGeo,new THREE.LineBasicMaterial({color:0x9d82ff,transparent:true,opacity:.8}));s.scene.add(potLine);const fillGeo=new THREE.BufferGeometry(),fillPos=new Float32Array((N-1)*6*3);fillGeo.setAttribute('position',new THREE.BufferAttribute(fillPos,3));const fill=new THREE.Mesh(fillGeo,new THREE.MeshBasicMaterial({color:0x45d9e3,transparent:true,opacity:.12,side:THREE.DoubleSide}));s.scene.add(fill);let drag=false,last=0,rot=0; s.el.addEventListener('pointerdown',e=>{drag=true;last=e.clientX});window.addEventListener('pointerup',()=>drag=false);s.el.addEventListener('pointermove',e=>{if(drag){rot+=(e.clientX-last)*.008;last=e.clientX;line.rotation.y=rot;fill.rotation.y=rot;potLine.rotation.y=rot}});s.update=()=>{const pos=geometry.attributes.position.array,col=geometry.attributes.color.array,pot=potGeo.attributes.position.array,fp=fillGeo.attributes.position.array;const type=$('#potential-type').value;for(let i=0;i<N;i++){const x=XMIN+i*DX,prob=wave.re[i]**2+wave.im[i]**2,ph=phase(c(wave.re[i],wave.im[i]));pos[i*3]=x;pos[i*3+1]=prob*5;pos[i*3+2]=Math.sin(ph)*.3;const hue=.48+ph/(Math.PI*2)*.12;const color=new THREE.Color().setHSL((hue+1)%1,.72,.58);col[i*3]=color.r;col[i*3+1]=color.g;col[i*3+2]=color.b;pot[i*3]=x;pot[i*3+1]=Math.min(potential(x,type),7)*.23;pot[i*3+2]=-.35}for(let i=0;i<N-1;i++){const x1=pos[i*3],y1=pos[i*3+1],x2=pos[(i+1)*3],y2=pos[(i+1)*3+1],j=i*18;fp.set([x1,0,0,x2,0,0,x2,y2,0,x1,0,0,x2,y2,0,x1,y1,0],j)}geometry.attributes.position.needsUpdate=true;geometry.attributes.color.needsUpdate=true;potGeo.attributes.position.needsUpdate=true;fillGeo.attributes.position.needsUpdate=true;geometry.computeBoundingSphere();fillGeo.computeVertexNormals();s.render()};return s}
function updateBlochVector(){const t=state.bloch.theta,p=state.bloch.phi;$('#theta-value').textContent=t.toFixed(2);$('#phi-value').textContent=p.toFixed(2);$('#z-value').textContent=Math.cos(t).toFixed(2);const a=Math.cos(t/2),b=Math.sin(t/2);const re=b*Math.cos(p),im=b*Math.sin(p);$('#bloch-vector').textContent='|ψ⟩ = '+a.toFixed(3)+'|0⟩ + ('+re.toFixed(3)+(im<0?' − ':' + ')+Math.abs(im).toFixed(3)+'i)|1⟩';}
function setupBloch3D(){const s=makeScene('bloch-canvas');if(!s)return null;s.camera.position.set(4,3,5);s.camera.lookAt(0,0,0);const sphere=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.MeshPhongMaterial({color:0x286c82,transparent:true,opacity:.10,wireframe:false,shininess:80}));s.scene.add(sphere);const wire=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.SphereGeometry(1,24,16)),new THREE.LineBasicMaterial({color:0x4d788f,transparent:true,opacity:.5}));s.scene.add(wire);const axes=new THREE.AxesHelper(1.55);s.scene.add(axes);const ring=(axis)=>{const pts=[];for(let i=0;i<=128;i++){const a=i/128*Math.PI*2;pts.push(axis==='xy'?new THREE.Vector3(Math.cos(a),Math.sin(a),0):axis==='xz'?new THREE.Vector3(Math.cos(a),0,Math.sin(a)):new THREE.Vector3(0,Math.cos(a),Math.sin(a)))}const g=new THREE.BufferGeometry().setFromPoints(pts);s.scene.add(new THREE.Line(g,new THREE.LineBasicMaterial({color:0x345368,transparent:true,opacity:.7})))};ring('xy');ring('xz');ring('yz');const vectorGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(0,1,0)]);const vector=new THREE.Line(vectorGeo,new THREE.LineBasicMaterial({color:0x72eff0}));s.scene.add(vector);const tip=new THREE.Mesh(new THREE.SphereGeometry(.055,16,12),new THREE.MeshBasicMaterial({color:0x8cffff}));s.scene.add(tip);const dot=new THREE.Mesh(new THREE.SphereGeometry(.065,16,12),new THREE.MeshBasicMaterial({color:0x8cffff}));s.scene.add(dot);let dragging=false,px=0,py=0;s.el.addEventListener('pointerdown',e=>{dragging=true;px=e.clientX;py=e.clientY;s.el.setPointerCapture(e.pointerId)});s.el.addEventListener('pointerup',()=>dragging=false);s.el.addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-px,dy=e.clientY-py;px=e.clientX;py=e.clientY;const offset=s.camera.position.clone();const spherical=new THREE.Spherical().setFromVector3(offset);spherical.theta-=dx*.008;spherical.phi=clamp(spherical.phi+dy*.008,.15,Math.PI-.15);s.camera.position.setFromSpherical(spherical);s.camera.lookAt(0,0,0);s.render()});s.el.addEventListener('wheel',e=>{e.preventDefault();s.camera.position.multiplyScalar(e.deltaY>0?1.08:.92);s.camera.position.clampLength(2.5,9);s.camera.lookAt(0,0,0);s.render()},{passive:false});s.update=()=>{const t=state.bloch.theta,p=state.bloch.phi,x=Math.sin(t)*Math.cos(p),y=Math.cos(t),z=Math.sin(t)*Math.sin(p);vector.geometry.setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(x,y,z)]);tip.position.set(x,y,z);dot.position.set(x,y,z);s.render()};s.update();return s}
function setBlochPreset(name){const presets={zero:[0,0],one:[Math.PI,0],plus:[Math.PI/2,0],minus:[Math.PI/2,Math.PI],plusI:[Math.PI/2,Math.PI/2],minusI:[Math.PI/2,-Math.PI/2]};state.bloch.theta=presets[name][0];state.bloch.phi=presets[name][1];$('#bloch-theta').value=Math.round(state.bloch.theta*180/Math.PI);$('#bloch-phi').value=((Math.round(state.bloch.phi*180/Math.PI)%360)+360)%360;$$('.preset').forEach(b=>b.classList.toggle('active',b.dataset.state===name));updateBlochVector();bloch3D?.update()}
$$('.preset').forEach(b=>b.addEventListener('click',()=>setBlochPreset(b.dataset.state)));
function updateBlochSliders(){state.bloch.theta=Number($('#bloch-theta').value)*Math.PI/180;state.bloch.phi=Number($('#bloch-phi').value)*Math.PI/180;$('#bloch-theta-value').textContent=$('#bloch-theta').value+'°';$('#bloch-phi-value').textContent=$('#bloch-phi').value+'°';$$('.preset').forEach(b=>b.classList.remove('active'));updateBlochVector();bloch3D?.update()}
$('#bloch-theta').addEventListener('input',updateBlochSliders);$('#bloch-phi').addEventListener('input',updateBlochSliders);
function animate(){requestAnimationFrame(animate);if(wave.running){for(let i=0;i<Number($('#wave-speed').value);i++)solveWaveStep();renderWave();updateWaveMetrics()}}
function safeInitialize(label,task){
 try{task();return true}
 catch(error){console.error('Aether Lab — '+label,error);const status=$('#renderer-status');if(status){status.textContent='PARTIAL';status.title='Erreur dans '+label+' : '+error.message}return false}
}
function init(){
 let ok=true;
 ok=safeInitialize('visualisation quantique 3D',()=>{wave3D=setupWave3D();bloch3D=setupBloch3D()})&&ok;
 ok=safeInitialize('circuits quantiques',renderCircuit)&&ok;
 ok=safeInitialize('simulateur de Schrödinger',initWave)&&ok;
 ok=safeInitialize('sphère de Bloch',()=>setBlochPreset('zero'))&&ok;
 ok=safeInitialize('mécanique classique',()=>{drawProjectile();simulateOscillator();simulateOrbit()})&&ok;
 ok=safeInitialize('atomes et particules',()=>{drawAtom();showParticle()})&&ok;
 ok=safeInitialize('optique',()=>{updateLight();drawRefraction();drawLens()})&&ok;
 ok=safeInitialize('molécules et réactions',()=>{drawMolecule();drawReaction()})&&ok;
 if($('#renderer-status')&&ok)$('#renderer-status').textContent=wave3D&&bloch3D?'READY':'2D READY';
 animate();
}

const LIGHT_C=299792458,LIGHT_H=6.62607015e-34,EV_J=1.602176634e-19;
function waveColor(w){let r=0,g=0,b=0;if(w<440){r=(440-w)/60;b=1}else if(w<490){g=(w-440)/50;b=1}else if(w<510){g=1;b=(510-w)/20}else if(w<580){r=(w-510)/70;g=1}else if(w<645){r=1;g=(645-w)/65}else r=1;const f=w<420?.3+.7*(w-380)/40:w>700?.3+.7*(750-w)/50:1;return [r,g,b].map(v=>Math.round(255*Math.pow(clamp(v*f,0,1),.8)));}
function updateLight(){const w=+$('#light-wavelength').value,f=LIGHT_C/(w*1e-9),e=LIGHT_H*f/EV_J;$('#light-wavelength-value').textContent=w+' nm';$('#light-frequency').textContent=(f/1e12).toFixed(2)+' THz';$('#light-energy').textContent=e.toFixed(3)+' eV';const rgb=waveColor(w),hex='#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();$('#light-swatch').style.background='rgb('+rgb.join(',')+')';$('#light-hex').textContent=hex;$('#light-color-name').textContent=w<450?'Violet':w<495?'Bleu':w<570?'Vert':w<590?'Jaune':w<620?'Orange':'Rouge';const cv=$('#spectrum-canvas'),b=cv.getBoundingClientRect();if(!b.width)return;const d=Math.min(devicePixelRatio||1,2),x=cv.getContext('2d');cv.width=b.width*d;cv.height=b.height*d;x.setTransform(d,0,0,d,0,0);const gr=x.createLinearGradient(10,0,b.width-10,0);for(let n=380;n<=750;n+=10)gr.addColorStop((n-380)/370,'rgb('+waveColor(n).join(',')+')');x.fillStyle=gr;x.fillRect(10,30,b.width-20,40);const px=10+(w-380)/370*(b.width-20);x.strokeStyle='#243b50';x.lineWidth=2;x.beginPath();x.moveTo(px,20);x.lineTo(px,82);x.stroke();x.fillStyle='#52657d';x.font='11px sans-serif';x.fillText('380 nm',10,100);x.fillText('750 nm',b.width-60,100);}
function drawRefraction(){const cv=$('#refraction-canvas'),b=cv.getBoundingClientRect();if(!b.width)return;const d=Math.min(devicePixelRatio||1,2),w=b.width,h=b.height,x=cv.getContext('2d');cv.width=w*d;cv.height=h*d;x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);const a=+$('#incident-angle').value*Math.PI/180,n=+$('#refractive-index').value,t=Math.asin(Math.min(1,Math.sin(a)/n)),valid=Math.sin(a)/n<=1,cx=w/2,cy=h*.48,L=Math.min(w*.37,130);x.fillStyle='#e7f2fa';x.fillRect(0,cy,w,h-cy);x.strokeStyle='#8296aa';x.beginPath();x.moveTo(0,cy);x.lineTo(w,cy);x.moveTo(cx,8);x.lineTo(cx,h-8);x.stroke();const ray=(ang,sign,col)=>{x.strokeStyle=col;x.lineWidth=3;x.beginPath();x.moveTo(cx-sign*L*Math.sin(ang),cy-L*Math.cos(ang));x.lineTo(cx,cy);x.stroke()};ray(a,1,'#d58a32');x.strokeStyle='#2685bd';x.lineWidth=3;x.beginPath();x.moveTo(cx,cy);if(valid)x.lineTo(cx+L*Math.sin(t),cy+L*Math.cos(t));else x.lineTo(cx+L*Math.sin(a),cy-L*Math.cos(a));x.stroke();x.fillStyle='#435970';x.font='11px sans-serif';x.fillText('Air · n₁ = 1,00',10,18);x.fillText('Milieu 2 · n₂ = '+n.toFixed(2),10,h-10);$('#incident-angle-value').textContent=Math.round(a*180/Math.PI)+'°';$('#refractive-index-value').textContent=n.toFixed(2);$('#refracted-angle').textContent=valid?(t*180/Math.PI).toFixed(2)+'°':'—';$('#reflection-state').textContent=valid?'Réfraction':'Réflexion totale';}
function drawLens(){
 const cv=$('#lens-canvas'),b=cv.getBoundingClientRect();if(!b.width||!b.height)return;
 const d=Math.min(window.devicePixelRatio||1,2),w=b.width,h=b.height;
 cv.width=Math.round(w*d);cv.height=Math.round(h*d);
 const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);
 const p=+$('#lens-object').value,f=+$('#lens-focal').value,den=1/f-1/p;
 const atFocus=Math.abs(den)<1e-8,q=atFocus?Infinity:1/den,mag=atFocus?Infinity:-q/p;
 const cx=w/2,cy=h*.57,usable=Math.max(20,w*.43);
 const extent=atFocus?Math.max(p,2*f):Math.max(p,Math.abs(q),2*f);
 const sc=Math.min(usable/extent,2.8),axisY=cy;
 x.strokeStyle='#a5b4c5';x.lineWidth=1;x.beginPath();x.moveTo(8,axisY);x.lineTo(w-8,axisY);x.stroke();
 x.strokeStyle='#2488bd';x.lineWidth=4;x.beginPath();x.moveTo(cx,axisY-55);x.quadraticCurveTo(cx+15,axisY,cx,axisY+55);x.quadraticCurveTo(cx-15,axisY,cx,axisY-55);x.stroke();
 x.fillStyle='#52657d';x.font='11px sans-serif';x.textAlign='center';
 x.fillText('F',cx-f*sc,axisY+15);x.fillText('F′',cx+f*sc,axisY+15);
 const ox=cx-p*sc,oh=Math.min(42,h*.22);
 x.strokeStyle='#d58a32';x.lineWidth=2;x.beginPath();x.moveTo(ox,axisY);x.lineTo(ox,axisY-oh);x.lineTo(cx,axisY);x.stroke();
 if(atFocus){
   x.save();x.setLineDash([5,4]);x.strokeStyle='#2685bd';x.lineWidth=2;
   for(const dy of [-oh*.55,0,oh*.55]){x.beginPath();x.moveTo(cx,axisY+dy);x.lineTo(w-10,axisY+dy);x.stroke();}
   x.restore();x.fillStyle='#52657d';x.textAlign='center';x.fillText('Image à l’infini',w*.76,Math.max(15,axisY-12));
 }else{
   const ix=cx+q*sc,ih=Math.max(-h*.36,Math.min(h*.36,oh*mag));
   x.strokeStyle='#2685bd';x.lineWidth=2;x.beginPath();x.moveTo(ix,axisY);x.lineTo(ix,axisY-ih);x.stroke();
   x.beginPath();x.arc(ix,axisY-ih,3,0,Math.PI*2);x.fillStyle='#2685bd';x.fill();
 }
 x.textAlign='left';x.fillStyle='#52657d';x.font='10px sans-serif';x.fillText('Objet',Math.max(4,ox-17),Math.max(12,axisY-oh-8));
 $('#lens-object-value').textContent=p+' cm';$('#lens-focal-value').textContent=f+' cm';
 $('#lens-image').textContent=atFocus?'∞':q.toFixed(2)+' cm';
 $('#lens-magnification').textContent=atFocus?'∞':mag.toFixed(2);
}
[['light-wavelength',updateLight],['incident-angle',drawRefraction],['refractive-index',drawRefraction],['lens-object',drawLens],['lens-focal',drawLens]].forEach(([id,fn])=>$('#'+id).addEventListener('input',fn));
const mols=[
['Eau','H₂O','Molécule coudée ; angle H–O–H proche de 104,5°.',[['O',0,0],['H',-1,-.7],['H',1,-.7]],[[0,1],[0,2]],['3 atomes','2 liaisons covalentes','Géométrie coudée']],
['Dioxyde de carbone','CO₂','Molécule linéaire O=C=O.',[['O',-1.2,0],['C',0,0],['O',1.2,0]],[[0,1],[1,2]],['3 atomes','2 liaisons doubles','Géométrie linéaire']],
['Méthane','CH₄','Géométrie tétraédrique représentée par une projection 2D.',[['C',0,0],['H',0,-1],['H',-.9,.5],['H',.9,.5],['H',0,.9]],[[0,1],[0,2],[0,3],[0,4]],['5 atomes','4 liaisons simples','Tétraédrique']],
['Ammoniac','NH₃','Géométrie pyramidale trigonale.',[['N',0,0],['H',-1,-.7],['H',1,-.7],['H',0,.95]],[[0,1],[0,2],[0,3]],['4 atomes','3 liaisons simples','Pyramidale']],
['Dioxygène','O₂','Molécule diatomique O=O.',[['O',-.7,0],['O',.7,0]],[[0,1]],['2 atomes','Liaison double','Paramagnétique']],
['Éthanol','C₂H₆O','Alcool à deux carbones et groupe hydroxyle.',[['C',-1,0],['C',0,0],['O',1,0],['H',-1,-.8],['H',-1,.8],['H',0,-.8],['H',0,.8],['H',-.35,1],['H',1,.8]],[[0,1],[1,2],[0,3],[0,4],[1,5],[1,6],[1,7],[2,8]],['9 atomes','Liaisons covalentes','Groupe –OH']],
['Glucose','C₆H₁₂O₆','Sucre simple ; structure cyclique schématique.',[['C',-1,0],['C',-.4,-.8],['C',.5,-.8],['C',1,0],['C',.5,.8],['C',-.4,.8],['O',0,0]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[0,6]],['24 atomes au total','Structure simplifiée','Formule C₆H₁₂O₆']],
['Chlorure de sodium','NaCl','Composé ionique en réseau cristallin, non une molécule isolée.',[['Na',-.7,0],['Cl',.7,0]],[[0,1]],['Composé ionique','Na⁺ et Cl⁻','Réseau cristallin']]
];
const atomPaint={H:'#f8fafc',C:'#52657d',N:'#347bd0',O:'#df5962',Na:'#8b5bd4',Cl:'#35a66b'};
let activeMolecule=null;
const elementSubscript=n=>String(n).replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[+d]);
function parseSmiles(smiles){
 const atoms=[],bonds=[],rings=new Map(),branches=[],validElements=new Set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' '));
 let current=null,pendingBond=null;
 const addBond=(a,b,order=1,aromatic=false)=>{if(a===b)throw Error('Une liaison ne peut pas relier un atome à lui-même.');bonds.push({a,b,order,aromatic})};
 for(let i=0;i<smiles.length;){
  const ch=smiles[i];
  if(/\s/.test(ch)){i++;continue}
  if(ch==='.') {if(pendingBond!==null)throw Error('Liaison inattendue avant un séparateur de fragments.');current=null;i++;continue}
  if(ch==='('){if(current===null)throw Error('Parenthèse ouvrante sans atome précédent.');branches.push(current);i++;continue}
  if(ch===')'){if(!branches.length)throw Error('Parenthèse fermante sans ouverture.');current=branches.pop();i++;continue}
  if(ch==='-'||ch==='='||ch==='#'||ch===':'||ch==='/'||ch==='\\'){pendingBond=ch==='#'?3:ch==='='?2:ch===':'?1.5:1;i++;continue}
  if(/\d/.test(ch)||ch==='%'){
   let key;if(ch==='%'){const m=smiles.slice(i+1).match(/^\d{2}/);if(!m)throw Error('Une fermeture de cycle avec % doit être suivie de deux chiffres.');key=m[0];i+=3}else{key=ch;i++}
   if(current===null)throw Error('Indice de cycle sans atome.');
   if(rings.has(key)){const r=rings.get(key);addBond(current,r.atom,pendingBond??r.order??(atoms[current].aromatic&&atoms[r.atom].aromatic?1.5:1),atoms[current].aromatic&&atoms[r.atom].aromatic);rings.delete(key)}
   else rings.set(key,{atom:current,order:pendingBond});
   pendingBond=null;continue;
  }
  let atom=null,bracket=false;
  if(ch==='['){
   const close=smiles.indexOf(']',i+1);if(close<0)throw Error('Atome entre crochets non fermé.');
   const raw=smiles.slice(i+1,close),m=raw.match(/^(?:\d+)?([A-Z][a-z]?|[bcnops])(?:H(\d*)?)?/);
   if(!m)throw Error('Atome entre crochets non reconnu : ['+raw+'].');
   const symbol=m[1],aromatic=symbol===symbol.toLowerCase(),element=aromatic?symbol.toUpperCase():symbol;
   if(!validElements.has(element))throw Error('Élément non pris en charge : '+element+'.');
   const hMatch=raw.match(/H(\d*)/),chargeMatch=raw.match(/([+-])(\d*)/);
   atom={element,aromatic,bracket:true,explicitH:hMatch?(hMatch[1]?+hMatch[1]:1):0,charge:chargeMatch?(chargeMatch[1]==='+'?1:-1)*(chargeMatch[2]?+chargeMatch[2]:1):0};
   i=close+1;
  }else{
   const two=smiles.slice(i,i+2),one=ch;
   const symbol=['Cl','Br','Si','Na','Li','Mg','Ca','Fe','Cu','Zn','Al'].includes(two)?two:one;
   const aromatic=symbol===symbol.toLowerCase(),element=aromatic?symbol.toUpperCase():symbol;
   if(!validElements.has(element))throw Error('Symbole ou caractère non pris en charge près de « '+smiles.slice(i,i+8)+' ».');
   atom={element,aromatic,bracket:false,explicitH:0,charge:0};i+=symbol.length;
  }
  const index=atoms.length;atoms.push(atom);
  if(current!==null)addBond(current,index,pendingBond??(atoms[current].aromatic&&atom.aromatic?1.5:1),atoms[current].aromatic&&atom.aromatic);
  current=index;pendingBond=null;
 }
 if(branches.length)throw Error('Il manque une parenthèse fermante.');
 if(rings.size)throw Error('Un ou plusieurs cycles ne sont pas refermés.');
 if(pendingBond!==null)throw Error('La notation se termine par une liaison incomplète.');
 if(!atoms.length)throw Error('Entre une notation SMILES.');
 if(atoms.length>120)throw Error('Limite de 120 atomes pour conserver une visualisation fluide.');
 const valence={H:1,B:3,C:4,N:3,O:2,F:1,P:3,S:2,Cl:1,Br:1,I:1,Na:1,K:1,Li:1,Mg:2,Ca:2,Fe:2,Cu:2,Zn:2,Si:4,Al:3};
 const degree=atoms.map(()=>0),bondValence=atoms.map(()=>0);
 for(const b of bonds){degree[b.a]++;degree[b.b]++;bondValence[b.a]+=b.order;bondValence[b.b]+=b.order}
 atoms.forEach((a,i)=>{const max=valence[a.element]??0;const implicit=a.bracket?0:Math.max(0,Math.round(max-bondValence[i]));a.hydrogens=a.explicitH+implicit});
 const formulaCounts={};for(const a of atoms){formulaCounts[a.element]=(formulaCounts[a.element]||0)+1;if(a.hydrogens)formulaCounts.H=(formulaCounts.H||0)+a.hydrogens}
 const ordered=Object.keys(formulaCounts).sort((a,b)=>a==='C'?-1:b==='C'?1:a==='H'?-1:b==='H'?1:a.localeCompare(b));
 const formula=ordered.map(e=>e+(formulaCounts[e]>1?elementSubscript(formulaCounts[e]):'')).join(''),charge=atoms.reduce((sum,a)=>sum+a.charge,0);
 return {atoms,bonds,formula,counts:formulaCounts,charge};
}
function layoutMolecule(m,w,h){
 const n=m.atoms.length,cx=w/2,cy=h/2,scale=Math.min(w*.38,h*.38,125),pos=m.atoms.map((a,i)=>({x:cx+Math.cos(i*2.399963)*scale*(.35+.65*Math.sqrt(n)),y:cy+Math.sin(i*2.399963)*scale*(.35+.65*Math.sqrt(n))}));
 const iterations=180;
 for(let step=0;step<iterations;step++){
  const force=pos.map(()=>({x:0,y:0}));
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){let dx=pos[i].x-pos[j].x,dy=pos[i].y-pos[j].y,dist=Math.max(1,Math.hypot(dx,dy)),f=900/(dist*dist);force[i].x+=dx/dist*f;force[i].y+=dy/dist*f;force[j].x-=dx/dist*f;force[j].y-=dy/dist*f}
  for(const b of m.bonds){let dx=pos[b.b].x-pos[b.a].x,dy=pos[b.b].y-pos[b.a].y,dist=Math.max(1,Math.hypot(dx,dy)),f=(dist-52)*.025;force[b.a].x+=dx/dist*f;force[b.a].y+=dy/dist*f;force[b.b].x-=dx/dist*f;force[b.b].y-=dy/dist*f}
  const cooling=1-step/iterations;
  for(let i=0;i<n;i++){pos[i].x=clamp(pos[i].x+force[i].x*cooling,-w,w*2);pos[i].y=clamp(pos[i].y+force[i].y*cooling,-h,h*2)}
 }
 const minX=Math.min(...pos.map(p=>p.x)),maxX=Math.max(...pos.map(p=>p.x)),minY=Math.min(...pos.map(p=>p.y)),maxY=Math.max(...pos.map(p=>p.y));
 const fit=Math.min((w-70)/Math.max(1,maxX-minX),(h-70)/Math.max(1,maxY-minY),1.5),ox=w/2-(minX+maxX)/2*fit,oy=h/2-(minY+maxY)/2*fit;
 return pos.map(p=>({x:p.x*fit+ox,y:p.y*fit+oy}));
}
function drawMolecule(){
 const cv=$('#molecule-canvas'),b=cv.getBoundingClientRect();if(!b.width)return;
 const m=activeMolecule||mols[+$('#molecule-select').value||0],d=Math.min(devicePixelRatio||1,2),w=b.width,h=b.height,x=cv.getContext('2d');
 cv.width=w*d;cv.height=h*d;x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);
 if(m.atoms&&m.bonds){
  const pos=layoutMolecule(m,w,h);x.lineCap='round';
  for(const bond of m.bonds){const a=pos[bond.a],z=pos[bond.b],dx=z.x-a.x,dy=z.y-a.y,len=Math.max(1,Math.hypot(dx,dy)),nx=-dy/len,ny=dx/len,order=bond.order;
   const lines=order>=2.5?3:order>=1.5?2:1;
   for(let k=0;k<lines;k++){const off=(k-(lines-1)/2)*5;x.strokeStyle='#8798aa';x.lineWidth=2.5;x.beginPath();x.moveTo(a.x+nx*off,a.y+ny*off);x.lineTo(z.x+nx*off,z.y+ny*off);x.stroke()}
  }
  m.atoms.forEach((a,i)=>{const p=pos[i],rad=a.element==='H'?10:15;x.beginPath();x.arc(p.x,p.y,rad,0,Math.PI*2);x.fillStyle=atomPaint[a.element]||'#7c8da3';x.fill();x.strokeStyle=(i===selectedAtom)?'#e59b27':'#fff';x.lineWidth=(i===selectedAtom)?4:2;x.stroke();x.fillStyle=a.element==='H'?'#24364a':'#fff';x.font='bold 11px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(a.element,p.x,p.y)});
 }else{
  const sc=Math.min(w*.27,h*.32),cx=w/2,cy=h/2;
  m[4].forEach(([a,z])=>{x.strokeStyle='#9aa9ba';x.lineWidth=6;x.beginPath();x.moveTo(cx+m[3][a][1]*sc,cy+m[3][a][2]*sc);x.lineTo(cx+m[3][z][1]*sc,cy+m[3][z][2]*sc);x.stroke()});
  m[3].forEach(([el,px,py])=>{const xx=cx+px*sc,yy=cy+py*sc,rad=el==='H'?13:19;x.beginPath();x.arc(xx,yy,rad,0,Math.PI*2);x.fillStyle=atomPaint[el]||'#7c8da3';x.fill();x.strokeStyle='#fff';x.lineWidth=2;x.stroke();x.fillStyle=el==='H'?'#24364a':'#fff';x.font='bold 12px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(el,xx,yy)});
 }
 if(activeMolecule){$('#molecule-name').textContent=activeMolecule.name||'Molécule personnalisée';$('#molecule-formula').textContent=activeMolecule.formula||'—';$('#molecule-description').textContent='Construction manuelle atome par atome. Schéma 2D pédagogique, sans optimisation de géométrie 3D.';$('#molecule-facts').innerHTML='<div><small>ATOMES</small><strong>'+activeMolecule.atoms.length+'</strong></div><div><small>LIAISONS</small><strong>'+activeMolecule.bonds.length+'</strong></div><div><small>FORMULE ESTIMÉE</small><strong>'+ (activeMolecule.formula||'—')+'</strong></div>'}
 else{$('#molecule-name').textContent=m[0];$('#molecule-formula').textContent=m[1];$('#molecule-description').textContent=m[2];$('#molecule-facts').innerHTML=m[5].map((v,i)=>'<div><small>PROPRIÉTÉ '+(i+1)+'</small><strong>'+v+'</strong></div>').join('')}
}
function buildCustomMolecule(){
 const input=$('#smiles-input').value.trim(),status=$('#smiles-status');
 try{const parsed=parseSmiles(input);activeMolecule={...parsed,name:'Molécule personnalisée'};$('#molecule-select').value='';status.textContent='Structure interprétée : '+parsed.atoms.length+' atomes, '+parsed.bonds.length+' liaisons. Formule estimée : '+parsed.formula+(parsed.charge?(parsed.charge>0?' · charge +':' · charge ')+parsed.charge:'')+'.';status.style.color='#16845c';drawMolecule()}
 catch(error){status.textContent='Notation non interprétable : '+error.message;status.style.color='#b54747'}
}
mols.forEach((m,i)=>{const o=document.createElement('option');o.value=i;o.textContent=m[0]+' — '+m[1];$('#molecule-select').append(o)});
$('#molecule-select').addEventListener('change',()=>{activeMolecule=null;selectedAtom=null;updateBuilderStatus('Molécule prédéfinie sélectionnée.');drawMolecule()});
const elementSymbols='H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
elementSymbols.forEach(symbol=>{const o=document.createElement('option');o.value=symbol;o.textContent=symbol;$('#atom-picker').append(o)});
let selectedAtom=null;
function updateBuilderStatus(message){$('#atom-builder-status').textContent=message}
function ensureEditableMolecule(){if(!activeMolecule)activeMolecule={name:'Molécule personnalisée',atoms:[],bonds:[],formula:'',charge:0};$('#molecule-select').value=''}
function updateEditableFormula(){
 const m=activeMolecule,counts={};
 m.atoms.forEach((a,i)=>{counts[a.element]=(counts[a.element]||0)+1;const max=({H:1,B:3,C:4,N:3,O:2,F:1,P:3,S:2,Cl:1,Br:1,I:1,Na:1,K:1,Li:1,Mg:2,Ca:2,Fe:2,Cu:2,Zn:2,Si:4,Al:3})[a.element]||0;const used=m.bonds.reduce((sum,b)=>sum+(b.a===i||b.b===i?b.order:0),0);a.hydrogens=a.bracket?0:Math.max(0,Math.round(max-used));if(a.hydrogens)counts.H=(counts.H||0)+a.hydrogens});
 const order=Object.keys(counts).sort((a,b)=>a==='C'?-1:b==='C'?1:a==='H'?-1:b==='H'?1:a.localeCompare(b));
 m.formula=order.map(e=>e+(counts[e]>1?elementSubscript(counts[e]):'')).join('')||'—';
}
$('#atom-add').addEventListener('click',()=>{ensureEditableMolecule();const element=$('#atom-picker').value;activeMolecule.atoms.push({element,bracket:false,explicitH:0,charge:0});selectedAtom=activeMolecule.atoms.length-1;updateEditableFormula();drawMolecule();updateBuilderStatus(element+' ajouté. Clique sur un autre atome pour créer une liaison.')});
$('#atom-clear').addEventListener('click',()=>{activeMolecule={name:'Molécule personnalisée',atoms:[],bonds:[],formula:'—',charge:0};selectedAtom=null;drawMolecule();updateBuilderStatus('Construction effacée.')});
$('#atom-delete').addEventListener('click',()=>{if(!activeMolecule||selectedAtom===null)return updateBuilderStatus('Sélectionne un atome dans le dessin.');const gone=selectedAtom;activeMolecule.atoms.splice(gone,1);activeMolecule.bonds=activeMolecule.bonds.filter(b=>b.a!==gone&&b.b!==gone).map(b=>({a:b.a>gone?b.a-1:b.a,b:b.b>gone?b.b-1:b.b,order:b.order}));selectedAtom=null;updateEditableFormula();drawMolecule();updateBuilderStatus('Atome supprimé.')});
$('#molecule-canvas').addEventListener('click',e=>{
 if(!activeMolecule?.atoms?.length)return;
 const rect=e.currentTarget.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2),w=rect.width,h=rect.height,pos=layoutMolecule(activeMolecule,w,h);
 const px=e.clientX-rect.left,py=e.clientY-rect.top;
 let nearest=-1,dist=Infinity;pos.forEach((p,i)=>{const dd=Math.hypot(p.x-px,p.y-py);if(dd<dist){dist=dd;nearest=i}});
 if(dist>25)return;
 if(selectedAtom===null){selectedAtom=nearest;drawMolecule();updateBuilderStatus('Atome '+(nearest+1)+' ('+activeMolecule.atoms[nearest].element+') sélectionné. Clique sur un second atome pour le relier.');return}
 if(selectedAtom===nearest){selectedAtom=null;drawMolecule();updateBuilderStatus('Sélection annulée.');return}
 const a=selectedAtom,b=nearest,exists=activeMolecule.bonds.find(x=>(x.a===a&&x.b===b)||(x.a===b&&x.b===a));
 if(exists){updateBuilderStatus('Ces deux atomes sont déjà reliés.');selectedAtom=nearest;return}
 activeMolecule.bonds.push({a,b,order:Number($('#bond-picker').value)});selectedAtom=nearest;updateEditableFormula();drawMolecule();updateBuilderStatus('Liaison créée entre '+activeMolecule.atoms[a].element+' et '+activeMolecule.atoms[b].element+'. Clique sur un autre atome pour continuer.');
});
const rxns=[
['Formation de l’eau','2 H₂ + O₂ → 2 H₂O',[['H₂',2],['O₂',1]],[['H₂O',2]],{H:[4,4],O:[2,2]},'Le dihydrogène et le dioxygène forment de l’eau. Les atomes sont conservés.'],
['Combustion du méthane','CH₄ + 2 O₂ → CO₂ + 2 H₂O',[['CH₄',1],['O₂',2]],[['CO₂',1],['H₂O',2]],{C:[1,1],H:[4,4],O:[4,4]},'Combustion complète idéale du méthane.'],
['Photosynthèse','6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂',[['CO₂',6],['H₂O',6]],[['C₆H₁₂O₆',1],['O₂',6]],{C:[6,6],H:[12,12],O:[18,18]},'Bilan global simplifié de la photosynthèse.'],
['Neutralisation acide-base','HCl + NaOH → NaCl + H₂O',[['HCl',1],['NaOH',1]],[['NaCl',1],['H₂O',1]],{H:[2,2],Cl:[1,1],Na:[1,1],O:[1,1]},'Réaction moléculaire entre acide fort et base forte.'],
['Oxydation du fer','4 Fe + 3 O₂ → 2 Fe₂O₃',[['Fe',4],['O₂',3]],[['Fe₂O₃',2]],{Fe:[4,4],O:[6,6]},'Modèle simplifié ; la rouille réelle est souvent hydratée.']
];
function parseChemicalFormula(formula){
 const normalized=formula.replace(/[₀₁₂₃₄₅₆₇₈₉]/g,ch=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(ch));
 const atoms={};const token=/([A-Z][a-z]?)(\d*)/g;let match;
 while((match=token.exec(normalized))!==null){const count=match[2]?Number(match[2]):1;atoms[match[1]]=(atoms[match[1]]||0)+count;}
 return atoms;
}
function countReactionAtoms(species){
 const totals={};
 for(const [formula,coefficient] of species){
  const atoms=parseChemicalFormula(formula);
  for(const [element,count] of Object.entries(atoms))totals[element]=(totals[element]||0)+count*coefficient;
 }
 return totals;
}
function drawReaction(){
 const r=rxns[+$('#reaction-select').value||0];
 $('#reaction-equation').textContent=r[1];
 const flow=a=>a.map(([f,n])=>'<span class="reaction-species"><b>'+f+'</b><small>× '+n+'</small></span>').join('');
 $('#reaction-flow').innerHTML='<div><small>RÉACTIFS</small><section>'+flow(r[2])+'</section></div><div class="reaction-arrow">→</div><div><small>PRODUITS</small><section>'+flow(r[3])+'</section></div>';
 const left=countReactionAtoms(r[2]),right=countReactionAtoms(r[3]),elements=[...new Set([...Object.keys(left),...Object.keys(right)])].sort();
 const balanced=elements.every(el=>(left[el]||0)===(right[el]||0));
 $('#reaction-balance').innerHTML=elements.map(el=>{const a=left[el]||0,b=right[el]||0,ok=a===b;return '<div><small>'+el+'</small><strong>'+a+' → '+b+'</strong><em class="'+(ok?'good':'bad')+'">'+(ok?'CONSERVÉ':'ÉCART')+'</em></div>'}).join('');
 $('#reaction-explanation').textContent=r[5]+' '+(balanced?'Bilan atomique vérifié automatiquement.':'Attention : cette équation ne conserve pas tous les atomes.');
}
rxns.forEach((r,i)=>{const o=document.createElement('option');o.value=i;o.textContent=r[0];$('#reaction-select').append(o)});$('#reaction-select').addEventListener('change',drawReaction);
function redrawNewViews(){if(state.view==='matter')drawAtom();if(state.view==='light'){updateLight();drawRefraction();drawLens()}if(state.view==='chemistry'){drawMolecule();drawReaction()}}
window.addEventListener('orientationchange',()=>requestAnimationFrame(redrawNewViews));
window.addEventListener('resize',redrawNewViews);


init();
