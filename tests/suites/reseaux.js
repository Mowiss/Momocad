// Palette VRD : réseaux typés (gravitaires, en charge, secs), ouvrages d'office aux sommets, fil d'eau à la pente mini, profil en long, 3D.
module.exports = { name: 'reseaux', timeout: 180, run: async (H, t) => {
    const { p, ev } = H;
    await H.blank(14);
    // terrain plat à 100,00 (grille de points cotés) : le fil d'eau gravitaire ne peut descendre que par la pente mini
    await ev(() => { const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -2; i <= 8; i++) for (let j = -2; j <= 6; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000, zk: 1 });
        invalidateCache(); saveState(); draw(); });

    // la palette : 9 réseaux, en lignes complètes de 3, dépliée par le métier VRD, repliée par le métier Bâtiment
    const pal = await ev(() => { const P = document.querySelector('.pal[data-pal="vrd"]'), B = [...P.querySelectorAll('.pal-body > .tool-btn')].filter(b => b.style.display !== 'none');
        setMetier('bat', true); const bat = P.classList.contains('closed'); setMetier('vrd', true); const vrd = !P.classList.contains('closed');
        return { n: B.length, rows: B.length % 3, ids: B.map(b => b.id.replace('btn-net-', '')).join(' '), bat, vrd }; });
    t.eq('palette VRD : 9 réseaux, revêtement, bordure, panneau, en lignes de 3, repliée en Bâtiment, dépliée en VRD', pal, { n: 12, rows: 0, ids: 'eu ep aep di arr gaz bt tel ecl btn-vrd-rev btn-vrd-bord btn-vrd-pan', bat: true, vrd: true });

    // l'ancien bouton Tranchée (palette Topo) a laissé la place aux réseaux ; TRA + Espace ouvre le dernier réseau
    const topo = await ev(() => { const B = [...document.querySelectorAll('.pal[data-pal="topo"] .pal-body > .tool-btn')].filter(b => b.style.display !== 'none'); cmdBuffer = 'TRA'; runCmdAlias(); const r = { trench: !!document.getElementById('btn-trench'), rows: B.length % 3, tra: /^Réseau /.test(document.getElementById('tm-title').textContent) && !!trEdit.net }; closeTopoModal(); return r; });
    t.eq('palette Topo sans bouton Tranchée (lignes de 3 complètes) ; TRA + Espace ouvre un réseau', topo, { trench: false, rows: 0, tra: true });
    const tracer = () => ev(() => { const b = [...document.querySelectorAll('#topo-modal button')].find(x => x.textContent.trim() === 'Tracer'); if (!b) throw new Error('pas de bouton Tracer'); b.click(); });
    // EU : tracé à la souris (amont → aval), regard Ø1000 à chaque sommet, fil d'eau à 1 % sous la couverture mini
    await H.tool('btn-net-eu');
    const head = await ev(() => ({ titre: document.getElementById('tm-title').textContent, net: trEdit.net, pmin: trEdit.pmin, rm: trEdit.rm, auto: trEdit.rauto }));
    t.eq('EU : le tiroir s\'ouvre réglé (gravitaire 1 %, regard Ø1000 proposé, rien posé d\'office)', head, { titre: 'Réseau EU — Eaux usées', net: 'EU', pmin: 1, rm: 'R1000', auto: false });
    await tracer();
    await H.click(await H.W(0, 0)); await H.click(await H.W(30, 0)); await H.click(await H.W(30, 20)); await H.press('Enter');
    const eu0 = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'EU'); return s ? s.points.filter(q => q.reg).length : null; });
    t.eq('EU : aucun regard posé d\'office', eu0, 0);
    // les regards se posent à la main : ici tous d'un coup (Y › Ouvrage à tous les sommets)
    await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'EU'); selectedShapes = [s]; trEdit = null; netOuvAll(); closeSelectionParamModal(); selectedShapes = []; });
    const eu = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'EU'); if (!s) return null; const L = layers.find(l => l.id === s.layerId);
        return { fe: s.points.map(q => q.z), reg: s.points.filter(q => q.reg).length, calque: L && L.name, mode, rows: trQtyRows(s).filter(r => /Regard|Grillage/.test(r.name)).map(r => r.name.replace(/ \(.*/, '') + ' : ' + (r.pu === 'u' ? r.qp : Math.round(r.ml))) }; });
    t.eq('EU : FE 98,80 → 98,50 → 98,30 (1 % depuis la couverture mini), 3 regards posés, son calque, ses quantités', eu,
        { fe: [98800, 98500, 98300], reg: 3, calque: 'Réseau EU — Eaux usées', mode: 'select-box', rows: ['Regard Ø1000 : 3', 'Grillage avertisseur marron : 50'] });

    // un FE imposé plus bas au 2e regard : l'aval repart de lui
    const imp = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'EU'); s.points[1].feM = 98000; trSync(s); invalidateCache(); const r = s.points.map(q => q.z); delete s.points[1].feM; trSync(s); return r; });
    t.eq('EU : un fil d\'eau imposé à un regard, l\'aval descend à partir de lui', imp, [98800, 98000, 97800]);

    // TÉL : en charge (couverture constante), chambre L2T à chaque sommet, posée dans l'axe du réseau
    await ev(() => { startNet('TEL'); const c = [...document.querySelectorAll('#tr-box input[type=checkbox]')].find(x => /chaque sommet/.test(x.parentElement.textContent)); c.checked = true; c.dispatchEvent(new Event('change')); }); await tracer();
    await H.click(await H.W(0, 26)); await H.click(await H.W(25, 26)); await H.click(await H.W(25, 41)); await H.press('Enter');
    const tel = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'TEL'); return { fe: s.points.map(q => q.z), ouv: s.points.map(q => ouvOf(s, q).m).join(' '), rows: trQtyRows(s).filter(r => /Chambre|Grillage/.test(r.name)).map(r => r.name.replace(/ \(.*/, '') + ' : ' + (r.pu === 'u' ? r.qp : Math.round(r.ml))), tag: netTag(s) }; });
    t.eq('TÉL : profondeur constante, chambre L2T à chaque sommet (case cochée pour ce tracé), grillage vert, libellé « TEL 4 × Ø45 »', tel,
        { fe: [99200, 99200, 99200], ouv: 'L2T L2T L2T', rows: ['Chambre L2T : 3', 'Grillage avertisseur vert : 40'], tag: 'TEL 4 × Ø45' });

    t.eq('la case « à chaque sommet » ne se garde pas : le tracé suivant repart sans ouvrage d\'office', await ev(() => { startNet('TEL'); const r = trEdit.rauto; closeTopoModal(); return r; }), false);
    // un sommet se règle d'un clic : regard de tirage, chambre K1C…
    const dlg = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'TEL'); trVertexDialog(s, 1); const sel = document.getElementById('trv-rm'); const has = !!sel && [...sel.options].some(o => o.value === 'C400');
        sel.value = 'K1C'; sel.dispatchEvent(new Event('change')); [...document.querySelectorAll('#topo-modal button')].find(x => x.textContent.trim() === 'Valider').click();
        return { has, m: s.points[1].regM, n: ouvOf(s, s.points[1]).n }; });
    t.eq('sommet : liste des ouvrages (regards de tirage, chambres) ; K1C choisi et gardé', dlg, { has: true, m: 'K1C', n: 'Chambre K1C' });

    // 3D : caissons des chambres alignés, grillage avertisseur, tubes à la couleur du réseau
    const v3 = await ev(async () => { await open3D(); await new Promise(r => setTimeout(r, 200)); const L = []; V3.root.traverse(o => { if (o.userData && (o.userData.ouv || o.userData.grillage)) L.push(o.userData.ouv || 'G'); }); close3D(); await new Promise(r => setTimeout(r, 200));
        const c = (k) => L.filter(x => x === k).length; return { R1000: c('R1000'), L2T: c('L2T'), K1C: c('K1C'), grillage: c('G') > 0 }; });
    t.eq('3D : 3 regards ronds, 2 chambres L2T et une K1C, grillage avertisseur', v3, { R1000: 3, L2T: 2, K1C: 1, grillage: true });

    // profil en long : graphique + tableau, puis dessin sous le plan avec son cartouche
    const pf = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'EU'); openNetProfile(s); const svg = !!document.querySelector('#tm-body svg'), rows = document.querySelectorAll('#tm-body tbody tr').length;
        [...document.querySelectorAll('#topo-modal button')].find(x => x.textContent.trim() === 'Dessiner dans le plan').click(); const D = shapes.filter(x => x.gen === 'netprofile');
        return { svg, rows, dessin: D.length > 20, pc: D.some(x => x.type === 'text' && /^PC 97,00/.test(x.content)), fe: D.some(x => x.type === 'text' && x.content === '98,50'), pente: D.some(x => x.type === 'text' && x.content === '1,00 %') }; });
    t.eq('profil en long : graphique et tableau (3 sommets), dessiné sous le plan (PC, cotes FE, pentes)', pf, { svg: true, rows: 3, dessin: true, pc: true, fe: true, pente: true });

    // les pastilles FE / T aux sommets : une case les masque (réseau par réseau), elles reviennent en la recochant
    const zl = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'EU'), n = () => { screenTextsToDraw = []; const cx = document.createElement('canvas').getContext('2d'); drawTrench2D(cx, s, '#fff', false, 0, 0, camera.zoom, false); return screenTextsToDraw.filter(t => t.kind === 'detail' && /^FE /.test((t.lines || [])[0] || '')).length; };
        const avant = n(); selectedShapes = [s]; openSelectionParamModal(); const c = [...document.querySelectorAll('#tr-box input[type=checkbox]')].find(x => /cotes aux sommets/.test(x.parentElement.textContent));
        c.checked = false; c.dispatchEvent(new Event('change')); trApplyY(s); selectedShapes = []; closeSelectionParamModal(); const sans = n();
        s.trench.zLab = true; const re = n(); return [avant, sans, re]; });
    t.eq('réseau : la case « Afficher les cotes aux sommets » masque les pastilles FE / T (3 → 0 → 3)', zl, [3, 0, 3]);
    // le volet Y d'un réseau : son nom, changer de réseau le change de calque
    const y = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'TEL'); selectedShapes = [s]; openSelectionParamModal(); const t1 = !!document.querySelector('#selparam-z details') && /Réseau TEL/.test(document.getElementById('selparam-z').textContent);
        netSwitch('BT'); trApplyY(s); const L = layers.find(l => l.id === s.layerId); closeSelectionParamModal(); return { t1, net: s.trench.net, calque: L && L.name }; });
    t.eq('volet Y : chapitre « Réseau TEL » ; passer en BT le range sur le calque BT', y, { t1: true, net: 'BT', calque: 'Réseau BT — Électricité BT' });

    // REVÊTEMENT : pavés tracés à la souris (contour fermé), structure de départ, décaissement, quantités ; l'outil reste prêt
    await H.press('Escape'); await ev(() => { camera.zoom = 14 / mmToWorld(1000); const r = canvas.getBoundingClientRect(); camera.x = 150; camera.y = r.height - 150; draw(); });   // le profil dessiné a recadré la vue
    await H.tool('btn-vrd-rev');
    await ev(() => { const r = document.querySelector('input[name=rv-t][value=PAV]'); r.checked = true; r.dispatchEvent(new Event('change')); });
    await tracer(); for (const [x, y] of [[40, 0], [50, 0], [50, 6], [40, 6], [40, 0]]) await H.click(await H.W(x, y));
    const rv = await ev(() => { const s = shapes.find(x => x.rev); if (!s) return null; const L = layers.find(l => l.id === s.layerId), R = revRows(s), g = (re) => { const r = R.find(x => re.test(x.name)); return r ? +nfr(r.v || r.A, 2).replace(',', '.') : null; };
        return { t: s.rev.t, A: Math.round(revArea(s)), calque: L && L.name, couches: s.struct.layers.map(l => l.mat + ' ' + l.e).join(' / '), dec: g(/Décaissement/), pave: g(/Pavage/), mode, encore: revDraw === 'PAV' }; });
    t.eq('revêtement : pavés 60 m², structure pavés / sable / GNT, décaissement 25,2 m³, son calque, l\'outil reste prêt', rv,
        { t: 'PAV', A: 60, calque: 'Revêtement — Pavés', couches: 'PAVE 8 / SABLE 4 / GNT_0_315 30', dec: 25.2, pave: 4.8, mode: 'poly', encore: true });
    await H.press('Escape');
    // un contour déjà tracé devient un revêtement (sélection), puis change de sorte dans Y
    const rs = await ev(() => { const m = mmToWorld(1000), c = { type: 'poly', layerId: 'layer-0', open: false, points: [[55, 0], [60, 0], [60, 4], [55, 4]].map(([x, y]) => ({ x: x * m, y: -y * m })) }; shapes.push(c); selectedShapes = [c]; startRev();
        const b = [...document.querySelectorAll('#topo-modal button')].find(x => /Appliquer aux 1 contour/.test(x.textContent)); if (!b) return 'pas de bouton'; b.click(); const a = c.rev && c.rev.t;
        selectedShapes = [c]; revSetType('EV'); closeSelectionParamModal(); return [a, c.rev.t, c.struct.layers.map(l => l.mat).join(','), (layers.find(l => l.id === c.layerId) || {}).name]; });
    t.eq('revêtement depuis la sélection (la dernière sorte choisie), puis changé en espace vert (structure et calque suivent)', rs, ['PAV', 'EV', 'TERRE VEGETALE', 'Revêtement — Espace vert']);

    // BORDURE T2 le long d'une ligne : 10 ml, semelle béton, Entrée quitte l'outil
    await H.tool('btn-vrd-bord'); await tracer(); await H.click(await H.W(40, 10)); await H.click(await H.W(50, 10)); await H.press('Enter');
    const bd = await ev(() => { const s = shapes.find(x => x.bord); if (!s) return null; const R = bordRows(s); return { t: s.bord.t, ml: +nfr(shapeLengthM(s), 2).replace(',', '.'), rows: R.map(r => r.name + ' : ' + (r.pu === 'ml' ? nfr(r.ml, 2) + ' ml' : nfr(r.v, 3) + ' m³')), mode }; });
    t.eq('bordure T2 : 10 ml et 0,525 m³ de béton de fondation ; Entrée quitte l\'outil', bd, { t: 'T2', ml: 10, rows: ['Bordure T2 (15 × 25 cm) : 10,00 ml', 'Béton de fondation des bordures : 0,525 m³'], mode: 'select-box' });

    // Σ Métré et 3D
    const mq = await ev(async () => { const Q = metreQuant(), n = (re) => Q.rows.filter(r => re.test(r.name)).length;
        await open3D(); await new Promise(r => setTimeout(r, 200)); let rv = 0, bo = 0; V3.root.traverse(o => { if (o.userData && o.userData.rev) rv++; if (o.userData && o.userData.bord) bo++; }); close3D(); await new Promise(r => setTimeout(r, 200));
        return { rev: n(/^Revêtements : /) > 0, bord: n(/^Bordures : Bordure T2/), r3: rv, b3: bo }; });
    t.eq('Σ Métré : revêtements et bordures comptés ; en 3D 2 revêtements et 10 éléments de bordure', mq, { rev: true, bord: 1, r3: 2, b3: 10 });

    // PANNEAUX : catalogue, pose en 2 clics (pied puis côté regardé), valeur écrite, comptés, en 3D, gardés dans le DXF
    await H.tool('btn-vrd-pan');
    const cat = await ev(() => ({ n: document.querySelectorAll('.sg-cell').length, img: !!document.querySelector('.sg-cell img[src^="data:image/png"]') }));
    await ev(() => { signPick('B14'); document.getElementById('sg-v').value = '30'; [...document.querySelectorAll('#topo-modal button')].find(x => x.textContent.trim() === 'Poser').click(); });
    await H.click(await H.W(30, 20)); await H.click(await H.W(30, 25));
    await ev(() => { signPick && (signCur.c = 'AB4'); }); await H.click(await H.W(36, 20)); await H.click(await H.W(40, 20)); await H.press('Escape');
    const sg = await ev(() => { const S = shapes.filter(x => x.sign); return { cat: S.map(x => x.sign.c + (x.sign.v ? ' ' + x.sign.v : '')).join(' / '), a: S.map(x => Math.round(-x.sign.a * 180 / Math.PI)), mode,
        rows: metreQuant().rows.filter(r => /^Panneaux/.test(r.name)).map(r => r.name.replace(/ — .*/, '') + ' : ' + r.qp) }; });
    t.eq('panneaux : catalogue en vignettes ; B14 « 30 » regardant vers le haut, stop vers la droite ; comptés par code', [cat, sg],
        [{ n: 25, img: true }, { cat: 'B14 30 / AB4', a: [90, 0], mode: 'select-box', rows: ['Panneaux : AB4 : 1', 'Panneaux : B14 30 : 1'] }]);
    const s3 = await ev(async () => { await open3D(); await new Promise(r => setTimeout(r, 200)); const L = []; V3.root.traverse(o => { if (o.userData && o.userData.signFace) L.push(o.userData.signFace); }); close3D(); await new Promise(r => setTimeout(r, 200)); return L.sort().join(' '); });
    t.eq('3D : chaque panneau a sa face peinte et son dos', s3, 'AB4 B14 dos dos');
    const dx = await ev(async () => { const txt = exportDXF(); const keep = shapes; const ok = await loadFileObject(new File([txt], 'vrd.dxf'), 'vrd.dxf'); await new Promise(r => setTimeout(r, 300));
        const r = { sign: shapes.filter(x => x.sign).map(x => x.sign.c + (x.sign.v || '')).sort().join(','), rev: shapes.filter(x => x.rev).map(x => x.rev.t + ':' + (x.struct ? x.struct.layers.length : 0)).sort().join(','), bord: shapes.filter(x => x.bord).map(x => x.bord.t).join(','),
            net: shapes.filter(x => x.trench && x.trench.net).map(x => x.trench.net + ':' + x.points.filter(q => q.reg).length).sort().join(',') }; return r; });
    t.eq('DXF : réseaux, revêtements, bordures et panneaux gardent leurs réglages', dx, { sign: 'AB4,B1430', rev: 'EV:1,PAV:3', bord: 'T2', net: 'BT:3,EU:3' });
} };
