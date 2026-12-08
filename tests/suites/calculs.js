// Cubatures et métré sur des cas simples, comparés à des volumes calculés à la main.
// Terrain plat à 100,00 m ; plateforme rectangulaire 20 × 10 m.
module.exports = { name: 'calculs', run: async (H, t) => {
    const { ev } = H;
    await H.blank(14);
    // pose un terrain plat (points tous les 5 m) et une plateforme ; renvoie { D, Rm, items } en m³
    const cub = (o) => ev((o) => {
        shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = 0; i <= 12; i++) for (let j = 0; j <= 10; j++) shapes.push({ type: 'point', layerId: TN, x: i * 5 * m, y: -j * 5 * m, z: 100000, zk: 1 });
        const pl = { type: 'poly', layerId: 'layer-0', zk: 1, points: [[20, 15], [40, 15], [40, 25], [20, 25]].map(([x, y]) => ({ x: x * m, y: -y * m, z: o.z })) };
        if (o.talus) pl.talus = o.talus; if (o.rp) pl.cubRP = o.rp; if (o.struct) pl.struct = o.struct; shapes.push(pl); invalidateCache(); saveState();
        const C = withModel(() => cubCompute()); if (C.err) return { err: C.err };
        const it = C.items[0];
        return { D: +C.D.toFixed(3), Rm: +C.Rm.toFixed(3), RP: +(C.RP || 0).toFixed(3), plat: [+it.pr.deb.toFixed(3), +it.pr.rem.toFixed(3)], tal: it.tal ? [+it.tal.deb.toFixed(3), +it.tal.rem.toFixed(3)] : null,
            extra: it.extra.map(e => [e.lbl.split(' ')[0] + ' ' + (e.lbl.split(' ')[1] || ''), +e.deb.toFixed(3), +e.rem.toFixed(3), !!e.info]) };
    }, o);
    const pct = (got, want) => Math.abs(got - want) / want;

    // 1. déblai d'un mètre, sans talus : 20 × 10 × 1 = 200 m³
    let r = await cub({ z: 99000, talus: { on: false } });
    t.ok('déblai 1 m sans talus = 200 m³', !r.err && Math.abs(r.D - 200) < 0.5 && r.Rm < 0.01, JSON.stringify(r));
    // 2. remblai d'un mètre, sans talus : 200 m³
    r = await cub({ z: 101000, talus: { on: false } });
    t.ok('remblai 1 m sans talus = 200 m³', !r.err && Math.abs(r.Rm - 200) < 0.5 && r.D < 0.01, JSON.stringify(r));
    // 3. déblai d'un mètre, talus 1/1 : tronc de pyramide 20×10 → 22×12, V = h(ab + kh(a+b) + 4/3 k²h²) = 200 + 30 + 1,333 = 231,33 m³
    r = await cub({ z: 99000, talus: { on: true, kD: '1/1', kR: '3/2' } });
    t.ok('déblai 1 m, talus 1/1 = 231,33 m³ (à 1 % près)', !r.err && pct(r.D, 231.333) < 0.01, JSON.stringify(r));
    // 4. remblai d'un mètre, talus 3/2 (k = 1,5) : 200 + 1,5 × 30 + 4/3 × 2,25 = 248 m³
    r = await cub({ z: 101000, talus: { on: true, kD: '1/1', kR: '3/2' } });
    t.ok('remblai 1 m, talus 3/2 = 248 m³ (à 1 % près)', !r.err && pct(r.Rm, 248) < 0.01, JSON.stringify(r));
    // 5. recul R = 1 m en déblai : fond 22 × 12 puis talus 1/1 → 264 + 34 + 1,333 = 299,33 m³ au total, dont 64 m³ de recul
    r = await cub({ z: 99000, talus: { on: true, kD: '1/1', kR: '3/2', R: 1000 } });
    { const rec = (r.extra || []).find(e => e[0].startsWith('recul'));
      t.ok('recul 1 m : déblai total 299,33 m³ (à 1 % près)', !r.err && pct(r.D, 299.333) < 0.01, JSON.stringify(r));
      t.ok('recul 1 m : ligne « recul » de 64 m³', rec && Math.abs(rec[1] - 64) < 0.7, JSON.stringify(rec)); }
    // 5 bis. structure de 50 cm au fond de forme : 200 m³ de plateforme + 100 m³ de décaissement, montrés à part (ligne « dont structure », non additionnée)
    r = await cub({ z: 99000, talus: { on: false }, struct: { ff: true, layers: [{ mat: 'GNT_0_315', e: 50 }] } });
    { const ds = (r.extra || []).find(e => e[0].startsWith('dont'));
      t.ok('structure 50 cm : déblai 300 m³, dont 100 m³ de structure affichés à part', !r.err && Math.abs(r.D - 300) < 0.5 && ds && Math.abs(ds[1] - 100) < 0.5 && ds[3], JSON.stringify(r)); }
    // 5 ter. structure de 50 cm au fond de forme avec talus 1/1 : la fouille part du fond de forme, comme une fouille de 1,5 m → 1,5 × (200 + 1,5 × 30 + 4/3 × 2,25) = 372 m³
    r = await cub({ z: 99000, talus: { on: true, kD: '1/1', kR: '3/2' }, struct: { ff: true, layers: [{ mat: 'GNT_0_315', e: 50 }] } });
    { const ds = (r.extra || []).find(e => e[0].startsWith('dont'));
      t.ok('structure 50 cm + talus 1/1 : talus pris depuis le fond de forme, 372 m³ (à 1 % près), dont 140,67 m³ de structure', !r.err && pct(r.D, 372) < 0.01 && ds && pct(ds[1], 372 - 231.333) < 0.02, JSON.stringify(r)); }
    // 5 quater. ligne de référence = cote du talus (avant structure) : terrassement à la cote Z, la structure est posée dessus → 200 m³ comme sans structure
    r = await cub({ z: 99000, talus: { on: false }, struct: { ff: false, layers: [{ mat: 'GNT_0_315', e: 50 }] } });
    t.ok('référence = cote du talus : terrassement à Z (200 m³), pas de ligne « dont structure »', !r.err && Math.abs(r.D - 200) < 0.5 && !(r.extra || []).some(e => e[0].startsWith('dont')), JSON.stringify(r));
    { const sv = await ev(() => { const m = mmToWorld(1000), pl = { type: 'poly', layerId: 'layer-0', points: [[0, 0], [4, 0], [4, 4]].map(([x, y]) => ({ x: x * m, y: y * m, z: 68500 })) }; shapes = [pl]; selectedShapes = [pl];
        const a = structSVG({ ff: true, layers: [{ mat: 'BBSG', e: 6 }, { mat: 'GNT_0_315', e: 44 }] }), b = structSVG({ ff: false, layers: [{ mat: 'BBSG', e: 6 }, { mat: 'GNT_0_315', e: 44 }] }); shapes = []; selectedShapes = [];
        return { fini: /fini 68,50 m/.test(a) && /fond de forme 68,00 m/.test(a) && /Réf\. Z 68,50 m/.test(a), terr: /fini 69,00 m/.test(b) && /fond de forme 68,50 m/.test(b) }; });
      t.eq('coupe de structure : niveaux selon la ligne de référence', sv, { fini: true, terr: true }); }
    // terrain : une zone où les points sont plus espacés (au milieu d'un levé dense) ne fait pas de trou ; une encoche du contour (levé en L) reste vide
    { const th = await ev(() => { const m = mmToWorld(1000), N = []; for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) { const x = i * m, y = j * m; if (x > 14 * m && x < 26 * m && y > 14 * m && y < 26 * m) continue; if (x > 30 * m && y > 30 * m) continue; N.push({ x, y, z: 100000 + i * 10 }); }
        const T = buildTIN(N); return { hole: tinZ(20 * m, 20 * m, T) !== undefined, notch: tinZ(36 * m, 36 * m, T) === undefined }; });
      t.eq('terrain : pas de trou là où les points sont espacés, encoche du contour respectée', th, { hole: true, notch: true }); }
    // bâtiment existant : ses cotes (toit dedans, égout juste au-dehors) sortent du terrain, le seuil au ras de la façade reste ; bloc posé sur le terrain jusqu'à la cote la plus haute ; DXF aller-retour ; « ce n'est pas un bâtiment » rend les cotes au terrain
    { const bt = await ev(async () => { const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264'); shapes = [];
        for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.abs(i) === 3 || Math.abs(j) === 3) shapes.push({ type: 'point', layerId: TN, x: i * 5 * m, y: j * 5 * m, z: 100000, zk: 1 });
        shapes.push({ type: 'point', layerId: TN, x: 0, y: 0, z: 108000, zk: 1 }, { type: 'point', layerId: TN, x: 2 * m, y: 1 * m, z: 106500, zk: 1 }, { type: 'point', layerId: TN, x: 5.5 * m, y: 0, z: 105500, zk: 1 }, { type: 'point', layerId: TN, x: 0, y: -5.3 * m, z: 100150, zk: 1 });
        const P = { type: 'poly', layerId: 'layer-0', points: [[-5, -5], [5, -5], [5, 5], [-5, 5]].map(([x, y]) => ({ x: x * m, y: y * m })), open: false }; shapes.push(P); invalidateCache(); saveState();
        const spike = Math.round(tinZ(0, 0)); selectedShapes = [P]; batFromSel(); const B = shapes.find(x => x.batEx);
        const r = { spike: spike > 105000, ground: Math.abs(tinZ(0, 0) - 100000) < 200, seuil: tinNodes().some(n => n.z === 100150), eaves: tinNodes().some(n => n.z === 105500), base: Math.abs(B.points[0].z - 100000) < 200, top: B.points[0].z + B.solid.H, kind: B.solid.kind, name: B.name, plat: isPlateforme(B) };
        selectedShapes = [B]; openSelectionParamModal(); document.getElementById('sp-battop').value = '110,00'; applySelectionLayer(); r.edit = B.points[0].z + B.solid.H;
        await open3D(); await new Promise(q => setTimeout(q, 600)); let mesh = 0; V3.root.traverse(o => { if (o.isMesh) mesh++; }); close3D(); r.d3 = mesh > 0;
        const dxf = exportDXF(); await loadFileObject(new File([dxf], 'bat.dxf'), 'bat.dxf'); await new Promise(q => setTimeout(q, 500)); const B2 = shapes.find(x => x.batEx);
        r.dxf = B2 ? [B2.solid && B2.solid.kind, Math.round((B2.points[0].z + B2.solid.H) / 10) * 10, Math.abs(tinZ(0, 0) - 100000) < 200] : null;
        if (B2) { selectedShapes = [B2]; batUnset(B2); } r.unset = Math.round(tinZ(0, 0)) > 105000;
        const P3 = shapes.find(x => x.type === 'poly'); setMode('pline'); batDraw = true; r.pick = batPick(1 * m, 1 * m) && !!P3.batEx && Math.abs(tinZ(0, 0) - 100000) < 200; setMode('select-box'); shapes = []; selectedShapes = []; invalidateCache(); saveState(); return r; });
      t.eq('bâtiment existant : cotes du toit et de l\'égout hors terrain, seuil gardé, bloc 3D jusqu\'à la cote la plus haute (modifiable), DXF, retrait', bt,
        { spike: true, ground: true, seuil: true, eaves: false, base: true, top: 108000, kind: 'box', name: 'Bâtiment existant', plat: false, edit: 110000, d3: true, dxf: ['box', 110000, true], unset: true, pick: true }); }
    // plateforme inclinée au-dessus de 1000 m : les Z se relisent juste (avant : « 1 136,50 » relu 1 → les cotes repassaient à 1)
    { const pi = await ev(() => { const m = mmToWorld(1000), P = { type: 'poly', layerId: 'layer-0', points: [[0, 0], [20, 0], [20, 10], [0, 10]].map(([x, y]) => ({ x: x * m, y: -y * m })), open: false }; shapes = [P]; saveState(); selectedShapes = [P]; openSelectionParamModal();
        document.querySelector('input[name=sp-pmode][value=incl]').click(); spPlatMode(); document.getElementById('sp-z0').value = '1136,5'; document.getElementById('sp-pct').value = '2'; spFillSlope(); applySelectionLayer(); const z1 = P.points.map(q => q.z);
        selectedShapes = [P]; openSelectionParamModal(); const f = P.points.map((q, i) => document.getElementById('sp-vz-' + i).value); applySelectionLayer(); const r = { z1, f, z2: P.points.map(q => q.z), lbl: fmtZ(1136500) }; shapes = []; selectedShapes = []; saveState(); return r; });
      t.eq('plateforme inclinée à plus de 1000 m : Z gardés à la réouverture', pi, { z1: [1136500, 1136100, 1136100, 1136500], f: ['1136,50', '1136,10', '1136,10', '1136,50'], z2: [1136500, 1136100, 1136100, 1136500], lbl: '1136,50' }); }
    // ligne de rupture tracée à la main : sommets sur deux points cotés (100,00 et 102,00 à 10 m), Z interpolé, un sommet par mètre ; même chose depuis une polyligne existante (Y)
    { const lr = await ev(() => { const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264'); shapes = [{ type: 'point', layerId: TN, x: 0, y: 0, z: 100000, zk: 1 }, { type: 'point', layerId: TN, x: 10 * m, y: 0, z: 102000, zk: 1 }, { type: 'point', layerId: TN, x: 5 * m, y: 8 * m, z: 101000, zk: 1 }]; invalidateCache(); saveState();
        setMode('pline'); brkDraw = true; isDrawing = true; currentPolygon = [{ x: 0, y: 0 }, { x: 10 * m, y: 0 }]; finishPline(); setMode('select-box');
        const L = shapes.find(x => x.name === 'Ligne de rupture'), mid = L && L.points.find(q => Math.abs(q.x - 5 * m) < 1e-6);
        const pl = { type: 'poly', layerId: 'layer-0', open: true, points: [{ x: 0, y: 0 }, { x: 10 * m, y: 0 }] }; shapes.push(pl); selectedShapes = [pl]; brkFromSel();
        const r = { n: L ? L.points.length : 0, mid: mid ? mid.z : null, lay: L ? (layers.find(l => l.id === L.layerId) || {}).name : '', y: pl.points.length, ymid: (pl.points.find(q => Math.abs(q.x - 5 * m) < 1e-6) || {}).z }; shapes = []; selectedShapes = []; saveState(); return r; });
      t.eq('ligne de rupture : Z interpolé entre les points cotés, un sommet par mètre (outil LR et depuis Y)', lr, { n: 11, mid: 101000, lay: 'Lignes de rupture', y: 11, ymid: 101000 }); }
    // 6. remblai périphérique jusqu'à 99,50 (talus 1/1, sans recul) : terrain fini = 99,50 au bord puis talus fini 1/1 parallèle à la fouille jusqu'au terrain (100)
    //    épaisseur f(d) = min(0,5 ; 1 − d) sur la largeur du talus (1 m), contour arrondi aux angles (60 + 2πd) :
    //    V = 60 × 0,375 + 2π × (0,0625 + 0,0833) = 22,5 + 0,916 = 23,42 m³ (avant : le dessus restait plat à 99,50 → 7,67 m³, le haut du talus restait ouvert)
    r = await cub({ z: 99000, talus: { on: true, kD: '1/1', kR: '3/2' }, rp: { on: true, z: 99500 } });
    { const rp = (r.extra || []).filter(e => e[0].startsWith('remblai') && !e[3]).reduce((a, e) => a + e[2], 0);
      t.ok('remblai périphérique jusqu\'à 99,50 avec talus fini jusqu\'au terrain = 23,42 m³ (à 2 % près)', pct(rp, 23.416) < 0.02, rp.toFixed(3) + ' — ' + JSON.stringify(r.extra));
      t.ok('récapitulatif : remblai périphérique compté à part', Math.abs(r.RP - rp) < 0.01, JSON.stringify(r));
      const cards = await ev(async () => { openCubatureDialog(); cubGo(2); await new Promise(r => setTimeout(r, 600)); const L = [...document.querySelectorAll('#cb-res > div:first-child > div > div:first-child')].map(d => d.textContent); closeTopoModal && closeTopoModal(); return L; }).catch(e => ['err ' + e.message]);
      t.ok('récapitulatif : cases Remblai et Remblai périphérique', cards.includes('Remblai') && cards.includes('Remblai périphérique'), JSON.stringify(cards)); }
      // en 3D : le remblai périphérique se montre en volume, son dessus au niveau fini (99,50)
      const rp3 = await ev(async () => { await open3D(); await new Promise(r => setTimeout(r, 900)); document.querySelector('[data-for="v3-rp"]').click(); await new Promise(r => setTimeout(r, 400));
          let top = null, n = 0; V3.root.traverse(o => { if (o.userData.rp) { n++; const a = o.geometry.attributes.position.array; let mx = -1e9; for (let i = 2; i < a.length; i += 3) mx = Math.max(mx, a[i]); top = mx / V3.exag + V3.zmin; } });
          document.querySelector('[data-for="v3-rp"]').click();
          const labB = document.querySelector('[data-for="v3-lab"]'); if (!document.getElementById('v3-lab').checked) { labB.click(); await new Promise(r => setTimeout(r, 300)); }   // points cotés affichés d'abord (masqués par défaut)
          const cnt = () => { let k = 0; V3.root.traverse(o => { if (o.isPoints) k++; }); return k; }, on = cnt(); document.querySelector('[data-for="v3-lab"]').click(); await new Promise(r => setTimeout(r, 300)); const off = cnt(); document.querySelector('[data-for="v3-lab"]').click();
          const m = mmToWorld(1000), c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').fillRect(0, 0, 64, 64); basemapStore['t-drape'] = c.toDataURL(); bmImg('t-drape'); await new Promise(r => setTimeout(r, 200));
          shapes.unshift({ type: 'basemap', layerId: 'layer-0', x: 30 * m, y: -20 * m, r: 20 * m, mapId: 't-drape' }); build3DScene();
          const dr = () => { let k = 0, flat = 0; V3.root.traverse(o => { if (o.userData.drape) k++; else if (o.isMesh && o.geometry.type === 'CircleGeometry') flat++; }); return [k, flat]; }, d1 = dr();
          document.querySelector('[data-for="v3-bg"]').click(); const d0 = dr(); document.querySelector('[data-for="v3-bg"]').click(); shapes.shift();
          close3D(); return { n, top, pts: [on, off], drape: [d1, d0] }; });
      t.ok('3D : fond de carte drapé sur le terrain (pas d\'image à plat), masqué avec son bouton', rp3.drape[0][0] === 1 && rp3.drape[0][1] === 0 && rp3.drape[1][0] === 0 && rp3.drape[1][1] === 0, JSON.stringify(rp3.drape));
      // vue iso / façade du plan : le maillage du terrain reste dessiné autour des plateformes (hors plateforme et talus)
      const wire = await ev(() => { const nt = document.getElementById('v3-nat'), nat0 = nt.checked; nt.checked = false; build3DScene(); nt.checked = nat0; let n = 0; const ox = V3.root.position.x, oy = V3.root.position.y;
          V3.root.traverse(o => { if (!o.isLineSegments) return; const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 6) { const x = (a[i] + a[i + 3]) / 2, y = (a[i + 1] + a[i + 4]) / 2;
              if (x > 12 && x < 48 && y > 8 && y < 32 && !(x > 19 && x < 41 && y > 14 && y < 26)) n++; } }); build3DScene(); return n; });
      t.ok('vue iso du plan : maillage du terrain présent autour de la plateforme', wire > 20, wire);
      t.ok('3D : cotes de niveau masquées → points et fils masqués aussi', rp3.pts[0] > 0 && rp3.pts[1] === 0, JSON.stringify(rp3.pts));
      t.ok('3D : remblai périphérique affiché, talus fini jusqu\'au terrain (dessus à 100,00)', rp3.n === 1 && Math.abs(rp3.top - 100) < 0.01, JSON.stringify(rp3));

    // 7. remblai périphérique AU TERRAIN NATUREL : la fouille est rebouchée jusqu'au terrain = volume du talus de déblai (1 m, 1/1) = 60 × 0,5 + 4/3 = 31,33 m³
    r = await cub({ z: 99000, talus: { on: true, kD: '1/1', kR: '3/2' }, rp: { on: true, mode: 'tn' } });
    t.ok('remblai périphérique jusqu\'au terrain naturel = 31,33 m³ (à 2 % près)', pct(r.RP, 31.333) < 0.02, JSON.stringify(r));
    // 7b. réglage par arête : chaque côté peut aller jusqu'au terrain naturel ; tous les côtés au TN = le réglage d'ensemble ; deux côtés seulement = une part
    r = await cub({ z: 99000, talus: { on: true, cx: true, kD: '1/1', kR: '3/2', edges: [{ rptn: true }, { rptn: true }, { rptn: true }, { rptn: true }] } });
    const rAll = r; r = await cub({ z: 99000, talus: { on: true, cx: true, kD: '1/1', kR: '3/2', edges: [{ rptn: true }, { zf: 99000 }, { rptn: true }, { zf: 99000 }] } });
    t.ok('remblai périphérique par arête « jusqu\'au TN » : 4 côtés = 31,33 m³ ; les 2 grands côtés seuls = entre 20 et 26 m³', pct(rAll.RP, 31.333) < 0.02 && r.RP > 20 && r.RP < 26, JSON.stringify([rAll.RP, r.RP]));
    // 7c. 3D : la fouille rebouchée jusqu'au terrain naturel montre le terrain lui-même (pelouse au pied du mur), réglage d'ensemble ou côté par côté
    const tn3 = await ev(async () => { const keep = shapes, m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264'), out = {};
        const probe = async (rp, talus) => { shapes = []; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 10; j++) shapes.push({ type: 'point', layerId: TN, x: i * 5 * m, y: -j * 5 * m, z: 100000, zk: 1 });
            shapes.push({ type: 'poly', layerId: 'layer-0', zk: 1, points: [[20, 15], [40, 15], [40, 25], [20, 25]].map(([x, y]) => ({ x: x * m, y: -y * m, z: 98000 })), talus, cubRP: rp }); invalidateCache(); saveState();
            const rpc = document.getElementById('v3-rp'); if (rpc && rpc.checked) rpc.click(); if (!is3DOpen()) await open3D(); build3DScene(); V3.root.updateMatrixWorld(true); const R = V3.root.position;
            const zAt = (x, y) => { const h = new THREE.Raycaster(new THREE.Vector3(x + R.x, y + R.y, 9999), new THREE.Vector3(0, 0, -1)).intersectObjects(V3.root.children, true).find(o => o.object.isMesh && !o.object.userData.rp && !o.object.userData.cap); return h ? h.point.z : null; };
            const zTN = zAt(30, 5), zIn = zAt(30, 20), zN = zAt(30, 14.6), zS = zAt(30, 25.4); let nrp = 0; V3.root.traverse(o => { if (o.userData.rp) nrp++; }); return { tnN: Math.abs(zN - zTN) < 0.05, tnS: Math.abs(zS - zTN) < 0.05, pit: zIn < zTN - 1.5, nrp }; };
        out.all = await probe({ on: true, mode: 'tn' }, { on: true, kD: '1/1', kR: '3/2' });
        out.edge = await probe({ on: true }, { on: true, kD: '1/1', kR: '3/2', cx: true, edges: [{ rptn: true }, null, null, null] });
        close3D(); shapes = keep; invalidateCache(); saveState(); return { all: out.all.tnN && out.all.tnS && out.all.pit && out.all.nrp === 0, edgeN: out.edge.tnN, edgeS: !out.edge.tnS, dbg: out }; });
    t.ok('3D : remblai périphérique jusqu\'au TN = le terrain naturel revient contre la plateforme (tous les côtés, ou le seul côté coché), même sans afficher le remblai périphérique', tn3.all && tn3.edgeN && tn3.edgeS, JSON.stringify(tn3));
    // 8. cote finie AU-DESSUS du terrain (100,50 pour un terrain à 100) : fouille remplie jusqu'à 100,50 puis talus 1/1 jusqu'au terrain
    //    fouille : 31,33 + 0,5 × (60 + π) = 62,90 ; talus : 0,125 × (60 + 2π) + 2π × 0,5³ / 6 = 8,42 ; total 71,3 m³
    r = await cub({ z: 99000, talus: { on: true, kD: '1/1', kR: '3/2' }, rp: { on: true, z: 100500 } });
    { const ext = (r.extra || []).find(e => /talus/.test(e[0] + '') && e[0].startsWith('remblai')); 
      t.ok('cote finie au-dessus du terrain : talus 1/1 du remblai jusqu\'au terrain, total ≈ 71,3 m³ (à 3 % près)', pct(r.RP, 71.32) < 0.03, JSON.stringify(r)); }

    // 8b. fouille avec recul de 1,20 m et talus 3/2, niveau fini 0,5 m au-dessus du terrassement (cas d'un bâtiment : terrassement 99,00, fini 99,50) :
    //     épaisseur constante de 0,5 m sur le recul et sur le talus, puis biseau là où le talus fini rejoint le terrain
    //     recul : (60 × 1,2 + π × 1,2²) × 0,5 = 38,26 ; talus (d de 0 à 1,5, f = min(0,5 ; 1 − d/1,5)), périmètre 60 + 2π(1,2 + d) : 60 × 0,5625 + 2π × 1,003 = 40,05 → ≈ 78,3 m³
    r = await cub({ z: 99000, talus: { on: true, kD: '3/2', kR: '3/2', R: 1200 }, rp: { on: true, z: 99500 } });
    t.ok('recul 1,20 + talus 3/2 : remblai périphérique d\'épaisseur constante sur recul et talus ≈ 78,3 m³ (à 3 % près)', pct(r.RP, 78.3) < 0.03, JSON.stringify(r));
    // 8c. plateforme en remblai (101,00 sur un terrain à 100) et niveau fini 101,50 : couche de 0,5 m sur le talus de remblai 3/2 (largeur 1,5 m), puis talus 1/1 jusqu'au terrain
    //     talus : (60 × 1,5 + π × 1,5²) × 0,5 = 48,53 ; au-delà : biseau de 0,5 m de large ≈ 0,125 × (60 + 2π × 1,75) = 8,87 → ≈ 57,4 m³
    r = await cub({ z: 101000, talus: { on: true, kD: '1/1', kR: '3/2' }, rp: { on: true, z: 101500 } });
    t.ok('plateforme en remblai : couche de remblai périphérique sur son talus de remblai ≈ 57,4 m³ (à 4 % près)', pct(r.RP, 57.4) < 0.04, JSON.stringify(r));

    // 9. structure de 40 cm et recul de 1 m : la structure s'étend sur le recul → recul terrassé au fond de forme : 64 m² × (1 + 0,4) = 89,6 m³
    r = await cub({ z: 99000, talus: { on: true, kD: '1/1', kR: '3/2', R: 1000 }, struct: { layers: [{ mat: 'GNT_0_80', e: 40 }], ff: true } });
    { const rec = (r.extra || []).find(e => e[0].startsWith('recul'));
      t.ok('structure étendue au recul : recul terrassé au fond de forme (89,6 m³)', rec && Math.abs(rec[1] - 89.6) < 1.2, JSON.stringify(rec)); }

    // métré : longueur d'une droite et d'une polyligne, surface d'un rectangle
    await ev(() => { shapes = []; const m = mmToWorld(1000);
        shapes.push({ type: 'line', layerId: 'layer-0', x1: 0, y1: 0, x2: 12.5 * m, y2: 0 });
        shapes.push({ type: 'poly', layerId: 'layer-0', open: true, points: [{ x: 0, y: -5 * m }, { x: 3 * m, y: -5 * m }, { x: 3 * m, y: -9 * m }] });
        shapes.push({ type: 'poly', layerId: 'layer-0', open: false, points: [[20, 0], [26, 0], [26, 4], [20, 4]].map(([x, y]) => ({ x: x * m, y: -y * m })) });
        invalidateCache(); saveState(); });
    const md = await ev(() => { const d = metreData(); return JSON.stringify(d, (k, v) => typeof v === 'number' ? +v.toFixed(3) : (v && v.type ? undefined : v)).slice(0, 1500); });
    t.ok('métré : 39,5 m de linéaire (12,5 + 7 + périmètre 20)', /"lin":39\.5\b/.test(md), md.slice(0, 400));
    t.ok('métré : surface fermée de 24 m²', /"ferm":24\b/.test(md), md.slice(0, 400));
    // calque masqué : ses points comptent toujours dans le terrain (les talus restent) ; ⛰ du gestionnaire de calques l'en exclut
    const tv = await ev(() => { const keepS = shapes; shapes = []; const m = mmToWorld(1000), L = ensureLayer('TN test', '#86efac');
        for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) shapes.push({ type: 'point', layerId: L, x: i * 5 * m, y: -j * 5 * m, z: 100000, zk: 1 });
        const lay = layers.find(l => l.id === L), n = () => { tinCache = null; return tinNodes().length; }, a = n(); lay.visible = false; const b = n(); toggleLayerTin(L); const c = n(); toggleLayerTin(L); lay.visible = true; shapes = keepS; invalidateCache(); return [a, b, c]; });
    t.eq('terrain : un calque masqué compte toujours, ⛰ l\'exclut', tv, [25, 25, 0]);

    // maillage : des lignes de rupture découpées tous les 25 cm au milieu d'un semis à 10 m ne doivent pas faire ronger le terrain depuis le bord (trous en 3D)
    const tn = await ev(() => { const m = mmToWorld(1000), N = []; for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) N.push({ x: (i * 10 + (j % 2) * 0.7) * m, y: -(j * 10 + (i % 3) * 0.4) * m, z: 100000 + i * 100 });
        [25, 50, 75].forEach(y0 => { for (let k = 0; k <= 240; k++) { N.push({ x: (15 + k * 0.25) * m, y: -(y0 + k * 0.05) * m, z: 101000 }); N.push({ x: (15 + k * 0.25) * m, y: -(y0 + 1 + k * 0.05) * m, z: 100500 }); } });
        const T = delaunay(N); let A = 0; T.forEach(t => { const [a, b, c] = t.map(i => N[i]); A += Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2; }); return Math.round(A / (m * m) / 100); });
    t.ok('maillage avec lignes de rupture denses : le terrain couvre tout le levé (≥ 95 %)', tn >= 95, tn + ' %');

    // volet Y en direct : un réglage s'applique tout de suite (volet ouvert), Annuler revient en arrière, Valider garde en une seule étape ; schémas avec les cases dessus
    const lv = await ev(async () => { const keepS = shapes; shapes = []; const m = mmToWorld(1000); [[0, 0], [30, 0], [30, 30], [0, 30], [15, 15]].forEach(([x, y]) => shapes.push({ type: 'point', layerId: 'layer-0', x: x * m, y: -y * m, z: 100000 }));
        const B = { type: 'poly', layerId: 'layer-0', open: false, points: [[10, 10], [18, 10], [18, 16], [10, 16]].map(([x, y]) => ({ x: x * m, y: -y * m })) }; shapes.push(B); batMake(B); B.solid.H = 5000; B.batTop = (B.points[0].z || 0) + 5000; saveState();
        const h0 = historyStep, H0 = B.solid.H, wait = (t) => new Promise(r => setTimeout(r, t)), set = (v) => { const i = document.getElementById('sp-battop'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
        selectedShapes = [B]; openSelectionParamModal(); await wait(80); const dia = !!document.querySelector('#selparam-modal .sp-dia #sp-battop') && !!document.querySelector('#sp-thumb svg path');
        set('108'); await wait(700); const B1 = shapes.find(x => x.batEx), live = B1.solid.H === 8000 && !document.getElementById('selparam-modal').classList.contains('hidden'), steps = historyStep - h0;
        spCancel(); const B2 = shapes.find(x => x.batEx), back = B2.solid.H === H0 && historyStep === h0;
        selectedShapes = [B2]; openSelectionParamModal(); await wait(50); set('109'); await wait(700); applySelectionLayer(); spLiveCommit(); const B3 = shapes.find(x => x.batEx), kept = B3.solid.H === 9000 && historyStep === h0 + 1;
        shapes = keepS; selectedShapes = []; invalidateCache(); saveState(); return { dia, live, steps, back, kept }; });
    t.eq('volet Y : aperçu en direct, Annuler revient en arrière, Valider garde (une étape) ; schéma avec ses cases', lv, { dia: true, live: true, steps: 1, back: true, kept: true });
    // test d'écoulement : la pluie tombe dans la vraie vue 3D (eau, gouttes), ciel d'orage et éclairs ; le volet est un volet pleine hauteur ; tout se rétablit à la fermeture
    const ra = await ev(async () => { const keepS = shapes; shapes = []; for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) { const x = i * 2, y = j * 2, r = Math.hypot(x - 20, y - 20), z = 100 + x * 0.02 - (r < 6 ? (6 - r) * 0.08 : 0); shapes.push({ type: 'point', layerId: 'layer-0', x: mmToWorld(x * 1000), y: -mmToWorld(y * 1000), z: Math.round(z * 1000), zk: 1 }); }
        tinCache = null; invalidateCache(); saveState(); await loadThree(); ecOpen(); for (let k = 0; k < 60 && !(EC && EC.g3 && EC.g3.parent); k++) await new Promise(r => setTimeout(r, 100));
        const el = document.getElementById('ec-wiz'), drawer = el.classList.contains('mc-drawer-p') && el.getBoundingClientRect().height > innerHeight * 0.6, noHscroll = (() => { const b = el.querySelector('.piw-body'); return getComputedStyle(b).overflowX === 'hidden' && getComputedStyle(el).overflowX === 'hidden' && b.scrollWidth <= b.clientWidth + 6; })(), noCv = !document.getElementById('ec-cv') && !document.getElementById('ec-ex');
        const amb0 = V3.amb.intensity; document.getElementById('ec-i').value = '120'; ecRead(); ecToggle(); for (let k = 0; k < 40 && EC.step < 20; k++) await new Promise(r => setTimeout(r, 50));
        const during = { in3D: !!EC.g3 && EC.g3.parent === V3.root, rain: EC.rain.visible, dark: !!V3.storm && (V3.amb.intensity < amb0 * 0.8 || !!EC.fl), /* un éclair peut tomber pile au moment du contrôle */ fog: !!V3.scene.fog };
        EC.fl = { t0: performance.now(), pat: [0, 400] }; ecFlashTick(EC, performance.now() + 10); const flash = V3.amb.intensity > amb0 * 2 && +document.getElementById('v3-flash').style.opacity > 0.3;
        EC.run = false; ecClose(); const after = { light: Math.abs(V3.amb.intensity - amb0) < 1e-6, gone: !V3.root.children.some(o => o.userData && o.userData.ec), flashOff: +document.getElementById('v3-flash').style.opacity === 0 };
        close3D(); shapes = keepS; tinCache = null; invalidateCache(); saveState(); return { drawer, noHscroll, noCv, during, flash, after }; });
    t.eq('écoulement : la pluie tombe dans la vue 3D, orage (ciel sombre, éclair), volet pleine hauteur, tout rétabli à la fermeture', ra, { drawer: true, noHscroll: true, noCv: true, during: { in3D: true, rain: true, dark: true, fog: true }, flash: true, after: { light: true, gone: true, flashOff: true } });
    // test d'écoulement : une cuvette garde l'eau (flaque trouvée), la pente l'évacue par le bord ; volumes conservés
    const ec = await ev(() => { const keepS = shapes; shapes = []; const m = mmToWorld(1000);
        for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) { const x = i * 2, y = j * 2, r = Math.hypot(x - 20, y - 20), z = 100 + x * 0.02 - (r < 6 ? (6 - r) * 0.08 : 0); shapes.push({ type: 'point', layerId: 'layer-0', x: x * m, y: -y * m, z: Math.round(z * 1000) }); }
        tinCache = null; invalidateCache(); const E = ecGrid(4000), R0 = E.ret.length, cap = R0 ? E.ret[0].cap : 0; Object.keys(E.inf).forEach(k => { E.inf[k] = 0; }); ecRates(E);
        const Z = ecRun(E, 60, 15, 30); let held = 0; for (let k = 0; k < E.n; k++) held += E.d[k] * E.c * E.c; const ci = E.x0 + Z[0].ci * E.c * E.m, cj = E.y0 + Z[0].cj * E.c * E.m;
        const E2 = ecGrid(4000); Object.keys(E2.inf).forEach(k => { E2.inf[k] = 30; }); ecRates(E2); ecRun(E2, 60, 15, 30);
        const r = { n: R0 >= 1 && cap > 1, center: Math.hypot(ci / m - 20, -cj / m - 20) < 3, out: E.out > 0.5 * E.rainV, cons: Math.abs(E.rainV - E.out - held - E.infV) / E.rainV < 0.02, filled: Z[0].pct > 0.1 && Z[0].pct <= 1, sand: E2.infV > 0.3 * E2.rainV && E2.out < E.out };
        shapes = keepS; tinCache = null; invalidateCache(); return r; });
    t.eq('test d\'écoulement : rétention (cuvette) trouvée sur le relief et remplie par la pluie, la pente s\'évacue par le bord, infiltration selon le sol, volumes conservés', ec, { n: true, center: true, out: true, cons: true, filled: true, sand: true });

    // pluie réelle du site : archives horaires lues au point du plan (géoréférencé), épisodes classés par pointe, rejoués heure par heure
    const rr = await ev(async () => { const keepS = shapes, keepO = geoOrigin, keepF = window.fetch; shapes = []; geoOrigin = { x: 900000000, y: 6300000000 }; const m = mmToWorld(1000);
        for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) shapes.push({ type: 'point', layerId: 'layer-0', x: i * 3 * m, y: -j * 3 * m, z: 100000 + i * 60 });
        tinCache = null; invalidateCache(); let url = ''; const N = 24 * 30, time = [], pr = []; for (let h = 0; h < N; h++) { time.push(new Date(Date.UTC(2023, 9, 1, h)).toISOString().slice(0, 16)); pr.push(0); }
        [[100, [2, 8, 30, 12, 3]], [400, [1, 2, 3, 2]]].forEach(([h0, L]) => L.forEach((v, k) => { pr[h0 + k] = v; }));
        window.fetch = async (u) => { url = String(u); return { ok: true, json: async () => ({ hourly: { time, precipitation: pr } }) }; };
        try { ecOpen(); await new Promise(r => setTimeout(r, 50)); document.querySelector('#ec-wiz [data-a=real]').click(); await new Promise(r => setTimeout(r, 100));
            const rows = document.querySelectorAll('#ec-real .piw-row').length, first = EC.storms[0]; document.querySelector('#ec-real .piw-row[data-i="0"]').click();
            const E = EC; Object.keys(E.inf).forEach(k => { E.inf[k] = 0; }); ecRates(E); ecRun(E, undefined, undefined, 5); const A = E.c * E.c; let cells = 0; for (let k = 0; k < E.n; k++) if (!isNaN(E.z[k])) cells++;
            const exp = 55 / 1000 * cells * A, r = { url: /latitude=4[0-9]\.\d+&longitude=[0-9-]+\.\d+.*hourly=precipitation/.test(url), rows, peak: first.peak, tot: first.tot, h: first.h, rain: Math.abs(E.rainV - exp) / exp < 0.03 }; ecClose(); return r; }
        finally { window.fetch = keepF; shapes = keepS; geoOrigin = keepO; tinCache = null; invalidateCache(); } });
    t.eq('pluie réelle du site : archives lues au point du plan, orages classés, épisode rejoué heure par heure', rr, { url: true, rows: 2, peak: 30, tot: 55, h: 5, rain: true });

    // test d'écoulement : la maison dessinée (toiture, murs) est dans le relief — l'eau ruisselle sur le toit et la contourne
    const eh = await ev(async () => { await loadThree(); const keepS = shapes; shapes = []; const m = mmToWorld(1000), R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: x * m, y: -y * m }));
        for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) shapes.push({ type: 'point', layerId: 'layer-0', x: i * 3 * m, y: -j * 3 * m, z: 100000 });
        shapes.push(...buildRoof({ type: 'poly', layerId: 'layer-0', points: R(12, 12, 24, 22).map(q => Object.assign(q, { z: 102500 })) }, { pans: 2, he: 102.5, hf: 104.5, e: 0.25, ge: 0.2, fill: false, db: 0, dir: 'long' }));
        tinCache = null; invalidateCache(); const E = ecGrid(3000), at = (x, y) => { const i = Math.round((x * m - E.x0) / (E.c * m)), j = Math.round((-y * m - E.y0) / (E.c * m)); return j * E.nx + i; }, k = at(18, 17), k2 = at(4, 4);
        const r = { roof: E.roof[k] === 1 && E.surf[k] === 4, high: E.z[k] > 102.4, ground: !E.roof[k2] && Math.abs(E.z[k2] - 100) < 0.01 }; shapes = keepS; tinCache = null; invalidateCache(); return r; });
    t.eq('test d\'écoulement : la toiture dessinée est dans le relief (toit, étanche), le terrain autour inchangé', eh, { roof: true, high: true, ground: true });

    // Σ Calculs : un onglet par note (financière, cubature, pluviométrique) + Impressions ; note pluvio = méthode rationnelle ; dossier PDF avec sommaire
    await cub({ z: 99000, talus: { on: false } });
    const cn = await ev(async () => { window.__cubPdf = null; pluvioNote = null; const tabs = () => [...document.querySelectorAll('#topo-modal .calc-tabs button')].map(b => b.dataset.ct + (b.classList.contains('on') ? '*' : '')).join(',');
        const noH = () => { const b = document.getElementById('tm-body'); return b.scrollWidth <= b.clientWidth + 1; };
        openMetre(); const r = { fin: tabs(), title: document.getElementById('tm-title').textContent, h1: noH(), later: /calcul…/.test(document.getElementById('mt-quant').textContent) }; await new Promise(res => setTimeout(res, 300)); r.quant = /Total HT/.test(document.getElementById('mt-quant').textContent);
        const c1 = cubComputeCached(), c2 = cubComputeCached(); invalidateCache(); r.cache = c1 === c2 && cubComputeCached() !== c1;
        document.querySelector('#topo-modal .calc-tabs [data-ct=cub]').click(); r.cub = tabs() + '|' + !!document.querySelector('#tm-body input[type=checkbox]'); r.h2 = noH();
        document.querySelector("#topo-modal .calc-tabs [data-ct=pluvio]").click(); r.pend = /Mesure des surfaces/.test(document.getElementById("pv-surf").textContent); await new Promise(res => setTimeout(res, 400)); r.pl = tabs(); r.h3 = noH();
        const N = pluvioCfg(), R = pluvioCalc(N); r.area = Math.round(R.At); r.q = Math.abs(R.Q - R.Ca * 60 / 3600) < 1e-6 && /l\/s/.test(document.getElementById('pv-res').textContent);
        const i = document.getElementById('pv-i'); i.value = '120'; i.dispatchEvent(new Event('input', { bubbles: true })); r.i2 = pluvioCfg().I === 120 && Math.abs(pluvioCalc(pluvioCfg()).Q - 2 * R.Q) < 1e-6;
        r.noTest = !document.querySelector('#pv-test table');
        pluvioSaveTest({ I: 60, Tr: 15, Td: 30, rainV: 10, infV: 2, out: 7, ret: [{ area: 5, cap: 1, got: 1, pct: 1, max: 0.2, on: '' }] }, 1); openPluvio(); r.test = document.querySelectorAll('#pv-test tbody tr').length;
        document.querySelector('#topo-modal .calc-tabs [data-ct=print]').click(); r.pr = tabs() + '|' + document.querySelectorAll('#tm-body [data-pk]').length;
        const keep = window.jspdf, J = keep.jsPDF; let got = null; window.jspdf = Object.assign({}, keep, { jsPDF: function (o) { const d = new J(o); d.save = (fn) => { got = { fn, pages: d.getNumberOfPages() }; }; return d; } });
        try { await calcDossierPDF(); } catch (e) { got = { err: e.message }; } finally { window.jspdf = keep; } r.pdf = got && /_notes_de_calcul\.pdf$/.test(got.fn) && got.pages >= 4; r.cubAuto = !!window.__cubPdf;
        r.save = !!(_projectData().pluvio && _projectData().pluvio.test); closeTopoModal(); return r; });
    t.eq('Σ Calculs : ouverture immédiate (calculs lourds après, mis en cache) ; onglets Financier, Cubature, Pluviométrique, Soleil, Impressions ; note pluvio (Q = C·i·A), bilan du test, dossier PDF', cn,
        { fin: 'fin*,cub,pluvio,sol,print', title: 'Σ Calculs', h1: true, later: true, quant: true, cache: true, cub: 'fin,cub*,pluvio,sol,print|true', h2: true, pend: true, pl: 'fin,cub,pluvio*,sol,print', h3: true, area: cn.area, q: true, i2: true, noTest: true, test: 1, pr: 'fin,cub,pluvio,sol,print*|5', pdf: true, cubAuto: true, save: true });
    t.ok('note pluvio : surface du terrain mesurée (≈ 60 × 50 m)', Math.abs(cn.area - 3000) < 200, String(cn.area));

    // gros plan : tracer un trait ne refait plus le terrain (ni le sol fini, ni les talus) ; déplacer un point coté, si
    const perf = await ev(() => { const keep = shapes; shapes = []; const m = mmToWorld(1000);
        for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) shapes.push({ type: 'point', layerId: 'layer-0', x: i * 5 * m, y: -j * 5 * m, z: 100000 + i * 100 });
        invalidateCache(); const t1 = getTIN(); shapes.push({ type: 'line', layerId: 'layer-0', x1: 0, y1: 0, x2: 10 * m, y2: -10 * m }); invalidateCache(); const t2 = getTIN();
        shapes[5].z += 500; invalidateCache(); const t3 = getTIN(); const big = document.createElement('canvas'); big.width = 2048; big.height = 2048; const mm = imgMip(big, 300);
        const r = { same: t1 === t2, rebuilt: t3 !== t2 && Math.abs(tinZ(shapes[5].x, shapes[5].y, t3) - shapes[5].z) < 1, mip: mm.width <= 512 && mm.width >= 300, full: imgMip(big, 1800) === big, nfr: nfr(1234.5, 2) === nfr(1234.5, 2) && fmtZ(1136500) === '1136,50' && /1\s234,50/.test(nfr(1234.5, 2)) };
        shapes = keep; invalidateCache(); return r; });
    t.eq('gros plan : terrain gardé quand on trace, refait quand un point coté bouge ; fond de carte réduit ; formats de nombres', perf, { same: true, rebuilt: true, mip: true, full: true, nfr: true });

    // BASSIN DE RÉTENTION enterré : volume utile, fouille (surlargeur + talus), lit, remblai ; dans les notes de cubature, financière et pluviométrique
    const bs = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000, zk: 1 });
        invalidateCache(); const r = {}; document.getElementById('btn-bassin').click(); r.mode = mode + (bassinDraw ? '+bassin' : '');
        setMode('select-box'); bassinCreate([[0, 0], [10, 0], [10, 5], [0, 5]].map(([x, y]) => ({ x: x * m, y: -y * m }))); const b = shapes[shapes.length - 1];
        r.panel = /Alvéolaire/.test(document.getElementById('t2-panel').textContent) && /Volume utile/.test(document.getElementById('bs-res').textContent) && !!document.querySelector('#bs-svg svg polygon') && /TN fini 100,00/.test(document.getElementById('bs-svg').textContent) && /fouille 98,10/.test(document.getElementById('bs-svg').textContent);
        const C = bassinCalc(b), near = (a, v, t) => Math.abs(a - v) < (t || 0.05);
        r.alv = near(C.A, 50) && near(C.Vut, 47.5) && near(C.zTop, 99200, 1) && near(C.zFouille, 98100, 1) && near(C.Df, 1.9, 0.001) && near(C.Vf, 192.0, 0.2) && near(C.Vlit, 6.58) && near(C.Vrem, 135.4, 0.2);
        bassinSet('t', 'beton'); const Cb = bassinCalc(b); r.beton = near(Cb.Vut, 66.24) && b.bassin.cover === 800 && Cb.beton > 0;
        bassinSet('t', 'buse'); const Cu = bassinCalc(b); r.buse = Cu.n === 3 && near(Cu.Vut, 3 * Math.PI / 4 * 10, 0.01);
        bassinSet('t', 'alv'); bassinSet('tal', '0'); r.blinde = near(bassinCalc(b).Vf, 65.785 * 1.9, 0.2);
        const H = document.createElement('div'); H.id = 'cb-res'; document.body.appendChild(H); runCubature(); r.cub = /Bassins de rétention/.test(H.textContent) && /Bassin 1/.test(H.textContent); H.remove();
        const Q = metreQuant(); r.fin = !!Q && Q.rows.some(x => /Bassin — fouille/.test(x.name) && x.code === '__DEB') && Q.rows.some(x => /structure alvéolaire/.test(x.name)) && Q.rows.some(x => /remblai/.test(x.name) && x.code === '__REM');
        openPluvio(); await new Promise(res => setTimeout(res, 300)); r.pluvio = /Bassins \(1\)/.test(document.getElementById('pv-res').textContent); closeTopoModal();
        await open3D(); await new Promise(res => setTimeout(res, 500)); let n3 = 0; V3.root.traverse(o => { if (o.userData && o.userData.bassin) n3++; }); r.v3 = n3; close3D();
        t2PanelClose(); setMode('select-box'); shapes = keep; invalidateCache(); saveState(); return r; });
    t.eq('bassin de rétention : alvéolaire / béton / buses, fouille avec surlargeur et talus, lit, remblai ; notes cubature, financière, pluvio ; 3D', bs,
        { mode: 'poly+bassin', panel: true, alv: true, beton: true, buse: true, blinde: true, cub: true, fin: true, pluvio: true, v3: 1 });

    // talus en 3D (rendu naturel) : deux plateformes voisines à 1 m d'écart avec un coin entre elles ; plus de grands pans « terre » (budget de triangles tenu)
    const tz = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) shapes.push({ type: 'point', layerId: TN, x: i * 25 * m, y: -j * 25 * m, z: 100000 + i * 150 + j * 80, zk: 1 });
        const pf = (P, z) => ({ type: 'poly', layerId: 'layer-0', zk: 1, points: P.map(([x, y]) => ({ x: x * m, y: -y * m, z })), talus: { on: true, kR: '3/2', kD: '1/1' } });
        shapes.push(pf([[-200, -150], [0, -140], [-4, 160], [-210, 150]], 101000), pf([[6, -150], [210, -160], [215, 150], [-2, 165]], 100000)); invalidateCache(); saveState();
        const nat = document.getElementById('v3-nat'); if (nat && !nat.checked) nat.click(); const tal = document.getElementById('v3-tal'); if (tal && !tal.checked) tal.click();
        await open3D(); await new Promise(res => setTimeout(res, 800)); build3DScene(); const S = V3.terrStats; close3D(); shapes = keep; invalidateCache(); saveState();
        return { budget: S.budget > 0, small: S.epMaxA < 6 * S.step * S.step, tris: S.tris < 400000 }; });
    t.eq('talus 3D : bande et angles découpés finement, pas de grand pan de terre, budget de triangles tenu', tz, { budget: true, small: true, tris: true });

    // FAÇONNER (clic droit) : deux plateformes séparées par un coin et une bande étroite → un seul ouvrage, vides comblés, talus continu ; se défait
    const fc = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 99500 + i * 40, zk: 1 });
        const pf = (P, z) => ({ type: 'poly', layerId: 'layer-0', zk: 1, points: P.map(([x, y]) => ({ x: x * m, y: -y * m, z })), talus: { on: true, kR: '3/2', kD: '1/1' } });
        const a = pf([[-20, -10], [0, -10], [0, 10], [-20, 10]], 101000), b = pf([[2.5, -10], [20, -10], [20, 10], [1.5, 10]], 100500); shapes.push(a, b); invalidateCache(); saveState();
        const gap = { x: 1 * m, y: -0 * m }, k0 = finishedModel().at(gap.x, gap.y).kind, r = {};
        const cv = canvas.getBoundingClientRect(), sx = a.points[0].x * camera.zoom + camera.x + 40, sy = -0 + (a.points[0].y + a.points[2].y) / 2 * camera.zoom + camera.y; selectedShapes = [a, b];
        canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: cv.left + 300, clientY: cv.top + 300 })); const menu = document.getElementById('ctx-menu');
        r.menu = !!menu && /Façonner \(2 plateformes\)/.test(menu.textContent); const btn = menu && [...menu.querySelectorAll('button')].find(x => /Façonner/.test(x.textContent));
        if (btn) btn.click(); await new Promise(res => setTimeout(res, 300)); const F = shapes.filter(x => x.faconFill);
        r.fill = F.length >= 1 && F.every(f => f.points.every(q => q.z >= 100500 - 1 && q.z <= 101000 + 1)) && a.facon && a.facon === b.facon && !document.getElementById('ctx-menu');
        const k1 = finishedModel().at(gap.x, gap.y).kind; r.kinds = (k0 !== 1) + '>' + k1;
        selectedShapes = [a]; const it = ctxItems().filter(Boolean).map(x => x[1]); r.items = it.slice(0, 2).join('|');
        faconUndo(a.facon); r.undo = !shapes.some(x => x.faconFill) && !a.facon && !b.facon && finishedModel().at(gap.x, gap.y).kind === k0;
        shapes = keep; invalidateCache(); saveState(); return r; });
    t.eq('façonner (clic droit) : vides comblés au niveau des plateformes, un seul talus ; refaçonner / défaire', fc, { menu: true, fill: true, kinds: 'true>1', items: 'Refaçonner|Défaire le façonnage', undo: true });

    // TRANCHÉE sur une plateforme en déblai : regard dedans, l'autre bout pile sur l'angle → cotes du terrassement (pas du terrain naturel), dessus qui suit le sol fini en 3D
    const tq = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 101000, zk: 1 });
        const pl = { type: 'poly', layerId: 'layer-0', zk: 1, points: [[0, 0], [20, 0], [20, 12], [0, 12]].map(([x, y]) => ({ x: x * m, y: -y * m, z: 100000 })), talus: { on: true, kR: '3/2', kD: '1/1' } }; shapes.push(pl); invalidateCache();
        trenchDraw = trClone(trCur); const tr = trCreate([{ x: 6 * m, y: -5 * m }, { x: 20 * m, y: -12 * m }]); trenchDraw = null; tr.points[0].reg = true; invalidateCache(); saveState();
        const r = {}, N0 = trNode(tr, 0), N1 = trNode(tr, 1); r.cotes = [N0.t, N1.t].map(v => Math.round(v)).join('/');
        await open3D(); await new Promise(res => setTimeout(res, 500)); let zc = -Infinity, nPieces = 0; const corner = { x: 20, y: 12 };
        const Zp = (V3.exag || 1) * (100 - V3.zmin), rp = V3.root.position;
        V3.root.traverse(o => { if (!o.isMesh || !o.material || o.material.opacity !== 0.32) return; nPieces++; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); const wx = mmToWorld(x * 1000), wy = -mmToWorld(y * 1000); if (Math.hypot(wx - 20 * m, wy + 12 * m) < 0.5 * m) zc = Math.max(zc, pa.getZ(i)); } });
        r.plan = nPieces === 0; close3D(); shapes = keep; invalidateCache(); saveState(); return r; });
    t.eq('tranchée sur plateforme : cotes du terrassement aux deux bouts ; en plan seulement (rien dans la vue 3D)', tq, { cotes: '100000/100000', plan: true });

    // ROUTES importées : la chaussée entre ses deux bords est en enrobé (plan et 3D, rendu naturel)
    const rd = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000 + i * 50, zk: 1 });
        const E = (y) => ({ type: 'poly', open: true, layerId: 'layer-0', points: [-40, -20, 0, 20, 40].map(x => ({ x: x * m, y: -y * m, z: 100000 + x * 5 })), rtOf: 'bm-rt', road: { w: 6, rid: 'bm-rt-0' }, name: 'Bord de chaussée' });
        shapes.push(E(-3), E(3)); invalidateCache(); saveState(); const r = { polys: roadPolys().length, inside: roadAt(0, 0), outside: roadAt(0, -10 * m) };
        const nat = document.getElementById('v3-nat'); if (nat && !nat.checked) nat.click(); await open3D(); await new Promise(res => setTimeout(res, 500)); build3DScene(); r.asphalt = V3.terrStats.road > 0; close3D();
        shapes = keep; invalidateCache(); saveState(); return r; });
    t.eq('routes : chaussée entre les deux bords, en enrobé en 3D', rd, { polys: 1, inside: true, outside: false, asphalt: true });
    // ROUTE TRACÉE : l'axe dessiné fait la route comme la génération automatique ; elle suit son axe, sa largeur ; points de chaussée mis de côté puis rendus
    const rdt = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264'), r = {};
        rdOpt.w = 6; const a0 = rdMake([{ x: -20 * m, y: 0 }, { x: 20 * m, y: 0 }]).s; saveState(); r.wait = !shapes.some(x => x.rdOf); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000, zk: 1, code: 'TN' }); saveState(); r.late = shapes.filter(x => x.rdOf === a0.rdAx.id).length === 2; shapes = [];
        for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000 + i * 400 + (i * j % 3) * 150, zk: 1, code: 'TN' });
        shapes.push({ type: 'point', layerId: TN, x: 5 * m, y: 0.5 * m, z: 104000, zk: 1, code: 'TN' }); invalidateCache(); saveState(); const n0 = shapes.filter(x => x.type === 'point').length;
        startRoad(); r.panel = !!document.getElementById('rd-w'); rdOpt.w = 6; rdOpt.prof = 'lisse'; currentPolygon = [{ x: -45 * m, y: 0 }, { x: 0, y: 0 }, { x: 45 * m, y: -20 * m }]; isDrawing = true; finishPline();
        const ax = shapes.find(x => x.rdAx), E = () => shapes.filter(x => x.rdOf === ax.rdAx.id); r.edges = E().length === 2 && E().every(x => x.road && x.road.w === 6 && x.points.every(q => hasZ(q.z)));
        const [e1, e2] = E(), k = Math.floor(e1.points.length / 2), w = Math.hypot(e1.points[k].x - e2.points[k].x, e1.points[k].y - e2.points[k].y) / m; r.flat = Math.abs(e1.points[k].z - e2.points[k].z) <= 1 && Math.abs(w - 6) < 0.2;
        r.smooth = e1.points.every((q, i) => !i || Math.abs(q.z - e1.points[i - 1].z) < 1200); r.pt = !shapes.some(x => x.type === 'point' && Math.abs(x.y - 0.5 * m) < 1 && Math.abs(x.x - 5 * m) < 1) && ax.rdAx.rm.length >= 1;
        r.asphalt = roadAt(-20 * m, 0) && !roadAt(-20 * m, -10 * m);
        ax.points[0] = { x: -45 * m, y: -30 * m }; ax.points[1] = { x: 0, y: -30 * m }; ax.points[2] = { x: 45 * m, y: -30 * m }; saveState(); r.follow = roadAt(0, -30 * m) && !roadAt(-20 * m, 0) && shapes.some(x => x.type === 'point' && Math.abs(x.y - 0.5 * m) < 1);
        selectedShapes = [ax]; openSelectionParamModal(); const we = document.getElementById('rd-w'); r.y = !!we; if (we) { we.value = '8'; we.dispatchEvent(new Event('input', { bubbles: true })); we.dispatchEvent(new Event('change', { bubbles: true })); spLiveApply(); spLiveCommit(); closeSelectionParamModal(); } r.wide = ax.rdAx.w === 8 && shapes.filter(x => x.rdOf === ax.rdAx.id).every(x => x.road.w === 8);
        shapes = shapes.filter(x => x !== ax); saveState(); r.gone = !shapes.some(x => x.rdOf) && shapes.filter(x => x.type === 'point').length === n0;
        t2PanelClose(); setMode('select-box'); selectedShapes = []; shapes = keep; invalidateCache(); saveState(); return r; });
    t.eq('route tracée : axe → chaussée plate au profil lissé, bords en lignes de rupture, enrobé ; suit son axe, largeur en Y ; supprimée, le terrain est rendu ; tracée sans terrain, faite dès qu\'il arrive', rdt, { wait: true, late: true, panel: true, edges: true, flat: true, smooth: true, pt: true, asphalt: true, follow: true, y: true, wide: true, gone: true });
    // route : un profil en travers par sommet de l'axe (P1 au 1er sommet) ; chaque profil : Z de l'axe, largeurs gauche / droite, dévers ; un sommet ajouté = un profil de plus
    const rdp = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264'), r = {};
        for (let i = -2; i <= 8; i++) for (let j = -3; j <= 3; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000, zk: 1, code: 'TN' }); invalidateCache(); saveState();
        startRoad(); rdOpt.w = 6; currentPolygon = [{ x: 0, y: 0 }, { x: 24 * m, y: 0 }, { x: 60 * m, y: 0 }]; isDrawing = true; finishPline(); t2PanelClose(); setMode('select-box'); const ax = shapes.find(x => x.rdAx); r.prof = rdGeo(ax).pr.map(p => p.s).join(',') === '0,24,60';
        selectedShapes = [ax]; rdPick = null; openSelectionParamModal(); const set = (id, v) => { const e = document.getElementById(id); e.value = v; }; set('rd-pz-1', '101'); set('rd-pwl-1', '5'); set('rd-pdr-1', '-2,5'); spLiveApply(); spLiveCommit(); closeSelectionParamModal();
        r.onVertex = !!(ax.points[1].rd && ax.points[1].rd.wl === 5);
        const E = shapes.filter(x => x.rdOf === ax.rdAx.id), L = E.find(x => x.points.some(q => q.y < -4 * m)), Rr = E.find(x => x !== L), pl = L.points.find(q => Math.abs(q.x - 24 * m) < 1), prr = Rr.points.find(q => Math.abs(q.x - 24 * m) < 1);
        r.left = !!pl && Math.abs(pl.y + 5 * m) < 1 && Math.abs(pl.z - 101000) <= 1; r.right = !!prr && Math.abs(prr.y - 3 * m) < 1 && Math.abs(prr.z - (101000 - 75)) <= 1;
        const pm = L.points.find(q => Math.abs(q.x - 12 * m) < 1); r.lerp = !!pm && Math.abs(pm.y + 4 * m) < 2 && Math.abs(pm.z - 100500) <= 2; const pe = L.points.find(q => Math.abs(q.x - 60 * m) < 1); r.end = !!pe && Math.abs(pe.y + 3 * m) < 2;
        r.pick = findShapeAt(60 * m, 2 * m) === ax && rdPick && rdPick.key === 2;
        selectedShapes = [ax]; const g = allGrips().find(x => x.kind === 'p-add' && x.s === ax && x.i === 1); r.add = !!g; if (g) { startGrip(g); gripApply(42 * m, -10 * m); endGrip(false); } r.more = rdGeo(ax).pr.length === 4 && !!(ax.points[1].rd && ax.points[1].rd.wl === 5) && shapes.filter(x => x.rdOf === ax.rdAx.id).some(x => x.points.some(q => q.y < -9 * m));
        selectedShapes = []; shapes = keep; invalidateCache(); saveState(); return r; });
    t.eq('route : un profil en travers par sommet de l\'axe ; chaque profil réglable (Z axe, largeur gauche / droite, dévers), en ligne droite entre profils ; clic sur un profil ; un sommet ajouté à la poignée + = un profil de plus', rdp, { prof: true, onVertex: true, left: true, right: true, lerp: true, end: true, pick: true, add: true, more: true });

    // bassin à deux fonds (fosse dans une fosse) : la dalle de la grande plateforme n'est percée qu'une fois, pas de pan d'herbe par-dessus l'eau
    const ff = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 99800, zk: 1 });
        const circ = (cx, cy, r, z, n) => ({ type: 'poly', layerId: 'layer-0', zk: 1, points: Array.from({ length: n }, (_, k) => ({ x: (cx + Math.cos(k / n * 6.283) * r * 1.4) * m, y: -(cy + Math.sin(k / n * 6.283) * r) * m, z })), talus: { on: true, kR: '3/2', kD: '1/1' } });
        const big = { type: 'poly', layerId: 'layer-0', zk: 1, points: [[-30, -25], [30, -25], [30, 25], [-30, 25]].map(([x, y]) => ({ x: x * m, y: -y * m, z: 100000 })), talus: { on: true, kR: '3/2', kD: '1/1' } };
        const f1 = circ(0, 0, 9, 98500, 36), f2 = circ(2, 1, 3, 97000, 24); shapes.push(big, f1, f2); invalidateCache(); saveState();
        const nat = document.getElementById('v3-nat'); if (nat && !nat.checked) nat.click(); await open3D(); await new Promise(res => setTimeout(res, 600)); build3DScene();
        const Zt = (V3.exag || 1) * (100 - V3.zmin); let bad = 0, tot = 0;
        V3.root.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || (o.userData && o.userData.brushOv)) return; const pa = o.geometry.attributes.position, idx = o.geometry.index ? o.geometry.index.array : null, n = idx ? idx.length / 3 : pa.count / 3;
            for (let t = 0; t < n; t++) { const v = [0, 1, 2].map(k => idx ? idx[3 * t + k] : 3 * t + k); if (!v.every(i => Math.abs(pa.getZ(i) - Zt) < 0.01)) continue; tot++;
                const cx = v.reduce((a, i) => a + pa.getX(i), 0) / 3, cy = v.reduce((a, i) => a + pa.getY(i), 0) / 3; if (pointInPolygon(mmToWorld(cx * 1000), -mmToWorld(cy * 1000), f1.points)) bad++; } });
        close3D(); shapes = keep; invalidateCache(); saveState(); return { dalle: tot > 0, surEau: bad }; });
    t.eq('fosse dans une fosse : dalle percée une seule fois, rien au-dessus de l\'eau', ff, { dalle: true, surEau: 0 });

    // sous-sols empilés au même contour (SS1 talus + recul, SS2 paroi dessous) : dans le contour le fond de SS2, au bord une paroi jusqu'à SS1, puis la risberme (recul) et le talus de SS1 ; quel que soit l'ordre de dessin
    const ss = await ev(async () => { const keep = shapes, m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264'), out = {};
        for (const ordre of ['ss1-dabord', 'ss2-dabord']) { shapes = []; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 108000, zk: 1 });
            const R = [[-10, -6], [10, -6], [10, 6], [-10, 6]].map(([x, y]) => ({ x: x * m, y: -y * m })), ss1 = { type: 'poly', layerId: 'layer-0', zk: 1, points: R.map(q => ({ x: q.x, y: q.y, z: 104800 })), talus: { on: true, kR: '3/2', kD: '1/1', edges: [null, { off: true }, null, { off: true }] } },
                ss2 = { type: 'poly', layerId: 'layer-0', zk: 1, points: R.map(q => ({ x: q.x, y: q.y, z: 101430 })), talus: { on: true, kR: '3/2', kD: '1/1', edges: R.map(() => ({ off: true })) } };
            shapes.push(...(ordre === 'ss1-dabord' ? [ss1, ss2] : [ss2, ss1])); invalidateCache(); saveState(); const FM = finishedModel(), z = (x, y) => Math.round(FM.at(x * m, -y * m).z);
            out[ordre] = { fond: z(0, 0), bordDedans: z(0, 5.8), haut: z(0, 6.3), talus: z(0, 8.5), paroiEO: z(10.5, 0), tn: z(0, 30) };
            if (ordre === 'ss1-dabord') { await open3D(); await new Promise(res => setTimeout(res, 300)); build3DScene(); const Z1 = (V3.exag || 1) * (104.8 - V3.zmin); let dalle = 0; V3.root.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || (o.userData && o.userData.brushOv)) return; const pa = o.geometry.attributes.position, idx = o.geometry.index ? o.geometry.index.array : null, n = idx ? idx.length / 3 : pa.count / 3;
                for (let t = 0; t < n; t++) { const v = [0, 1, 2].map(k => idx ? idx[3 * t + k] : 3 * t + k); if (!v.every(i => Math.abs(pa.getZ(i) - Z1) < 0.01)) continue; const cx = v.reduce((a, i) => a + pa.getX(i), 0) / 3, cy = v.reduce((a, i) => a + pa.getY(i), 0) / 3; if (Math.abs(cx - worldToMm(0) / 1000) < 9 && Math.abs(cy) < 5) dalle++; } }); out.dalleSS1 = dalle; let zw = -Infinity; V3.root.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); if (y > 6.01 && y < 6.3 && Math.abs(x) < 8) zw = Math.max(zw, pa.getZ(i)); } });
                out.paroiSousTalus = zw / (V3.exag || 1) + V3.zmin < 105.5; close3D(); } }
        shapes = keep; invalidateCache(); saveState(); return out; });
    const SSx = { fond: 101430, bordDedans: 101430, haut: 105100, talus: 107300, paroiEO: 108000, tn: 108000 };
    t.eq('sous-sols empilés au même contour : fond de SS2, paroi jusqu\'à SS1 là où SS1 a son talus (pas jusqu\'au terrain), paroi jusqu\'en haut là où SS1 est en paroi, dans les deux ordres de dessin, pas de dalle SS1 par-dessus', ss, { 'ss1-dabord': SSx, dalleSS1: 0, paroiSousTalus: true, 'ss2-dabord': SSx });
    // FAÇONNER des plateformes qui se recouvrent : la plus basse est découpée par la plus haute (plus de plateforme sous une autre) ; une fosse reste ; tout se défait
    const fo = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100300, zk: 1 });
        const pf = (P, z) => ({ type: 'poly', layerId: 'layer-0', zk: 1, points: P.map(([x, y]) => ({ x: x * m, y: -y * m, z })), talus: { on: true, kR: '3/2', kD: '1/1' } });
        const hi = pf([[-20, -10], [5, -10], [5, 10], [-20, 10]], 101000), lo = pf([[0, -12], [25, -12], [25, 12], [0, 12]], 100000), pit = pf([[12, -3], [18, -3], [18, 3], [12, 3]], 99000);
        shapes.push(hi, lo, pit); invalidateCache(); saveState(); await loadPolyClip(); const A = (s) => Math.round(Math.abs(polyArea(s.points)) / m / m), r = { before: [A(hi), A(lo), A(pit)].join('/') };
        selectedShapes = [hi, lo, pit]; const gid = await faconner([hi, lo, pit]);
        r.after = [A(hi), A(lo), A(pit)].join('/'); r.noOverlap = !lo.points.some(v => v.x < 5 * m - 1 && Math.abs(v.y) < 10 * m - 1) && lo.points.every(v => v.z === 100000);
        r.fm = finishedModel().at(2 * m, 0).z; r.talus = [hi, lo, pit].every(s => { const g = talusGeom(s); return !!g; });
        faconUndo(gid); r.undo = [A(hi), A(lo), A(pit)].join('/') + '|' + !shapes.some(x => x.faconFill || x.faconPiece) + '|' + !lo.faconBak;
        shapes = keep; invalidateCache(); saveState(); return r; });
    t.eq('façonner : plateformes qui se recouvrent découpées (la plus haute garde le recouvrement), fosse gardée, talus présents, défaire restaure', fo,
        { before: '500/600/36', after: '500/500/36', noOverlap: true, fm: 101000, talus: true, undo: '500/600/36|true|true' });

    // MAILLAGE : mailles de sondage (couches depuis le TN), déblais décomposés par couche dans la note de cubature ; pollution par classe ; tableau collé
    const ml = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264'), r = {};
        for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000, zk: 1 });
        const pf = { type: 'poly', layerId: 'layer-0', zk: 1, points: [[-10, -10], [10, -10], [10, 10], [-10, 10]].map(([x, y]) => ({ x: x * m, y: -y * m, z: 98000 })), talus: { on: false } }; shapes.push(pf);
        const cell = (P) => ({ type: 'poly', layerId: 'layer-0', points: P.map(([x, y]) => ({ x: x * m, y: -y * m })) });
        const g = cell([[-30, -30], [30, -30], [30, 30], [-30, 30]]), p1 = cell([[-30, -30], [0, -30], [0, 30], [-30, 30]]); shapes.push(g, p1); saveState();
        selectedShapes = [g]; mailPick = { set: 'G2 PRO', k: 'geo' }; mailClip = null; startMaille(); r.geo = !!g.maille && g.maille.k === 'geo' && !isPlateforme(g) && /Maillage/.test(document.getElementById('t2-panel').textContent) && !!document.getElementById('ml-svg');
        // tableau collé depuis le rapport
        document.getElementById('ml-paste').value = '0,00\t0,30\tTerre végétale\n0,30 - 1,50  Limon argileux  0,6 MPa\n1,50  6,00  Marne compacte 2,5'; mailImport();
        r.parse = g.maille.cs.map(c => c.sub + ':' + c.ep + (c.mpa !== undefined ? ':' + c.mpa : '')).join(' ');
        selectedShapes = [p1]; mailPick = { set: 'DIAG POLLUTION', k: 'pol' }; startMaille(); document.getElementById('ml-paste').value = '0 0,5 ISDI\n0,5 3 ISDND HAP, Hydrocarbures (HCT C10-C40)'; mailImport();
        r.pol = p1.maille.cs.map(c => c.cl + (c.pol ? ':' + c.pol : '')).join(' ');
        setMode('select-box'); mailNoteCfg().on = { 'G2 PRO': true, 'DIAG POLLUTION': true }; invalidateCache(); cubCC = null; const CC = cubComputeCached();
        const G = mailDecomp(CC, 'G2 PRO'), P = mailDecomp(CC, 'DIAG POLLUTION'), pc = (R, n) => { const x = R.rows.find(q => q.nm === n); return x ? Math.round(x.pct) : null; };
        r.D = Math.round(CC.D); r.g = [pc(G, 'Terre végétale'), pc(G, 'Limon argileux'), pc(G, 'Marne compacte')].join('/'); r.mpa = Math.round(G.rows.find(q => q.nm === 'Limon argileux').mpa * 100) / 100;
        r.p = [pc(P, 'ISDI'), pc(P, 'ISDND'), pc(P, 'Hors maillage')].join('/'); r.hap = /HAP/.test(P.rows.find(q => q.nm === 'ISDND').pol);
        const H = mailCubHTML(CC); r.html = /Déblais par couche/.test(H) && /Marne compacte/.test(H) && /ISDND/.test(H);
        // glisser la limite TV / limon dans la colonne : épaisseur changée par pas de 5 cm
        mailPanel(g); mailSel = 0; const sv = document.getElementById('ml-svg'), hb = sv.querySelector('[data-b="0"]'), rb = hb.getBoundingClientRect();
        hb.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: rb.x + 20, clientY: rb.y + 5 })); dispatchEvent(new PointerEvent('pointermove', { clientX: rb.x + 20, clientY: rb.y + 25 })); dispatchEvent(new PointerEvent('pointerup', {}));
        r.drag = g.maille.cs[0].ep > 300 && g.maille.cs[0].ep % 50 === 0;
        const sv2 = JSON.parse(JSON.stringify({ shapes: [g.maille], n: mailNote })); r.save = sv2.shapes[0].cs.length === 3 && sv2.n.on['G2 PRO'] === true;
        t2PanelClose(); shapes = keep; selectedShapes = []; invalidateCache(); saveState(); return r; });
    t.eq('maillage : mailles géologie et pollution, tableau collé, déblai réparti par couche (TN → 2 m : 15/60/25 %), classes ISDI/ISDND, limite tirée à la souris', ml,
        { geo: true, parse: 'tv:300 limon:1200:0.6 marne:4500:2.5', pol: 'isdi isdnd:HAP, Hydrocarbures (HCT C10-C40)', D: 800, g: '15/60/25', mpa: 0.6, p: '13/38/50', hap: true, html: true, drag: true, save: true });

    // revue des volets (Topo) : courbes (aperçu, couleur et plume), bassin (blocs + alerte de volume), maillage (mailles en série, rétractables, sondages et zone d'effet partagée, légende), infiltration selon le maillage
    const tp = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264'), r = {};
        for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000 + i * 400, zk: 1 }); tinCache = null; invalidateCache(); saveState();
        openContoursDialog(); const pv = document.getElementById('ct-prev').textContent; document.getElementById('ct-eq').value = '1'; document.getElementById('ct-eq').dispatchEvent(new Event('change')); const pv2 = document.getElementById('ct-prev').textContent;
        r.prev = /courbes/.test(pv) && /maîtresse/.test(pv2) && /Maîtresses : /.test(pv2) && pv !== pv2; document.getElementById('ct-cM').value = '#ff0000'; document.getElementById('ct-wM').value = '2'; generateContours(); closeTopoModal();
        const LM = layers.find(l => l.name === 'Courbes maîtresses'); r.style = !!LM && LM.color === '#ff0000' && LM.width === 2;
        // maillage : deux mailles tracées d'affilée, l'outil reste actif
        mailPick = { set: 'G2 TEST', k: 'geo' }; mailClip = null; startMaille(); mailCreate([[0, 0], [10, 0], [10, 10], [0, 10]].map(([x, y]) => ({ x: x * m, y: -y * m }))); r.cont = mode === 'poly' && mailDraw;
        mailCreate([[10, 0], [20, 0], [20, 10], [10, 10]].map(([x, y]) => ({ x: x * m, y: -y * m }))); r.cells = mailList('G2 TEST').length === 2 && document.querySelectorAll('#t2-panel .ml-cell').length === 2 && document.querySelectorAll('#t2-panel .ml-cell[open]').length === 1;
        // sondages + zone d'effet : la zone se partage à la médiatrice ; Recalculer garde les couches de chaque sondage
        setMode('select-box'); mailSondStart(); [[-30, 5], [-10, 5]].forEach(([x, y]) => { shapes.push({ type: 'point', layerId: 'layer-0', x: x * m, y: -y * m }); saveState(); }); setMode('select-box');
        const sd = mailSonds('G2 TEST'); r.sonds = sd.map(p => p.name + (p.z === undefined ? '' : '!z')).join(',') + '|' + !tinNodes().some(n => sd.some(p => Math.abs(n.x - p.x) < 1 && Math.abs(n.y - p.y) < 1));
        mailSplit([[-40, 0], [0, 0], [0, 10], [-40, 10]].map(([x, y]) => ({ x: x * m, y: -y * m }))); const cz = mailList('G2 TEST').filter(c => c.maille.zid), ar = cz.map(c => Math.round(Math.abs(polyArea(c.points)) / m / m)).sort().join('/');
        r.split = cz.length + ':' + ar; cz[0].maille.cs[0].ep = 777; const keepName = cz[0].name; sd[0].x += 2 * m; mailResplit(); const cz2 = mailList('G2 TEST').filter(c => c.maille.zid);
        r.resplit = cz2.length === 2 && cz2.find(c => c.name === keepName).maille.cs[0].ep === 777 && cz2.map(c => Math.round(Math.abs(polyArea(c.points)) / m / m)).sort().join('/') !== ar;
        r.legend = mailLegendItems('G2 TEST').length >= 1 && /Légende du plan/.test(document.getElementById('t2-panel').textContent); t2PanelClose();
        // infiltration : un sol argileux du maillage infiltre moins qu'un sable
        const E = ecGrid(4000); r.mailSet = E.mailSet; const k0 = (() => { for (let k = 0; k < E.n; k++) { const i = k % E.nx, j = Math.floor(k / E.nx), x = E.x0 + i * E.c * E.m, y = E.y0 + j * E.c * E.m; if (E.surf[k] === 0 && pointInPolygon(x, y, cz2[0].points)) return k; } return -1; })();
        cz2[0].maille.cs = [{ ep: 300, sub: 'argile' }, { sub: 'argile' }]; ecRates(E); const a1 = E.rate[k0]; cz2[0].maille.cs = [{ ep: 300, sub: 'sable' }, { sub: 'sable' }]; ecRates(E); const a2 = E.rate[k0]; r.inf = k0 >= 0 && a2 > a1 * 10;
        // bassin : volume utile trop faible → alerte et hauteur conseillée
        pluvioNote = { S: [1] }; const keepPC = pluvioCalc; window.pluvioCalc = () => ({ Vs: 9999 }); const b = { type: 'poly', layerId: 'layer-0', points: [[30, 0], [40, 0], [40, 5], [30, 5]].map(([x, y]) => ({ x: x * m, y: -y * m })) }; bassinCreate(b.points);
        const bt = document.getElementById('t2-panel').textContent; r.bassin = /Volume insuffisant/.test(bt) && /Il faudrait une hauteur/.test(bt) && /Stockage/.test(bt) && /Terrassement/.test(bt); window.pluvioCalc = keepPC; pluvioNote = null; t2PanelClose();
        shapes = keep; tinCache = null; invalidateCache(); saveState(); setMode('select-box'); return r; });
    t.eq('volets Topo : aperçu et style des courbes, mailles en série et rétractables, sondages et zone d\'effet partagée (recalcul qui garde les couches), légende, infiltration selon le sol, alerte de volume du bassin', tp,
        { prev: true, style: true, cont: true, cells: true, sonds: 'S1,S2|true', split: '2:200/200', resplit: true, legend: true, mailSet: 'G2 TEST', inf: true, bassin: true });

    // revue des volets (Y, Σ, calques) : mini-plan des arêtes cliquable et pastilles par type ; Financier sans prix ; parcours de l'eau ; aperçu de la page de garde ; calques glissés-déposés et comptés
    const v4 = await ev(async () => { const keep = shapes, keepL = layers.slice(); shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264'), r = {};
        for (let i = 0; i <= 12; i++) for (let j = 0; j <= 10; j++) shapes.push({ type: 'point', layerId: TN, x: i * 5 * m, y: -j * 5 * m, z: 100000 + i * 200, zk: 1 });
        const pl = { type: 'poly', layerId: 'layer-0', zk: 1, points: [[20, 15], [40, 15], [40, 25], [20, 25]].map(([x, y]) => ({ x: x * m, y: -y * m, z: 101000 })), talus: { on: true, kR: '3/2', kD: '1/1', cx: true, edges: [null, { off: true }, null, null] } };
        shapes.push(pl); tinCache = null; invalidateCache(); saveState(); selectedShapes = [pl]; openSelectionParamModal(); spTabGo('talus');
        const g = document.querySelectorAll('#tal-x svg [data-te]'); r.mini = g.length === 4; g[2].dispatchEvent(new MouseEvent('click', { bubbles: true })); r.open = !!document.querySelector('#tal-x .tal-j[data-ti="2"][open]') && document.querySelectorAll('#tal-x .tal-j[open]').length === 1;
        r.pill = [...document.querySelectorAll('#tal-x .tal-pill')].map(p => p.title).join(','); r.title = document.getElementById('selparam-title').textContent; closeSelectionParamModal(); selectedShapes = [];
        openMetre(); await new Promise(res => setTimeout(res, 400)); r.prix = /prix à renseigner/.test(document.getElementById('tm-body').textContent);
        calcTab('pluvio'); await new Promise(res => setTimeout(res, 300)); r.flow = /Parcours de l'eau/.test(document.getElementById('tm-body').textContent) && /Dessinez un bassin/.test(document.getElementById('pv-flow').textContent);
        calcTab('print'); r.prev = /Sommaire/.test(document.getElementById('cp-prev').textContent) && /Note de cubature/.test(document.getElementById('cp-prev').textContent); closeTopoModal();
        const a = ensureLayer('Essai A', '#ff0000'), b = ensureLayer('Essai B', '#00ff00'); setLayerGroup(b, 'Réseaux'); layMove(a, b); r.move = layers.findIndex(l => l.id === a) === layers.findIndex(l => l.id === b) - 1 && layGroupOf(layers.find(l => l.id === a)) === 'Réseaux';
        const c = ensureLayer('Essai C', '#0000ff'); layMoveToGroup(c, 'Réseaux'); r.grp = layGroupOf(layers.find(l => l.id === c)) === 'Réseaux';
        openLayerModal(); const nm = [...document.querySelectorAll('#layers-list .lay-name')].find(x => x.textContent.trim() === 'Terrain naturel'); r.count = nm && nm.dataset.n === '143'; r.drag = document.querySelectorAll('#layers-list .lay-row[draggable="true"]').length > 2; document.getElementById('layer-modal').classList.add('hidden');
        layers = keepL; shapes = keep; tinCache = null; invalidateCache(); saveState(); updateLayerUI(); return r; });
    t.eq('volets Y, Σ et calques : mini-plan cliquable et pastilles par type, nom de la plateforme en titre, prix à renseigner, parcours de l\'eau, aperçu de la page de garde, calques déplacés par glisser-déposer et comptés', v4,
        { mini: true, open: true, pill: 'Déblai,Paroi,Déblai,Remblai', title: 'PF1 — à 101,00 m', prix: true, flow: true, prev: true, move: true, grp: true, count: true, drag: true });
    // nappe : le niveau d'eau se gère dans le maillage (type Hydrogéologie) ; niveau plan, eau là où le sol est dessous ; hors de la décomposition du déblai ; l'outil EAU y mène
    const np = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000 + i * 1000, zk: 1 });
        tinCache = null; invalidateCache(); const r = {}; startWater(); r.tool = mailDraw && mailPick.k === 'hyd' && !document.getElementById('btn-water'); setMode('select-box'); mailDraw = false;
        mailPick = { set: 'NAPPE', k: 'hyd' }; mailCreate([[-25, -25], [25, -25], [25, 25], [-25, 25]].map(([x, y]) => ({ x: x * m, y: -y * m }))); const c = mailList('NAPPE')[0];
        r.made = !!c && c.maille.k === 'hyd' && !!c.water && c.water.nappe === 1 && c.name === 'N1'; mailCur = c; mailNappe('100,00'); r.z = c.water.z;
        const M = waterMask(c); r.wet = M.wetA > 0 && M.wetA < M.A * 0.75; r.note = !mailSets().filter(x => x.k !== 'hyd').length && mailCubHTML({}) === '';
        mailKind('geo'); r.off = !c.water; mailKind('hyd'); r.on = !!c.water; setMode('select-box'); try { t2PanelClose(); } catch (e) {}
        shapes = keep; tinCache = null; invalidateCache(); saveState(); return r; });
    t.eq('nappe : niveau d\'eau plan porté par une maille d\'hydrogéologie, eau là où le sol est dessous, hors décomposition du déblai, outil EAU', np, { tool: true, made: true, z: 100000, wet: true, note: true, off: true, on: true });
    // bassin paysagé : plateforme en déblai (le fond), berges en talus, eau jusqu'au niveau permanent ; volume nominal (jusqu'au bord) et utile (permanent → surverse)
    const bp = await ev(async () => { const keep = shapes; shapes = []; const m = mmToWorld(1000), TN = ensureLayer('Terrain naturel', '#bef264');
        for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) shapes.push({ type: 'point', layerId: TN, x: i * 10 * m, y: -j * 10 * m, z: 100000, zk: 1 });
        tinCache = null; invalidateCache(); bassinCreate([[-10, -5], [10, -5], [10, 5], [-10, 5]].map(([x, y]) => ({ x: x * m, y: -y * m }))); const s = shapes[shapes.length - 1]; bassinSet('t', 'pay');
        const C = payCalc(s), w = shapes.find(x => x.payOf === s.pay.id), r = { plat: isPlateforme(s) && !s.bassin && s.points.every(q => q.z === 98500), eau: !!w && w.water.z === 99000, nom: Math.round(C.Vnom * 10) / 10, ut: Math.round(C.Vut * 10) / 10 };
        const FM = finishedModel(); r.fond = Math.round(FM.at(0, 0).z); r.wet = waterMask(w).wetA > 150; payCur = s; paySet('tal', '2/1'); r.k2 = payCalc(s).k === 2 && !!s.talus && s.talus.kD === '2/1';
        shapes = shapes.filter(x => x !== s); invalidateCache(); r.gone = !shapes.some(x => x.payOf); try { t2PanelClose(); } catch (e) {} setMode('select-box'); shapes = keep; tinCache = null; invalidateCache(); saveState(); return r; });
    t.eq('bassin paysagé : plateforme en déblai remplie d\'eau, volumes nominal et utile, berges réglables, eau retirée avec le bassin', bp, { plat: true, eau: true, nom: 409.2, ut: 197.3, fond: 98500, wet: true, k2: true, gone: true });
    // bassins : hauteur et profondeur réglables directement dans la fenêtre Y
    const by = await ev(async () => { const keepS = shapes; shapes = []; const m = mmToWorld(1000), set = async (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 650)); };
        bassinCreate([[0, 0], [10, 0], [10, 5], [0, 5]].map(([x, y]) => ({ x: x * m, y: -y * m }))); t2PanelClose(); const b = shapes.find(x => x.bassin); selectedShapes = [b]; openSelectionParamModal(); await new Promise(r => setTimeout(r, 300));
        const r = { field: !!document.getElementById('sp-bsH') }; await set('sp-bsH', '1,40'); r.H = b.bassin.H === 1400 && Math.abs(bassinCalc(b).Vut - 50 * 1.4 * 0.95) < 0.01; spLiveCommit(); closeSelectionParamModal();
        selectedShapes = [b]; payMake(b); t2PanelClose(); selectedShapes = [b]; openSelectionParamModal(); await new Promise(r => setTimeout(r, 300)); await set('sp-pyprof', '2,00'); r.prof = b.pay.prof === 2000 && b.points.every(q => q.z === b.pay.zg - 2000);
        spLiveCommit(); closeSelectionParamModal();
        const w = shapes.find(x => x.payOf === b.pay.id); selectedShapes = [w]; openSelectionParamModal(); await new Promise(r => setTimeout(r, 300)); r.redirect = selectedShapes[0] === b && !!document.getElementById('sp-pyzw');
        const zw = (b.pay.zg - 2000 + 800) / 1000; await set('sp-pyzw', String(zw).replace('.', ',')); r.water = b.pay.perm === 800 && shapes.find(x => x.payOf === b.pay.id).water.z === b.pay.zg - 2000 + 800;
        spLiveCommit(); closeSelectionParamModal(); selectedShapes = []; shapes = keepS; invalidateCache(); saveState(); draw(); return r; });
    t.eq('bassins : hauteur du stockage et profondeur du bassin paysagé réglables dans la fenêtre Y ; Y sur l\'eau d\'un bassin paysagé ouvre le bassin, la cote de l\'eau se règle', by, { field: true, H: true, prof: true, redirect: true, water: true });
} };
