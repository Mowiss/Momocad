// Tuto « build » joué de bout en bout : chaque étape doit se valider.
module.exports = { name: 'tuto-6-dieu', tuto: 'build', timeout: 300, run: async (H, t) => {
const D_=require('../lib/harness').OUT;  const {p,ev}=H; let P;
 const W=(x,y)=>ev(([x,y])=>{ const m=mmToWorld(1000); const c=canvas.getBoundingClientRect(); const o=(typeof tutoOrigin!=='undefined'&&tutoOrigin)||{x:0,y:0}; return null; },[x,y]);
 await H.state('intro'); await H.next();
 P=await H.S(); await H.tool('btn-dalle'); for(const q of [P[0],P[1],P[2],P[3],P[0]]) await H.click(q); await H.state('dalle'); await H.next();
 // traits de construction
 const sc=await ev(()=>{ const d=shapes.find(s=>s.name==='Dalle'); const c=canvas.getBoundingClientRect(); const a=d.points[0], b=d.points[1], q=d.points[3]; const S=(x,y)=>{const s=worldToScreen(x,y);return {x:s.x+c.left,y:s.y+c.top};}; return {bas:S((a.x+b.x)/2,(a.y+b.y)/2), gauche:S((a.x+q.x)/2,(a.y+q.y)/2), mid:S((a.x+b.x+q.x*2)/4+ (b.x-a.x)/4,(a.y+q.y)/2)}; });
 console.log(JSON.stringify(sc));
 const out=await ev(()=>{ const d=shapes.find(s=>s.name==='Dalle'); const c=canvas.getBoundingClientRect(); const a=d.points[0], b=d.points[1], q=d.points[3]; const S=(x,y)=>{const s=worldToScreen(x,y);return {x:s.x+c.left,y:s.y+c.top};}; const ux=(b.x-a.x), uy=(q.y-a.y); return {bas2:S(a.x-ux*0.15,a.y), gauche2:S(a.x,a.y-uy*0.15)}; });
 await p.keyboard.press('Escape'); await H.tool('btn-cline2'); await H.click(sc.bas); await H.click(sc.gauche); await p.keyboard.press('Escape');
 await H.tool('btn-offset'); await H.key('0,2 '); await H.click(out.bas2); await p.mouse.move(sc.mid.x,sc.mid.y); await H.click(sc.mid);
 await H.click(out.gauche2); await p.mouse.move(sc.mid.x,sc.mid.y); await H.click(sc.mid);
 await H.key('2,8 '); await H.click(out.bas2); await p.mouse.move(sc.mid.x,sc.mid.y); await H.click(sc.mid);
 await H.key('3,8 '); await H.click(out.gauche2); await p.mouse.move(sc.mid.x,sc.mid.y); await H.click(sc.mid);
 await H.state('traits');
 console.log(await ev(()=>D3C.lines.map(L=>[L.p.x.toFixed(2),L.p.y.toFixed(2),L.d.x.toFixed(2),L.d.y.toFixed(2)].join(','))));
 await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await H.next();
 P=await H.S(); await H.tool('btn-poteau'); for(const q of P) await H.click(q); await p.keyboard.press('Escape'); await H.state('poteaux'); await H.next();
 P=await H.S(); console.log('beamP',JSON.stringify(P)); await H.tool('btn-solid-beam'); await H.click(P[0]); await H.click(P[1]); await p.waitForTimeout(300); await ev(()=>{ const b=document.querySelector('#selparam-modal button.bg-blue-600')||[...document.querySelectorAll('#selparam-modal button')].find(x=>x.textContent.trim()==='Valider'); b&&b.click(); }); for (let w = 0; w < 40 && !(await ev(() => !!(V3 && V3.cut3))); w++) await p.waitForTimeout(250);   /* machine chargée : attendre que l'outil soit vraiment pris */ for (let w = 0; w < 40 && !(await ev(() => !!document.querySelector('#mt-bubble .mt-do ol > li.ck'))); w++) await p.waitForTimeout(250);   /* et que Momo ait vu l'outil pris (1re ligne cochée) */
 await H.tool('btn-solid-beam'); await H.click(P[2]); await H.click(P[3]); await p.waitForTimeout(300); await ev(()=>{ const b=[...document.querySelectorAll('#selparam-modal button')].find(x=>x.textContent.trim()==='Valider'); b&&b.click(); }); await H.state('poutres'); await H.next();
 P=await H.S(); await p.keyboard.press('Escape'); await H.tool('btn-cut'); await H.click(P[0]); await H.click(P[1]); await p.waitForTimeout(300); await H.click({x:P[0].x+260,y:Math.max(P[0].y,P[1].y)+40}); await p.waitForTimeout(150); await p.keyboard.press('Enter'); await H.state('coupe'); await p.screenshot({path:D_+'/t241_coupe.png'}); await H.next();
 await ev(()=>document.querySelector('#rose-svg .rose-eye').dispatchEvent(new MouseEvent('click',{bubbles:true}))); await p.waitForFunction(() => is3DOpen() && V3 && V3.root, null, { timeout: 20000 }); await p.waitForTimeout(800); await H.state('3d'); await H.next();
 await H.tool('v3-mes-btn'); await ev(()=>{ window.d3Measured=(window.d3Measured||0)+1; }); await H.state('mesure'); await H.next();
 for (let essai = 0; essai < 4 && !(await ev(() => !!(V3 && V3.cut3))); essai++) { await H.tool('v3-menu-btn'); await p.waitForTimeout(400 + essai * 600); await ev(()=>{ v3Panel('outils'); const b=[...document.querySelectorAll('#t2-panel .v3v-card')].find(x=>/Découpe 3D/.test(x.textContent)); b&&b.click(); }); for (let w = 0; w < 12 && !(await ev(() => !!(V3 && V3.cut3))); w++) await p.waitForTimeout(250); }   /* machine chargée : le volet peut s'ouvrir en retard, on recommence */ for (let w = 0; w < 40 && !(await ev(() => !!document.querySelector('#mt-bubble .mt-do ol > li.ck'))); w++) await p.waitForTimeout(250);   /* Momo a vu l'outil pris */
 const cutOk = await ev(()=>{ const T=shapes.filter(x=>is3DObj(x)&&x.solid&&x.solid.kind!=='box'||(x.sweep)).concat(shapes.filter(is3DObj)); const o=T.find(x=>{ try { return objTrisMM(x); } catch(e){ return null; } }); const t=objTrisMM(o); let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity; for(let i=0;i<t.length;i+=3){x0=Math.min(x0,t[i]);x1=Math.max(x1,t[i]);y0=Math.min(y0,t[i+1]);y1=Math.max(y1,t[i+1]);z0=Math.min(z0,t[i+2]);z1=Math.max(z1,t[i+2]);}
   const ax=(x1-x0)>=(y1-y0), p=ax?[x0+(x1-x0)*0.1,(y0+y1)/2,(z0+z1)/2]:[(x0+x1)/2,y0+(y1-y0)*0.1,(z0+z1)/2], n=ax?[1,0,0]:[0,1,0], h=ax?[x0+(x1-x0)*0.03,(y0+y1)/2,(z0+z1)/2]:[(x0+x1)/2,y0+(y1-y0)*0.03,(z0+z1)/2]; const v0=signedVol(t)/1e9, ok=cut3Apply(o,p,n,h); return ok || JSON.stringify({nm:o.name,k:o.solid&&o.solid.kind,sw:!!o.sweep,v0,dx:x1-x0,dy:y1-y0,msg:document.getElementById('command-message')&&document.getElementById('command-message').textContent}); });
 if (cutOk !== true) throw new Error('découpe 3D refusée '+cutOk); await p.waitForTimeout(1200); await H.state('decoupe'); await p.screenshot({path:D_+'/t241_cut.png'}); await H.next(); await H.state('fin');

} };
