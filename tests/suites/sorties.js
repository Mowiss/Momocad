// Sorties : impression rapide (PDF et image), planche de présentation en PDF, métré en PDF. Chaque fichier doit sortir, non vide.
module.exports = { name: 'sorties', timeout: 240, run: async (H, t) => {
    const { p, ev } = H;
    await H.blank(14);
    await ev(() => { const m = mmToWorld(1000);
        shapes.push({ type: 'poly', layerId: 'layer-0', open: false, points: [[0, 0], [30, 0], [30, 20], [0, 20]].map(([x, y]) => ({ x: x * m, y: -y * m })) });
        shapes.push({ type: 'circle', layerId: 'layer-0', x: 15 * m, y: -10 * m, r: 3 * m });
        shapes.push(makeDim({ x: 0, y: 0 }, { x: 30 * m, y: 0 }, { x: 15 * m, y: 3 * m }, 'h'));
        shapes.push({ type: 'text', layerId: 'layer-0', x: 2 * m, y: -18 * m, content: 'Essai de sortie', size: 20 });
        cartoucheData.planName = 'Plan d\'essai'; cartoucheData.indice = 'A'; saveState(); invalidateCache(); draw(); });
    // attend un téléchargement déclenché par fn ; renvoie { name, size } ou null
    const dl = async (label, fn, re) => {
        try { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), fn()]); const f = await d.path(); const size = require('fs').statSync(f).size;
            t.ok(label + ' (' + d.suggestedFilename() + ', ' + Math.round(size / 1024) + ' Ko)', re.test(d.suggestedFilename()) && size > 3000);
            if (/\.png$/.test(d.suggestedFilename())) require('fs').copyFileSync(f, require('../lib/harness').OUT + '/sortie-impression.png');
            return { name: d.suggestedFilename(), size }; }
        catch (e) { t.ok(label, false, e.message.split('\n')[0]); return null; } };

    // impression rapide en PDF (A3 paysage, cartouche)
    await ev(() => { printSettings.paper = 'A3'; printSettings.output = 'pdf'; printSettings.cartouche = true; printOrientation = printSettings.orientation = 'landscape'; setMode('print'); });
    await H.wait(400);
    const C = await ev(() => { const m = mmToWorld(1000), q = worldToScreen(15 * m, -10 * m); return { x: q.x, y: q.y }; });   // feuille centrée sur le dessin
    await dl('impression rapide en PDF', () => ev(c => performPrint(c.x, c.y), C), /\.pdf$/);
    // même chose en image
    await ev(() => { printSettings.output = 'png'; setMode('print'); }); await H.wait(300);
    await dl('impression rapide en image PNG', () => ev(c => performPrint(c.x, c.y), C), /\.png$/);
    await ev(() => setMode('select-box'));

    // présentation : une fenêtre sur la planche, puis le PDF de la feuille
    await ev(() => { if (!layoutOn) toggleLayout(true); }); await H.wait(600);
    const R = await ev(() => { const r = canvas.getBoundingClientRect(); return { a: { x: r.left + r.width * 0.25, y: r.top + r.height * 0.3 }, b: { x: r.left + r.width * 0.6, y: r.top + r.height * 0.7 } }; });
    await H.tool('btn-lpvp'); await H.click(R.a); await H.click(R.b); await H.press('Escape');
    t.ok('présentation : une fenêtre posée sur la planche', await ev(() => (layoutData.vps || []).length >= 1), await ev(() => JSON.stringify((layoutData.vps || []).map(v => [v.kind || 'plan', v.scale]))));
    await H.shot('sortie-planche');
    await dl('présentation : PDF de la feuille', () => ev(() => lpPrintPDF()), /\.pdf$/);
    // recueil : toutes les présentations dans un seul PDF, une page par feuille à son format ; la feuille ouverte reste la même
    const rec = await ev(async () => { const keepL = layouts.slice(), keepI = layoutIdx; const L2 = JSON.parse(JSON.stringify(layoutData)); L2.paper = 'A4'; L2.orient = 'portrait'; L2.name = 'Feuille deux'; layouts.push(L2);
        const s0 = window.lpBuildPDFAsync; let got = null; window.lpBuildPDFAsync = async function (o) { const d = await s0.call(this, o); d.save = function (n) { got = { n, pages: this.getNumberOfPages(), f: [1, 2].map(p => { const sz = this.internal.pageSize; this.setPage(p); return Math.round(this.internal.pageSize.getWidth()) + 'x' + Math.round(this.internal.pageSize.getHeight()); }) }; }; return d; };
        try { await lpPrintAllPDF(); } finally { window.lpBuildPDFAsync = s0; } const r = { got, revient: layoutIdx === keepI }; layouts.length = 0; keepL.forEach(x => layouts.push(x)); lpSwitch(keepI); return r; });
    t.ok('présentation : recueil PDF de toutes les feuilles en un fichier (une page chacune, à son format)', rec.got && rec.got.pages >= 2 && /_recueil\.pdf$/.test(rec.got.n) && rec.got.f[1] === '210x297' && rec.revient, JSON.stringify(rec));
    // aperçu d'impression : la molette va au-delà du 1:500 (plans de situation)
    const psc = await ev(() => PRINT_SCALES.map(x => x.label).slice(-4).join(' ')); t.eq('impression : échelles jusqu\'au 1:25000', psc, '1:2500 1:5000 1:10000 1:25000');
    // réglage « plateformes » d'une fenêtre : points cotés sous la plateforme masqués, cote de la plateforme écrite au milieu
    const pfv = await ev(() => { const v = layoutData.vps[0], S = lpModelStore.shapes, m = mmToWorld(1000), pl = { type: 'poly', layerId: 'layer-0', zk: 1, points: [[0, 0], [8, 0], [8, -6], [0, -6]].map(([x, y]) => ({ x: x * m, y: y * m, z: 99000 })) };
        const pin = { type: 'point', layerId: 'layer-0', x: 4 * m, y: -3 * m, z: 98000, zk: 1 }, pout = { type: 'point', layerId: 'layer-0', x: 20 * m, y: -3 * m, z: 98500, zk: 1 }; S.push(pl, pin, pout);
        const run = (flag) => { v.plat = flag; const drawn = []; const o = window.drawSingleShape, oa = window.drawAnnotations; let lab = []; window.drawSingleShape = function (c, s, ...a) { if (s.type === 'point') drawn.push(s); return o.call(this, c, s, ...a); }; window.drawAnnotations = function (...a) { lab = dimensionTextsToDraw.map(d => d.text); return oa.apply(this, a); };
            const cv = document.createElement('canvas'); cv.width = 800; cv.height = 600; try { lpRenderVp(cv.getContext('2d'), v, 1, 0, 0, 800, 600); } finally { window.drawSingleShape = o; window.drawAnnotations = oa; } return { pin: drawn.includes(pin), pout: drawn.includes(pout), lab: lab.some(t => /^PF\d+ · 99,00 m$/.test(t)) }; };
        const r = { on: run(true), off: run(false) }; S.splice(S.indexOf(pl), 3); v.plat = false; return r; });
    t.eq('présentation : réglage plateformes (points sous la plateforme masqués, cote écrite)', pfv, { on: { pin: false, pout: true, lab: true }, off: { pin: true, pout: true, lab: false } });
    // calques par fenêtre : un calque masqué dans une fenêtre seulement (le plan et les autres fenêtres le gardent)
    const lvv = await ev(() => { const v = layoutData.vps[0], S = lpModelStore.shapes, m = mmToWorld(1000), L = ensureLayer('Réseau test', '#22d3ee'), sh = { type: 'line', layerId: L, x1: 0, y1: 0, x2: 10 * m, y2: 0 }; S.push(sh);
        const run = () => { const drawn = []; const o = window.drawSingleShape; window.drawSingleShape = function (c, s2, ...a) { if (s2 === sh) drawn.push(s2); return o.call(this, c, s2, ...a); }; const cv = document.createElement('canvas'); cv.width = 800; cv.height = 600; try { lpRenderVp(cv.getContext('2d'), v, 1, 0, 0, 800, 600); } finally { window.drawSingleShape = o; } return drawn.length > 0; };
        const before = run(); v.lv = { [L]: false }; const hid = run(), planVis = layers.find(l => l.id === L).visible !== false, btn = lpBtnRects(v).some(b => b.id === 'lay'); delete v.lv; S.splice(S.indexOf(sh), 1); return { before, hid, planVis, btn }; });
    t.eq('présentation : calques réglés par fenêtre', lvv, { before: true, hid: false, planVis: true, btn: true });
    // fenêtre active (on travaille dedans) : ses calques décochés restent cachés, le fond de carte décoché disparaît aussi
    const lva = await ev(() => { const v = layoutData.vps[0], m = mmToWorld(1000), L = ensureLayer('Fond test', '#ffffff'); lpEnterVp(v); const sh = { type: 'line', layerId: L, x1: 0, y1: 0, x2: 10 * m, y2: 0 }; shapes.push(sh);
        const run = () => { let n = 0; const o = window.drawSingleShape; window.drawSingleShape = function (c, s2, ...a) { if (s2 === sh) n++; return o.call(this, c, s2, ...a); }; try { draw(); } finally { window.drawSingleShape = o; } return n > 0; };
        const before = run(); v.lv = { [L]: false }; const hid = run(), planVis = layers.find(l => l.id === L).visible !== false; delete v.lv; const back = run(); shapes.splice(shapes.indexOf(sh), 1); lpLeaveVp(); draw(); return { before, hid, planVis, back }; });
    t.eq('présentation : calque décoché dans la fenêtre active (fond de carte), caché aussi pendant qu\'on travaille dedans', lva, { before: true, hid: false, planVis: true, back: true });
    // cotes du plan dans une fenêtre de présentation : écrites dans l'unité du plan (m), pas dans celle de la feuille (mm)
    const dun = await ev(() => { const v = layoutData.vps[0], S = lpModelStore.shapes, m = mmToWorld(1000), u0 = lpModelStore.unit, d0 = printSettings.decimals; lpModelStore.unit = 'm'; printSettings.decimals = 2;
        const dm = { type: 'dim', layerId: 'layer-0', x1: 0, y1: 0, x2: 24.21 * m, y2: 0, ox: 12 * m, oy: 2 * m }; S.push(dm); let txt = [];
        const oa = window.drawAnnotations; window.drawAnnotations = function (...a) { txt = dimensionTextsToDraw.map(d => d.text); return oa.apply(this, a); };
        const cv = document.createElement('canvas'); cv.width = 800; cv.height = 600; try { lpRenderVp(cv.getContext('2d'), v, 1, 0, 0, 800, 600); } finally { window.drawAnnotations = oa; }
        const after = printSettings.unit; S.splice(S.indexOf(dm), 1); lpModelStore.unit = u0; printSettings.decimals = d0; return { m: txt.some(t => /^24,21 m$/.test(t)), mm: txt.some(t => / mm$/.test(t)), sheet: after }; });
    t.eq('présentation : cotes du plan en m dans une fenêtre (la feuille reste en mm)', dun, { m: true, mm: false, sheet: 'mm' });
    // image dans sa fenêtre : entière / remplir, taille, déplacement à la souris (double-clic, glisser, molette), recadrée par le cadre
    const imv = await ev(async () => { const cv = document.createElement('canvas'); cv.width = 200; cv.height = 100; const g = cv.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, 200, 100);
        const v = { id: 'vimgt', kind: 'img', src: cv.toDataURL('image/png'), x: 20, y: 20, w: 100, h: 100 }; layoutData.vps.push(v); lpImg(v); await new Promise(r => setTimeout(r, 200)); const im = lpImg(v);
        const box = () => { const B = lpImgBox(v, im, 0, 0, 100, 100, 1); return [B.x, B.y, B.w, B.h].map(q => Math.round(q * 10) / 10); };
        const r = { btn: lpBtnRects(v).map(b => b.id).join(','), btnPlan: lpBtnRects(layoutData.vps[0]).some(b => b.id === 'img'), fit: box() };
        v.ifit = 'cover'; r.cover = box(); delete v.ifit;
        lpImgZoom(v, 2); r.z2 = box(); lpImgReset(v);
        const R = lpRect(v), px = R.x + R.w * 0.25, py = R.y + R.h * 0.25, before = lpImgBox(v, im, R.x, R.y, R.w, R.h, lpCam.k), u0 = (px - before.x) / before.w; lpImgZoom(v, 1.5, px, py); const after = lpImgBox(v, im, R.x, R.y, R.w, R.h, lpCam.k); r.fixed = Math.abs((px - after.x) / after.w - u0) < 1e-6;
        lpImgReset(v); lpDblClick(R.x + R.w / 2, R.y + R.h / 2); r.edit = lpIE.id === v.id; const e = { preventDefault() {}, deltaY: -100 };
        lpIEDown(e, R.x + R.w / 2, R.y + R.h / 2); lpIEMove(R.x + R.w / 2 + 10 * lpCam.k, R.y + R.h / 2); lpIEUp(); r.dx = Math.round(v.ix * 10) / 10; lpIEWheel(e, R.x + R.w / 2, R.y + R.h / 2); r.zoomed = v.iz > 1; r.moved = v.x === 20 && v.y === 20;
        lpIELeave(); r.left = lpIE.id === null;
        const c2 = document.createElement('canvas'); c2.width = 300; c2.height = 300; const tc = c2.getContext('2d'); v.iz = 5; lpRenderVp(tc, v, 1, 100, 100, 100, 100); const px2 = (x, y) => tc.getImageData(x, y, 1, 1).data[0]; r.clip = { inside: px2(150, 150) > 200, outside: px2(50, 150) === 0 && px2(250, 150) === 0 };
        layoutData.vps.splice(layoutData.vps.indexOf(v), 1); draw(); return r; });
    t.eq('présentation : image redimensionnée et placée dans sa fenêtre (bouton ⤢, double-clic, glisser, molette), recadrée par le cadre', imv,
        { btn: 'name,lock,frame,img,eye,full', btnPlan: false, fit: [0, 25, 100, 50], cover: [-50, 0, 200, 100], z2: [-50, 0, 200, 100], fixed: true, edit: true, dx: 10, zoomed: true, moved: true, left: true, clip: { inside: true, outside: true } });
    // plan de situation : carte du lieu dans une fenêtre, doigt posé au clic, boussole et échelle graphique déplaçables, molette = échelle normalisée, carte déplacée au glisser
    const sit = await ev(async () => { const e = { preventDefault() {} }, r = {}, n0 = layoutData.vps.length; setMode('lpsit'); const s = (mx, my) => ({ x: lpCam.x + mx * lpCam.k, y: lpCam.y + my * lpCam.k });
        let a = s(30, 30), b = s(160, 130); lpMouseDown(e, a.x, a.y); lpMouseDown(e, b.x, b.y); const v = layoutData.vps.find(x => x.kind === 'sit'); r.made = !!v && layoutData.vps.length === n0 + 1 && mode === 'select-box';
        if (!v) return r; const o = sitOpt(v); o.lat = 44.56; o.lon = 6.11; o.S = 25000; o.pin = { lat: 44.56, lon: 6.11 };
        r.def = o.base === 'photo' && !!o.ov.cad && !!o.ov.routes; { const C = sitCanvas(v); r.layers = !!C && C.n > 0 && C.n % 3 === 0; } r.btn = lpBtnRects(v).map(q => q.id).join(','); r.bar = sitBarLen(o, v.w); r.z = sitZoom(o);
        const q = sitFromMm(o, 12, -8), back = sitToMm(o, q.lat, q.lon); r.round = Math.abs(back.x - 12) < 1e-6 && Math.abs(back.y + 8) < 1e-6;
        const R = lpRect(v); lpDblClick(R.x + R.w / 2, R.y + R.h / 2); r.edit = lpSE.id === v.id;
        const px = R.x + R.w / 2 + 20 * lpCam.k, py = R.y + R.h / 2 + 10 * lpCam.k; sitDown(e, px, py); sitUp(px, py); const pm = sitToMm(o, o.pin.lat, o.pin.lon); r.pin = Math.abs(pm.x - 20) < 1e-3 && Math.abs(pm.y - 10) < 1e-3;
        const pin0 = Object.assign({}, o.pin), lat0 = o.lat; sitDown(e, R.x + R.w * 0.3, R.y + R.h * 0.6); sitMove(R.x + R.w * 0.3 + 10 * lpCam.k, R.y + R.h * 0.6); sitUp(R.x + R.w * 0.3 + 10 * lpCam.k, R.y + R.h * 0.6); r.pan = o.lon < 6.11 && Math.abs(o.lat - lat0) < 1e-9 && o.pin.lon === pin0.lon;
        const cx = R.x + o.cmp.fx * R.w, cy = R.y + o.cmp.fy * R.h, f0 = o.cmp.fx; sitDown(e, cx, cy); sitMove(cx - 20 * lpCam.k, cy); sitUp(cx - 20 * lpCam.k, cy); r.cmp = o.cmp.fx < f0 && o.lon < 6.11;
        sitWheel({ preventDefault() {}, deltaY: 100 }, R.x + R.w / 2, R.y + R.h / 2); r.out = o.S; sitWheel({ preventDefault() {}, deltaY: -100 }, R.x + R.w / 2, R.y + R.h / 2); r.in = o.S; sitLeave(); r.left = lpSE.id === null;
        for (let i = 0; i < 40 && !sitFinger(); i++) await new Promise(res => setTimeout(res, 50)); const cv = document.createElement('canvas'); cv.width = 600; cv.height = 500; const g = cv.getContext('2d'); let err = null; try { lpRenderVp(g, v, 3, 0, 0, 390, 300); } catch (x) { err = x.message; } r.draw = err;
        const D = g.getImageData(0, 0, 390, 300).data; let blk = 0; for (let i = 0; i < D.length; i += 4) if (D[i] < 40 && D[i + 1] < 40 && D[i + 2] < 40 && D[i + 3] > 200) blk++; r.ink = blk > 150;   /* doigt, boussole, échelle */
        r.cart = !layoutData.vps.filter(x => !lpFlat(x) && !x.v3).includes(v); await sitReadyAll(1500); r.ready = true;
        layoutData.vps.splice(layoutData.vps.indexOf(v), 1); draw(); return r; });
    t.eq('présentation : plan de situation (photo avec parcelles et routes, carte du lieu, doigt au clic, carte glissée, boussole déplaçable, échelle graphique, molette = échelle normalisée)', sit,
        { made: true, def: true, layers: true, btn: 'name,lock,frame,sit,eye,full', bar: 500, z: 14, round: true, edit: true, pin: true, pan: true, cmp: true, out: 50000, in: 25000, left: true, draw: null, ink: true, cart: true, ready: true });
    // fenêtre en vue 3D, pilotée : la vraie vue 3D (bandeau d'affichage, mêmes gestes : glisser = tourner, clic droit = déplacer, molette = zoom) posée dans le cadre ; Échap la fige
    const v3a = await ev(async () => { const v = layoutData.vps[layoutData.vps.length - 1]; await lp3DSnap(v); await lp3DEnter(v); const r = lpRect(v), c = canvas.getBoundingClientRect(), el = document.getElementById('view3d'), b = el.getBoundingClientRect(), band = document.getElementById('v3-band');
        return { ok: !!(v.v3 && v.v3.img), active: lp3D.id === v.id, live: el.style.display === 'block' && el.classList.contains('v3-lp'), fit: Math.abs(b.left - c.left - r.x) < 2 && Math.abs(b.width - r.w) < 2 && Math.abs(b.height - r.h) < 2, band: !band.classList.contains('v3-up') && band.parentElement === document.body, az: V3.az, dist: V3.dist, tx: V3.target.x, cx: c.left + r.x + r.w / 2, cy: c.top + r.y + r.h / 2 + 30 }; });
    await H.p.mouse.move(v3a.cx, v3a.cy); await H.p.mouse.down(); for (let i = 1; i <= 6; i++) await H.p.mouse.move(v3a.cx + i * 15, v3a.cy + i * 4); await H.p.mouse.up(); await H.wait(200);
    await H.p.mouse.down({ button: 'right' }); await H.p.mouse.move(v3a.cx + 40, v3a.cy + 10); await H.p.mouse.move(v3a.cx, v3a.cy); await H.p.mouse.up({ button: 'right' });
    await H.p.mouse.wheel(0, -300); await H.wait(300);
    const v3b = await ev(() => { const c = canvas.getBoundingClientRect(), br = document.getElementById('v3-band').getBoundingClientRect(); return { az: V3.az, dist: V3.dist, tx: V3.target.x, under: Math.abs(br.top - c.top) < 2 && Math.abs(br.left - c.left) < 2 }; });
    await H.press('Escape'); const v3c = await ev(() => { const v = layoutData.vps[layoutData.vps.length - 1]; return { id: lp3D.id, hid: document.getElementById('view3d').style.display === 'none', back: document.getElementById('v3-band').parentElement.id === 'view3d', az: v.v3.az, img: !!v.v3.img }; });
    t.ok('présentation : fenêtre 3D pilotée comme la vue 3D (tourne, se déplace, zoome, Échap la fige à ce point de vue)', v3a.ok && v3a.active && v3a.live && v3a.fit && Math.abs(v3b.az - v3a.az) > 0.3 && v3b.tx !== v3a.tx && v3b.dist < v3a.dist && v3c.id === null && v3c.hid && Math.abs(v3c.az - v3b.az) < 1e-9 && v3c.img, JSON.stringify([v3a, v3b, v3c]));
    await ev(() => { if (layoutOn) toggleLayout(false); });

    // métré en PDF
    await dl('métré en PDF', () => ev(() => metrePDF()), /\.pdf$/);

    // fiche « Démarrer en 10 minutes » : 1er onglet du guide, imprimable en A4 (sans boutons)
    const qs = await ev(() => new Promise(res => { openHelpModal(); helpChapter('go'); const sec = document.querySelector('#help-modal .hg-ch[data-ch=go]'); const n = sec.querySelectorAll(':scope > .hg-list:first-of-type > li').length;
        const first = document.querySelector('#help-modal .hg-tab').dataset.ch; hgPrintQuick(); const f = document.getElementById('hg-print-frame'); try { f.contentWindow.print = () => {}; } catch (e) {}
        setTimeout(() => { const d = f.contentDocument; res({ n, first, title: d.title, steps: d.querySelectorAll('.hg-list > li').length, btn: d.querySelectorAll('button').length }); f.remove(); closeHelpModal && closeHelpModal(); }, 50); }));
    t.eq('guide : fiche « Démarrer en 10 minutes » en 1er onglet, imprimable', qs, { n: 10, first: 'go', title: 'MomoCAD — Démarrer en 10 minutes', steps: 11, btn: 0 });

    // cartouche A4 en mise en page : le volet de devant du plan plié moins la marge → ses bords gauche et haut tombent sur les plis
    const ca = await ev(() => { const keep = [cartoucheData.type, layoutData.paper, layoutData.orient, layoutData.margin, layoutData.cartouche]; cartoucheData.type = 'a4'; Object.assign(layoutData, { paper: 'A1', orient: 'landscape', margin: 10, cartouche: true });
        const P = lpPage(), cd = cartDims(P.W, P.H, P.m), F = lpFolds(P), x0 = P.W - P.m - cd.w, y0 = P.H - P.m - cd.h; let calls = 0; const c = document.createElement('canvas').getContext('2d'); const sr = c.strokeRect.bind(c); let rect = null; c.strokeRect = (x, y, w, h) => { if (!rect) rect = [x, y, w, h]; return sr(x, y, w, h); };
        drawCartA4(c, 0, 0, 1, cartInfo('1:200', 'A1'), cd.w, cd.h);
        const r = { w: cd.w, h: cd.h, foldX: F.xs.includes(x0), foldY: F.ys.includes(y0), drawn: rect.map(v => Math.round(v)) };
        [cartoucheData.type, layoutData.paper, layoutData.orient, layoutData.margin, layoutData.cartouche] = keep; return r; });
    t.eq('cartouche A4 = volet plié moins la marge, calé sur les plis', ca, { w: 200, h: 287, foldX: true, foldY: true, drawn: [0, 0, 200, 287] });

    // impression normée : PDF de la feuille en vectoriel (traits, textes), épaisseur 1 = 0,25 mm sur le papier, noir et blanc ; et toujours possible en image
    const pv = await ev(() => { const keepS = shapes, keepL = layoutData; const m = mmToWorld(1000), EU = ensureLayer('EU', '#38bdf8');
        shapes = [{ type: 'line', layerId: EU, x1: 0, y1: 0, x2: 40 * m, y2: 0 }, { type: 'text', layerId: 'layer-0', x: 2 * m, y: 5 * m, content: 'Regard R1', size: mmToWorld(1500), angle: 0 }, { type: 'circle', layerId: EU, x: 20 * m, y: 10 * m, r: 3 * m }];
        layers.find(l => l.id === EU).width = 1; layoutData = lpNew(); Object.assign(layoutData, { paper: 'A3', orient: 'landscape', margin: 10, cartouche: false }); layoutData.vps.push({ id: 'v1', x: 20, y: 20, w: 250, h: 180, scale: 200, cx: 20 * m, cy: 5 * m });
        const raw = (o) => { const d = lpBuildPDF(Object.assign({ compress: false }, o)); return d.output(); }, V = raw({ vec: true, bw: false }), B = raw({ vec: true, bw: true }), I = raw({ vec: false });
        const r = { text: /Regard R1/.test(V), curves: / c\n/.test(V), pen: /0\.708\d* w/.test(V), blue: /0\.22 0\.74 0\.97 RG/.test(V), bwBlue: /0\.22 0\.74 0\.97 RG/.test(B), img: /\/Subtype \/Image/.test(I), noImgV: !/\/Subtype \/Image/.test(V) };
        shapes = keepS; layoutData = keepL; return r; });
    t.eq('PDF de la feuille vectoriel (textes, courbes, plume 0,25 mm), noir et blanc, ou en image', pv, { text: true, curves: true, pen: true, blue: true, bwBlue: false, img: true, noImgV: true });
    // mise en forme des cotes appliquée à TOUTES les cotes : pente, rayon, altitudes des points (fond plein / sans fond / pastille), extrémités
    const mf = await ev(() => { const keepS = shapes, keepD = Object.assign({}, dimStyle); const m = mmToWorld(1000);
        shapes = [{ type: 'slope', layerId: DIM_LAYER_ID, x1: 0, y1: 0, x2: 10 * m, y2: 0, z1: 101000, z2: 100000, zk: 1 }, { type: 'point', layerId: 'layer-0', x: 0, y: -5 * m, z: 100000, zk: 1 }];
        camera.zoom = 30 / m; camera.x = 200; camera.y = 300; invalidateCache();
        const P = CanvasRenderingContext2D.prototype, fr = P.fillRect, at = P.arcTo; let nR = 0, nA = 0; P.fillRect = function (...a) { nR++; return fr.apply(this, a); }; P.arcTo = function (...a) { nA++; return at.apply(this, a); };
        const run = (bg) => { dimStyleSet(Object.assign({}, keepD, { txtBg: bg })); nR = 0; nA = 0; invalidateCache(); draw(); return [nR, nA]; };
        const none = run('none'), fill = run('fill'), pill = run('pill'); P.fillRect = fr; P.arcTo = at; dimStyleSet(keepD); shapes = keepS; invalidateCache(); draw();
        return { fillMore: fill[0] - none[0] >= 2, pillArcs: pill[1] - none[1] >= 8 }; });
    t.eq('mise en forme des cotes : pente et altitudes suivent le fond choisi (sans, plein, pastille)', mf, { fillMore: true, pillArcs: true });
    // impression : une image (fond de plan) n'est écrite que sur la partie visible de la fenêtre, même tournée, en JPEG ; barre de progression pendant le PDF
    const ic = await ev(async () => { const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' }), c = new PdfCtx(doc, 160 / 25.4, false), im = document.createElement('canvas'); im.width = 700; im.height = 700; const g = im.getContext('2d'); g.fillStyle = '#4ade80'; g.beginPath(); g.arc(350, 350, 350, 0, 7); g.fill();
        const calls = []; const oa = doc.addImage.bind(doc); doc.addImage = (d, f, x, y, w, h, ...r) => { calls.push({ f, w: Math.round(w), h: Math.round(h), kb: Math.round(d.length / 1024) }); return oa(d, f, x, y, w, h, ...r); };
        c.save(); c.beginPath(); c.rect(20, 20, 100, 80); c.clip(); c.translate(70, 60); c.rotate(0.03); c.drawImage(im, -3000, -3000, 6000, 6000); c.restore();
        let seen = false; const iv = setInterval(() => { if (document.getElementById('busy-ov')) seen = true; }, 5); const keep = layoutData; layoutData = lpNew(); layoutData.vps.push({ id: 'v', x: 20, y: 20, w: 100, h: 80, scale: 200, cx: 0, cy: 0 }); await lpBuildPDFAsync(); busyEnd(); clearInterval(iv); layoutData = keep;
        return { n: calls.length, f: calls[0] && calls[0].f, small: calls[0] && calls[0].w < 130 && calls[0].h < 110, light: calls[0] && calls[0].kb < 1500, seen }; });
    t.eq('impression : image découpée à sa fenêtre (même tournée), en JPEG, barre de progression', ic, { n: 1, f: 'JPEG', small: true, light: true, seen: true });

    // plusieurs présentations : onglets (+), menu ⚙ (format et cartouche propres à chacune), cartouche à cases sur la feuille, poignées des fenêtres prises même hors du cadre, enregistrement
    await ev(() => { if (layoutOn) toggleLayout(false); lpResetAll(); Object.assign(layoutData, { paper: 'A3', orient: 'landscape', margin: 10, cartouche: true, cartType: 'mini' });
        layoutData.vps.push({ id: 'pA', x: 40, y: 40, w: 150, h: 100, scale: 200, cx: 0, cy: 0 }, { id: 'pB', x: 240, y: 40, w: 60, h: 60, round: true, scale: 200, cx: 0, cy: 0 }); toggleLayout(true); });
    await H.wait(300);
    const tabXY = (sel) => ev(sel => { const b = document.querySelector(sel); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
    t.eq('présentations : un onglet', await ev(() => document.querySelectorAll('#lp-tabs .lp-tab').length), 1);
    await H.click(await tabXY('#lp-tabs .lp-tab-add')); await H.wait(200);
    const cfg = await ev(() => [lpMenuShown(), !document.querySelector('#lp-tabs .lp-tab-g')]);
    await H.click(await tabXY('#lp-menu [data-a=add]')); await H.wait(200);
    t.eq('présentations : « + » ouvre le configurateur (plus de ⚙ sur l\'onglet), « Nouvelle présentation » en crée une 2e, ouverte, vide, au même format', await ev(() => [layouts.length, layoutIdx, layoutData.vps.length, layoutData.paper, document.querySelectorAll('#lp-tabs .lp-tab').length]).then(v => cfg.concat(v)), [true, true, 2, 1, 0, 'A3', 2]);
    const del = await ev(() => { document.querySelector('#lp-menu [data-a=del][data-i="1"]').click(); const ask = !!document.querySelector('#lp-menu .lpm-ask') && !!document.querySelector('#lp-menu [data-a=delok]'); document.querySelector('#lp-menu [data-a=delno]').click(); return [ask, layouts.length, !!document.querySelector('#lp-menu [data-a=del][data-i="1"] svg')]; });
    t.eq('configurateur : suppression demandée en ligne (Oui / Non), boutons à icônes', del, [true, 2, true]);
    await ev(() => { const set = (f, v) => { const e = document.querySelector('#lp-menu [data-i="1"][data-f="' + f + '"]'); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }; set('paper', 'A1'); set('cart', 'a4'); set('name', 'Réseau EP'); });
    await H.press('Escape'); await H.wait(150);
    t.eq('menu ⚙ : format A1 et cartouche A4 pour la 2e seulement, renommée', await ev(() => [lpMenuShown(), layouts[1].paper, layouts[1].cartType, layouts[0].paper, layouts[0].cartType, document.querySelector('#lp-tabs .lp-tab.on').textContent.replace('⚙', '').trim()]), [false, 'A1', 'a4', 'A3', 'mini', '2. Réseau EP']);
    const cellXY = (key) => ev(key => { const c = lpCartCells().find(x => x.key === key), r = canvas.getBoundingClientRect(); return c ? { x: r.left + lpCam.x + (c.x + c.w / 2) * lpCam.k, y: r.top + lpCam.y + (c.y + c.h / 2) * lpCam.k } : null; }, key);
    t.eq('cartouche A4 : titre = nom de l\'onglet tant qu\'il n\'est pas écrit', await ev(() => lpCartSrc().planName), 'Réseau EP');
    await H.click(await cellXY('site')); await H.wait(150);
    const edOpen = await ev(() => !!document.getElementById('lp-cart-ed'));
    await p.keyboard.type('Chantier de Gap'); await H.press('Enter'); await H.wait(100);
    await H.click(await cellXY('planName')); await H.wait(150); await p.keyboard.press('Control+A'); await p.keyboard.type('Plan des eaux pluviales'); await H.press('Enter');
    await H.click(await cellXY('rev.0.txt')); await H.wait(150); await p.keyboard.type('Première diffusion'); await H.press('Enter'); await H.wait(100);
    t.eq('cartouche à cases : clic sur une case, saisie, Entrée (commun au projet / propre à la présentation)', await ev(() => [cartoucheData.site, layouts[1].cart.planName, (layouts[1].cart.revisions || [])[0] && layouts[1].cart.revisions[0].txt, layouts[0].cart.planName, !!document.getElementById('lp-cart-ed')]), ['Chantier de Gap', 'Plan des eaux pluviales', 'Première diffusion', undefined, false]);
    t.ok('cartouche à cases : la case s\'ouvre en saisie sur la feuille', edOpen);
    await H.shot('presentations-cartouche-cases');
    await H.click(await tabXY('#lp-tabs .lp-tab[data-i="0"]')); await H.wait(200);
    t.eq('onglet 1 : retour à la 1re présentation, ses 2 fenêtres', await ev(() => [layoutIdx, layoutData.vps.length, layoutData.paper]), [0, 2, 'A3']);
    // poignées : coin pris 6 px hors du cadre, bord droit seul, rayon de la fenêtre ronde
    const drag = async (a, dx, dy) => { await p.mouse.move(a.x, a.y); await H.wait(60); await p.mouse.down(); for (let i = 1; i <= 5; i++) { await p.mouse.move(a.x + dx * i / 5, a.y + dy * i / 5); await H.wait(20); } await p.mouse.up(); await H.wait(120); };
    const vpPt = (id, fx, fy, ox, oy) => ev(([id, fx, fy, ox, oy]) => { const v = lpVp(id), r = lpRect(v), c = canvas.getBoundingClientRect(); return { x: c.left + r.x + r.w * fx + ox, y: c.top + r.y + r.h * fy + oy }; }, [id, fx, fy, ox, oy]);
    const sz = (id) => ev(id => { const v = lpVp(id); return [Math.round(v.x), Math.round(v.y), Math.round(v.w), Math.round(v.h)]; }, id);
    const s0 = await sz('pA'), kk = await ev(() => lpCam.k);
    await drag(await vpPt('pA', 1, 1, 6, 6), 60, 40); const s1 = await sz('pA');
    t.ok('poignée de coin prise hors du cadre : la fenêtre s\'étire', s1[2] > s0[2] + 20 / kk && s1[3] > s0[3] + 10 / kk && s1[0] === s0[0], JSON.stringify([s0, s1]));
    await drag(await vpPt('pA', 1, 0.5, 4, 0), 50, 30); const s2 = await sz('pA');
    t.ok('poignée de bord : seule la largeur change', s2[2] > s1[2] + 20 / kk && s2[3] === s1[3] && s2[1] === s1[1], JSON.stringify([s1, s2]));
    const r0 = await sz('pB'); await drag(await vpPt('pB', 1, 0.5, 4, 0), 30, 0); const r1 = await sz('pB');
    t.ok('fenêtre ronde : son pourtour se tire, elle grandit autour de son centre', r1[2] > r0[2] + 20 / kk && Math.abs((r1[0] + r1[2] / 2) - (r0[0] + r0[2] / 2)) <= 1, JSON.stringify([r0, r1]));
    // enregistrement et réouverture
    // fond de carte : dans son propre calque « Fond de carte » (à l'import, et ramené là à l'ouverture d'un ancien fichier)
    const bml = await ev(() => { const keepS = shapes, keepL = layers.slice(), keepA = activeLayerId, r = {}; shapes = [{ type: 'basemap', layerId: 'layer-0', x: 0, y: 0, r: 1000, rot: 0, lat: 44.5, lon: 6.1, radiusM: 100, mapId: 'tbm' }, { type: 'line', layerId: 'layer-0', x1: 0, y1: 0, x2: 10, y2: 0 }];
        r.n = bmLayerRepair() === 1; const L = layers.find(l => l.name === 'Fond de carte'), b = shapes[0], ln = shapes[1]; r.moved = !!L && b.layerId === L.id && ln.layerId === 'layer-0' && activeLayerId === keepA;
        r.load = /bmLayerRepair\(\)/.test(loadProjectText.toString() + (typeof mmcApply === 'function' ? mmcApply.toString() : '')) || /MMC_LOAD_FIX\.bm = bmLayerRepair/.test(document.documentElement.innerHTML); r.imp = /layerId: bmLayerId\(\)/.test(placeBasemapAt.toString()) && !!L && bmLayerId() === L.id;
        shapes = keepS; layers = keepL; activeLayerId = keepA; updateLayerUI(); invalidateCache(); saveState(); draw(); return r; });
    t.eq('fond de carte dans son propre calque « Fond de carte » : à l\'import, et ramené là à l\'ouverture d\'un ancien fichier', bml, { n: true, moved: true, load: true, imp: true });
    const rt = await ev(() => { const txt = JSON.stringify(projectData()); toggleLayout(false); lpResetAll(); loadProjectText(txt, 'essai.mmc');
        return [layouts.length, layoutIdx, layouts.map(L => L.name), layouts[1].paper, layouts[1].cartType, layouts[1].cart.planName, layouts[0].vps.length, cartoucheData.site]; });
    t.eq('présentations enregistrées puis rouvertes (.mmc)', rt, [2, 0, ['', 'Réseau EP'], 'A1', 'a4', 'Plan des eaux pluviales', 2, 'Chantier de Gap']);
    // dossiers d'urbanisme : « Nouveau PC » et « Nouvelle DP » dans le volet des présentations (à droite, pleine hauteur)
    const pc = await ev(() => { lpResetAll(); if (!layoutOn) toggleLayout(true); lpMenuOpen(); const card = document.querySelector('#lp-menu .lpm-card').getBoundingClientRect(); const side = card.right >= innerWidth - 2 && card.left > 0;
        const nBase = layouts.length; document.querySelector('#lp-menu [data-a=addpc]').click(); const P = layouts.filter(L => L.pcCode); const r = { side, n: P.length, names: P.map(L => L.name.split(' ')[0]).join(','), cart: P[1].cart.planName + '|' + P[1].cart.phase + '|' + P[1].cart.indice, vps: P.map(L => L.vps.length).join(''), sc: P[1].vps[0].scale, fmt: P.every(L => L.paper === 'A3' && L.orient === 'landscape') ? 'A3landscape/A3landscape' : P.map(L => L.paper + L.orient).join(','), cur: layoutIdx, base: nBase >= 1 && layouts.length === 8 };
        r.need = P.every(L => !(L.paperShapes || []).some(x => x.lpNeed) && L.pcCode === L.name.split(' ')[0]) && P.every(L => lpAdvOf(L) && lpAdvOf(L).vue && lpAdvOf(L).echelle && lpAdvOf(L).cotes);   /* plus de bloc imprimé : Momo prof conseille à l'écran */
        { const v = P[0].vps[0], o = v.sit, sz = PAPER_SIZES.A3; r.clear = o.S === 5000 && !!o.lab && o.lab.on && o.cmp.on && o.bar.on && v.x + o.cmp.fx * v.w > sz[1] - 10 - CART_W && v.x + o.bar.fx * v.w + 2 < v.x + o.cmp.fx * v.w && v.y + o.cmp.fy * v.h + o.cmp.mm / 2 <= sz[0] - 10 - CART_H && v.y + o.bar.fy * v.h <= sz[0] - 10 - CART_H && v.y + o.bar.fy * v.h > sz[0] - 10 - CART_H - 12 && v.x === 10 && v.w === sz[1] - 20 && v.h === sz[0] - 20 && P[1].vps[0].x === 10 && P[1].vps[0].w === sz[1] - 20 && P[1].vps[0].h === sz[0] - 20; }   /* situation et masse pleine page ; nord et échelle juste au-dessus du cartouche */
        r.sit = P[0].vps[0].kind === 'sit' && P[1].vps[0].north === true;
        { const v = P[1].vps[0], ink = () => { const cv = document.createElement('canvas'); cv.width = 500; cv.height = 400; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 500, 400); lpRenderVp(g, v, 2, 0, 0, 480, 380); const D = g.getImageData(0, 0, 480, 380).data; let n = 0; for (let i = 0; i < D.length; i += 4) if (D[i] < 200 && D[i + 1] < 200 && D[i + 2] < 200) n++; return n; };
            const n0 = ink(); v.grid = true; const n1 = ink(); r.grid = n1 > n0 + 50 && lpBtnRects(v).some(b => b.id === 'grid') && lpGridStep(v) > 0; v.grid = false; }
        { const D = dosCheck(); r.dos = D.length + ':' + D.map(x => x.code + x.st[0]).join(','); const p1 = P[0].vps[0]; p1.sit.lat = 44.56; p1.sit.lon = 6.11; p1.sit.pin = { lat: 44.56, lon: 6.11 };
            const it = (c) => dosCheck().find(x => x.code === c).items.map(x => x.st[0] + ':' + x.t.split(' ')[0]).join('|'); r.sit1 = it('PCMI1'); P[1].vps[0].north = false; r.noNorth = /b:pas de nord|b:pas/.test(it('PCMI2')) && it('PCMI2').includes('b:pas'); P[1].vps[0].north = true;
            lpMenuClose(); dosPanel(); r.panel = !!document.querySelector('[onclick^="dosGo(1)"]'); closeTopoModal(); lpMenuOpen(); }
        document.querySelector('#lp-menu [data-a=adddp]').click(); const DPs = layouts.filter(L => /^DP/.test(L.pcCode || '')); r.dp = DPs.map(L => L.name.split(' ')[0]).join(','); r.dp4 = DPs[3].cart.planName; r.dpneed = DPs.every(L => L.pcCode === L.name.split(' ')[0] && lpAdvOf(L)); lpMenuClose(); toggleLayout(false); lpResetAll(); return r; });
    t.eq('présentations : volet à droite ; « Nouveau PC » = PCMI1 à PCMI8, « Nouvelle DP » = DP1 à DP8, cartouche rempli (titre, phase, indice A), plans cadrés à l\'échelle usuelle, ce que la pièce doit montrer donné par Momo prof (rien d\'imprimé), situation (1/5 000, pastille) et masse en pleine page, nord et échelle au-dessus du cartouche', pc,
        { side: true, n: 8, names: 'PCMI1,PCMI2,PCMI3,PCMI4,PCMI5,PCMI6,PCMI7,PCMI8', cart: 'PCMI2 — Plan de masse|PC|A', vps: '11111111', sc: 200, fmt: 'A3landscape/A3landscape', cur: 0, base: true, need: true, clear: true, sit: true, grid: true, dos: '8:PCMI1b,PCMI2b,PCMI3b,PCMI4w,PCMI5b,PCMI6b,PCMI7b,PCMI8b', sit1: 'o:carte|o:doigt|o:pastille|o:nord|o:échelle|o:échelle|o:cartouche', noNorth: true, panel: true, dp: 'DP1,DP2,DP3,DP4,DP5,DP6,DP7,DP8', dp4: 'DP4 — Plan des façades et des toitures', dpneed: true });
    // les mises en page de base ne restent pas quand on crée un dossier ; « Annuler » du message les remet
    const bs = await ev(async () => { lpResetAll(); if (!layoutOn) toggleLayout(true); lpAdd(); const n0 = layouts.length, ids = layouts.map(L => L.id); document.querySelectorAll('#mc-toast').forEach(t => t.remove()); lpAddSet('pc');
        const after = layouts.length, none = !layouts.some(L => ids.includes(L.id)), btn = [...document.querySelectorAll('#mc-toast button')].find(b => /Annuler/.test(b.textContent)); if (btn) btn.click();
        const back = ids.every(id => layouts.some(L => L.id === id)) && layouts.length === n0 + 8 && layouts[layoutIdx] === layoutData; toggleLayout(false); return { n0, after, none, back }; });
    t.eq('dossier PC : les mises en page de base sont retirées (le dossier les remplace), « Annuler » les remet', bs, { n0: 2, after: 8, none: true, back: true });
    // à l'ouverture d'une pièce, Momo prof sort de son coin avec sa bulle de conseil (vue, échelle, cotes)
    const adv = await ev(async () => { lpResetAll(); if (!layoutOn) toggleLayout(true); lpAddSet('pc'); await new Promise(r => setTimeout(r, 1500)); const a1 = window.MomoTuto && MomoTuto.advice && MomoTuto.advice(); lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI2'));
        const a2 = MomoTuto.advice(), txt = (document.getElementById('mt-bubble') || {}).textContent || ''; toggleLayout(false); return { a1: a1 && a1.code, a2: a2 && a2.code, open: document.getElementById('mt-root').classList.contains('open'), bulle: /Échelle/.test(txt) && /1\/200/.test(txt) && /Cotes/.test(txt) }; });
    t.eq('pièce ouverte : Momo prof sort et ouvre sa bulle (vue, échelle, cotes, ce qui doit y être)', adv, { a1: 'PCMI1', a2: 'PCMI2', open: true, bulle: true });
    // « Pour approfondir » : des pages qui expliquent la pièce ; coupes et façades : Momo propose une feuille de plus (PCMI3-b)
    const dbl = await ev(async () => { lpResetAll(); if (!layoutOn) toggleLayout(true); lpAddSet('pc'); await new Promise(r => setTimeout(r, 1200)); const B = () => document.getElementById('mt-bubble');
        B().querySelector('[data-a="adv:0"]').click(); const deep = /pour approfondir · 1 \/ 4/.test(B().textContent) && /instructeur/.test(B().textContent); B().querySelector('[data-a="adv:1"]').click(); const p2 = /2 \/ 4/.test(B().textContent);
        lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI3')); const q = /tiennent sur cette feuille, ou on fait un PCMI3-b/.test(B().textContent); B().querySelector('[data-a="ask:1"]').click();
        const i3 = layouts.findIndex(L => L.pcCode === 'PCMI3'), Lb = layouts[i3 + 1], ok = !!Lb && Lb.pcCode === 'PCMI3-b' && layoutData === Lb && Lb.cart.planName === 'PCMI3-b — Plan en coupe du terrain et de la construction' && Lb.vps.length === 1 && Lb.vps[0].scale === layouts[i3].vps[0].scale;
        const next = /PCMI3-c/.test(B().textContent), dos = dosCheck().filter(x => x.code === 'PCMI3').length; lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI5')); const fac = /façades tiennent sur cette feuille, ou on fait un PCMI5-b/.test(B().textContent);
        toggleLayout(false); return { deep, p2, q, ok, next, dos, fac }; });
    t.eq('Momo prof : pages « Pour approfondir » ; coupes et façades : « tout sur une feuille ou un PCMI3-b ? », la feuille de suite se crée juste après, même format et cartouche', dbl, { deep: true, p2: true, q: true, ok: true, next: true, dos: 1, fac: true });
    // nord et échelle : posés d'office au-dessus du cartouche, même sur une ancienne situation ; réglages en pastilles ; un clic sur la carte désigne la parcelle
    const sp = await ev(async () => { lpResetAll(); if (!layoutOn) toggleLayout(true); const P = lpPage(), v = { id: 'stT', kind: 'sit', x: P.m, y: P.m, w: P.W - 2 * P.m, h: P.H - 2 * P.m, sit: { lat: 44.56, lon: 6.08, S: 5000, base: 'osm', cmp: { on: true, st: 'nord', fx: 0.9, fy: 0.17, mm: 26 }, bar: { on: true, fx: 0.04, fy: 0.92 }, lab: { on: true, fx: 0.01, fy: 0.02, lat: 44.56, lon: 6.08, city: 'Gap' } } };
        layoutData.cartouche = true; layoutData.cartType = 'mini'; layoutData.vps.push(v); const cv = document.createElement('canvas'); cv.width = 400; cv.height = 300; sitRender(cv.getContext('2d'), v, 1, 0, 0, v.w, v.h); const o = v.sit, cd = cartDims(P.W, P.H, P.m, 'mini'), top = P.H - P.m - cd.h;
        const auto = Math.abs(v.x + o.cmp.fx * v.w - (P.W - P.m - cd.w / 2)) < 1 && v.y + o.cmp.fy * v.h + o.cmp.mm / 2 <= top && v.y + o.bar.fy * v.h <= top && v.x + o.bar.fx * v.w < P.W - P.m - cd.w;
        sitPanel(v); const chips = [...document.querySelectorAll('#sitp .sitp-c.on')].map(c => c.textContent.trim()), noP = /Aucune parcelle désignée/.test(document.getElementById('sitp').textContent);
        const c0 = window.cadParcels; window.cadParcels = async () => [{ properties: { section: 'AB', numero: '0042' }, geometry: { type: 'Polygon', coordinates: [[[6.0795, 44.5595], [6.0805, 44.5595], [6.0805, 44.5605], [6.0795, 44.5605], [6.0795, 44.5595]]] } }];
        const f0 = window.fetch; window.fetch = (u, x) => /nominatim/.test(u) ? Promise.resolve({ ok: true, json: () => Promise.resolve({ address: { town: 'Gap', road: 'Rue Carnot', postcode: '05000' } }) }) : f0(u, x);
        const pc = await sitPick(v, { lat: 44.56, lon: 6.08 }); window.cadParcels = c0; window.fetch = f0; const after = /Parcelle <b>AB 0042|Parcelle AB 0042/.test(document.getElementById('sitp').innerHTML);
        closeTopoModal(); toggleLayout(false); lpResetAll(); return { auto, chips: chips.includes('🧭 Plan OpenStreetMap') && chips.includes('⬆ Nord') && chips.some(c => /^1\/5\s000$/.test(c)), noP, pick: !!pc && o.parcels[0].name === 'AB 0042' && o.lab.road === 'Rue Carnot' && o.lab.par === 'AB 0042', after }; });
    t.eq('situation : nord et échelle posés d\'office au-dessus du cartouche (même une ancienne) ; réglages en pastilles ; un clic désigne la parcelle (surlignée) et l\'adresse', sp, { auto: true, chips: true, noP: true, pick: true, after: true });
    // plan de situation : la parcelle du projet (cadastre sous le bâtiment) surlignée en jaune, la pastille commune / rue / coordonnées (N ou S, E ou W)
    const sit2 = await ev(async () => { lpResetAll(); const m = mmToWorld(1000), X0 = 940000 * m, Y0 = -6390000 * m, R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: X0 + x * m, y: Y0 - y * m })), keepS = shapes, keepL = layers.slice(); shapes = [];
        shapes.push({ type: 'poly', layerId: 'layer-0', name: 'Parcelle AB 0012', cad: { section: 'AB', numero: '0012' }, points: R(0, 0, 30, 25) }, { type: 'poly', layerId: 'layer-0', name: 'Parcelle AB 0013', cad: { section: 'AB', numero: '0013' }, points: R(30, 0, 60, 25) });
        const C = { type: 'poly', layerId: 'layer-0', points: R(5, 5, 15, 13) }; shapes.push(C); bldMake(C, 'Maison', 100000, 3000); saveState();
        const f0 = window.fetch; window.fetch = (u, o) => /nominatim/.test(u) ? Promise.resolve({ ok: true, json: () => Promise.resolve({ address: { town: 'Gap', road: 'Rue Carnot', postcode: '05000' } }) }) : f0(u, o);
        if (!layoutOn) toggleLayout(true); lpAddSet('pc'); await new Promise(r => setTimeout(r, 300)); window.fetch = f0; const v = layouts.find(L => L.pcCode === 'PCMI1').vps[0], o = v.sit;
        const cv = document.createElement('canvas'); cv.width = 800; cv.height = 500; const g = cv.getContext('2d'); sitRender(g, v, 2, 0, 0, 780, 484); const p = sitToMm(o, o.parcels[0].pts[0].lat * 0.5 + o.parcels[0].pts[2].lat * 0.5, o.parcels[0].pts[0].lon * 0.5 + o.parcels[0].pts[2].lon * 0.5), d = g.getImageData(Math.round(390 + p.x * 2), Math.round(242 + p.y * 2), 1, 1).data;
        const r = { par: o.parcels.map(q => q.name).join(), jaune: d[0] > 200 && d[1] > 180 && d[2] < 160, lab: [o.lab.cp, o.lab.city, o.lab.road, o.lab.par].join('|'), coord: sitLabLines(o.lab).map(x => x[0]).pop(), sud: sitDMS(-33.8568, 'N', 'S') + ' ' + sitDMS(151.2153, 'E', 'W'), ouest: sitDMS(-0.5, 'E', 'W') };
        r.coord = /^\d+°\d\d'\d\d,\d" N {3}\d+°\d\d'\d\d,\d" E$/.test(r.coord); toggleLayout(false); lpResetAll(); shapes = keepS; layers = keepL; updateLayerUI(); saveState(); return r; });
    t.eq('situation : la parcelle du projet surlignée en jaune, pastille commune, rue, parcelle et coordonnées (hémisphère sud : S, ouest : W)', sit2, { par: 'AB 0012', jaune: true, lab: '05000|Gap|Rue Carnot|AB 0012', coord: true, sud: '33°51\'24,5" S 151°12\'55,1" E', ouest: '0°30\'00,0" W' });
    // pièces en pleine page (situation, masse) du PC et de la DP : la fenêtre ne bouge pas, ne se redimensionne pas ; une fenêtre ordinaire, si
    const pin = await ev(async () => { const R = {}; for (const k of ['pc', 'dp']) { lpResetAll(); if (!layoutOn) toggleLayout(true); lpAddSet(k); await new Promise(r => setTimeout(r, 300));
            const out = []; for (const c of [LP_SETS[k].P[0][0], LP_SETS[k].P[1][0]]) { lpSwitch(layouts.findIndex(L => L.pcCode === c)); const v = layoutData.vps[0], o = { x: v.x, y: v.y, w: v.w, h: v.h }, r = lpRect(v), sx = r.x + r.w * 0.3, sy = r.y + r.h * 0.3;
                lpSelId = null; lpDrag = null; lpMouseDown({ preventDefault() {}, button: 0, clientX: sx, clientY: sy }, sx, sy); const drag = !!lpDrag; lpDrag = null; const H = lpHandlePts(v).length && lpHandleAt ? !!lpHandleAt(r.x, r.y) : false;
                out.push(!drag && !H && JSON.stringify(o) === JSON.stringify({ x: v.x, y: v.y, w: v.w, h: v.h }) && lpPinned(v)); } R[k] = out; }
        lpResetAll(); if (!layoutOn) toggleLayout(true); lpAdd(); layoutData.vps.push({ id: 'vt1', x: 40, y: 40, w: 100, h: 80, cx: 0, cy: 0, scale: 100 }); const v = layoutData.vps[layoutData.vps.length - 1]; const r = lpRect(v); lpSelId = null; lpDrag = null; lpMouseDown({ preventDefault() {}, button: 0, clientX: r.x + 20, clientY: r.y + 20 }, r.x + 20, r.y + 20); R.libre = !!lpDrag && !lpPinned(v); lpDrag = null;
        let err = null; const on = (e) => { err = e.message; }; window.addEventListener('error', on); document.dispatchEvent(new Event('keydown', { bubbles: true })); window.removeEventListener('error', on); R.saisieAuto = err === null; toggleLayout(false); return R; });
    t.eq('PC et DP : situation et masse en pleine page, fenêtre fixée à la feuille (ni déplacée ni redimensionnée), une fenêtre ordinaire se déplace ; remplissage automatique du navigateur sans erreur', pin, { pc: [true, true], dp: [true, true], libre: true, saisieAuto: true });
    // notice (PCMI4) : traitement de texte sur la page ; photos (PCMI7, PCMI8) : cadre image pleine page fixé ; le contrôle fait par Momo (point topo coté = altitude NGF)
    const nt = await ev(async () => { lpResetAll(); if (!layoutOn) toggleLayout(true); lpAddSet('pc'); await new Promise(r => setTimeout(r, 300)); const R = {};
        lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI4')); const v = layoutData.vps.find(x => x.kind === 'doc'); R.cadre = !!v && lpPinned(v) && /Notice décrivant/.test(docText(v.html)) && docPinkLeft(v.html) && /État initial|état initial/.test(docText(v.html));
        R.avant = dosCheck().find(x => x.code === 'PCMI4').st; docEdit(v); R.editeur = !!document.querySelector('#doc-ed .de-ed[contenteditable]') && document.querySelectorAll('#doc-ed button.de-b').length >= 12 && document.querySelectorAll('#doc-ed select.de-b').length === 3;
        const ed = docEd.ed; ed.innerHTML = '<h1>Ma notice</h1><p>Le terrain est en pente douce vers le sud, planté de trois noyers conservés. La maison s\'implante en haut de parcelle.</p>'; ed.focus(); const p = ed.querySelector('p'), rg = document.createRange(); rg.setStart(p.firstChild, 0); rg.setEnd(p.firstChild, 10); getSelection().removeAllRanges(); getSelection().addRange(rg);
        document.execCommand('bold'); document.execCommand('fontName', false, DOC_FAM('serif')); docSize(14); docState(); R.allume = document.querySelector('#doc-ed button[data-c=bold]').classList.contains('on');
        ed.insertAdjacentHTML('beforeend', '<script>alert(1)<\/script><p onclick="x()">fin</p>'); docSave(); R.ferme = !document.getElementById('doc-ed'); R.propre = !/script|onclick|alert/i.test(v.html) && /font-weight|<b>/.test(v.html) && /serif|Times/i.test(v.html) && /14pt/.test(v.html);
        const B = docBlocks(v.html), run = B[1].runs[0]; R.lu = B[0].tag + ':' + B.length + ':' + (run.st.b ? 'b' : '') + (run.st.fam === 'serif' ? 's' : '') + Math.round(run.st.size);
        const cv = document.createElement('canvas'); cv.width = 800; cv.height = 500; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 500); const o = docRender(g, v, 2.8, 0, 0, 780, 480); const D = g.getImageData(0, 0, 800, 500).data; let n = 0; for (let i = 0; i < D.length; i += 4) if (D[i] < 120) n++; R.dessin = n > 400 && !o.over;
        v.html = '<p>' + 'mot '.repeat(6000) + '</p>'; R.trop = docRender(g, v, 2.8, 0, 0, 780, 480).over; v.html = '<h1>Ma notice</h1><p>Le terrain est en pente douce vers le sud, planté de trois noyers conservés, la maison en haut de parcelle.</p>';
        R.apres = dosCheck().find(x => x.code === 'PCMI4').st;
        lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI7')); const im = layoutData.vps.find(x => x.kind === 'img'); R.photoCadre = !!im && !im.src && lpPinned(im) && im.w > 380;
        const c2 = document.createElement('canvas'); c2.width = 40; c2.height = 30; const blob = await new Promise(r => c2.toBlob(r, 'image/png')), inp = document.getElementById('lp-img-input'), dt = new DataTransfer(); dt.items.add(new File([blob], 'photo.png', { type: 'image/png' }));
        lpImgFrame = { into: im.id }; inp.files = dt.files; lpImgLoad(inp); await new Promise(r => setTimeout(r, 500)); R.photo = !!im.src && layoutData.vps.length === 1 && dosCheck().find(x => x.code === 'PCMI7').items.some(x => x.st === 'ok' && /photo/.test(x.t));
        lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI2')); const vm = layoutData.vps[0]; const pt = { type: 'point', layerId: 'layer-0', x: vm.cx, y: vm.cy, z: 817310 }; shapes.push(pt); lpModelStore && lpModelStore.shapes && !lpModelStore.shapes.includes(pt) && lpModelStore.shapes.push(pt);
        R.ngf = dosCheck().find(x => x.code === 'PCMI2').items.some(x => x.st === 'ok' && /NGF/.test(x.t));
        dosMomo(false); await new Promise(r => setTimeout(r, 1500)); const a = window.MomoTuto && MomoTuto.advice(); const CK = [...document.querySelectorAll('#mt-bubble .mt-ckl')]; R.lignes = CK.length > 2 && CK.every(e => e.offsetHeight > 8 && e.offsetHeight < 60 && e.getBoundingClientRect().width > 150); R.momo = !!a && a.code === 'PCMI2' && a.check.some(x => /NGF/.test(x.t)) && /Contrôle tout le dossier/.test((document.getElementById('mt-bubble') || {}).textContent || '');
        document.querySelector('#mt-bubble [data-a="btn:0"]').click(); await new Promise(r => setTimeout(r, 200)); const a2 = MomoTuto.advice(); R.dossier = !!a2 && a2.code === 'Dossier' && a2.check.length === 8 && a2.btns.some(b => /Aller au PCMI/.test(b.label));
        shapes.splice(shapes.indexOf(pt), 1); toggleLayout(false); return R; });
    t.eq('PC : notice = traitement de texte sur la page (rubriques posées, gras, police, taille en pt, nettoyé, imprimé, alerte si trop long), PCMI7/8 = cadre photo pleine page fixé rempli d\'un double-clic, Momo fait le contrôle (point topo coté accepté comme altitude NGF)', nt,
        { cadre: true, avant: 'warn', editeur: true, allume: true, ferme: true, propre: true, lu: 'H1:3:bs14', dessin: true, trop: true, apres: 'ok', photoCadre: true, photo: true, ngf: true, lignes: true, momo: true, dossier: true });
    // insertion (PCMI6) : une image pleine page fixée par feuille ; Momo propose une feuille de plus ; « Ajouter au PC » depuis le rendu remplit la vide puis crée PCMI6-b, -c…
    const ins = await ev(async () => { lpResetAll(); if (!layoutOn) toggleLayout(true); lpAddSet('pc'); await new Promise(r => setTimeout(r, 300)); const R = {};
        const L6 = layouts.find(L => L.pcCode === 'PCMI6'), v6 = L6.vps[0]; R.cadre = L6.vps.length === 1 && v6.kind === 'img' && !v6.src && v6.pin === true && /insertion/.test(v6.ph);
        const a = lpAdvOf(L6); R.momo = !!a.ask && /PCMI6-b/.test(a.ask.q) && a.ask.acts.length === 2;
        const c = document.createElement('canvas'); c.width = 30; c.height = 20; const src = c.toDataURL('image/jpeg'); toggleLayout(false);
        lpAddToDossier(src); R.un = v6.src === src && layoutData.pcCode === 'PCMI6'; lpAddToDossier(src); lpAddToDossier(src);
        const G = layouts.filter(L => /^PCMI6(-[a-z])?$/.test(L.pcCode || '')); R.feuilles = G.map(L => L.pcCode + ':' + L.vps.filter(v => v.kind === 'img' && v.src && v.pin).length).join(',');
        R.ordre = layouts.indexOf(G[2]) < layouts.findIndex(L => L.pcCode === 'PCMI7'); R.bouton = typeof lpDossierHasIns === 'function' && lpDossierHasIns();
        toggleLayout(false); return R; });
    t.eq('insertion PCMI6 : image pleine page fixée, Momo propose PCMI6-b, « Ajouter au PC » depuis le rendu remplit la feuille vide puis en ajoute une à chaque image', ins, { cadre: true, momo: true, un: true, feuilles: 'PCMI6:1,PCMI6-b:1,PCMI6-c:1', ordre: true, bouton: true });
    // PCMI7/8 : photo importée ou vue aérienne / plan OSM, mini-plan de prise de vue (œil) posé tout seul et réglable à la souris ; outils à la main dans la palette (texte mis en forme, 👁, ⛶ pleine page)
    const pdv = await ev(async () => { lpResetAll(); if (!layoutOn) toggleLayout(true); lpAddSet('pc'); await new Promise(r => setTimeout(r, 200)); const R = {}; lpSwitch(0); const S = layoutData.vps[0]; S.sit.lat = 44.56; S.sit.lon = 6.08; S.sit.parcels = [];
        lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI7')); let v = layoutData.vps[0]; lpFitView(); const r = lpRect(v); lpDblClick(r.x + r.w / 2, r.y + r.h / 2);
        R.choix = [...document.querySelectorAll('.mf-btn')].filter(b => /Importer une photo|Vue aérienne|Plan OpenStreetMap/.test(b.textContent)).length; closeTopoModal();
        const c = document.createElement('canvas'); c.width = 40; c.height = 30; v.src = c.toDataURL('image/jpeg'); eyeAfterImport(v); R.auto = !!v.eye && v.eye.on && v.eye.a === 0 && v.eye.lat < 44.56 && dosCheck().find(x => x.code === 'PCMI7').items.some(x => x.st === 'ok' && /prise de vue/.test(x.t));
        const R2 = lpRect(v), er = eyeRect(v, R2.x, R2.y, R2.w, R2.h, lpCam.k), x0 = er.x + er.w * 0.3, y0 = er.y + er.h * 0.7; lpMouseDown({ preventDefault() {}, button: 0, clientX: x0, clientY: y0 }, x0, y0); R.drag = !!lpDrag && lpDrag.kind === 'eye'; lpMouseMoveDrag(x0 + 40, y0); lpDrag = null; R.angle = Math.round(v.eye.a) === 90 && v.eye.man === true && v.x === 10;
        const cv = document.createElement('canvas'); cv.width = 800; cv.height = 560; const g = cv.getContext('2d'); const D0 = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 560); eyeRender(g, v, 2, 0, 0, 780, 540); const d = g.getImageData(560, 0, 240, 200).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 60) n++; return n; }; R.dessin = D0() > 80;
        lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI8')); v = layoutData.vps[0]; eyeMapView(v.id, 'osm'); R.osm = v.kind === 'sit' && v.photo && v.sit.base === 'osm' && v.pin && v.eye.on && v.eye.S === 5000 && dosCheck().find(x => x.code === 'PCMI8').st === 'ok';
        R.palette = !!document.getElementById('btn-lpdoc'); setMode('lpdoc'); const a = lpToMm(0, 0), P = lpPage(); lpMouseDown({ preventDefault() {}, button: 0 }, lpCam.x + 30 * lpCam.k, lpCam.y + 30 * lpCam.k); lpMouseDown({ preventDefault() {}, button: 0 }, lpCam.x + 150 * lpCam.k, lpCam.y + 120 * lpCam.k);
        const d = layoutData.vps.find(x => x.kind === 'doc'); R.texte = !!d && Math.round(d.w) === 120 && !!document.getElementById('doc-ed'); docClose();
        const ids = lpBtnRects(d).map(b => b.id).join(','); lpFullToggle(d); R.plein = ids === 'doc,frame,full' && d.x === P.m && d.pin === true && lpPinned(d); lpFullToggle(d); R.libre = Math.round(d.w) === 120 && !lpPinned(d);
        R.oeil = lpBtnRects({ kind: 'img', x: 10, y: 10, w: 100, h: 80 }).some(b => b.id === 'eye');
        toggleLayout(false); return R; });
    t.eq('PCMI7/8 : choix photo / vue aérienne / plan OSM, mini-plan de prise de vue posé tout seul (œil au sud, regard au nord), réglé à la souris, dessiné ; outils manuels : texte mis en forme, 👁, ⛶ pleine page', pdv,
        { choix: 3, auto: true, drag: true, angle: true, dessin: true, osm: true, palette: true, texte: true, plein: true, libre: true, oeil: true });
    // notice écrite directement dans le cadre de la feuille (page posée dessus, à son échelle), exemples [en rose] remplacés en tapant ; dossier d'une version plus ancienne remis à niveau
    const nf = await ev(async () => { lpResetAll(); if (!layoutOn) toggleLayout(true); lpAddSet('pc'); await new Promise(r => setTimeout(r, 200)); const R = {};
        lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI4')); lpFitView(); const v = layoutData.vps.find(x => x.kind === 'doc'); docEdit(v); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const pg = document.querySelector('#doc-ed .de-page').getBoundingClientRect(), cr = canvas.getBoundingClientRect(), r = lpRect(v); R.surLaFeuille = Math.abs(pg.left - cr.left - r.x) < 3 && Math.abs(pg.width - r.w) < 3 && Math.abs(pg.height - r.h) < 3;
        const ed = docEd.ed, sp = [...ed.querySelectorAll('span')].find(e => /\[/.test(e.textContent)); ed.focus(); sp.dispatchEvent(new MouseEvent('click', { bubbles: true })); document.execCommand('insertText', false, 'Gap'); ed.dispatchEvent(new Event('input'));
        R.noir = (() => { const n = [...ed.querySelectorAll('*')].find(e => e.childNodes.length === 1 && e.textContent === 'Gap'); return !n || !/219,\s*39,\s*119|#db2777/i.test(n.getAttribute('style') || ''); })() && ed.textContent.includes('Gap');
        canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: cr.left + 5, clientY: cr.top + 5 })); R.horsCadre = !document.getElementById('doc-ed') && v.html.includes('Gap');
        R.rose = dosCheck().find(x => x.code === 'PCMI4').items.some(x => x.st === 'warn' && /rose/.test(x.t));
        // un dossier fait avant : pièces sans code, blocs « À FOURNIR », sans cadres
        const old = layouts.filter(L => /^PCMI[4678]$/.test(L.pcCode)); old.forEach(L => { delete L.pcCode; delete L.upg; L.vps = []; L.paperShapes = [{ type: 'text', x: 10, y: 10, content: 'À FOURNIR', lpNeed: 'X' }]; });
        R.ajout = lpDossierHasIns() && old.every(L => L.pcCode && L.vps.length === 1 && !L.paperShapes.length) && old.map(L => L.vps[0].kind).join(',') === 'doc,img,img,img';
        toggleLayout(false); return R; });
    t.eq('notice écrite dans le cadre même de la feuille, exemples [en rose] remplacés (le texte tapé redevient noir), clic hors du cadre = enregistré, contrôle « textes en rose » ; dossier ancien remis à niveau (bouton « Ajouter au PC » compris)', nf,
        { surLaFeuille: true, noir: true, horsCadre: true, rose: true, ajout: true });
    // notice : adresse, parcelle, surface et demandeur repris tout seuls du plan de situation, du cadastre et du cartouche
    const nr = await ev(async () => { lpResetAll(); if (!layoutOn) toggleLayout(true); lpAddSet('pc'); await new Promise(r => setTimeout(r, 200)); const m = mmToWorld(1000);
        const par = { type: 'poly', layerId: 'layer-0', closed: true, name: 'Parcelle AB 123', cad: { section: 'AB', numero: '123', m2: 854 }, points: [{ x: 0, y: 0 }, { x: 30 * m, y: 0 }, { x: 30 * m, y: -28 * m }, { x: 0, y: -28 * m }] }; const MS = sitModel(); MS.push(par);
        lpSwitch(0); const o = layoutData.vps[0].sit; o.lab = Object.assign(o.lab || {}, { on: true, road: '12 rue des Alpes', cp: '05000', city: 'Gap' }); o.parcels = [{ name: 'AB 123', pts: [] }]; const keepC = cartoucheData.clientName; cartoucheData.clientName = 'Jean Dupont';
        lpSwitch(layouts.findIndex(L => L.pcCode === 'PCMI4')); const v = layoutData.vps.find(x => x.kind === 'doc'); docEdit(v); const t = docEd.ed.textContent, R = {};
        R.adresse = t.includes('Adresse : 12 rue des Alpes, 05000 Gap'); R.parcelle = t.includes('Parcelle(s) : AB 123'); R.surface = /Surface du terrain : 854 m²/.test(t) && /surface de 854 m²/.test(t); R.demandeur = t.includes('Demandeur : Jean Dupont');
        R.noir = ![...docEd.ed.querySelectorAll('span')].some(e => /Gap|AB 123|854|Dupont/.test(e.textContent) && /219,\s*39,\s*119|#db2777/i.test(e.getAttribute('style') || '')); R.bouton = !!document.querySelector('#doc-ed button[data-c=docFill]');
        docSave(); MS.splice(MS.indexOf(par), 1); cartoucheData.clientName = keepC; toggleLayout(false); return R; });
    t.eq('notice : adresse, parcelle, surface (cadastre) et demandeur remplis d\'après le plan de situation et le cartouche, en noir, bouton 📍 Remplir', nr, { adresse: true, parcelle: true, surface: true, demandeur: true, noir: true, bouton: true });
    // PDF : les largeurs de texte se mesurent avec la police du PDF (mots placés là où le PDF les écrit : plus de blancs ni de débords), m² s'écrit m2
    const pm = await ev(() => { const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' }), k = 4, c = new PdfCtx(doc, k, false); c.font = '12px Helvetica, Arial, sans-serif';
        const t = 'Le terrain présente une pente faible', w = c.measureText(t).width; doc.setFont('helvetica', 'normal'); doc.setFontSize(12 / k / 0.3528); const wp = doc.getTextWidth(t) * k;
        const c2 = new PdfCtx(doc, k, false); c2.font = 'bold italic 12px "Times New Roman", Times, serif'; const wb = c2.measureText(t).width;
        return { meme: Math.abs(w - wp) < 0.01, police: Math.abs(wb - w) > 0.5, carre: c._pdfTxt('854 m²') === '854 m2' }; });
    t.eq('PDF : largeur des textes mesurée avec la police du PDF (gras, italique, Times compris), m² écrit m2', pm, { meme: true, police: true, carre: true });
    await ev(() => { lpResetAll(); cartoucheData.site = ''; saveCartoucheData(); });
} };
