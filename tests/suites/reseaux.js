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
    t.eq('palette VRD : 9 réseaux en lignes de 3, repliée en Bâtiment, dépliée en VRD', pal, { n: 9, rows: 0, ids: 'eu ep aep di arr gaz bt tel ecl', bat: true, vrd: true });

    const tracer = () => ev(() => { const b = [...document.querySelectorAll('#topo-modal button')].find(x => x.textContent.trim() === 'Tracer'); if (!b) throw new Error('pas de bouton Tracer'); b.click(); });
    // EU : tracé à la souris (amont → aval), regard Ø1000 à chaque sommet, fil d'eau à 1 % sous la couverture mini
    await H.tool('btn-net-eu');
    const head = await ev(() => ({ titre: document.getElementById('tm-title').textContent, net: trEdit.net, pmin: trEdit.pmin, rm: trEdit.rm, auto: trEdit.rauto }));
    t.eq('EU : le tiroir s\'ouvre réglé (gravitaire 1 %, regard Ø1000 à chaque sommet)', head, { titre: 'Réseau EU — Eaux usées', net: 'EU', pmin: 1, rm: 'R1000', auto: true });
    await tracer();
    await H.click(await H.W(0, 0)); await H.click(await H.W(30, 0)); await H.click(await H.W(30, 20)); await H.press('Enter');
    const eu = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'EU'); if (!s) return null; const L = layers.find(l => l.id === s.layerId);
        return { fe: s.points.map(q => q.z), reg: s.points.filter(q => q.reg).length, calque: L && L.name, mode, rows: trQtyRows(s).filter(r => /Regard|Grillage/.test(r.name)).map(r => r.name.replace(/ \(.*/, '') + ' : ' + (r.pu === 'u' ? r.qp : Math.round(r.ml))) }; });
    t.eq('EU : FE 98,80 → 98,50 → 98,30 (1 % depuis la couverture mini), 3 regards, son calque, ses quantités', eu,
        { fe: [98800, 98500, 98300], reg: 3, calque: 'Réseau EU — Eaux usées', mode: 'select-box', rows: ['Regard Ø1000 : 3', 'Grillage avertisseur marron : 50'] });

    // un FE imposé plus bas au 2e regard : l'aval repart de lui
    const imp = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'EU'); s.points[1].feM = 98000; trSync(s); invalidateCache(); const r = s.points.map(q => q.z); delete s.points[1].feM; trSync(s); return r; });
    t.eq('EU : un fil d\'eau imposé à un regard, l\'aval descend à partir de lui', imp, [98800, 98000, 97800]);

    // TÉL : en charge (couverture constante), chambre L2T à chaque sommet, posée dans l'axe du réseau
    await ev(() => startNet('TEL')); await tracer();
    await H.click(await H.W(0, 26)); await H.click(await H.W(25, 26)); await H.click(await H.W(25, 41)); await H.press('Enter');
    const tel = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'TEL'); return { fe: s.points.map(q => q.z), ouv: s.points.map(q => ouvOf(s, q).m).join(' '), rows: trQtyRows(s).filter(r => /Chambre|Grillage/.test(r.name)).map(r => r.name.replace(/ \(.*/, '') + ' : ' + (r.pu === 'u' ? r.qp : Math.round(r.ml))), tag: netTag(s) }; });
    t.eq('TÉL : profondeur constante, chambre L2T à chaque sommet, grillage vert, libellé « TEL 4 × Ø45 »', tel,
        { fe: [99200, 99200, 99200], ouv: 'L2T L2T L2T', rows: ['Chambre L2T : 3', 'Grillage avertisseur vert : 40'], tag: 'TEL 4 × Ø45' });

    // un sommet se règle d'un clic : regard de tirage, chambre K1C…
    const dlg = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'TEL'); trVertexDialog(s, 1); const sel = document.getElementById('trv-rm'); const has = !!sel && [...sel.options].some(o => o.value === 'C400');
        sel.value = 'K1C'; sel.dispatchEvent(new Event('change')); [...document.querySelectorAll('#topo-modal button')].find(x => x.textContent.trim() === 'Valider').click();
        return { has, m: s.points[1].regM, n: ouvOf(s, s.points[1]).n }; });
    t.eq('sommet : liste des ouvrages (regards de tirage, chambres) ; K1C choisi et gardé', dlg, { has: true, m: 'K1C', n: 'Chambre K1C' });

    // 3D : caissons des chambres alignés, grillage avertisseur, tubes à la couleur du réseau
    const v3 = await ev(async () => { toggle3D(); await new Promise(r => setTimeout(r, 600)); const L = []; V3.root.traverse(o => { if (o.userData && (o.userData.ouv || o.userData.grillage)) L.push(o.userData.ouv || 'G'); }); toggle3D(); await new Promise(r => setTimeout(r, 200));
        const c = (k) => L.filter(x => x === k).length; return { R1000: c('R1000'), L2T: c('L2T'), K1C: c('K1C'), grillage: c('G') > 0 }; });
    t.eq('3D : 3 regards ronds, 2 chambres L2T et une K1C, grillage avertisseur', v3, { R1000: 3, L2T: 2, K1C: 1, grillage: true });

    // profil en long : graphique + tableau, puis dessin sous le plan avec son cartouche
    const pf = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'EU'); openNetProfile(s); const svg = !!document.querySelector('#tm-body svg'), rows = document.querySelectorAll('#tm-body tbody tr').length;
        [...document.querySelectorAll('#topo-modal button')].find(x => x.textContent.trim() === 'Dessiner dans le plan').click(); const D = shapes.filter(x => x.gen === 'netprofile');
        return { svg, rows, dessin: D.length > 20, pc: D.some(x => x.type === 'text' && /^PC 97,00/.test(x.content)), fe: D.some(x => x.type === 'text' && x.content === '98,50'), pente: D.some(x => x.type === 'text' && x.content === '1,00 %') }; });
    t.eq('profil en long : graphique et tableau (3 sommets), dessiné sous le plan (PC, cotes FE, pentes)', pf, { svg: true, rows: 3, dessin: true, pc: true, fe: true, pente: true });

    // le volet Y d'un réseau : son nom, changer de réseau le change de calque
    const y = await ev(() => { const s = shapes.find(x => x.trench && x.trench.net === 'TEL'); selectedShapes = [s]; openSelectionParamModal(); const t1 = !!document.querySelector('#selparam-z details') && /Réseau TEL/.test(document.getElementById('selparam-z').textContent);
        netSwitch('BT'); trApplyY(s); const L = layers.find(l => l.id === s.layerId); closeSelectionParamModal(); return { t1, net: s.trench.net, calque: L && L.name }; });
    t.eq('volet Y : chapitre « Réseau TEL » ; passer en BT le range sur le calque BT', y, { t1: true, net: 'BT', calque: 'Réseau BT — Électricité BT' });
} };
