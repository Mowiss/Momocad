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
        const R = await solAnRun('all'); window.jspdf = keep; if (!R) return { err: true };
        const Mz = R.int.find(b => b.nm === 'Maison'), Ab = R.int.find(b => b.nm === 'Abri'), sej = Mz.rooms.find(r => r.nm === 'Séjour'), autre = Mz.rooms.find(r => r !== sej);
        const insideBld = R.ext.cells.some(c => bldZones().some(z => pointInPolygon(c.x, c.y, z.points)));
        const keep2 = window.jspdf; window.jspdf = Object.assign({}, keep2, { jsPDF: function (o) { const d = new J(o); d.save = (fn) => { pdf = { fn, pages: d.getNumberOfPages() }; }; return d; } }); await solAnPDF(); window.jspdf = keep2;
        draw(); return { ext: R.ext.cells.length > 100 && R.ext.y > 0.5 * R.dayY && !insideBld, src: R.ext.src, pieces: Mz.rooms.length, sejour: !!sej && sej.y > 50 && sej.y < R.dayY * 0.6, ordre: !!sej && !!autre && sej.y > autre.y,
            moyenne: Math.abs(Mz.y - Mz.rooms.reduce((a, r) => a + r.y * r.area, 0) / Mz.area) < 1, abri: !Ab, mois: R.suns.length === 12 && R.suns[5] > R.suns[11], pdf: pdf && pdf.fn, pages: pdf ? pdf.pages : 0, carte: !!SOLAN.show }; });
    t.eq('Étude annuelle : assiette (abords) quadrillée hors bâtiments ; pièces = emprise moins murs, le Séjour (fenêtre au sud) au soleil, l\'autre pièce moins, moyenne pondérée ; une emprise sans murs n\'a pas de pièces à étudier ; PDF extérieur + une page par bâtiment',
        r, { ext: true, src: 'abords des bâtiments (10 m autour)', pieces: 2, sejour: true, ordre: true, moyenne: true, abri: true, mois: true, pdf: 'plan_etude_annuelle_ensoleillement.pdf', pages: 2, carte: true });
} };
