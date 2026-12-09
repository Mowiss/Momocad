// Étude annuelle d'ensoleillement : extérieur (assiette quadrillée, bâtiments exclus) et intérieur (pièces = emprise moins murs, une étude par bâtiment), rapport PDF.
module.exports = { name: 'soleil-annuel', run: async (H, t) => {
    const { ev } = H;
    const r = await ev(async () => { const m = mmToWorld(1000), pt = (x, y) => ({ x: x * m, y: -y * m }); shapes = []; selectedShapes = [];
        // maison 10 × 8 m à murs de 20 cm, une cloison en travers (2 pièces), une fenêtre au sud de la pièce de gauche ; un bâtiment voisin sans ouverture
        const C = { type: 'poly', layerId: 'layer-0', points: [pt(0, 0), pt(10, 0), pt(10, 8), pt(0, 8)] }; shapes.push(C); const Z = bldMake(C, 'Maison', 0, 3000);
        startWallCx(WALL_CX[0]); wallStart = pt(0, 0); wallChain = null; [[10, 0], [10, 8], [0, 8], [0, 0]].forEach(([x, y]) => { const q = pt(x, y); wallAddTo(q.x, q.y); }); wallChainEnd(); setMode('select-box');
        startWallCx(WALL_CX[0]); wallStart = pt(5, -0.3); wallChain = null; { const q = pt(5, 8.3); wallAddTo(q.x, q.y); } wallChainEnd(); setMode('select-box');
        shapes.filter(x => x.wallMat).forEach(x => { x.wz = { b: 0, t: 2700 }; x.bid = Z.bld.id; x.lvl = 'rdc'; });
        const south = shapes.filter(x => x.type === 'hatch' && x.wallMat).find(h => h.loops[0].every(q => -q.y / m < 0.5));   // mur du bas du plan (y ≈ 0)
        if (south) south.openings = [{ a: pt(1.5, 0), b: pt(3.5, 0), kind: 'fen', sill: 500, h: 1800, pts: openingPts(south, pt(1.5, 0), pt(3.5, 0)), layerId: south.layerId }];
        const C2 = { type: 'poly', layerId: 'layer-0', points: [pt(16, 0), pt(20, 0), pt(20, 4), pt(16, 4)] }; shapes.push(C2); bldMake(C2, 'Abri', 0, 2500);
        shapes.push({ type: 'text', layerId: 'layer-0', x: pt(2, 4).x, y: pt(2, 4).y, text: 'Séjour', size: 300, lvl: 'rdc' });
        invalidateCache(); saveState();
        let pdf = null; const keep = window.jspdf, J = keep.jsPDF; window.jspdf = Object.assign({}, keep, { jsPDF: function (o) { const d = new J(o); d.save = (fn) => { pdf = { fn, pages: d.getNumberOfPages() }; }; return d; } });
        window.SOLAN_GPU = true; const R = await solAnRun('all'); window.SOLAN_GPU = false; window.jspdf = keep; if (!R) return { err: true };
        const Mz = R.int.find(b => b.nm === 'Maison'), Ab = R.int.find(b => b.nm === 'Abri'), sej = Mz.rooms.find(r => r.nm === 'Séjour'), autre = Mz.rooms.find(r => r !== sej);
        const insideBld = R.ext.cells.some(c => bldZones().some(z => pointInPolygon(c.x, c.y, z.points)));
        const keep2 = window.jspdf; window.jspdf = Object.assign({}, keep2, { jsPDF: function (o) { const d = new J(o); d.save = (fn) => { pdf = { fn, pages: d.getNumberOfPages() }; }; return d; } }); await solAnPDF(); window.jspdf = keep2;
        // dehors : même étude rayon par rayon (secours) = mêmes résultats à quelques % près ; dedans : sans les reflets des murs blancs, la pièce est bien plus sombre
        window.SOLAN_CPU = true; const Cc = await solAnCompute('ext'); window.SOLAN_CPU = false; const proche = (a, b) => Math.abs(a - b) <= Math.max(0.08 * Math.max(a, b), 40);
        const rho0 = LUM.rho; LUM.rho = 0.05; const Sm = await solAnCompute('int'); LUM.rho = rho0; const sejM = Sm.int.find(b => b.nm === 'Maison').rooms.find(r => r.nm === 'Séjour'); window.__lum = [sej.df, sejM.df, sej.aut, sejM.aut, autre.df, sej.y];
        draw(); return { gpu: R.gpu === true && Cc.gpu === false, accord: proche(R.ext.y, Cc.ext.y), lumiere: sej.df > 1 && sej.df < 8 && sej.aut > 30 && sej.y > 0.2 * R.dayY, reflets: sej.df > sejM.df * 1.5 && sej.aut > sejM.aut, noire: autre.df < 0.05 && autre.aut < 1, ext: R.ext.cells.length > 100 && R.ext.y > 0.5 * R.dayY && !insideBld, src: R.ext.src, pieces: Mz.rooms.length, sejour: !!sej, ordre: !!sej && !!autre && sej.df > autre.df && sej.aut > autre.aut,
            moyenne: Math.abs(Mz.df - Mz.rooms.reduce((a, r) => a + r.df * r.area, 0) / Mz.area) < 1e-6 && Math.abs(Mz.aut - Mz.rooms.reduce((a, r) => a + r.aut * r.area, 0) / Mz.area) < 1e-6, abri: !Ab, mensuel: 'hm' in sej || 'suns' in R || 'hm' in R.ext, pdf: pdf && pdf.fn, pages: pdf ? pdf.pages : 0, carte: !!SOLAN.show }; });
    // téléphone : écran d'attente animé (maison dans la plaine, soleil qui se lève de gauche à droite), Arrêter l'interrompt
    const a = await ev(async () => { const A = solAnAnim('extérieur', () => {}), g = () => { const m = /translate\(([-\d.]+),([-\d.]+)\)/.exec(document.querySelector('#saw-sun-g').getAttribute('transform')); return { x: +m[1], y: +m[2] }; };
        const p0 = g(); A.set(0.5); const p1 = g(); A.set(1); const p2 = g(); const maison = !!document.querySelector('#sol-an-wait svg polygon'); A.close();
        document.body.classList.add('mc-phone'); let vu = false; const mo = new MutationObserver(() => { const w = document.getElementById('sol-an-wait'); if (w) { vu = true; w.querySelector('#saw-stop').click(); } }); mo.observe(document.body, { childList: true });
        const R = await solAnRun('ext'); mo.disconnect(); document.body.classList.remove('mc-phone'); document.querySelectorAll('#mc-toast').forEach(t => t.remove());
        return { leve: p1.x > p0.x && p1.y < p0.y && p2.x > p1.x, maison, vu, arrete: R === null, parti: !document.getElementById('sol-an-wait') }; });
    t.eq('Téléphone : pendant l\'étude annuelle, une maison dans la plaine et le soleil qui monte de la gauche vers la droite ; « Arrêter » interrompt et l\'écran disparaît', a, { leve: true, maison: true, vu: true, arrete: true, parti: true });
    // sur ordinateur : le message « calcul en cours » a un vrai bouton Arrêter, et disparaît à la fin
    const ts = await ev(async () => { let vu = false; const mo = new MutationObserver(() => { const b = [...document.querySelectorAll('#mc-toast button')].find(x => /Arrêter/.test(x.textContent)); if (b && !vu) { vu = true; b.click(); } }); mo.observe(document.body, { childList: true });
        const R = await solAnRun('ext'); mo.disconnect(); return { vu, arrete: R === null, parti: !/Étude annuelle \(/.test((document.getElementById('mc-toast') || {}).textContent || '') }; });
    t.eq('Étude annuelle sur ordinateur : « Arrêter » du message interrompt le calcul, le message s\'en va', ts, { vu: true, arrete: true, parti: true });
    // « Arrêter » cliqué pendant la toute dernière tranche (le calcul ne redemande plus s'il doit continuer) : le résultat n'est pas affiché pour autant
    const tf = await ev(async () => { const o = window.solAnCompute, keep = SOLAN; let fini = false, clic = false; window.solAnCompute = async (k, prog) => { const R = await o(k, prog); fini = !!R; const b = [...document.querySelectorAll('#mc-toast button')].find(x => /Arrêter/.test(x.textContent)); if (b) { clic = true; b.click(); } return R; };
        let R; try { R = await solAnRun('ext'); } finally { window.solAnCompute = o; } const r = { fini, clic, arrete: R === null, garde: SOLAN === keep, msg: /calcul interrompu/.test((document.getElementById('mc-toast') || {}).textContent || '') }; document.querySelectorAll('#mc-toast').forEach(t => t.remove()); return r; });
 t.eq('Étude annuelle : « Arrêter » cliqué à la toute fin du calcul, le résultat n\'est pas affiché', tf, { fini: true, clic: true, arrete: true, garde: true, msg: true });
    t.eq('Étude annuelle : assiette (abords) quadrillée hors bâtiments ; pièces = emprise moins murs, le Séjour (fenêtre au sud) bien éclairé (facteur de lumière du jour, autonomie, soleil qui entre), nettement plus que sans les reflets des murs blancs ; la pièce sans baie reste noire ; moyennes pondérées ; dehors, carte graphique = rayons ; plus de mensuel ; une emprise sans murs n\'a pas de pièces à étudier ; PDF extérieur + une page par bâtiment',
        r, { gpu: true, accord: true, lumiere: true, reflets: true, noire: true, ext: true, src: 'abords des bâtiments (10 m autour)', pieces: 2, sejour: true, ordre: true, moyenne: true, abri: true, mensuel: false, pdf: 'plan_etude_annuelle_ensoleillement.pdf', pages: 2, carte: true });
} };
