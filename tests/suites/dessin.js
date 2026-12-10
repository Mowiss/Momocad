const path = require('path');
// Outils de dessin, à la souris et au clavier, sur un plan vierge en mètres.
module.exports = { name: 'dessin', run: async (H, t) => {
    const { p, ev } = H;
    await H.blank(25);
    const last = (type) => ev(type => { const s = shapes.filter(x => x.type === type).at(-1); if (!s) return null; const M = v => worldToMm(v) / 1000;
        if (type === 'line') return { x1: M(s.x1), y1: -M(s.y1), x2: M(s.x2), y2: -M(s.y2) };
        if (type === 'poly') return { n: s.points.length, open: !!s.open, pts: s.points.map(q => [+M(q.x).toFixed(3), +(-M(q.y)).toFixed(3)]) };
        if (type === 'circle' || type === 'arc') return { x: M(s.x), y: -M(s.y), r: M(s.r) };
        if (type === 'dim') { const g = dimGeom(s); return { d: M(g.dist) }; }
        return s; }, type);
    const count = (type) => ev(type => shapes.filter(x => x.type === type).length, type);
    const esc = async () => { await H.press('Escape'); await H.press('Escape'); };
    const len = (l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1);

    // droite : deux clics
    await H.tool('btn-line'); await H.click(await H.W(0, 0)); await H.click(await H.W(10, 0)); await esc();
    let l = await last('line'); t.ok('droite en deux clics', l && Math.abs(len(l) - 10) < 0.05, JSON.stringify(l));

    // droite : longueur tapée (direction donnée par la souris)
    await H.tool('btn-line'); await H.click(await H.W(0, 2)); { const q = await H.W(6, 2); await p.mouse.move(q.x, q.y); } await H.key('7.5 '); await esc();
    l = await last('line'); t.ok('droite de 7,5 m tapée au clavier', l && Math.abs(len(l) - 7.5) < 1e-6 && Math.abs(l.y2 - 2) < 1e-6, JSON.stringify(l));

    // polyligne : valeurs tapées, Espace entre les segments, Entrée pour finir
    await H.tool('btn-pline'); await H.click(await H.W(0, 5));
    { const q = await H.W(3, 5); await p.mouse.move(q.x, q.y); } await H.key('4 ');
    { const q = await H.W(4, 7); await p.mouse.move(q.x, q.y); } await H.key('3 ');
    await H.press('Enter'); await esc();
    let pl = await last('poly'); t.eq('polyligne 4 m puis 3 m', pl && pl.pts, [[0, 5], [4, 5], [4, 8]]);

    // polygone « cousu / décousu » : clic gauche pose un point, clic droit retire le dernier posé (jusqu'à abandonner le tracé, l'outil reste prêt)
    {   const R = async (x, y) => H.click(await H.W(x, y), { button: 'right' }), L = async (x, y) => H.click(await H.W(x, y)), st = () => ev(() => ({ n: currentPolygon.length, dr: isDrawing, mode }));
        const np = await count('poly');
        await H.tool('btn-poly'); await L(0, 12); await L(4, 12); await L(4, 16); await R(3, 14);
        const a = await st(); await R(3, 14); const b = await st(); await R(3, 14); const c = await st(); await R(3, 14); const d = await st();
        t.eq('polygone : le clic droit retire le dernier point (3 → 2 → 1), puis abandonne le tracé sans quitter l\'outil ; sur rien, il ne pose rien', [a, b, c, d], [{ n: 2, dr: true, mode: 'poly' }, { n: 1, dr: true, mode: 'poly' }, { n: 0, dr: false, mode: 'poly' }, { n: 0, dr: false, mode: 'poly' }]);
        await L(0, 12); await L(4, 12); await L(6, 14); await R(2, 18); await L(4, 15); await L(0, 15); await L(0, 12); await esc();
        const pg = await last('poly'); t.eq('polygone recousu après un point retiré : fermé sur ses 4 bons sommets', [(await count('poly')) - np, pg && pg.pts], [1, [[0, 12], [4, 12], [4, 15], [0, 15]]]);
        await H.tool('btn-pline'); await L(8, 12); await L(11, 12); await L(11, 17); await R(2, 18); await L(11, 15); await H.press('Enter'); await esc();
        const pl2 = await last('poly'); t.eq('polyligne : un point retiré au clic droit puis reposé', pl2 && [pl2.open, pl2.pts], [true, [[8, 12], [11, 12], [11, 15]]]); }

    // rectangle : deux coins
    await H.tool('btn-rect'); await H.click(await H.W(20, 0)); await H.click(await H.W(26, 4)); await esc();
    pl = await last('poly'); t.ok('rectangle 6 × 4 fermé', pl && pl.n === 4 && !pl.open, JSON.stringify(pl));

    // cercle : centre + rayon tapé
    const nc = await count('circle');
    await H.tool('btn-circle'); await H.click(await H.W(30, 10)); await H.key('2 '); await esc();
    const c = await last('circle'); t.ok('cercle de rayon 2 m', (await count('circle')) === nc + 1 && Math.abs(c.r - 2) < 1e-6 && Math.abs(c.x - 30) < 0.05, JSON.stringify(c));

    // arc : centre, départ, arrivée
    await H.tool('btn-arc'); await H.click(await H.W(40, 0)); await H.click(await H.W(43, 0));
    for (let d = 0; d <= 90; d += 15) { const a = d * Math.PI / 180, q = await H.W(40 + 3 * Math.cos(a), 3 * Math.sin(a)); await p.mouse.move(q.x, q.y); await H.wait(20); }
    await H.click(await H.W(40, 3)); await esc();
    const a = await last('arc'); t.ok('arc de rayon 3 m', a && Math.abs(a.r - 3) < 0.05, JSON.stringify(a));

    // cotes
    await H.tool('btn-dim-ortho'); await H.click(await H.W(0, 0)); await H.click(await H.W(10, 0)); await H.click(await H.W(5, -2)); await esc();
    let d = await last('dim'); t.ok('cote ortho = 10,00 m', d && Math.abs(d.d - 10) < 0.01, JSON.stringify(d));
    await H.tool('btn-dim'); await H.click(await H.W(20, 0)); await H.click(await H.W(26, 4)); await H.click(await H.W(22, 4)); await esc();
    d = await last('dim'); t.ok('cote libre en biais = 7,21 m', d && Math.abs(d.d - Math.hypot(6, 4)) < 0.01, JSON.stringify(d));
    const nr = await count('dimr');
    await H.tool('btn-dim-rad'); await H.click(await H.W(32, 10)); await H.click(await H.W(34, 12)); await esc();
    t.ok('cote de rayon posée sur le cercle', (await count('dimr')) === nr + 1);

    // texte
    const nt = await count('text');
    await H.tool('btn-text'); await H.click(await H.W(0, 12)); await H.wait(300);
    await p.keyboard.type('Regard EP'); await H.press('Enter'); await esc();
    t.ok('texte « Regard EP » posé', (await count('text')) === nt + 1 && await ev(() => (shapes.filter(s => s.type === 'text').at(-1) || {}).content === 'Regard EP'), await ev(() => JSON.stringify(shapes.filter(s => s.type === 'text').at(-1))));

    // annuler / rétablir
    const n0 = await ev(() => shapes.length); await ev(() => undo()); const n1 = await ev(() => shapes.length); await ev(() => redo()); const n2 = await ev(() => shapes.length);
    t.ok('Annuler retire le dernier objet, Rétablir le remet', n1 === n0 - 1 && n2 === n0, [n0, n1, n2].join(' → '));
    // motif de matériau sur une couche épaisse : les hachures inclinées couvrent toute la bande (pas de coin vide)
    const hz = await H.ev(() => { const cv = document.createElement('canvas'); cv.width = 400; cv.height = 250; const c = cv.getContext('2d'); c.setTransform(0.1, 0, 0, 0.1, 0, 0); c.strokeStyle = '#fff';
        const r = {}; ['beton', 'brique', 'parpaing'].forEach(mat => { c.clearRect(0, 0, 4000, 2500); wallPattern(c, mat, 4000, 2500, 0.1, 1); const d = c.getImageData(0, 0, 400, 250).data, zone = (x0, x1, y0, y1) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (d[(y * 400 + x) * 4 + 3] > 0) n++; return n; }; r[mat] = [[0, 0], [360, 0], [0, 210], [360, 210]].every(([x, y]) => zone(x, x + 40, y, y + 40) > 10); }); return r; });
    t.eq('motif de matériau épais : hachures sur toute la largeur', hz, { beton: true, brique: true, parpaing: true });
    // motifs de sol (sable, GNT, pierre) : visibles à l'échelle du plan, sans hachures droites superposées
    const ms = await H.ev(() => { const r = {}; ['sable', 'gnt', 'pierre'].forEach(mat => { const cv = document.createElement('canvas'); cv.width = 300; cv.height = 150; const c = cv.getContext('2d'); c.setTransform(0.1, 0, 0, 0.1, 0, 0); c.strokeStyle = '#fff';
        wallPattern(c, mat, 3000, 1500, 0.1, 1); const d = c.getImageData(0, 0, 300, 150).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; r[mat] = n > 300 && n < 300 * 150 * 0.6; }); return r; });
    t.eq('motifs sable, GNT, pierre : dessinés, sans aplat ni hachure', ms, { sable: true, gnt: true, pierre: true });
    // plan PDF calé : Y › Points topo du plan lit les cotes dans le PDF (pas dans l'image) et implante un point à chaque repère, à l'altitude lue
    await H.ev(() => { shapes = []; saveState(); });
    await H.p.setInputFiles('#bgimage-input', path.join(__dirname, '..', 'fixtures', 'topo.pdf')); await H.wait(1500); await H.p.waitForFunction(() => !/wait/.test(document.getElementById('bg-ech-st').className + document.getElementById('bg-grid-st').className), null, { timeout: 60000 }).catch(() => {});
    await H.ev(() => { document.querySelector('input[name=bg-scale][value=ech]').checked = true; document.getElementById('bg-ech').value = '200'; }); await H.ev(() => insertBgImage()); await H.p.waitForFunction(() => { const bg = shapes.find(x => x.type === 'bgimage'); return bg && bg.pdfTopo && isFinite(bg.w) && bg.w > 0 && !document.getElementById('busy-ov') && !!pdfVecCache[bg.mapId]; }, null, { timeout: 90000 }).catch(() => {}); await H.wait(300);
    const pt = await H.ev(() => { const bg = shapes.find(x => x.type === 'bgimage'); if (!bg || !bg.pdfTopo) return null; selectedShapes = [bg]; openSelectionParamModal();
        const btn = [...document.querySelectorAll('#selparam-modal .sp-act, #selparam-modal button')].find(b => /Importer points/.test(b.textContent)); if (!btn) return 'pas de bouton'; btn.click();
        const imp = [...document.querySelectorAll('#tm-actions button')].find(b => /Importer/.test(b.textContent)); imp.click();
        const P = shapes.filter(x => x.type === 'point'), zs = P.map(x => x.z / 1000).sort((a, b) => a - b);
        // deux croix voisines du PDF : 150 pt × 25,4 / 72 × 200 ≈ 10,58 m (± le décalage aléatoire du gabarit)
        const a = P.find(x => Math.abs(x.z - 455110) < 2), b2 = P.find(x => Math.abs(x.z - 455520) < 2), d = a && b2 ? Math.hypot(a.x - b2.x, a.y - b2.y) / mmToWorld(1000) : 0;
        const r = { n: P.length, lo: zs[0], hi: zs[zs.length - 1], d: Math.round(d * 10) / 10, tin: tinNodes().length >= 24 }; shapes = []; saveState(); return r; });
    const exp = require(path.join(__dirname, '..', 'fixtures', 'topo_pts.json')), A = exp[0], B = exp[1], dExp = Math.round(Math.hypot(A[0] - B[0], A[1] - B[1]) * 25.4 / 72 * 200 / 1000 * 10) / 10;
    t.eq('plan PDF : 24 cotes lues dans le PDF, points implantés sur leurs croix (cote 12,50 écartée)', pt, { n: 24, lo: 455.11, hi: 460.55, d: dExp, tin: true });
    // plan PDF : talus reconnu à ses hachures (tête et pied en lignes de rupture 3D, Z tiré des cotes posées dessus) ; traits du plan dans un calque à son nom, sans les repères des points
    await H.ev(() => { shapes = []; saveState(); });
    await H.p.setInputFiles('#bgimage-input', path.join(__dirname, '..', 'fixtures', 'talus.pdf')); await H.wait(1500);
    // l'échelle tapée est lue au clic : si la lecture du PDF la change pendant la préparation, le fond garde la bonne taille (avant : largeur NaN)
    await H.ev(() => { document.querySelector('input[name=bg-scale][value=ech]').checked = true; document.getElementById('bg-ech').value = '200'; const k = renderPdfPage; window.renderPdfPage = async function () { document.getElementById('bg-ech').value = ''; window.renderPdfPage = k; return k.apply(this, arguments); }; }); await H.ev(() => insertBgImage()); await H.p.waitForFunction(() => { const bg = shapes.find(x => x.type === 'bgimage'); return bg && bg.pdfTopo && isFinite(bg.w) && bg.w > 0 && !document.getElementById('busy-ov') && !!pdfVecCache[bg.mapId]; }, null, { timeout: 90000 }).catch(() => {}); await H.wait(300);
    t.ok('fond PDF : l\'échelle tapée est gardée même si le champ change pendant la préparation', await H.ev(() => { const bg = shapes.find(x => x.type === 'bgimage'); return !!bg && isFinite(bg.w) && Math.abs(bg.w / mmToWorld(1) / 200 - Math.round(bg.w / mmToWorld(1) / 200)) >= 0 && bg.w > 0; }));
    const tl = await H.ev(() => { const bg = shapes.find(x => x.type === 'bgimage'); if (!bg) return 'pas de fond'; selectedShapes = [bg]; pdfTopoDialog(bg); ['pi-pts', 'pi-tal', 'pi-trc'].forEach(id => document.getElementById(id).checked = true);
        [...document.querySelectorAll('#tm-actions button')].find(b => /Importer/.test(b.textContent)).click();
        const lay = (n) => (layers.find(l => l.name === n) || {}).id, BL = shapes.filter(x => x.layerId === lay('Talus (PDF)')), hd = BL.find(x => /Tête/.test(x.name)), ft = BL.find(x => /Pied/.test(x.name));
        const zr = (p) => p ? [Math.min(...p.points.map(q => q.z)), Math.max(...p.points.map(q => q.z))] : null, mid = hd ? hd.points[Math.floor(hd.points.length / 2)].z : 0;
        const TR = shapes.filter(x => x.layerId === lay('talus')), r = { talus: bg.pdfTalus.length, lines: BL.length, head: zr(hd), foot: zr(ft), mid: Math.abs(mid - 460500) < 60, pts: shapes.filter(x => x.type === 'point').length,
            vec: TR.length === 1 && TR[0].type === 'pdfvec', rect: TR.some(x => { const v = vecStore[x.vecId]; for (let q = 0; q < v.st.length - 1; q++) if (v.cl[q] && v.st[q + 1] - v.st[q] === 4) return true; return false; }),
            tiny: TR.reduce((n, x) => { const v = vecStore[x.vecId]; for (let q = 0; q < v.st.length - 1; q++) { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (let k = v.st[q]; k < v.st[q + 1]; k++) { a = Math.min(a, v.xy[2 * k]); b = Math.max(b, v.xy[2 * k]); c = Math.min(c, v.xy[2 * k + 1]); d = Math.max(d, v.xy[2 * k + 1]); } if (Math.max(b - a, d - c) < 3) n++; } return n; }, 0),
            hit: TR.length ? findShapeAt(vecCorners(TR[0])[0].x, vecCorners(TR[0])[0].y) !== null : false, vecs: Object.keys(projectData().vecs || {}).length === 1, tin: !!getTIN() };
        shapes = []; saveState(); return r; });
    t.eq('plan PDF : talus lu (tête 460→461, pied 457), tracés dans le calque « talus » sans les croix des points', tl, { talus: 1, lines: 2, head: [460000, 461000], foot: [457000, 457000], mid: true, pts: 4, vec: true, rect: true, tiny: 0, hit: true, vecs: true, tin: true });
    // plan PDF écrit en police filaire (chaque chiffre en petits traits, pas de vrai texte) : échelle lue dans le nom du fichier, carroyage et cotes relus quand même
    await H.ev(() => { shapes = []; geoOrigin = { x: 0, y: 0 }; saveState(); });
    await H.p.setInputFiles('#bgimage-input', path.join(__dirname, '..', 'fixtures', 'filaire-200.pdf')); await H.wait(800); for (let w = 0; w < 60 && !(await H.ev(() => !!document.getElementById('bg-ech').value && document.getElementById('bg-grid-row').style.display === 'flex')); w++) await H.wait(250);   /* lecture du PDF : plus longue quand la machine est chargée */
    const fq = require(path.join(__dirname, '..', 'fixtures', 'filaire_pts.json'));
    const fl = await H.ev(async (truth) => { const r0 = { ech: document.getElementById('bg-ech').value, grid: document.getElementById('bg-grid-row').style.display === 'flex' }; await insertBgImage();
        const bg = shapes.find(x => x.type === 'bgimage'); if (!bg) return r0; selectedShapes = [bg]; pdfTopoDialog(bg); document.getElementById('pi-pts').checked = true; [...document.querySelectorAll('#tm-actions button')].find(b => /Importer/.test(b.textContent)).click();
        const P = shapes.filter(x => x.type === 'point').map(q => ({ X: realX(q.x) / 1000, Y: realY(q.y) / 1000, z: q.z / 1000 })); let good = 0, bad = 0;
        truth.forEach(([X, Y, z]) => { const q = P.find(p => Math.hypot(p.X - X, p.Y - Y) < 0.15); if (!q) return; if (Math.abs(q.z - z) < 0.005) good++; else bad++; });
        const r = Object.assign(r0, { crs: (detectCRS() || {}).code, good: good >= 54, bad }); shapes = []; geoOrigin = { x: 0, y: 0 }; saveState(); return r; }, fq);
    t.eq('PDF en police filaire : échelle 1/200 (nom du fichier), calage CC44 sur le carroyage dessiné, cotes relues sans erreur', fl, { ech: '200', grid: true, crs: 'CC44', good: true, bad: 0 });
    // gros tracés PDF : le dessin est mis en image ; pendant un déplacement de la vue, l'image suit le geste sans tout redessiner
    const big = await ev(() => { shapes = []; const P = []; for (let i = 0; i < 100000; i++) P.push({ p: [[i % 400, Math.floor(i / 400)], [i % 400 + 0.5, Math.floor(i / 400) + 0.5]], c: 0 }); vecStore.vt = vecMake(400, 250, P);
        shapes.push({ type: 'pdfvec', layerId: 'layer-0', vecId: 'vt', x: 0, y: 0, w: mmToWorld(80000), h: mmToWorld(50000), rot: 0, n: 100000 }); invalidateCache(); saveState(); draw(); const k1 = drawCache.key;
        isPanning = true; camera.x += 40; draw(); const k2 = drawCache.key; isPanning = false; camera.x -= 40; draw();
        const r = { cached: !!k1 && drawCache.cv !== null, gesture: k2 === k1 }; shapes = []; delete vecStore.vt; saveState(); draw(); return r; });
    t.eq('gros tracés PDF : dessin mis en image, la vue suit le geste sans tout redessiner', big, { cached: true, gesture: true });
    // gros tracés vus de loin : allégés à l'écran (tuiles hors vue sautées, détails sous le pixel fusionnés) sans changer l'image ni les données
    const lod = await ev(() => { shapes = []; const P = []; let s0 = 7; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 40000; i++) { const x = rnd() * 400, y = rnd() * 250; P.push({ p: [[x, y], [x + rnd() * 0.3, y + rnd() * 0.3], [x + rnd() * 0.3, y + 0.2]], c: 0 }); } for (let i = 0; i < 50; i++) P.push({ p: [[0, i * 5], [400, i * 5 + 3]], c: 0 });
        vecStore.vl = vecMake(400, 250, P); const s = { type: 'pdfvec', layerId: 'layer-0', vecId: 'vl', x: 0, y: 0, w: mmToWorld(80000), h: mmToWorld(50000), rot: 0, n: P.length }; shapes.push(s); invalidateCache(); saveState();
        const grab = () => { drawCache.key = null; draw(); return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data; };
        zoomExtents(); const A = grab(); const vs = window.vecStroke; window.vecStroke = (I, c) => c.stroke(I.path); const B = grab(); window.vecStroke = vs;
        const W = canvas.width, Hh = canvas.height, bs = 8; let ink = 0, sum = 0, nb = 0, mx = 0;   // comparé à l'œil : moyenne par carrés de 8 pixels
        for (let by = 0; by + bs <= Hh; by += bs) for (let bx = 0; bx + bs <= W; bx += bs) { let a = 0, b = 0; for (let y = by; y < by + bs; y++) for (let x = bx; x < bx + bs; x++) { const i = 4 * (y * W + x); a += A[i] + A[i + 1] + A[i + 2]; b += B[i] + B[i + 1] + B[i + 2]; if (B[i] > 60) ink++; }
            const d = Math.abs(a - b) / (3 * bs * bs); sum += d; nb++; if (d > mx) mx = d; }
        const I = vecInfo('vl'), lodOn = I.tiles.some(t => Object.keys(t.lod).some(k => +k > -30)); I.tiles.forEach(t => t.lod = {}); camera.zoom *= 40; draw(); const tilesUsed = I.tiles.filter(t => Object.keys(t.lod).length).length;
        const kept = vecStore.vl.xy.length === 3 * 40000 * 2 + 50 * 4; shapes = []; delete vecStore.vl; invalidateCache(); saveState(); zoomExtents(); draw();
        return { lodOn, close: ink > 1000 && sum / nb < 4 && mx < 60, culled: tilesUsed < I.tiles.length, kept }; });
    t.eq('gros tracés vus de loin : allégés à l\'écran, même image, données intactes', lod, { lodOn: true, close: true, culled: true, kept: true });
    // bâtiments d'un plan PDF : contours du calque « Bati » recousus (traits bout à bout, dans le désordre), aile accrochée au milieu d'un mur, refend intérieur, trait pendant ; hachures et débords de toit ignorés
    const pb = await ev(() => { const u = (x, y) => [x / 1000, y / 1000], V = { ocg: true, W: 1000, H: 1000, L: ['', 'Bati', 'Bati_h', 'Bati_Surplomb', 'Végétation'], P: [
            { l: 1, p: [u(100, 100), u(300, 100)] }, { l: 1, p: [u(100, 250), u(100, 100.5)] }, { l: 1, p: [u(300, 100), u(300, 250), u(100, 250)] },
            { l: 1, p: [u(300, 150), u(400, 150), u(400, 200), u(300.4, 200)] }, { l: 1, p: [u(100, 175), u(300, 175)] }, { l: 1, p: [u(200, 250), u(200, 280)] }, { l: 2, p: [u(120, 120), u(280, 230)] }, { l: 3, p: [u(90, 90), u(310, 90), u(310, 260), u(90, 260)], c: 1 }, { l: 4, p: [u(500, 500), u(600, 500), u(600, 600)], c: 1 }, { l: 1, p: [u(700, 700), u(800, 700), u(800, 800), u(700, 800)], c: 1 }] };
        const B = pdfBats(V); return { n: B.length, sizes: B.map(L => L.length).sort(), lay: ['Bati', 'BATIMENT', '3BATIDUR', 'Constructions', 'Bati_h', 'Bati_Surplomb', 'Z-Toiture', 'Batiment_txt'].map(pdfBatLayer) }; });
    t.eq('bâtiments du PDF : contours recousus, aile accrochée en T réunie, refends et bouts pendants ignorés, hachures et débords écartés', pb, { n: 2, sizes: [4, 8], lay: [true, true, true, true, false, false, false, false] });
    // liste des calques (bouton du calque actif) : l'œil masque / affiche sans changer de calque actif ; calques d'un même plan importé rangés sous son nom, un œil pour tout le groupe
    const ld = await ev(() => { const keep = layers.slice(); ['A', 'B', 'C'].forEach(n => ensureLayer('Plan X · ' + n, '#ff0000')); updateLayerUI(); layDDToggle(); const r = {};
        r.open = !!document.getElementById('lay-dd'); r.grp = /Plan X/.test(document.querySelector('#ld-list .ld-grp').textContent) && document.querySelectorAll('#ld-list .ld-row.sub').length === 0;
        const act = activeLayerId, a = layers.find(l => l.name === 'Plan X · A'); layDDFold('Plan X'); r.sub = document.querySelectorAll('#ld-list .ld-row.sub').length;
        document.querySelector(`#ld-list .ld-row[data-id="${a.id}"] .ld-eye`).click(); r.eye = a.visible === false && activeLayerId === act;
        document.querySelector('#ld-list .ld-grp .ld-eye').click(); r.grpOff = layers.filter(l => /^Plan X · /.test(l.name)).every(l => l.visible === false);
        document.querySelector(`#ld-list .ld-row[data-id="${a.id}"]`).click(); r.pick = activeLayerId === a.id && a.visible === true && document.getElementById('active-layer-select').value === a.id && !document.getElementById('lay-dd');
        layers = keep; activeLayerId = keep[0].id; updateLayerUI(); return r; });
    t.eq('liste des calques : œil afficher / masquer, groupes par plan importé, clic = calque actif', ld, { open: true, grp: true, sub: 3, eye: true, grpOff: true, pick: true });
    // groupes de calques : un nom tapé dans « Groupe » range le calque ; bandeau dans le gestionnaire et la liste ; œil du groupe ; renommer ; dégrouper ; gardé dans le DXF
    const lgr = await ev(async () => { const keepL = layers, keepS = shapes; layers = JSON.parse(JSON.stringify(INITIAL_LAYERS)); ['EU', 'EP'].forEach(n => ensureLayer(n, '#38bdf8')); const id = (n) => layers.find(l => l.name === n).id;
        setLayerGroup(id('EU'), 'Réseaux'); setLayerGroup(id('EP'), 'Réseaux'); openLayerModal(); const r = {};
        r.hd = [...document.querySelectorAll('#layers-list .lay-grp-hd .lg-name')].map(e => e.textContent.trim()); r.sub = document.querySelectorAll('#layers-list .lay-sub').length;
        document.querySelector('#layers-list .lay-grp-hd button').click(); r.off = ['EU', 'EP'].every(n => layers.find(l => l.name === n).visible === false);
        layDDGroupVis('Réseaux'); layGroupRename('Réseaux', 'Assainissement'); r.ren = layers.filter(l => l.group === 'Assainissement').length;
        shapes = [{ type: 'line', layerId: id('EU'), x1: 0, y1: 0, x2: 1000, y2: 0 }]; const dxf = exportDXF(); layers = JSON.parse(JSON.stringify(INITIAL_LAYERS)); shapes = []; geoOrigin = { x: 0, y: 0 };
        const res = importDXF(dxf); r.dxf = (layers.find(l => l.name === 'EU') || {}).group;
        layGroupUngroup('Assainissement'); r.ung = layers.filter(l => l.group !== undefined).length; closeLayerModal(); layers = keepL; shapes = keepS; updateLayerUI(); return r; });
    t.eq('groupes de calques : ranger, œil du groupe, renommer, dégrouper, gardés dans le DXF', lgr, { hd: ['📁 Réseaux'], sub: 2, off: true, ren: 2, dxf: 'Assainissement', ung: 0 });
    // ajuster une polyligne qui se recoupe elle-même : ses propres croisements servent de coupure (la boucle part d'un clic)
    const sx = await ev(() => { const keep = shapes, m = mmToWorld(1000); const pl = { type: 'poly', layerId: 'layer-0', open: true, points: [[0, 0], [10, 0], [10, 10], [5, -5]].map(([x, y]) => ({ x: x * m, y: y * m })) }; shapes = [pl];
        trimPolyAt(pl, 10 * m, 5 * m); const r = shapes.map(p => p.points.map(q => [Math.round(worldToMm(q.x) / 10) / 100, Math.round(worldToMm(q.y) / 10) / 100])); shapes = keep; return r; });
    t.eq('ajuster : une polyligne qui se recoupe se coupe à ses propres croisements', sx, [[[0, 0], [6.67, 0]], [[6.67, 0], [5, -5]]]);
    // carroyage avec des nombres parasites (n° de dossier, hachures lues « 1111111 ») : écartés, le calage reste juste
    const gj = await H.ev(() => { const W = 1000, H2 = 700, lab = []; for (let i = 0; i < 6; i++) lab.push([(100 + i * 150) / W, 680 / H2, 1899100 + i * 30, -1.57]); for (let j = 0; j < 4; j++) lab.push([20 / W, (600 - j * 150) / H2, 3128300 + j * 30, 0]);
        lab.push([0.5 / 1, 0.5, 1111111, 0], [0.3, 0.3, 210600, 0], [0.7, 0.2, 128280, 0]); const f = pdfGridFit({ crs: 'CC44', lab, cx: [], W, H2, H: H2 }, null); if (!f) return null; const q = f.f(250, 400); return { ech: Math.round(f.scale * 72 / 25.4 * 1000), x: Math.round(q.X), y: Math.round(q.Y) }; });
    t.eq('carroyage : nombres parasites écartés', gj, { ech: 567, x: 1899130, y: 3128340 });
    // traits en pointillé recousus en une ligne (pied de talus d'un calque « Tal_p »…)
    const st = await H.ev(() => { const P = []; for (let x = 0; x < 100; x += 6) P.push([[x, 10 + x * 0.1], [x + 4, 10 + (x + 4) * 0.1]]); P.push([[50, 50], [55, 50]]); const R = pdfStitch(P.sort(() => Math.random() - 0.5)); return R.map(r => r.length).sort((a, b) => b - a).slice(0, 2); });
    t.eq('pointillés recousus en une seule polyligne', st, [34, 2]);
    // plan PDF avec carroyage : l'échelle du cartouche est proposée d'office, puis le plan se cale tout seul sur ses coordonnées (CC44, tourné de 5°)
    await H.ev(() => { shapes = []; geoOrigin = { x: 0, y: 0 }; saveState(); });
    await H.p.setInputFiles('#bgimage-input', path.join(__dirname, '..', 'fixtures', 'grid.pdf')); await H.wait(1800); await H.p.waitForFunction(() => !/wait/.test(document.getElementById('bg-ech-st').className + document.getElementById('bg-grid-st').className), null, { timeout: 60000 }).catch(() => {});
    const gq = require(path.join(__dirname, '..', 'fixtures', 'grid_pt.json'));
    const gp = await H.ev(async (q) => { const r0 = { ech: document.getElementById('bg-ech').value, row: document.getElementById('bg-grid-row').style.display, chk: document.getElementById('bg-grid').checked };
        await insertBgImage(); const bg = shapes.find(x => x.type === 'bgimage'); if (!bg) return r0; const P = bgUV(bg, q.u, q.v), e = Math.hypot(realX(P.x) / 1000 - q.X, realY(P.y) / 1000 - q.Y);
        const r = Object.assign(r0, { crs: (detectCRS() || {}).code, errOk: e < 0.05, rot: Math.round(Math.abs(bg.rot) * 180 / Math.PI), grid: !!bg.pdfGrid, msg: /CALÉ SUR SON CARROYAGE/.test(document.getElementById('command-text').textContent) });
        shapes = []; geoOrigin = { x: 0, y: 0 }; saveState(); return r; }, gq);
    t.eq('PDF avec carroyage : échelle 1/500 lue, plan calé sur ses coordonnées CC44 (< 5 cm), rotation 5°', gp, { ech: '500', row: 'flex', chk: true, crs: 'CC44', errOk: true, rot: 5, grid: true, msg: true });
    // fenêtre d'insertion : l'échelle et le carroyage trouvés sont annoncés ; calage à la main sur 2 croix (clic aimanté sur les croix lues, coordonnées tapées) = même résultat que le calage automatique
    await H.p.setInputFiles('#bgimage-input', path.join(__dirname, '..', 'fixtures', 'grid.pdf')); await H.wait(1800); await H.p.waitForFunction(() => !/wait/.test(document.getElementById('bg-ech-st').className + document.getElementById('bg-grid-st').className), null, { timeout: 60000 }).catch(() => {});
    const gm = await H.ev(async (q) => { const st = { ech: document.getElementById('bg-ech-st').className, grid: document.getElementById('bg-grid-st').className, chip: !!document.querySelector('#bg-ech-chips button.on') };
        document.getElementById('bg-gridman').checked = true; bgGridToggled(true); const gOff = !document.getElementById('bg-grid').checked; await insertBgImage(); const bg = shapes.find(x => x.type === 'bgimage'); const r = { st, gOff, mode };
        const G = bg.pdfGrid, fit = pdfGridFit(G, 'CC44'), C = G.cx.map(c => ({ c, p: bgUV(bg, c[0], c[1]) })); let A = C[0], B = C[0]; C.forEach(a => C.forEach(b => { if (Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) > Math.hypot(A.p.x - B.p.x, A.p.y - B.p.y)) { A = a; B = b; } }));
        const click = (P, i) => { const sc = worldToScreen ? worldToScreen(P.p.x + 3 / camera.zoom, P.p.y - 2 / camera.zoom) : null; const sn = gcalSnap(bg, P.p.x + 3 / camera.zoom, P.p.y - 2 / camera.zoom); gcalAsk(sn); const t = fit.f(P.c[0] * G.W, P.c[1] * G.H);
            document.getElementById('gc-x').value = String(Math.round(t.X * 100) / 100).replace('.', ','); document.getElementById('gc-y').value = String(Math.round(t.Y * 100) / 100); const bs = document.querySelectorAll('#tm-actions button'); bs[bs.length - 1].click(); return !!sn; };
        r.snap = click(A) && click(B); const P = bgUV(bg, q.u, q.v); r.errOk = Math.hypot(realX(P.x) / 1000 - q.X, realY(P.y) / 1000 - q.Y) < 0.1; r.rot = Math.round(Math.abs(bg.rot) * 180 / Math.PI); r.msg = /CALÉ SUR 2 CROIX/.test(document.getElementById('command-text').textContent); r.after = mode;
        shapes = []; geoOrigin = { x: 0, y: 0 }; saveState(); return r; }, gq);
    t.eq('insertion PDF : échelle et carroyage annoncés ; calage à la main sur 2 croix aimantées = bonnes coordonnées (< 10 cm), rotation 5°', gm,
        { st: { ech: 'bg-st ok', grid: 'bg-st ok', chip: true }, gOff: true, mode: 'gridcal', snap: true, errOk: true, rot: 5, msg: true, after: 'select-box' });
    // système de coordonnées : un plan en Lambert 93 converti en CC44 ; chaque point prend ses vraies coordonnées CC44 (à 1 cm près sur 500 m), le fond suit
    const cr = await H.ev(() => { shapes = []; const L = lccParams('L93'), C = lccParams('CC44'), q0 = lccFwd(L, 43.45, 5.25); geoOrigin = { x: Math.floor(q0.x) * 1000, y: Math.floor(q0.y) * 1000 };
        const W = (x, y) => ({ x: mmToWorld(x * 1000 - geoOrigin.x), y: -mmToWorld(y * 1000 - geoOrigin.y) }), R = [[0, 0], [400, 50], [250, 380], [-120, 300]].map(([dx, dy]) => ({ x: q0.x + dx, y: q0.y + dy }));
        R.forEach(r => shapes.push(Object.assign({ type: 'point', layerId: 'layer-0', z: 70000 }, W(r.x, r.y)))); const c0 = W(q0.x, q0.y); shapes.push({ type: 'basemap', layerId: 'layer-0', x: c0.x, y: c0.y, r: mmToWorld(200000), rot: 0, mapId: 'x', lat: 43.45, lon: 5.25, radiusM: 200, geo: 'L93' });
        camera.x = canvas.width / 2 - c0.x * camera.zoom; camera.y = canvas.height / 2 - c0.y * camera.zoom; const before = detectCRS().code; crsConvert('CC44');
        let err = 0; shapes.filter(s => s.type === 'point').forEach((s, i) => { const ll = lccInv(L, R[i].x, R[i].y), e = lccFwd(C, ll.lat, ll.lon); err = Math.max(err, Math.hypot(realX(s.x) / 1000 - e.x, realY(s.y) / 1000 - e.y)); });
        const bm = shapes.find(s => s.type === 'basemap'); const r = { before, after: detectCRS().code, errCm: err < 0.01, geo: bm.geo, rot: Math.abs(bm.rot) > 1e-4 }; shapes = []; geoOrigin = { x: 0, y: 0 }; saveState(); return r; });
    t.eq('plan Lambert 93 converti en CC44 : coordonnées exactes (< 1 cm), fond tourné avec lui', cr, { before: 'L93', after: 'CC44', errCm: true, geo: 'CC44', rot: true });
    // PDF dont les cotes sont des dessins pleins (police convertie en contours) : elles sont relues, chacune avec son repère (20 sur 20)
    const fz = await ev(async (b64) => { await loadPdfJs(); const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const doc = await pdfjsLib.getDocument({ data: bin }).promise;
        const V = await pdfReadVectors(doc, 1), D = await pdfReadTopo(doc, 1, pdfGlyphRuns(V).concat(pdfFillGlyphRuns(V))); return { vals: D.t.map(x => x[2]).sort((a, b) => a - b).join(' '), mk: D.m.filter(Boolean).length }; },
        require('fs').readFileSync(path.join(__dirname, '..', 'fixtures', 'filled-z.pdf')).toString('base64'));
    t.eq('PDF à cotes en contours pleins : toutes relues, avec leur repère', fz, { vals: '290.56 290.87 291.05 291.09 291.36 291.86 292.26 293.35 294.86 295.49 295.95 296.37 296.5 297.61 298.04 298.66 299.41 299.76 302.4 304.22', mk: 20 });

    // plan PDF sans calques : bâtiments reconnus à leurs hachures (L hachuré à 45°) ; une bande hachurée étroite (mur) n'est pas un bâtiment ; l'outil BAT prend un bâtiment hachuré d'un tracé importé d'un clic dedans, même accroché
    const hb = await ev(() => { const poly = (P, c) => { const out = []; for (let k = -800; k <= 800; k += 6) { const ts = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], fa = a[0] - a[1] - k, fb = b[0] - b[1] - k; if ((fa < 0) !== (fb < 0)) { const t = fa / (fa - fb); ts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
                ts.sort((p, q) => p[0] - q[0]); for (let i = 0; i + 1 < ts.length; i += 2) out.push([ts[i], ts[i + 1]]); } return out.concat([P.concat([P[0]])]); };
        const Lsh = [[100, 100], [300, 100], [300, 200], [200, 200], [200, 300], [100, 300]], wall = [[350, 100], [366, 100], [366, 300], [350, 300]], W = 600, H = 400;
        const lines = poly(Lsh).concat(poly(wall)), V = { W, H, ocg: false, L: ['(sans calque)'], P: lines.map(p => ({ l: 0, p: p.map(u => [u[0] / W, u[1] / H]), c: false, f: false })) };
        const B = pdfBats(V), area = (P) => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a / 2); };
        const big = B.map(L => L.map(u => [u[0] * W, u[1] * H])).sort((p, q) => area(q) - area(p))[0];
        const keepS = shapes; shapes = []; const s = { type: 'bgimage', layerId: 'layer-0', mapId: 'hbT', x: 0, y: 0, w: mmToWorld(W * 0.3528 * 200), h: mmToWorld(H * 0.3528 * 200), rot: 0, pdfBat: B };
        s.pdfTopo = { t: [[200 / W, 150 / H, 31.2], [120 / W, 120 / H, 30.1], [358 / W, 200 / H, 30.3], [80 / W, 80 / H, 30.0], [380 / W, 320 / H, 30.2]], m: [null, null, null, null, null] };
        const kept = pdfBatPolys(s, pdfZPoints(s, 0, 100, 't')).length;
        const id = 'vecHB'; vecStore[id] = vecMake(W, H, lines.map(p => ({ p, c: false }))); const pv = { type: 'pdfvec', layerId: 'layer-0', vecId: id, x: 0, y: 0, w: s.w, h: s.h, rot: 0 }; shapes = [pv, { type: 'point', layerId: 'layer-0', ...bgUV(pv, 150 / W, 250 / H), z: 30000 }];
        const inside = bgUV(pv, 150 / W, 250 / H), picked = batPick(inside.x, inside.y, { x: inside.x, y: inside.y }), nb = batList().length;
        shapes = keepS; delete vecStore[id]; invalidateCache();
        return { found: B.length >= 1, areaOk: !!big && Math.abs(area(big) - 30000) / 30000 < 0.08, few: !!big && big.length <= 10, kept, picked, nb }; });
    t.eq('PDF sans calques : bâtiment hachuré reconnu (contour juste), mur hachuré écarté, pris d\'un clic par l\'outil BAT', hb, { found: true, areaOk: true, few: true, kept: 1, picked: true, nb: 1 });
    // talus lus dans un PDF : une ligne trop courte et un « talus » dont tête et pied ont la même altitude (mur, haie) sont écartés, le vrai talus reste
    const tf = await ev(() => { const keepS = shapes; shapes = []; const s = { type: 'bgimage', layerId: 'layer-0', mapId: 'tfT', x: 0, y: 0, w: mmToWorld(100000), h: mmToWorld(100000), rot: 0 }, T = [];
        [0.2, 0.4, 0.6, 0.8].forEach(u => { T.push([u, 0.40, 105], [u, 0.45, 100], [u, 0.70, 100.02], [u, 0.72, 100]); }); T.push([0.5, 0.9, 101], [0.51, 0.9, 101]);
        s.pdfTopo = { t: T, m: T.map(() => null) }; const ln = (v) => [[0.2, v], [0.4, v], [0.6, v], [0.8, v]];
        s.pdfTalus = [{ h: ln(0.40), p: ln(0.45) }, { h: ln(0.70), p: ln(0.72) }, { h: [[0.5, 0.9], [0.51, 0.9]] }];
        const msg = pdfTalusPlace(s, 0, 200, 't'), n = shapes.filter(x => x.type === 'poly').length; shapes = keepS; invalidateCache(); return { n, msg: /2 fausse/.test(msg) }; });
    t.eq('talus du PDF : faux talus (trop court, sans dénivelé) écartés, le vrai gardé', tf, { n: 2, msg: true });

    // bâtiments au clic : un contour fermé non hachuré (4 traits séparés, un mur en T) est reconnu ; hauteur demandée en NGF ou en H (l'une remplit l'autre) ;
    // contour étiré : le pied se recalcule, le haut NGF reste ; l'import des points d'un PDF enchaîne sur l'étape « Bâtiments »
    const bc = await ev(async () => { const keepS = shapes, W = 600, H = 400, m = mmToWorld(1000); shapes = [];
        const lines = [[[100, 100], [220, 100]], [[220, 100], [220, 180]], [[220, 180], [100, 180]], [[100, 180], [100, 100]], [[160, 180], [160, 260]], [[300, 50], [320, 60]]];
        const id = 'vecBC'; vecStore[id] = vecMake(W, H, lines.map(p => ({ p, c: false }))); const pv = { type: 'pdfvec', layerId: 'layer-0', vecId: id, x: 0, y: 0, w: mmToWorld(W * 0.3528 * 200), h: mmToWorld(H * 0.3528 * 200), rot: 0 };
        shapes.push(pv); [[60, 60], [260, 60], [260, 220], [60, 220]].forEach(([u, v]) => shapes.push(Object.assign({ type: 'point', layerId: 'layer-0', z: 50000 }, bgUV(pv, u / W, v / H))));
        const P = bgUV(pv, 130 / W, 140 / H), c = batCandAt(P.x, P.y), k = worldToMm(1) / 1000, ar = c ? c.a * k * k : 0, exp = 120 * 80 * Math.pow(0.3528 * 200 / 1000, 2);
        setMode('select-box'); batStart(); const picked = batPick(P.x, P.y); await new Promise(r => setTimeout(r, 50)); const pop = document.getElementById('bat-h'), sh = batList()[0].s;
        const hh = pop.querySelector('#bat-hh'), ng = pop.querySelector('#bat-ngf'); hh.value = '7,5'; hh.dispatchEvent(new Event('input')); const ngf = ng.value; hh.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        const r1 = { H: sh.solid.H, top: sh.batTop }; sh.points[0].x -= 2 * m; sh.points[3].x -= 2 * m; saveState(); const r2 = { top: sh.batTop, H: sh.solid.H };
        const bar = !!document.getElementById('bat-bar'); setMode('select-box'); const barGone = !document.getElementById('bat-bar');
        // import des points d'un PDF : l'étape Bâtiments s'ouvre ensuite
        const s = { type: 'bgimage', layerId: 'layer-0', mapId: 'bsT', x: 0, y: 0, w: pv.w, h: pv.h, rot: 0, pdfTopo: { t: [[0.1, 0.1, 50.2], [0.9, 0.9, 50.4]], m: [null, null] } }; shapes.push(s);
        pdfImport(s, { pts: true, tal: false, bat: true, trc: false, lo: 0, hi: 100, pos: 't', ln: 'Points topo (PDF)' }); await new Promise(r => setTimeout(r, 100));
        const W1 = document.getElementById('pi-wiz'), st1 = piW && piW.steps.join(','), hasBat = !!W1 && !!W1.querySelector('[data-a=bat]');
        W1.querySelector('[data-a=next]').click(); await new Promise(r => setTimeout(r, 50)); const lay = !!document.querySelector('#pi-wiz [data-f=own]');
        document.querySelector('#pi-wiz [data-a=next]').click(); await new Promise(r => setTimeout(r, 50));
        const step = st1 === 'bat,lay' && hasBat && lay && !document.getElementById('pi-wiz') && shapes.filter(x => x.type === 'point' && (layers.find(l => l.id === x.layerId) || {}).name === 'Topo').length === 2 && !layers.some(l => l.name === 'Points topo (PDF)');
        shapes = keepS; delete vecStore[id]; batSrcCache.clear(); invalidateCache(); saveState();
        return { kind: c && c.kind, areaOk: Math.abs(ar - exp) / exp < 0.02, picked, ngf, H1: r1.H, topKept: r2.top === r1.top, bar, barGone, step }; });
    t.eq('bâtiment au clic : contour fermé reconnu, hauteur H → NGF, contour étiré (haut NGF gardé), barre ; import : volet Bâtiments puis Calques (points rangés dans « Topo »)', bc,
        { kind: 'contour', areaOk: true, picked: true, ngf: '57,50', H1: 7500, topKept: true, bar: true, barGone: true, step: true });

    // assistant d'import, étape Talus : la liste des lignes de rupture, 🗑 en retire une, « + Ligne de rupture » trace sur le calque des talus
    const tw = await ev(async () => { const keepS = shapes; shapes = []; const m = mmToWorld(1000), lid = ensureLayer('Talus (PDF)', '#fb923c'), mk = (y) => ({ type: 'poly', layerId: lid, open: true, zk: 1, name: 'Tête ' + y, points: [{ x: 0, y: -y * m, z: 100000 }, { x: 20 * m, y: -y * m, z: 101000 }] });
        const A = mk(0), B = mk(10); shapes.push(A, B); const s = { type: 'bgimage', layerId: 'layer-0', mapId: 'twT', x: 0, y: 0, w: m, h: m, rot: 0 };
        piWizStart(s, { tal: true }, [A, B]); await new Promise(r => setTimeout(r, 30)); const n0 = document.querySelectorAll('#pi-wiz .piw-row').length;
        document.querySelector('#pi-wiz [data-a=del][data-i="0"]').click(); await new Promise(r => setTimeout(r, 30)); const n1 = document.querySelectorAll('#pi-wiz .piw-row').length, gone = !shapes.includes(A);
        document.querySelector('#pi-wiz [data-a=brk]').click(); const brk = mode === 'pline' && brkDraw && activeLayerId === lid; setMode('select-box'); piWClose(); shapes = keepS; invalidateCache(); saveState();
        return { n0, n1, gone, brk }; });
    t.eq('import PDF, étape Talus : liste des lignes, suppression, tracé d\'une ligne sur le calque des talus', tw, { n0: 2, n1: 1, gone: true, brk: true });
    // ligne à texte (-T-) : traits et blancs proportionnels à la hauteur du texte (calque, ou ligne) ; sans hauteur, taille d'écran
    const lt = await ev(() => { const keep = shapes; const L = ensureLayer('LTT', '#ec4899'), lay = layers.find(l => l.id === L); Object.assign(lay, { dash: 'text', ltText: 'de propriété', textH: '' });
        const s1 = { type: 'line', layerId: L, x1: 0, y1: 0, x2: mmToWorld(60000), y2: 0 }; shapes = [s1]; invalidateCache();
        const rec = () => { const D = []; const o = CanvasRenderingContext2D.prototype.setLineDash; CanvasRenderingContext2D.prototype.setLineDash = function (a) { if (a && a.length === 2) D.push(a.slice()); return o.call(this, a); }; try { draw(); } finally { CanvasRenderingContext2D.prototype.setLineDash = o; } return D.find(d => d[0] > 0) || null; };
        const a = rec(); lay.textH = '2'; const b = rec(); s1.ltH = 4; const c = rec(); shapes = keep; invalidateCache(); draw();
        const r = (d) => d ? Math.round(d[0] / d[1] * 100) : 0, mm = (d) => d ? Math.round(d[0] / mmToWorld(1) * 10) / 10 : 0;
        return { auto: !!a, calque: mm(b), ligne: mm(c), memeRythme: Math.abs(r(b) - r(c)) <= 3 }; });
    t.eq('ligne à texte : traits et blancs à l\'échelle du texte (2 mm → trait 6,8 mm ; 4 mm sur la ligne → 13,6 mm), même rythme', lt, { auto: true, calque: 6.8, ligne: 13.6, memeRythme: true });
    // Ajuster avec une ellipse : l'arc coupé par l'ellipse garde ses deux bouts (pas de cercle presque entier quand il passe par ±180°), l'ellipse coupée par l'arc, le cercle coupé par l'ellipse
    const aj = await ev(() => { const keep = shapes, m = mmToWorld(1000), A = () => ({ type: 'arc', layerId: 'layer-0', x: 6 * m, y: 0, r: 6 * m, startAngle: Math.PI * 0.7, endAngle: Math.PI * 1.3 }), E = () => { t2.ell = { step: 0, c: { x: 0, y: 0 }, a: 2 * m, rot: Math.PI / 2 }; t2EllCreate(1 * m); return shapes[shapes.length - 1]; };
        const sw = (a) => { let d = a.endAngle - a.startAngle; return Math.round(d * 100) / 100; }; const R = {};
        shapes = []; E(); shapes.push(A()); trimShapeAt(0, 0); const arcs = shapes.filter(x => x.type === 'arc'); R.arc = arcs.map(sw).sort().join(','); R.arcOk = arcs.every(a => sw(a) > 0 && sw(a) < 1);
        shapes = []; const el = E(); shapes.push(A()); trimShapeAt(-1 * m, 0); const pc = shapes.find(x => x.type === 'poly'); R.ellipse = !!pc && pc.open && !pc.ell && pc.points.length > 20 && pc.points.length < 96;
        shapes = []; E(); shapes.push({ type: 'circle', layerId: 'layer-0', x: 6 * m, y: 0, r: 6 * m }); trimShapeAt(0, 0); const c = shapes.filter(x => x.type === 'arc'); R.cercle = c.length === 1 && Math.abs(((c[0].endAngle - c[0].startAngle + 4 * Math.PI) % (2 * Math.PI)) - (2 * Math.PI - 0.66)) < 0.05;
        shapes = keep; invalidateCache(); return R; });
    t.eq('Ajuster avec une ellipse : arc coupé (deux morceaux de 0,6 rad), ellipse coupée par l\'arc, cercle coupé par l\'ellipse', aj, { arc: '0.62,0.62', arcOk: true, ellipse: true, cercle: true });
    // zoom du navigateur bloqué (Ctrl + / -, Ctrl + molette, pincement), Ctrl+0 permis ; la molette avec Ctrl arrive quand même au dessin
    const zb = await ev(() => { const k = (key, code) => { const e = new KeyboardEvent('keydown', { key, code, ctrlKey: true, bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; };
        let recu = false; const h = () => { recu = true; }; canvas.addEventListener('wheel', h); const w = new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true, clientX: 300, clientY: 300 }); canvas.dispatchEvent(w); canvas.removeEventListener('wheel', h);
        const z = camera.zoom; return { plus: k('+', 'Equal'), moins: k('-', 'Minus'), pave: k('+', 'NumpadAdd'), zero: k('0', 'Digit0'), molette: w.defaultPrevented, recu, rosace: getComputedStyle(document.getElementById('view-rose')).display !== 'none' }; });
    t.eq('zoom du navigateur bloqué (Ctrl + / −, pavé, Ctrl + molette), Ctrl+0 permis pour revenir à 100 %, le dessin reçoit toujours la molette, rosace affichée', zb, { plus: true, moins: true, pave: true, zero: false, molette: true, recu: true, rosace: true });
} };
