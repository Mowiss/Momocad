// Murs : Couper (ajuster) coupe un mur d'un bloc le long du trait, toutes couches ; en 3D un mur est UN volume (faces de parement + finition dans les tableaux) ;
// pas d'arête qui dépasse sous une ouverture ; une porte a sa poignée.
module.exports = { name: 'murs', run: async (H, t) => {
    const { ev } = H;
    const mk = `const m = mmToWorld(1000), pt = (x, y) => ({ x: x * m, y: -y * m }); shapes = []; selectedShapes = [];
        startWallCx(WALL_CX[4]); wallStart = pt(0, 0); wallChain = null; wallAddTo(pt(8, 0).x, pt(8, 0).y); wallChainEnd(); setMode('select-box');
        const gid = shapes.find(x => x.wallCx).groupId; shapes.forEach(x => { if (x.groupId === gid) x.wz = { b: 0, t: 2600 }; });
        const host = shapes.find(x => x.groupId === gid && x.type === 'hatch' && x.wallMat === 'beton');`;

    // 1) coupe en biais : tout ce qui reste du mur est du bon côté du trait, refermé par un trait ; au milieu : deux murs
    const c = await ev(new Function(`return (async () => { ${mk}
        host.openings = [{ a: pt(3, 0), b: pt(4, 0), kind: 'fen', sill: 900, h: 1250, pts: openingPts(host, pt(3, 0), pt(4, 0)), layerId: host.layerId }];
        const L1 = { type: 'line', layerId: 'layer-0', x1: pt(1.5, -1).x, y1: pt(1.5, -1).y, x2: pt(2.5, 1).x, y2: pt(2.5, 1).y }, L2 = { type: 'line', layerId: 'layer-0', x1: pt(5, -1).x, y1: pt(5, -1).y, x2: pt(5.6, 1).x, y2: pt(5.6, 1).y }, L3 = { type: 'line', layerId: 'layer-0', x1: pt(6.5, -1).x, y1: pt(6.5, -1).y, x2: pt(6.5, 1).x, y2: pt(6.5, 1).y };
        shapes.push(L1, L2, L3); saveState(); zoomExtents(); draw(); const nCouches = new Set(shapes.filter(x => x.groupId === gid && x.type === 'hatch' && !x.stud).map(x => x.wallMat)).size;
        const side = (q, L) => (L.x2 - L.x1) * (q.y - L.y1) - (L.y2 - L.y1) * (q.x - L.x1);   // signe : côté du trait
        const ref = side(pt(4, 0.1), L1); setMode('trim'); const k1 = pt(0.8, 0.15); trimShapeAt(k1.x, k1.y); await new Promise(r => setTimeout(r, 400));
        const W = () => shapes.filter(x => x.wallMat), tolW = mmToWorld(0.6);
        const ok1 = W().every(x => (x.type === 'hatch' ? x.loops[0] : [{ x: x.x1, y: x.y1 }, { x: x.x2, y: x.y2 }]).every(q => Math.sign(side(q, L1)) === Math.sign(ref) || Math.abs(side(q, L1)) / Math.hypot(L1.x2 - L1.x1, L1.y2 - L1.y1) < tolW));
        const fermeture = W().filter(x => x.wallCut).length, groupes1 = new Set(W().map(x => x.groupId)).size, fen = W().some(x => (x.openings || []).length);
        const k2 = pt(6, 0.15); trimShapeAt(k2.x, k2.y); await new Promise(r => setTimeout(r, 400)); setMode('select-box');
        const G2 = new Set(W().map(x => x.groupId)), fenGarde = W().some(x => (x.openings || []).length), lignesSeules = shapes.filter(x => x.type === 'line' && !x.wallMat).length;
        const toutesCouches = [...G2].every(g => new Set(W().filter(x => x.groupId === g && x.type === 'hatch' && !x.stud).map(x => x.wallMat)).size === nCouches);
        const viol = Math.max(0, ...W().flatMap(x => (x.type === 'hatch' ? x.loops[0] : [{ x: x.x1, y: x.y1 }, { x: x.x2, y: x.y2 }]).map(q => Math.sign(side(q, L1)) === Math.sign(ref) ? 0 : worldToMm(Math.abs(side(q, L1)) / Math.hypot(L1.x2 - L1.x1, L1.y2 - L1.y1))))); window.__viol = viol;
        return { nCouches, ok1, fermeture, groupes1, fen, groupes2: G2.size, fenGarde, toutesCouches, lignesSeules }; })()`));
    t.eq('Couper un mur à 3 couches par un trait en biais : tout le mur coupé d\'un bloc le long du trait, bout refermé ; coupé au milieu → deux murs, toutes couches, fenêtre gardée, traits coupants intacts', c,
        { nCouches: 3, ok1: true, fermeture: 1, groupes1: 1, fen: true, groupes2: 2, fenGarde: true, toutesCouches: true, lignesSeules: 3 });

    // 2) en 3D : un seul volume ; l'isolant (couche du milieu) n'est jamais visible ; les tableaux de la fenêtre sont en plaque (finition)
    const v = await ev(new Function(`return (async () => { ${mk}
        host.openings = [{ a: pt(3, 0), b: pt(4, 0), kind: 'fen', sill: 900, h: 1250, pts: openingPts(host, pt(3, 0), pt(4, 0)), layerId: host.layerId }, { a: pt(5, 0), b: pt(5.9, 0), kind: 'porte', sill: 0, h: 2150, pts: openingPts(host, pt(5, 0), pt(5.9, 0)), layerId: host.layerId }];
        invalidateCache(); saveState(); await loadThree(); await open3D(); await new Promise(r => setTimeout(r, 400)); const M = []; V3.root.traverse(o => { if (o.isMesh && o.userData.shape && o.userData.shape.wallMat && o.userData.wallMerged) M.push(o); });
        const mats = [...new Set(M.map(o => o.userData.shape.wallMat))].sort(), nH = shapes.filter(x => x.groupId === gid && x.type === 'hatch').length;
        // tableaux : triangles verticaux perpendiculaires au mur (normale le long de x), dans la fenêtre → maillage de la plaque
        let rev = 0, revPlaco = 0; M.forEach(o => { const p = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).attributes.position.array; for (let i = 0; i < p.length; i += 9) { const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; if (Math.abs(nx / l) > 0.9 && Math.abs(nz / l) < 0.1) { const cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; if (cz > 0.95 && cz < 2.1) { rev++; if (o.userData.shape.wallMat === 'placo') revPlaco++; } } } });
        // arêtes : rien sous le pied du mur
        let below = 0; V3.root.traverse(o => { if (o.isLineSegments && o.userData.edgeOf && o.userData.edgeOf.groupId === gid) { const a = o.geometry.attributes.position.array; for (let i = 2; i < a.length; i += 3) if (a[i] < -1e-3) below++; } });
        // poignée : béquille des deux côtés, attachée au vantail (elle tourne avec lui)
        let parts = 0; V3.root.traverse(o => { if (o.userData.door && !o.userData.door.slide && !o.userData.door.garage) parts = Math.max(parts, o.children.filter(c => c.userData.leaf).length); });
        close3D(); return { volumes: M.length <= 3, mats, nH: nH > 10, isolant: mats.includes('isolant'), tableaux: rev > 0 && revPlaco === rev, below, poignee: parts >= 7 }; })()`));
    t.eq('3D : mur à couches = un volume (béton et plaque en parement, l\'isolant jamais visible), tableaux en plaque, pas d\'arête sous le mur, porte avec poignée des deux côtés', v,
        { volumes: true, mats: ['beton', 'placo'], nH: true, isolant: false, tableaux: true, below: 0, poignee: true });

    // 3) cloison arrêtée « au contact » d'un mur en biais : le bout suit la face du mur (plus de jour en coin), toutes couches ; et à l'ouverture d'un ancien plan
    const b = await ev(new Function(`return (async () => { const m = mmToWorld(1000), pt = (x, y) => ({ x: x * m, y: -y * m }), Y = (q) => -q.y / m; shapes = []; selectedShapes = [];
        startWallCx(WALL_CX[0]); wallStart = pt(0, 0); wallChain = null; wallAddTo(pt(8, 0).x, pt(8, 0).y); wallChainEnd(); setMode('select-box'); await new Promise(r => setTimeout(r, 300));
        const gA = shapes.find(x => x.wallMat).groupId, top = Math.max(...shapes.filter(x => x.groupId === gA && x.type === 'hatch').flatMap(h => h.loops[0].map(Y)));
        const mk = () => { startWallCx(WALL_CX[0]); wallStart = pt(3, top); wallChain = null; wallAddTo(pt(3 + 4 * Math.cos(1.05), top + 4 * Math.sin(1.05)).x, pt(3 + 4 * Math.cos(1.05), top + 4 * Math.sin(1.05)).y); };
        const gap = (g) => { const V = shapes.filter(x => x.groupId === g && x.type === 'hatch' && !x.stud && x.wallMat !== 'metal').flatMap(h => h.loops[0].map(Y)).filter(y => y < top + 0.3); return { n: V.length, ecart: Math.max(...V.map(y => Math.abs(y - top))) * 1000 }; };
        // sans raccord (ancien plan) : le coin bâille
        mk(); const gB = shapes.filter(x => x.wallMat && x.groupId !== gA)[0].groupId, avant = gap(gB); wallChain = null; setMode('select-box');
        const fix = wallButt(), apres = gap(gB);
        // nouveau tracé : raccordé dès la fin de la paroi
        shapes = shapes.filter(x => x.groupId !== gB); mk(); wallChainEnd(); setMode('select-box'); await new Promise(r => setTimeout(r, 300)); const gC = shapes.filter(x => x.wallMat && x.groupId !== gA)[0].groupId, neuf = gap(gC);
        return { avant: avant.ecart > 20, fix, apres: apres.ecart < 0.1 && apres.n >= 2, neuf: neuf.ecart < 0.1 && neuf.n >= 2 }; })()`));
    t.eq('Cloison posée au contact d\'un mur en biais : sans raccord un coin bâille ; raccordée (à la pose, et à l\'ouverture d\'un plan), le bout épouse la face du mur, toutes couches', b, { avant: true, fix: 1, apres: true, neuf: true });

    // 4) pas de scintillement : porte-fenêtre au ras du sol (aucune lame de mur dans le seuil), menuiserie en retrait du tableau, murs reculés en profondeur ; pas d'herbe au rendu sous une dalle
    const z = await ev(new Function(`return (async () => { ${mk}
        host.openings = [{ a: pt(3, 0), b: pt(5, 0), kind: 'fen', sill: 0, h: 2150, pts: openingPts(host, pt(3, 0), pt(5, 0)), layerId: host.layerId }];
        shapes.push({ type: 'poly', layerId: 'layer-0', points: [pt(-2, -0.05), pt(10, -0.05), pt(10, -4), pt(-2, -4)], solid: { kind: 'box', H: 200 }, name: 'Dalle', tex: 'bois-fonce' });
        invalidateCache(); saveState(); await loadThree(); await open3D(); await new Promise(r => setTimeout(r, 400)); const rp = V3.root.position;
        const A = { x: 3 + rp.x, y: rp.y }, B = { x: 5 + rp.x, y: rp.y }; let seuil = 0, back = true, gap = Infinity; const v = new THREE.Vector3();
        V3.root.traverse(o => { if (!o.isMesh) return; const sh = o.userData.shape; if (sh && sh.wallMat) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!m.polygonOffset) back = false; });
                const P = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).attributes.position; for (let i = 0; i + 2 < P.count; i += 3) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, i + k).applyMatrix4(o.matrixWorld); cx += v.x / 3; cy += v.y / 3; cz += v.z / 3; } if (cx > A.x + 0.05 && cx < B.x - 0.05 && cz - rp.z < 0.01) seuil++; } }
            if (o.userData.opening && !o.userData.leaf) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); gap = Math.min(gap, bb.min.x - A.x, B.x - bb.max.x, bb.min.z - rp.z); } });
        const ns = v3NoSow(), inSlab = !!ns && ns(pt(0, -2).x, pt(0, -2).y) && !ns(pt(0, -6).x, pt(0, -6).y); close3D(); return { seuil, retrait: gap > 0.0015, back, inSlab }; })()`));
    t.eq('pas de scintillement : seuil d\'une porte-fenêtre au ras du sol sans lame de mur, menuiserie à 2 mm du tableau, murs reculés en profondeur (dalle, plafond, menuiserie passent devant) ; pas d\'herbe sous une dalle au rendu', z, { seuil: 0, retrait: true, back: true, inSlab: true });

    // 5) face découpée en morceaux qui ne se raccordent pas sommet à sommet (raccord en T, comme après fusion et percements) : plus de trait noir qui file à travers ; le tour reste
    const fe = await ev(async () => { await loadThree(); const A = [0, 0, 0], B = [2, 0, 0], C = [4, 0, 0], D = [4, 0, 2], E = [0, 0, 2], F = [0, 0, -1], G = [4, 0, -1];
        const tri = [[A, C, E], [C, D, E], [F, G, B], [F, B, A], [G, C, B]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(2), 3));
        const raw = new THREE.EdgesGeometry(g, 30), cl = flatEdgesClean(g, raw), mid = (eg) => { const a = eg.attributes.position.array; let n = 0, t = 0; for (let i = 0; i < a.length; i += 6) { const l = Math.hypot(a[i + 3] - a[i], a[i + 4] - a[i + 1], a[i + 5] - a[i + 2]); t += l; if (Math.abs(a[i + 2]) < 1e-4 && Math.abs(a[i + 5]) < 1e-4) n += l; } return { n: +n.toFixed(3), t: +t.toFixed(3) }; };
        return { avant: mid(raw).n > 3.9, apres: mid(cl).n, tour: mid(cl).t }; });
    t.eq('face en morceaux mal raccordés (raccord en T) : le trait qui filait à travers disparaît, le tour (4 + 3 + 4 + 3 m) reste', fe, { avant: true, apres: 0, tour: 14 });
    // 6) béton et doublage collés (deux parois, loin de l'origine comme un vrai projet) : les faces dos à dos disparaissent des deux côtés ; dans un tableau commun, la plaque l'emporte sur le béton
    const dd = await ev(async () => { await loadThree(); await loadPolyClip();
        const box = (x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed(); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return Array.from(g.attributes.position.array); };
        const area = (t, f) => { let A = 0; for (let i = 0; i < t.length; i += 9) { const a = new THREE.Vector3(t[i], t[i + 1], t[i + 2]), b = new THREE.Vector3(t[i + 3], t[i + 4], t[i + 5]), c = new THREE.Vector3(t[i + 6], t[i + 7], t[i + 8]), n = b.clone().sub(a).cross(c.clone().sub(a)); if (f(n.clone().normalize(), a)) A += n.length() / 2; } return Math.round(A * 100) / 100; };
        const P = [{ h: { wallMat: 'beton' }, gid: 'A', tri: box(780, 470, 1020, 784, 470.2, 1022.5) }, { h: { wallMat: 'placo' }, gid: 'A', tri: box(780, 470.2, 1020, 784, 470.3, 1022.5) }, { h: { wallMat: 'beton' }, gid: 'B', tri: box(782, 470, 1020, 783, 470.3, 1022.5) }];
        const n = wallPartsDedupe(P), dos = (k, s) => area(P[k].tri, (N, q) => N.y * s > .99 && Math.abs(q.y - 470.2) < 1e-3);
        return { n: n > 0, betonDos: dos(0, 1), placoDos: dos(1, -1), placoFace: area(P[1].tri, (N, q) => N.y > .99), betonFace: area(P[2].tri, (N, q) => N.y > .99 && Math.abs(q.y - 470.3) < 1e-3), loin: Math.round(P[0].tri[0]) === P[0].tri[0] || P[0].tri[0] > 700 }; });
    t.eq('béton + doublage collés : faces dos à dos retirées, face commune laissée à la plaque (plus de rayures dans les tableaux ni de lignes au plafond)', dd, { n: true, betonDos: 0, placoDos: 0, placoFace: 10, betonFace: 0, loin: true });
    // 7) mur penché : angle réglé dans le volet (dessin + champ en degrés), toutes les couches penchent d'un bloc, la fenêtre aussi ; flèche et angle au plan
    const tl = await ev(new Function(`return (async () => { ${mk}
        host.openings = [{ a: pt(3, 0), b: pt(4, 0), kind: 'fen', sill: 900, h: 1200, pts: openingPts(host, pt(3, 0), pt(4, 0)), layerId: host.layerId }]; invalidateCache(); saveState();
        selectedShapes = expandGroups([host]); openSelectionParamModal(); spTabGo('walltilt'); const ch = document.querySelector('#selparam-modal details[data-k=walltilt]');
        const dia = ch && ch.querySelector('.sp-dia'), poign = !!(dia && dia.querySelector('.sp-tilt-h')), cotes = dia ? (dia.textContent.match(/côté/g) || []) : [];
        const svg = dia.querySelector('svg'), b = svg.getBoundingClientRect(); svg.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: b.left + b.width * 0.62, clientY: b.top + b.height * 0.25, pointerId: 1 })); svg.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
        const glisse = spTiltVal() > 5; spTiltSet(10); applySelectionLayer();
        const tilts = shapes.filter(x => x.groupId === gid && x.type === 'hatch').map(x => x.wz.tilt), tous = tilts.length > 1 && tilts.every(v => v === 10);
        let fl = 0; const c = { save() {}, restore() {}, setLineDash() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() { fl++; }, fill() {}, strokeText() {}, fillText(t) { c.t = t; } }; drawWallTilt2D(c, false);
        await loadThree(); await open3D(); await new Promise(r => setTimeout(r, 400)); const rp = V3.root.position, v = new THREE.Vector3(); let top = [], bot = [], fen = [];
        V3.root.updateMatrixWorld(true); V3.root.traverse(o => { if (!o.isMesh) return; const sh = o.userData.shape; const P = o.geometry.attributes.position;
            for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const z = v.z - rp.z, y = v.y - rp.y; if (sh && sh.wallMat && sh.groupId === gid) { if (z > 2.59) top.push(y); if (z < 0.01) bot.push(y); } if (o.userData.opening && !o.userData.leaf && z > 1.9) fen.push(y); } });
        const avg = (L) => L.reduce((a, b) => a + b, 0) / L.length, dTop = avg(top) - avg(bot), want = -2.6 * Math.tan(10 * Math.PI / 180);
        close3D(); return { cotes: cotes.length, poign, glisse, tous, plan: fl > 0 && c.t === '10°', haut: Math.abs(dTop - want) < 0.02, fenetre: fen.length > 0 && Math.abs(avg(fen) - avg(bot) - (-2.0 * Math.tan(10 * Math.PI / 180))) < 0.12 }; })()`));
    t.eq('mur penché : réglé au dessin (poignée) ou en degrés, toutes les couches penchent ensemble (haut décalé de 2,6 m × tan 10°), la fenêtre penche avec le mur, flèche « 10° » au plan', tl, { cotes: 2, poign: true, glisse: true, tous: true, plan: true, haut: true, fenetre: true });
    // 8) châssis fixe sans montant et porte vitrée : choisis dans la fenêtre de l'ouverture, une seule glace pour le châssis, une glace dans le vantail de la porte (qui tourne avec lui), porte vitrée = lumière du jour
    const cv = await ev(new Function(`return (async () => { ${mk}
        const O = (x0, x1, kind, sill, h) => ({ a: pt(x0, 0), b: pt(x1, 0), kind, sill, h, pts: openingPts(host, pt(x0, 0), pt(x1, 0)), layerId: host.layerId, hinge: 'a', side: 1 });
        host.openings = [O(1, 3, 'fen', 900, 1200), O(5, 6, 'porte', 0, 2150)]; invalidateCache(); saveState(); const R = {};
        const pick = (o, name, val) => { openingDialog(host, o, false); const vis = (id) => getComputedStyle(document.getElementById(id)).display !== 'none'; const r = [vis('op-var-fen'), vis('op-var-porte')]; document.querySelector('input[name=' + name + '][value="' + val + '"]').click(); [...document.querySelectorAll('#tm-actions button')].find(b => b.textContent === 'Valider').click(); return r; };
        R.choixFen = pick(host.openings[0], 'op-vf', '1').join(); R.choixPorte = pick(host.openings[1], 'op-vp', '1').join(); R.marques = [!!host.openings[0].fixe, !!host.openings[1].vit].join();
        draw(); await loadThree(); await open3D(); await new Promise(r => setTimeout(r, 400)); let gF = 0, slide = 0, gP = 0, leafGlass = false;
        V3.root.traverse(m => { const o = m.userData && m.userData.opening, gl = m.isMesh && m.material && m.material.transparent; if (o === host.openings[0]) { if (gl) gF++; } if (o === host.openings[1] && gl) { gP++; if (m.userData.leaf && m.parent && m.parent.userData.door) leafGlass = true; } if (m.userData && m.userData.door && m.userData.door.slide && m.userData.door.op === host.openings[0]) slide++; });
        close3D(); R.fixe = gF === 1 && slide === 0; R.porte = gP === 1 && leafGlass;
        R.lumiere = lumOpLights(host.openings[0]) && lumOpLights(host.openings[1]) && !lumOpLights({ kind: 'porte' }) && !lumOpLights({ kind: 'garage' }); return R; })()`));
    t.eq('châssis fixe sans montant (une glace, pas de vantail) et porte vitrée (glace dans le vantail, elle fait entrer le jour) : choisis dans la fenêtre de l\'ouverture', cv, { choixFen: 'true,false', choixPorte: 'false,true', marques: 'true,true', fixe: true, porte: true, lumiere: true });
    // 9) earthship : verrière inclinée — une paroi vitrée (véranda) penchée : la glace ET son ossature alu penchent ensemble
    const vr = await ev(async () => { const m = mmToWorld(1000), pt = (x, y) => ({ x: x * m, y: -y * m }); shapes = []; selectedShapes = [];
        startWall('w-veranda'); wallStart = pt(0, 0); wallChain = null; wallAddTo(pt(6, 0).x, pt(6, 0).y); wallChainEnd(); setMode('select-box');
        const w = shapes.find(x => x.wallMat === 'verre'); shapes.filter(x => x.type === 'hatch' && x.wallMat).forEach(x => x.wz = { b: 0, t: 2500, tilt: 20 }); invalidateCache(); saveState();
        await loadThree(); await open3D(); await new Promise(r => setTimeout(r, 400)); const rp = V3.root.position, v = new THREE.Vector3(), top = { g: [], f: [] }, bot = { g: [], f: [] };
        V3.root.updateMatrixWorld(true); V3.root.traverse(o => { if (!o.isMesh || !o.userData.shape || o.userData.shape.wallMat !== 'verre') return; const k = o.material && o.material.transparent ? 'g' : 'f', P = o.geometry.attributes.position;
            for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const z = v.z - rp.z; if (z > 2.45) top[k].push(v.y); if (z < 0.05) bot[k].push(v.y); } });
        const avg = (L) => L.reduce((a, b) => a + b, 0) / (L.length || 1), dg = avg(top.g) - avg(bot.g), df = avg(top.f) - avg(bot.f), want = 2.5 * Math.tan(20 * Math.PI / 180); close3D();
        return { glace: Math.abs(Math.abs(dg) - want) < 0.05, ossature: top.f.length > 0 && Math.abs(Math.abs(df) - want) < 0.08, ensemble: Math.sign(dg) === Math.sign(df) }; });
    t.eq('verrière inclinée (paroi vitrée penchée de 20°) : la glace et son ossature alu penchent ensemble', vr, { glace: true, ossature: true, ensemble: true });
    // 10) earthship : paroi en arc (pièce en fer à cheval) tracée à la souris : début, A, point de passage, fin ; puis un tronçon droit
    await ev(() => { const m = mmToWorld(1000); shapes = [{ type: 'poly', layerId: 'layer-0', points: [{ x: -2 * m, y: 5 * m }, { x: 9 * m, y: 5 * m }, { x: 9 * m, y: -4 * m }, { x: -2 * m, y: -4 * m }] }]; zoomExtents(); shapes = []; invalidateCache(); draw(); startWall('w-beton20'); });
    const W = async (x, y) => H.W(x, y); await H.click(await W(0, 0)); await H.p.keyboard.press('a'); await H.wait(100);
    const msgA = await ev(() => (document.getElementById('command-msg') || document.querySelector('#command-bar') || {}).textContent || '');
    await H.click(await W(3, 3)); await H.click(await W(6, 0)); await H.click(await W(6, -2)); await H.p.keyboard.press('Escape'); await H.wait(200);
    const arc = await ev(() => { const m = mmToWorld(1000), W2 = shapes.filter(x => x.wallMat), pts = W2.flatMap(x => (x.loops || [x.points]).flat()).filter(Boolean), c = { x: 3 * m, y: 0 };
        const d = pts.filter(q => q.y < -0.01 * m || q.y > 0.01 * m).filter(q => q.x > 0.1 * m && q.x < 5.9 * m).map(q => Math.hypot(q.x - c.x, q.y - c.y) / m);   /* points de l'arc (hors du tronçon droit) */
                return { n: W2.length, rayon: d.length > 10 && d.every(r => r > 2.75 && r < 3.25), haut: Math.round(Math.max(...pts.map(q => -q.y)) / m * 10) / 10, droit: pts.some(q => Math.abs(q.x - 6 * m) < 0.3 * m && Math.abs(q.y - 2 * m) < 0.3 * m)   /* (6 ; −2) à l'écran = y monde +2 m */ }; });
    t.eq('paroi en arc à la souris (A, point de passage, fin) : demi-cercle de 3 m de rayon en tronçons, puis un tronçon droit', { msg: /point de passage/.test(msgA), n: arc.n > 20, rayon: arc.rayon, haut: arc.haut >= 3 && arc.haut <= 3.3, droit: arc.droit }, { msg: true, n: true, rayon: true, haut: true, droit: true });
    // mur penché vu en plan : son sommet en tirets décalé de hauteur × tan(angle), la bande qu'il couvre teintée
    const tp = await H.ev(async () => { const m = mmToWorld(1000), keep = shapes; shapes = []; const N = wallChainShapes([{ x: 0, y: 0 }, { x: 8 * m, y: 0 }], { align: 'gauche', layers: [{ mat: 'verre', e: 70 }] }, false, 'layer-0', 'g-tp', { b: 100000, t: 102500 }); shapes.push(...N);
        shapes.filter(x => x.wallMat).forEach(x => x.wz = { b: 100000, t: 102500 }); const Hh = shapes.find(x => x.type === 'hatch'); camera.zoom = 1; zoomExtents(); const t0 = shapes.length; shapes.push({ type: 'point', layerId: 'layer-0', x: 0, y: 4 * m }, { type: 'point', layerId: 'layer-0', x: 8 * m, y: -4 * m }); zoomExtents(); shapes.length = t0; invalidateCache();
        const A = wallTiltAxis(Hh), d = 2.5 * Math.tan(20 * Math.PI / 180) * m, sx = A.n.x, sy = A.n.y, P = { x: 4 * m + sx * d * 0.5 + sx * 0.04 * m, y: Hh.loops[0][0].y + sy * d * 0.5 + sy * 0.04 * m };
        const px = () => { draw(); const q = worldToScreen(P.x, P.y), dpr = canvas.width / canvas.clientWidth; return Array.from(canvas.getContext('2d').getImageData(Math.round(q.x * dpr), Math.round(q.y * dpr), 1, 1).data); };
        const p0 = px(); shapes.filter(isWallHatch).forEach(x => x.wz.tilt = 20); const p1 = px(); shapes.filter(isWallHatch).forEach(x => x.wz.tilt = -20); const p2 = px(); const L0 = Hh.loops[0][0], o = wallTiltOff(Hh), q = worldToScreen(L0.x + o.dx, L0.y + o.dy), sn = findSnap(L0.x + o.dx + 3 / camera.zoom, L0.y + o.dy + 2 / camera.zoom), snap = !!sn && Math.hypot(sn.x - L0.x - o.dx, sn.y - L0.y - o.dy) < 1e-6; shapes = keep; invalidateCache(); draw();
        return { avant: p0[1] - p0[2] < 10, teinte: p1[1] - p1[2] > 8, autreCote: p2[1] - p2[2] < 10, snap }; });
    t.eq('mur penché vu en plan : la bande couverte se voit du côté où il penche (rien de l\'autre côté), angles du sommet accrochables', tp, { avant: true, teinte: true, autreCote: true, snap: true });
    // mur penché à plusieurs tronçons : chacun penche perpendiculairement à lui-même (aucun ne se tord) ; les angles comblés par un coin, en plan et en 3D
    const pt = await H.ev(async () => { const m = mmToWorld(1000), keep = shapes; shapes = []; shapes.push(...wallChainShapes([{ x: 0, y: -4 * m }, { x: 0, y: 0 }, { x: 4 * m, y: 2 * m }, { x: 11 * m, y: 2 * m }, { x: 11 * m, y: -2 * m }], { align: 'gauche', layers: [{ mat: 'verre', e: 70 }] }, false, 'layer-0', 'g-pt', null));
        shapes.filter(x => x.wallMat).forEach(x => x.wz = { b: 100000, t: 102500 }); const G = shapes.filter(isWallHatch); G.forEach(x => x.wz.tilt = 20); invalidateCache();
        const N = G.map(h => wallTiltN(h)), perp = G.every((h, i) => { if (!N[i]) return true; const L = h.loops[0], A = L[0], B = L[1], ux = B.x - A.x, uy = B.y - A.y, l = Math.hypot(ux, uy) || 1; return Math.abs((ux * N[i].x + uy * N[i].y) / l) < 0.02 || Math.hypot(ux, uy) < mmToWorld(200); }), droits = N.filter(n => !n).length;
        const C = wallTiltCorners(G); await loadThree(); await open3D(); await new Promise(r => setTimeout(r, 400)); let glass = 0; V3.root.traverse(o => { if (o.isMesh && o.material && o.material.transparent && o.geometry.attributes.position.count === 24) glass++; }); close3D();
        shapes = keep; invalidateCache(); draw(); return { perp, droits, coins: C.length, coins3D: glass >= C.length && C.length > 0 }; });
    t.eq('mur penché à plusieurs tronçons : le biais et le centre penchent droit devant eux, les 2 retours d\'about restent droits contre le mur, les angles comblés en vitrage (plan et 3D)', pt, { perp: true, droits: 2, coins: 3, coins3D: true });
} };
