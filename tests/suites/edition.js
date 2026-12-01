// Outils d'édition, à la souris et au clavier : chaque test part d'objets posés en mètres.
module.exports = { name: 'edition', run: async (H, t) => {
    const { p, ev } = H;
    await H.blank(14);
    // pose d'objets (mètres, Y vers le haut) ; renvoie leur index
    const mk = (o) => ev(o => { const W = v => mmToWorld(v * 1000), s = Object.assign({ layerId: activeLayerId }, o);
        if (s.type === 'line') Object.assign(s, { x1: W(o.x1), y1: -W(o.y1), x2: W(o.x2), y2: -W(o.y2) });
        if (s.type === 'poly') s.points = o.pts.map(([x, y]) => ({ x: W(x), y: -W(y) }));
        if (s.type === 'circle') Object.assign(s, { x: W(o.x), y: -W(o.y), r: W(o.r) });
        delete s.pts; shapes.push(s); saveState(); draw(); return shapes.length - 1; }, o);
    const M = (i) => ev(i => { const s = shapes.at(i), m = v => +(worldToMm(v) / 1000).toFixed(4); if (!s) return null;
        if (s.type === 'line') return [m(s.x1), -m(s.y1), m(s.x2), -m(s.y2)];
        if (s.type === 'poly') return s.points.map(q => [m(q.x), -m(q.y)]);
        if (s.type === 'circle' || s.type === 'arc') return [m(s.x), -m(s.y), m(s.r)];
        return s.type; }, i);
    const N = () => ev(() => shapes.length);
    const reset = async () => { await H.press('Escape'); await H.press('Escape'); await ev(() => { setMode('select-box'); selectedShapes = []; draw(); }); };
    const pick = async (x, y) => { await ev(() => setMode('select-box')); await H.click(await H.W(x, y)); };
    const near = (a, b, tol) => JSON.stringify(a) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= (tol || 1e-3));

    // déplacer : point de base + destination
    let i = await mk({ type: 'line', x1: 0, y1: 0, x2: 4, y2: 0 });
    await pick(2, 0); await H.tool('btn-move'); await H.click(await H.W(0, 0)); await H.click(await H.W(1, 1)); await reset();
    t.ok('déplacer par deux clics', near(await M(i), [1, 1, 5, 1]), JSON.stringify(await M(i)));
    // déplacer : ΔX Espace ΔY Espace
    await pick(3, 1); await H.tool('btn-move'); await H.key('2 3 '); await reset();
    t.ok('déplacer de ΔX 2, ΔY 3 tapés', near(await M(i), [3, 4, 7, 4]), JSON.stringify(await M(i)));

    // copier : l'original reste
    let n = await N(); await pick(5, 4); await H.tool('btn-copy'); await H.click(await H.W(3, 4)); await H.click(await H.W(3, 6)); await H.press('Space'); await reset();
    t.ok('copier : une copie de plus, original en place', (await N()) === n + 1 && near(await M(i), [3, 4, 7, 4]) && near(await M(-1), [3, 6, 7, 6]), JSON.stringify(await M(-1)));

    // rotation de 90° autour d'un coin
    i = await mk({ type: 'poly', pts: [[10, 0], [14, 0], [14, 2], [10, 2]] });
    await pick(12, 0); await H.tool('btn-rotate'); await H.click(await H.W(10, 0)); await H.key('90 '); await reset();
    const r = await M(i); t.ok('rotation de 90° autour du coin', r && r.some(q => near(q, [10, 4])) && r.some(q => near(q, [8, 0])), JSON.stringify(r));

    // miroir : axe vertical, Espace garde l'original
    n = await N(); i = await mk({ type: 'line', x1: 20, y1: 0, x2: 22, y2: 2 });
    await pick(21, 1); await H.tool('btn-mirror'); await H.click(await H.W(24, 0)); await H.click(await H.W(24, 5)); await H.press('Space'); await reset();
    t.ok('copie miroir d\'axe vertical', (await N()) === n + 2 && near(await M(-1), [28, 0, 26, 2]), JSON.stringify(await M(-1)));

    // décaler une droite de 1 m vers le haut
    n = await N(); i = await mk({ type: 'line', x1: 0, y1: 10, x2: 6, y2: 10 });
    await ev(() => setMode('select-box')); await H.tool('btn-offset'); await H.key('1 '); await H.click(await H.W(3, 10)); await H.click(await H.W(3, 12)); await reset();
    t.ok('décaler de 1 m', (await N()) === n + 2 && near(await M(-1), [0, 11, 6, 11]), JSON.stringify(await M(-1)));
    // décaler une polyligne (rectangle) vers l'extérieur
    n = await N(); i = await mk({ type: 'poly', pts: [[30, 0], [34, 0], [34, 3], [30, 3]] });
    await H.tool('btn-offset'); await H.key('0.5 '); await H.click(await H.W(32, 0)); await H.click(await H.W(32, -2)); await reset();
    { const q = await M(-1); t.ok('décaler un rectangle de 0,5 m vers l\'extérieur', (await N()) === n + 2 && Array.isArray(q) && q.some(z => near(z, [29.5, -0.5])) && q.some(z => near(z, [34.5, 3.5])), JSON.stringify(q)); }

    // ajuster : on coupe le bout droit d'une droite au ras d'une autre
    const h = await mk({ type: 'line', x1: 0, y1: 20, x2: 10, y2: 20 }); await mk({ type: 'line', x1: 5, y1: 18, x2: 5, y2: 22 });
    await ev(() => setMode('select-box')); await H.tool('btn-trim'); await H.click(await H.W(8, 20)); await reset();
    { const all = await ev(() => shapes.filter(s => s.type === 'line').map(s => [s.x1, s.y1, s.x2, s.y2].map((v, k) => +((k % 2 ? -1 : 1) * worldToMm(v) / 1000).toFixed(3))));
      t.ok('ajuster au ras de la droite qui croise', all.some(q => near(q, [0, 20, 5, 20]) || near(q, [5, 20, 0, 20])) && !all.some(q => near(q, [0, 20, 10, 20])), JSON.stringify(all.filter(q => q[1] === 20 || q[3] === 20))); }

    // prolonger jusqu'à une limite
    i = await mk({ type: 'line', x1: 0, y1: 30, x2: 3, y2: 30 }); await mk({ type: 'line', x1: 6, y1: 28, x2: 6, y2: 32 });
    await H.tool('btn-extend'); await H.click(await H.W(2.8, 30)); await reset();
    { const all = await ev(() => shapes.filter(s => s.type === 'line').map(s => [s.x1, s.y1, s.x2, s.y2].map((v, k) => +((k % 2 ? -1 : 1) * worldToMm(v) / 1000).toFixed(3))));
      t.ok('prolonger jusqu\'à la limite', all.some(q => near(q, [0, 30, 6, 30])), JSON.stringify(all.filter(q => q[1] === 30))); }

    // agrandir : facteur tapé puis point de base
    i = await mk({ type: 'circle', x: 40, y: 10, r: 1 });
    await pick(41, 10); await H.tool('btn-scale-up'); await H.key('2 '); await H.click(await H.W(40, 10)); await reset();
    { const c = await M(i); t.ok('agrandir ×2 autour du centre', c && near(c, [40, 10, 2]), JSON.stringify(c)); }

    // arrondir deux droites en angle, rayon 1 m
    n = await N(); await mk({ type: 'line', x1: 0, y1: 40, x2: 5, y2: 40 }); await mk({ type: 'line', x1: 5, y1: 40, x2: 5, y2: 45 });
    await H.tool('btn-fillet'); await H.click(await H.W(2, 40)); await H.click(await H.W(5, 43)); await H.key('1 '); await reset();
    { const arcs = await ev(() => shapes.filter(s => s.type === 'arc').map(s => +(worldToMm(s.r) / 1000).toFixed(3)));
      t.ok('arrondi de rayon 1 m', arcs.includes(1), JSON.stringify(arcs)); }

    // joindre deux polylignes bout à bout
    await mk({ type: 'poly', open: true, pts: [[50, 0], [52, 0]] }); await mk({ type: 'poly', open: true, pts: [[52, 0], [52, 2]] });
    n = await N(); await ev(() => { selectedShapes = shapes.slice(-2); draw(); }); await H.tool('btn-join'); await reset();
    { const q = await M(-1); t.ok('joindre deux polylignes', (await N()) === n - 1 && Array.isArray(q) && q.length === 3, JSON.stringify(q)); }

    // réseau en grille : 3 colonnes × 2 lignes, écarts 3 et 2 m
    await mk({ type: 'circle', x: 60, y: 0, r: 0.5 }); n = await N();
    await pick(60.5, 0); await H.tool('btn-array'); await H.wait(300);
    await ev(() => { const v = { 'ar-nx': '3', 'ar-ny': '2', 'ar-dx': '3', 'ar-dy': '2' }; for (const k in v) { const e = document.getElementById(k); e.value = v[k]; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } t2ArrRead(); });
    await ev(() => [...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.trim() === 'Créer').click()); await reset();
    { const c = await ev(() => shapes.filter(s => s.type === 'circle').map(s => [+(worldToMm(s.x) / 1000).toFixed(2), +(-worldToMm(s.y) / 1000).toFixed(2)]).filter(q => q[0] >= 59));
      t.ok('réseau 3 × 2 : 5 copies aux bons écarts', (await N()) === n + 5 && c.some(q => near(q, [66, 2])) && c.some(q => near(q, [63, 0])), JSON.stringify(c)); }

    // diviser une droite de 10 m en 4 parts égales, repères aux deux bouts
    await mk({ type: 'line', x1: 0, y1: -5, x2: 10, y2: -5 }); n = await ev(() => shapes.filter(s => s.type === 'point').length);
    await H.tool('btn-divide'); await H.click(await H.W(5, -5)); await H.wait(300);
    await ev(() => { t2.div.mode = 'n'; t2DivPanel(); }); await H.wait(100);
    await ev(() => { const e = document.getElementById('dv-n'); e.value = '4'; e.dispatchEvent(new Event('input', { bubbles: true })); const en = document.getElementById('dv-end'); en.checked = true; t2DivRead(); t2DivApply(); }); await reset();
    { const pts = await ev(() => shapes.filter(s => s.type === 'point').map(s => +(worldToMm(s.x) / 1000).toFixed(2)).sort((a, b) => a - b));
      t.ok('diviser en 4 : 5 repères tous les 2,50 m', pts.length === n + 5 && [0, 2.5, 5, 7.5, 10].every(x => pts.includes(x)), JSON.stringify(pts)); }

    // couper au point : une droite devient deux
    n = await N(); await mk({ type: 'line', x1: 70, y1: 10, x2: 78, y2: 10 });
    await H.tool('btn-break'); await H.click(await H.W(73, 10)); await reset();
    { const all = await ev(() => shapes.filter(s => s.type === 'line').map(s => [s.x1, s.y1, s.x2, s.y2].map((v, k) => +((k % 2 ? -1 : 1) * worldToMm(v) / 1000).toFixed(2))).filter(q => q[0] >= 70 && q[1] === 10 && q[3] === 10));
      t.ok('couper au point : deux morceaux de 3 et 5 m', all.length === 2 && all.map(q => Math.abs(q[2] - q[0])).sort().join() === '3,5', JSON.stringify(all)); }

    // chanfrein de 1 m entre deux droites en angle
    n = await N(); await mk({ type: 'line', x1: 70, y1: 20, x2: 75, y2: 20 }); await mk({ type: 'line', x1: 75, y1: 20, x2: 75, y2: 25 });
    await H.tool('btn-chamfer'); await H.click(await H.W(72, 20)); await H.click(await H.W(75, 23)); await H.key('1 '); await reset();
    { const all = await ev(() => shapes.filter(s => s.type === 'line').map(s => [s.x1, s.y1, s.x2, s.y2].map((v, k) => +((k % 2 ? -1 : 1) * worldToMm(v) / 1000).toFixed(2))));
      t.ok('chanfrein : pan coupé de 1 m sur chaque droite', all.some(q => (near(q, [74, 20, 75, 21], 0.01) || near(q, [75, 21, 74, 20], 0.01))), JSON.stringify(all.filter(q => q[0] >= 70 && q[1] >= 20))); }

    // sélection par fenêtre : vers la droite (rose) = objets entièrement dedans ; vers la gauche (verte) = tout ce qu'elle touche
    await ev(() => { shapes = []; selectedShapes = []; saveState(); draw(); });
    await mk({ type: 'line', x1: 2, y1: 22, x2: 12, y2: 22 }); await mk({ type: 'circle', x: 6, y: 26, r: 1 }); await mk({ type: 'poly', pts: [[20, 20], [30, 20], [30, 28], [20, 28]] });
    const win = async (a, b) => { await ev(() => { setMode('select-box'); selectedShapes = []; draw(); }); const A = await H.W(...a), B = await H.W(...b);
        await H.click(A); await p.mouse.move((A.x + B.x) / 2, (A.y + B.y) / 2, { steps: 4 }); await H.click(B); await H.wait(150);
        return ev(() => selectedShapes.map(s => s.type).sort().join(',')); };
    t.eq('fenêtre vers la droite : seul le cercle entièrement dedans', await win([4, 24], [9, 29]), 'circle');
    t.eq('capture vers la gauche : le cercle, la droite qu\'elle touche et le rectangle qu\'elle traverse', await win([24, 29], [4, 21]), 'circle,line,poly');
    await reset();

    // supprimer la sélection
    await mk({ type: 'poly', open: true, pts: [[50, 0], [52, 0]] }); n = await N(); await pick(51, 0); await H.press('Delete'); await reset();
    t.ok('Suppr efface l\'objet sélectionné', (await N()) === n - 1);

    // volets : paragraphe long réduit à 2 lignes avec « plus ▾ », accroches en cartes avec leur icône, onglets du volet Y avec leur nom, courbes de niveau en rangées alignées
    const vu = await ev(async () => { const long = 'Texte d\'aide volontairement long pour vérifier le repli. '.repeat(8); openTopoModal('Essai', MF.hint(long), [['Fermer', closeTopoModal, true]]);
        const hOk = () => { const h = [...document.querySelectorAll('#tm-body .mf-hint')].find(x => x.title); return !!h && h.textContent.length < h.title.length; }; for (let w = 0; w < 30 && !hOk(); w++) await new Promise(r => setTimeout(r, 100));   /* le résumé se fait après l'affichage */ const h = [...document.querySelectorAll('#tm-body .mf-hint')].find(x => x.title), c0 = !!h && h.textContent.length < h.title.length && /…$/.test(h.textContent); closeTopoModal();
        openSnapModal(); const ic = [...document.querySelectorAll('#snap-modal .sn-ic svg')].length, cards = document.querySelectorAll('#snap-modal .sn-card').length; closeSnapModal();
        const m = mmToWorld(1000); shapes.push({ type: 'point', layerId: 'layer-0', x: 0, y: 0, z: 100000 }, { type: 'point', layerId: 'layer-0', x: 10 * m, y: 0, z: 101000 }, { type: 'point', layerId: 'layer-0', x: 0, y: 10 * m, z: 102000 }); tinCache = null;
        openContoursDialog(); const rows = !!document.querySelector('#tm-body .mf-row #ct-eq') && !!document.querySelector('#tm-body .mf-fig svg'); closeTopoModal();
        selectedShapes = [shapes[shapes.length - 1]]; openSelectionParamModal(); await new Promise(r => setTimeout(r, 100)); const lab = [...document.querySelectorAll('#sp-strip button small')].map(x => x.textContent).filter(Boolean).length > 0; closeSelectionParamModal();
        shapes.splice(-3, 3); selectedShapes = []; tinCache = null; invalidateCache(); draw();
        return { clamp: c0, ic, cards, rows, lab }; });
    t.eq('volets : paragraphe long réduit à sa première phrase (texte complet au survol), accroches en cartes illustrées, courbes de niveau alignées, onglets nommés', vu, { clamp: true, ic: 7, cards: 7, rows: true, lab: true });
    // volume (dalle, poteau…) : dessous et dessus sur un schéma ; taper le dessus recale la base, épaisseur gardée
    const dz = await ev(async () => { const keepS = shapes; shapes = []; const m = mmToWorld(1000), D = { type: 'poly', layerId: activeLayerId, points: [[0, 0], [10, 0], [10, 8], [0, 8]].map(([x, y]) => ({ x: x * m, y: -y * m, z: 1020900 })), solid: { kind: 'box', H: 200 }, zk: 1, name: 'Dalle' };
        shapes.push(D); saveState(); selectedShapes = [D]; openSelectionParamModal(); await new Promise(r => setTimeout(r, 300));
        const T = document.getElementById('sp-ztop'), d = document.querySelector('#selparam-modal details[data-k=solz]'), r = { fig: !!d && !!d.querySelector('.sp-dia') && d.querySelector('.sp-dia').contains(T), top0: T && T.value === '1021,10' };
        T.value = '1021,50'; T.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 700)); r.base = D.points.every(q => q.z === 1021300) && D.solid.H === 200;
        const B = document.getElementById('sp-zall'); B.value = '1020,00'; B.dispatchEvent(new Event('input', { bubbles: true })); r.sync = T.value === '1020,20';
        spCancel(); selectedShapes = []; shapes = keepS; invalidateCache(); saveState(); draw(); return r; });
    t.eq('volume : cotes du dessous et du dessus sur le schéma, le dessus tapé recale la base (épaisseur gardée)', dz, { fig: true, top0: true, base: true, sync: true });
    // grille : bouton à part, à côté des blocs ; présentation : dans la rosace (comme l'œil de la 3D), plus dans l'en-tête ; pastilles allumées remplies et cerclées
    const gp = await ev(async () => { const r = {}, g = document.getElementById('btn-grid'), bl = document.getElementById('btn-blocks').closest('.tool-group'); r.place = !!g && g.closest('.tool-group') !== bl && g.closest('.tool-group') === bl.nextElementSibling;
        const g0 = showGrid; g.click(); r.grid = showGrid === !g0 && (g.querySelector('.grid-off').style.display === (showGrid ? 'none' : '')); g.click(); r.back = showGrid === g0 && g.style.borderColor !== '';
        r.header = getComputedStyle(document.getElementById('btn-layout')).display === 'none'; r.noGridInRose = ![...document.querySelectorAll('#rose-svg g[onclick]')].some(x => /toggleGrid/.test(x.getAttribute('onclick')));
        const pres = () => [...document.querySelectorAll('#rose-svg g[onclick]')].find(x => /toggleLayout/.test(x.getAttribute('onclick'))); r.btn = !!pres();
        pres().dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise(res => setTimeout(res, 100)); r.on = layoutOn && pres().querySelector('circle').getAttribute('stroke') === '#bef264';
        pres().dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise(res => setTimeout(res, 100)); r.off = !layoutOn && pres().querySelector('circle').getAttribute('stroke') === '#e5e7eb'; return r; });
    t.eq('grille : bouton à côté des blocs ; présentation : pastille de la rosace (allumée en vert), plus dans l\'en-tête', gp, { place: true, grid: true, back: true, header: true, noGridInRose: true, btn: true, on: true, off: true });
    // métier : palettes utiles dépliées, les autres repliées (jamais retirées), bouton allumé rempli et cerclé, mémorisé
    const mt = await ev(() => { const cl = (id) => document.querySelector('.pal[data-pal="' + id + '"]').classList.contains('closed'), on = (m) => document.querySelector('#metier-bar [data-m="' + m + '"]').style.borderColor === 'rgb(190, 242, 100)', r = {};
        setMetier('vrd'); r.vrd = !cl('topo') && cl('model') && !cl('nomo') && on('vrd') && !on('bat'); setMetier('bat'); r.bat = cl('topo') && !cl('model') && on('bat'); let st = null; try { st = localStorage.getItem('momocad-metier'); } catch (e) {} r.saved = st === 'bat';
        setMetier('tout'); r.tout = ['modif', 'dessin', 'model', 'topo', 'nomo'].every(id => !cl(id)) && on('tout'); r.allThere = document.querySelectorAll('.pal .tool-btn').length > 40; return r; });
    t.eq('métier (Tout / Bât. / VRD) : palettes utiles dépliées, les autres repliées, mémorisé', mt, { vrd: true, bat: true, saved: true, tout: true, allThere: true });
    // CALER SUR UNE RÉFÉRENCE (à la souris) : un trait de l'objet vient sur le trait voulu — longueur ET angle ; ÉTIRER : un seul sens
    const mkR = () => ev(() => { const m = mmToWorld(1000); shapes = [{ type: 'poly', layerId: 'layer-0', closed: true, points: [[0, 0], [2, 0], [2, 1], [0, 1]].map(([x, y]) => ({ x: x * m, y: -y * m })) }]; selectedShapes = []; camera.zoom = 1; camera.x = 0; camera.y = 0;
        const t = { type: 'poly', layerId: 'layer-0', points: [{ x: -2 * m, y: 2 * m }, { x: 14 * m, y: -12 * m }] }; shapes.push(t); zoomExtents(); shapes.pop(); selectedShapes = [shapes[0]]; invalidateCache(); draw(); });
    const ptsM = () => ev(() => { const m = mmToWorld(1000); return shapes[0].points.map(p => [+(p.x / m).toFixed(3), +(-p.y / m).toFixed(3)]); });
    await mkR(); await H.tool('btn-align'); const st0 = await ev(() => mode + ':' + t2.al.step);
    for (const [x, y] of [[0, 0], [2, 0], [10, 5], [10, 9]]) await H.click(await H.W(x, y));
    const cal = (await ptsM()).map(q => q.map(v => Math.round(v * 10) / 10));   /* clics sur des points libres : au pixel près */
    t.eq('caler sur une référence : le trait 0→2 m posé sur le trait voulu de 4 m vertical (déplacé, tourné de 90°, échelle × 2)', { st0, cal }, { st0: 'align:1', cal: [[10, 5], [10, 9], [8, 9], [8, 5]] });
    // ÉCHELLE : un seul bouton ; « /4 » divise, « 0,5 » réduit
    await mkR(); await H.tool('btn-scale-up'); await p.keyboard.type('/4'); await p.keyboard.press('Space'); await p.waitForTimeout(150);
    const sc = (await ptsM()).map(q => q.map(v => Math.round(v * 1000) / 1000)), one = await ev(() => !document.getElementById('btn-scale-down') && !document.getElementById('btn-align-st'));
    t.ok('échelle : un seul bouton, « /4 » + Espace divise par 4', one && Math.abs(sc[1][0] - sc[0][0] - 0.5) < 1e-3 && Math.abs(sc[2][1] - sc[1][1] - 0.25) < 1e-3, JSON.stringify(sc));
    // RETENDRE : 4 clous (3 coins posés, 1 tiré) : chaque clou tombe pile, la toile se déforme entre eux
    await mkR(); await H.tool('btn-warp'); const wp0 = await ev(() => mode + ':' + t2.wp.step);
    for (const [x, y] of [[0, 0], [10, 5], [2, 0], [14, 5], [0, 1], [10, 7]]) await H.click(await H.W(x, y));
    await H.click(await H.W(2, 1)); await H.click(await H.W(15, 8)); const wmsg = await ev(() => wpMsg()); await p.keyboard.press('Space'); await p.waitForTimeout(200);
    const wr = (await ptsM()).map(q => q.map(v => Math.round(v * 10) / 10));
    t.eq('retendre : 4 clous à la souris, chaque coin tombe sur son clou (le 4e tiré hors du parallélogramme)', { wp0, n: /4 clous/.test(wmsg), wr }, { wp0: 'warp:1', n: true, wr: [[10, 5], [14, 5], [15, 8], [10, 7]] });
    const wq = await ev(() => { const F = wpFn([{ a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }, { a: { x: 10, y: 0 }, b: { x: 21, y: 1 } }, { a: { x: 0, y: 10 }, b: { x: 1, y: 21 } }]), q = F(5, 5);   /* 3 clous = transformation affine exacte */
        const id = 'vt1'; vecStore[id] = vecMake(100, 100, [{ p: [[0, 0], [100, 0], [100, 100]], c: 0 }]); const s = { type: 'pdfvec', x: 50, y: 50, w: 100, h: 100, rot: 0, vecId: id }; wpVec(s, (x, y) => ({ x: x * 2, y })); const v = vecStore[s.vecId], m = vecM(s), e = vecW(m, v.xy[2], v.xy[3]);
        return [q.x, q.y, s.vecId !== id, e.x, e.y].map(v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v); });
    t.eq('retendre : 3 clous = affine exacte ; un plan PDF vectoriel suit point par point (l\'ancien gardé pour annuler)', wq, [11, 11, true, 200, 0]);
    const wi = await ev(async () => { const cv = document.createElement('canvas'); cv.width = 40; cv.height = 20; const g = cv.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, 20, 20); g.fillStyle = '#00f'; g.fillRect(20, 0, 20, 20);
        basemapStore.wt = cv.toDataURL(); bmImg('wt'); for (let i = 0; i < 50 && !bmImg('wt'); i++) await new Promise(r => setTimeout(r, 20));
        const s = { type: 'bgimage', x: 20, y: 10, w: 40, h: 20, rot: 0, mapId: 'wt', pdfTopo: { t: [] } }, ok = wpImg(s, (x, y) => ({ x: x + x * y / 20, y }));   /* le bas de l'image s'étire vers la droite */
        const im = bmImg(s.mapId) || await new Promise(r => { const I = new Image(); I.onload = () => r(I); I.src = basemapStore[s.mapId]; }), c2 = document.createElement('canvas'); c2.width = im.naturalWidth; c2.height = im.naturalHeight; c2.getContext('2d').drawImage(im, 0, 0);
        const px = (x, y) => Array.from(c2.getContext('2d').getImageData(Math.round((x - (s.x - s.w / 2)) / s.w * (c2.width - 1)), Math.round((y - (s.y - s.h / 2)) / s.h * (c2.height - 1)), 1, 1).data);
        return { ok, w: Math.round(s.w), h: Math.round(s.h), lu: !s.pdfTopo, bleuEnBas: px(70, 19)[2] > 200, rougeEnHaut: px(10, 1)[0] > 200, videEnHaut: px(70, 1)[3] < 30 }; });
    t.eq('retendre une image : redessinée déformée (le bas tiré à droite), les cotes lues dans le PDF retirées', wi, { ok: true, w: 80, h: 20, lu: true, bleuEnBas: true, rougeEnHaut: true, videEnHaut: true });
    // test d'écoulement et sonde d'ensoleillement : lancés depuis Σ Calculs, plus dans la palette
    const cx = await ev(async () => { const vis = (id) => { const b = document.getElementById(id); return !!b && b.offsetParent !== null; }, r = { palette: !vis('btn-sonde') && !vis('btn-ecoul') };
        openSolNote(); await new Promise(res => setTimeout(res, 150)); const bs = [...document.querySelectorAll('#tm-body button')].find(b => /Poser une sonde/.test(b.textContent)); r.solBtn = !!bs; bs && bs.click(); r.sonde = mode === 'sonde'; setMode('select-box');
        openPluvio(); await new Promise(res => setTimeout(res, 150)); r.ecBtn = [...document.querySelectorAll('#tm-actions button')].some(b => /Test d.écoulement/.test(b.textContent)); closeTopoModal(); return r; });
    t.eq('Σ Calculs : sonde ☀ et test d\'écoulement lancés depuis leur onglet, plus dans la palette', cx, { palette: true, solBtn: true, sonde: true, ecBtn: true });
    await ev(() => { shapes = []; selectedShapes = []; setMode('select-box'); invalidateCache(); draw(); });
} };
