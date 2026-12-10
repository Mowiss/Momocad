        // MISE EN PAGE — la feuille et ses fenêtres : poignées, papier / modèle, géométrie, images, rendu des fenêtres, dessin de la feuille, boutons au-dessus des fenêtres
        // ---- poignées des fenêtres : 4 coins + 4 bords (rectangle), le pourtour (ronde) ; prises même un peu en dehors du cadre ----
        let lpHov = null;
        function lpHandlePts(v) { const r = lpRect(v); if (v.round) { const cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = r.w / 2; return [[cx, cy - R, 8], [cx + R, cy, 8], [cx, cy + R, 8], [cx - R, cy, 8]]; }
            return [[r.x, r.y, 0], [r.x + r.w, r.y, 1], [r.x + r.w, r.y + r.h, 2], [r.x, r.y + r.h, 3], [r.x + r.w / 2, r.y, 4], [r.x + r.w, r.y + r.h / 2, 5], [r.x + r.w / 2, r.y + r.h, 6], [r.x, r.y + r.h / 2, 7]]; }
        function lpHandleAt(sx, sy) {
            if (!layoutOn) return null; const sel = lpVp(lpSelId), list = layoutData.vps.slice().reverse(); if (sel) { list.splice(list.indexOf(sel), 1); list.unshift(sel); }
            for (const v of list) { if (lpFixed(v) || v.id === lpActiveId || v.id === lp3D.id) continue; const r = lpRect(v), T = v.id === lpSelId ? 13 : 10;
                if (v.round) { const cx = r.x + r.w / 2, cy = r.y + r.h / 2, d = Math.hypot(sx - cx, sy - cy); if (Math.abs(d - r.w / 2) <= T * 0.75) return { v, c: 8 }; continue; }
                const ci = lpHandlePts(v).slice(0, 4).find(([x, y]) => Math.hypot(sx - x, sy - y) <= T); if (ci) return { v, c: ci[2] };
                const E = T * 0.6, inX = sx > r.x && sx < r.x + r.w, inY = sy > r.y && sy < r.y + r.h;
                if (inX && Math.abs(sy - r.y) <= E) return { v, c: 4 }; if (inY && Math.abs(sx - (r.x + r.w)) <= E) return { v, c: 5 };
                if (inX && Math.abs(sy - (r.y + r.h)) <= E) return { v, c: 6 }; if (inY && Math.abs(sx - r.x) <= E) return { v, c: 7 }; }
            return null; }
        function lpHandleCursor(h, sx, sy) { if (!h) return ''; if (h.c === 8) { const r = lpRect(h.v), a = Math.atan2(sy - (r.y + r.h / 2), sx - (r.x + r.w / 2)) * 180 / Math.PI, q = ((Math.round(a / 45) % 4) + 4) % 4; return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][q]; }
            return ['nwse-resize', 'nesw-resize', 'nwse-resize', 'nesw-resize', 'ns-resize', 'ew-resize', 'ns-resize', 'ew-resize'][h.c]; }
        function lpDrawHandles(c, v, sel, hot) {
            c.save(); c.setLineDash([]); const s = sel ? 11 : 9;
            for (const [x, y, ci] of lpHandlePts(v)) { const on = hot === ci && (!v.round || hot === 8); c.fillStyle = on ? '#f59e0b' : sel ? '#1d74f5' : '#ffffff'; c.strokeStyle = on ? '#92400e' : '#1d4ed8'; c.lineWidth = 1.5;
                if (ci >= 4 && ci < 8) { c.beginPath(); c.arc(x, y, s / 2, 0, 7); c.fill(); c.stroke(); } else { c.fillRect(x - s / 2, y - s / 2, s, s); c.strokeRect(x - s / 2, y - s / 2, s, s); } }
            c.restore(); }
        // survol : poignée (curseur de redimensionnement) ou case du cartouche (curseur texte)
        function lpHover(sx, sy) {
            if (!layoutOn || lpActiveId || mode !== 'select-box' || isDrawing || lpDrag || lp3D.id) { if (lpHov) { lpHov = null; } return; }
            const h = lpHandleAt(sx, sy), cc = h ? null : lpCartCellAt(sx, sy), k0 = lpHov ? (lpHov.v ? lpHov.v.id + lpHov.c : lpHov.cell ? lpHov.cell.key : '') : '';
            lpHov = h ? { v: h.v, c: h.c } : cc ? { cell: cc } : null; canvas.style.cursor = h ? lpHandleCursor(h, sx, sy) : cc ? (cc.key === 'logo' ? 'pointer' : 'text') : 'default';
            const k1 = lpHov ? (lpHov.v ? lpHov.v.id + lpHov.c : lpHov.cell.key) : ''; return k0 !== k1; }
        // Deux espaces : le PLAN (modèle) et la FEUILLE (papier, 1 unité = 1 mm de feuille). En mise en page hors fenêtre active,
        // les outils dessinent sur la feuille : on échange le dessin, son historique (Ctrl+Z) et l'unité (mm).
        let lpSpace = 'model', lpModelStore = null, lpPaperHist = { hist: [], step: -1 }, lpVpTin = null, lpTopoClosed = false;
        function lpUsePaper() {
            if (lpSpace === 'paper') return;
            if (!Array.isArray(layoutData.paperShapes)) layoutData.paperShapes = [];
            lpModelStore = { shapes, hist: shapesHistory, step: historyStep, unit: printSettings.unit };
            shapes = layoutData.paperShapes; shapesHistory = lpPaperHist.hist; historyStep = lpPaperHist.step;
            if (historyStep < 0) { shapesHistory = [histEntry(JSON.stringify(shapes), JSON.stringify(layers), activeLayerId)]; historyStep = 0; }
            printSettings.unit = 'mm'; applyUnitSettings(); selectedShapes = []; lpSpace = 'paper'; lpVpTin = null; invalidateCache();
            lpModelStore.layer = activeLayerId; activeLayerId = ensureLayer('Mise en page', '#ffffff'); updateLayerUI();   // tracés de la feuille : calque « Mise en page »
        }
        function lpUseModel() {
            if (lpSpace !== 'paper') return;
            layoutData.paperShapes = shapes; lpPaperHist = { hist: shapesHistory, step: historyStep };
            shapes = lpModelStore.shapes; shapesHistory = lpModelStore.hist; historyStep = lpModelStore.step; printSettings.unit = lpModelStore.unit; applyUnitSettings();
            if (lpModelStore.layer && layers.some(l => l.id === lpModelStore.layer)) activeLayerId = lpModelStore.layer; updateLayerUI();
            lpModelStore = null; selectedShapes = []; lpSpace = 'model'; invalidateCache();
        }
        const lpModelShapes = () => lpSpace === 'paper' ? lpModelStore.shapes : shapes;
        const lpPaperShapes = () => lpSpace === 'paper' ? shapes : (layoutData.paperShapes || []);
        // exécute fn sur le PLAN (enregistrement, DXF, métré) même si l'on dessine sur la feuille
        function withModel(fn) {
            if (lpSpace !== 'paper') return fn();
            const ps = shapes, pu = printSettings.unit; shapes = lpModelStore.shapes; printSettings.unit = lpModelStore.unit; applyUnitSettings();
            try { return fn(); } finally { lpModelStore.shapes = shapes; shapes = ps; printSettings.unit = pu; applyUnitSettings(); }
        }
        function lpApplyPaperCam() { camera.zoom = lpCam.k / mmToWorld(1); camera.x = lpCam.x; camera.y = lpCam.y; }
        function lpFitView() { if (!layoutOn) return; lpFit(); const A = lpVp(lpActiveId); if (A) lpApplyCam(A); else lpApplyPaperCam(); draw(); }
        function lpTitlePt() { const P = lpPage(); return Math.round(10 * Math.max(1, Math.pow(Math.max(P.W, P.H) / 297, 0.8))); }   // 10 pt en A4 … ≈ 23 pt en A1
        /* pièce de dossier en pleine page (situation, masse…) : la fenêtre est fixée à la feuille — ni déplacée ni redimensionnée ; son contenu (échelle, cadrage, carte) reste réglable */
        function lpPinned(v) { if (!v) return false; if (v.pin) return true; if (v.pin === false) return false; if (!layoutData || !layoutData.pcCode || lpIsImg(v)) return false; const P = lpPage(), e = 1.5; return v.x <= P.m + e && v.y <= P.m + e && v.x + v.w >= P.W - P.m - e && v.y + v.h >= P.H - P.m - e; }
        const lpFixed = (v) => !!(v && (v.locked || lpPinned(v)));
        function lpPage() { const sz = PAPER_SIZES[layoutData.paper] || PAPER_SIZES.A1, land = layoutData.orient === 'landscape'; return { W: land ? sz[1] : sz[0], H: land ? sz[0] : sz[1], m: +layoutData.margin || 10 }; }
        function lpFit() { const P = lpPage(), k = Math.min((canvas.width - 60) / P.W, (canvas.height - 100) / P.H); lpCam = { k, x: (canvas.width - P.W * k) / 2, y: (canvas.height - P.H * k) / 2 + 14 }; }
        const lpToMm = (sx, sy) => ({ x: (sx - lpCam.x) / lpCam.k, y: (sy - lpCam.y) / lpCam.k });
        const lpRect = (v) => ({ x: lpCam.x + v.x * lpCam.k, y: lpCam.y + v.y * lpCam.k, w: v.w * lpCam.k, h: v.h * lpCam.k });
        const lpIsOrtho = (v) => Math.abs((v.e === undefined ? 90 : v.e) - 90) > 1e-6 || Math.abs((((v.a || 0) % 360) + 360) % 360) > 1e-6;
        const lpIn = (r, sx, sy) => sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h;
        const lpInV = (v, sx, sy) => { const r = lpRect(v); if (v.round) return Math.hypot(sx - (r.x + r.w / 2), sy - (r.y + r.h / 2)) <= r.w / 2; return lpIn(r, sx, sy); };
        const lpIsImg = (v) => v && v.kind === 'img';
        const lpIsSit = (v) => v && v.kind === 'sit', lpFlat = (v) => lpIsImg(v) || lpIsSit(v) || (v && v.kind === 'doc');   /* fenêtres sans plan : image, plan de situation */
        function lpVpAt(sx, sy) { for (let i = layoutData.vps.length - 1; i >= 0; i--) { const v = layoutData.vps[i]; if (lpInV(v, sx, sy)) return v; } return null; }
        // contour d'une fenêtre (rectangle ou cercle) comme chemin
        function lpPath(c, v, rx, ry, rw, rh) { c.beginPath(); if (v.round) c.arc(rx + rw / 2, ry + rh / 2, rw / 2, 0, 2 * Math.PI); else c.rect(rx, ry, rw, rh); }
        // texte le long d'un cercle (centré en haut, lisible de gauche à droite)
        function lpArcText(c, txt, cx, cy, R) {
            const W = c.measureText(txt).width, span = W / R; let a = -Math.PI / 2 - span / 2;
            c.save(); c.textAlign = 'center';
            for (const ch of txt) { const w = c.measureText(ch).width, am = a + w / 2 / R; c.save(); c.translate(cx + R * Math.cos(am), cy + R * Math.sin(am)); c.rotate(am + Math.PI / 2); c.fillText(ch, 0, 0); c.restore(); a += w / R; }
            c.restore();
        }
        const lpImgCache = {};
        /* image dans sa fenêtre : v.ifit = 'contain' (entière, par défaut) ou 'cover' (remplit le cadre), v.iz = agrandissement (1 = ajustée),
           v.ix / v.iy = décalage du centre de l'image en mm de feuille ; le cadre recadre ce qui dépasse */
        const LP_IZ = [0.1, 20];
        function lpImgBox(v, im, rx, ry, rw, rh, k) { const nw = im.naturalWidth || 1, nh = im.naturalHeight || 1, f = v.ifit === 'cover' ? Math.max(rw / nw, rh / nh) : Math.min(rw / nw, rh / nh), z = Math.max(LP_IZ[0], Math.min(LP_IZ[1], +v.iz || 1)), w = nw * f * z, h = nh * f * z;
            return { x: rx + (rw - w) / 2 + (+v.ix || 0) * k, y: ry + (rh - h) / 2 + (+v.iy || 0) * k, w, h }; }
        // zoom autour d'un point de l'écran (sx, sy), qui reste sous la souris
        function lpImgZoom(v, fz, sx, sy) { const r = lpRect(v), k = lpCam.k, z0 = Math.max(LP_IZ[0], Math.min(LP_IZ[1], +v.iz || 1)), z1 = Math.max(LP_IZ[0], Math.min(LP_IZ[1], z0 * fz)); if (z1 === z0) return;
            const cx = r.x + r.w / 2 + (+v.ix || 0) * k, cy = r.y + r.h / 2 + (+v.iy || 0) * k, px = sx == null ? r.x + r.w / 2 : sx, py = sy == null ? r.y + r.h / 2 : sy, q = z1 / z0;
            v.ix = ((px + (cx - px) * q) - (r.x + r.w / 2)) / k; v.iy = ((py + (cy - py) * q) - (r.y + r.h / 2)) / k; v.iz = z1; }
        function lpImgReset(v) { delete v.iz; delete v.ix; delete v.iy; }
        // cadrage à la souris : double-clic dans l'image, glisser = déplacer l'image, molette = l'agrandir ou la réduire, Échap ou double-clic dehors = finir
        const lpIE = { id: null, drag: null };
        function lpIEEnter(v) { if (v.locked) { updateCommandMessageText('IMAGE verrouillée (cadenas au-dessus pour la libérer).'); return; } lpIE.id = v.id; lpIE.drag = null; lpSelId = v.id;
            updateCommandMessageText('IMAGE : glissez pour la déplacer dans son cadre, molette pour l\'agrandir ou la réduire ; Échap ou double-clic dehors pour finir.'); draw(); }
        function lpIELeave() { if (!lpIE.id) return false; lpIE.id = null; lpIE.drag = null; canvas.style.cursor = ''; saveState(); updateCommandMessageText('IMAGE : cadrage enregistré.'); draw(); return true; }
        function lpIEDown(e, sx, sy) { const v = lpVp(lpIE.id); if (!v) { lpIE.id = null; return false; } if (!lpInV(v, sx, sy)) { lpIELeave(); return false; } e.preventDefault(); lpIE.drag = { x: sx, y: sy }; canvas.style.cursor = 'grabbing'; return true; }
        function lpIEMove(sx, sy) { const D = lpIE.drag, v = lpVp(lpIE.id); if (!D || !v) return false; v.ix = (+v.ix || 0) + (sx - D.x) / lpCam.k; v.iy = (+v.iy || 0) + (sy - D.y) / lpCam.k; D.x = sx; D.y = sy; draw(); return true; }
        function lpIEUp() { if (!lpIE.drag) return false; lpIE.drag = null; canvas.style.cursor = 'grab'; draw(); return true; }
        function lpIEWheel(e, sx, sy) { const v = lpVp(lpIE.id); if (!v || !lpInV(v, sx, sy)) return false; e.preventDefault && e.preventDefault(); lpImgZoom(v, e.deltaY < 0 ? 1.1 : 1 / 1.1, sx, sy); clearTimeout(lpIE.wt); lpIE.wt = setTimeout(() => saveState(), 400); draw(); return true; }
        // réglages de l'image (bouton ⤢ au-dessus d'une fenêtre image)
        function lpImgPanel(v) { const z = Math.round((+v.iz || 1) * 100), cover = v.ifit === 'cover', b0 = { iz: v.iz, ix: v.ix, iy: v.iy, ifit: v.ifit };
            const rad = (val, l, on) => `<label style="display:flex;gap:8px;align-items:center;cursor:pointer;padding:2px 0"><input type="radio" name="lpi-fit" value="${val}"${on ? ' checked' : ''} onchange="lpImgSet('fit',this.value)"> ${l}</label>`;
            lpImgSet = (key, val) => { if (key === 'fit') { v.ifit = val === 'cover' ? 'cover' : 'contain'; if (v.ifit === 'contain') delete v.ifit; delete v.ix; delete v.iy; }
                else if (key === 'z') { const n = typeof val === 'number' ? val : t2Num(val); if (!isFinite(n) || n <= 0) return; lpImgZoom(v, Math.max(LP_IZ[0], Math.min(LP_IZ[1], n / 100)) / Math.max(LP_IZ[0], Math.min(LP_IZ[1], +v.iz || 1))); }
                else if (key === 'reset') { lpImgReset(v); delete v.ifit; }
                const zi = document.getElementById('lpi-z'); if (zi && document.activeElement !== zi) zi.value = Math.round((+v.iz || 1) * 100); document.querySelectorAll('input[name=lpi-fit]').forEach(c => { c.checked = c.value === (v.ifit === 'cover' ? 'cover' : 'contain'); }); draw(); };
            openTopoModal('⤢ Image dans sa fenêtre' + (v.title ? ' « ' + String(v.title).replace(/&/g, '&amp;').replace(/</g, '&lt;') + ' »' : ''), `<div style="font-size:13px;color:#e5e7eb;min-width:300px;max-width:400px">
                ${rad('contain', 'Entière dans le cadre', !cover)}${rad('cover', 'Remplir le cadre (les bords qui dépassent sont recadrés)', cover)}
                <div style="display:flex;align-items:center;gap:8px;margin:10px 0 4px"><span>Taille</span><button type="button" class="mf-btn" onclick="lpImgSet('z',(+document.getElementById('lpi-z').value||100)/1.25)">−</button><input id="lpi-z" type="text" inputmode="decimal" value="${z}" style="width:64px;text-align:right" class="mf-in" onchange="lpImgSet('z',this.value)"><span>%</span><button type="button" class="mf-btn" onclick="lpImgSet('z',(+document.getElementById('lpi-z').value||100)*1.25)">+</button><button type="button" class="mf-btn" onclick="lpImgSet('reset')">Recentrer</button></div>
                <div style="color:#9ca3af;font-size:12px;margin-top:6px">100 % = ajustée au cadre. Pour la placer à la souris : double-clic dans l'image, puis glisser pour la déplacer et molette pour la taille.</div></div>`,
                [['Annuler', () => { Object.assign(v, b0); ['iz', 'ix', 'iy', 'ifit'].forEach(q => { if (v[q] === undefined) delete v[q]; }); lpImgSet = () => {}; closeTopoModal(); draw(); }, false],
                 ['Valider', () => { lpImgSet = () => {}; closeTopoModal(); saveState(); draw(); updateCommandMessageText('IMAGE : ' + (v.ifit === 'cover' ? 'remplit le cadre' : 'entière') + ', ' + Math.round((+v.iz || 1) * 100) + ' %.'); }, true]]); }
        let lpImgSet = () => {};
        function lpImg(v) { let im = lpImgCache[v.id]; if (!im || im._src !== v.src) { im = new Image(); im.onload = () => draw(); im.src = v.src; im._src = v.src; lpImgCache[v.id] = im; } return im.complete && im.naturalWidth ? im : null; }
        const lpScaleTxt = (S) => S >= 1 ? '1:' + (+S.toFixed(2)).toLocaleString('fr-FR') : (1 / S).toFixed(0) + ':1';
        // caméra du plan pour une fenêtre : k = px par mm de papier ; 1:S → zoom = k / (5 × S)
        function lpCamFor(v, k, rx, ry, rw, rh) {
            const z = k / (mmToWorld(1) * v.scale), cxs = rx + rw / 2, cys = ry + rh / 2;
            if (!lpIsOrtho(v)) return { zoom: z, x: cxs - v.cx * z, y: cys - v.cy * z };
            const su = mmToWorld(1) * z, pp = projUV(worldToMm(v.cx), -worldToMm(v.cy), v.cz || 0, v.a || 0, v.e === undefined ? 90 : v.e);
            return { zoom: z, x: cxs - pp.u * su + (v.ou || 0) * k, y: cys + pp.v * su + (v.ov || 0) * k };
        }
        function lpApplyCam(v) { const r = lpRect(v), c = lpCamFor(v, lpCam.k, r.x, r.y, r.w, r.h); camera.x = c.x; camera.y = c.y; camera.zoom = c.zoom; }
        function lpSyncFromCam(v) {   // panoramique fait dans la fenêtre active → centre de la fenêtre (sauf verrouillée)
            if (v.locked) return;
            const r = lpRect(v), c = lpCamFor(v, lpCam.k, r.x, r.y, r.w, r.h);
            if (Math.abs(camera.zoom - c.zoom) > 1e-9 * c.zoom) return;
            if (!lpIsOrtho(v)) { v.cx -= (camera.x - c.x) / c.zoom; v.cy -= (camera.y - c.y) / c.zoom; }
            else { v.ou = (v.ou || 0) + (camera.x - c.x) / lpCam.k; v.ov = (v.ov || 0) + (camera.y - c.y) / lpCam.k; }
        }
        // rendu « impression » d'une fenêtre (couleurs papier, épaisseur 1 = 0,25 mm)
        // point le plus « au milieu » d'un contour (le plus loin de ses bords) : la place de l'étiquette, même pour une forme en L ou en U
        function polyCentroidW(R) { const xs = R.map(p => p.x), ys = R.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), N = 24; let best = null, bd = -1;
            const dE = (x, y) => { let d = Infinity; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0; d = Math.min(d, Math.hypot(a.x + t * dx - x, a.y + t * dy - y)); } return d; };
            for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = x0 + (x1 - x0) * (i + 0.5) / (N + 1), y = y0 + (y1 - y0) * (j + 0.5) / (N + 1); if (!pointInPolygon(x, y, R)) continue; const d = dE(x, y); if (d > bd) { bd = d; best = { x, y }; } }
            return best || { x: xs.reduce((t, v) => t + v, 0) / R.length, y: ys.reduce((t, v) => t + v, 0) / R.length }; }
        // calques propres à une fenêtre de mise en page : v.lv = { idCalque: visible } (les autres suivent le plan)
        function lpVpVis(v, l) { return v && v.lv && Object.prototype.hasOwnProperty.call(v.lv, l.id) ? !!v.lv[l.id] : l.visible !== false; }
        // applique les calques propres à la fenêtre le temps d'un dessin (fenêtre active comprise)
        function lpWithLv(v, fn) { if (!v || !v.lv || v._lvOn) return fn(); const L = layers, keepV = L.map(l => l.visible); v._lvOn = true;
            try { L.forEach(l => { l.visible = lpVpVis(v, l); }); return fn(); } finally { L.forEach((l, i) => { l.visible = keepV[i]; }); delete v._lvOn; } }
        let lpLvLive = () => {};
        function lpVpLayers(v) { const L = lpSpace === 'paper' && lpModelStore && lpModelStore.layers ? lpModelStore.layers : layers, esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
            const rows = L.map(l => `<label style="display:flex;align-items:center;gap:8px;padding:2px 0;cursor:pointer"><input type="checkbox" class="lpv-cb" onchange="lpLvLive()" data-id="${l.id}" ${lpVpVis(v, l) ? 'checked' : ''}><span style="width:12px;height:12px;border-radius:3px;background:${l.color || '#fff'};display:inline-block"></span><span>${esc((layGroupOf(l) ? layGroupOf(l) + ' › ' : '') + l.name)}</span>${l.visible === false ? '<span style="color:#6b7280;font-size:11px">(masqué dans le plan)</span>' : ''}</label>`).join('');
            const lv0 = v.lv ? Object.assign({}, v.lv) : null, lvRead = () => { const lv = {}; document.querySelectorAll('.lpv-cb').forEach(c => { const l = L.find(x => x.id === c.dataset.id); if (l && c.checked !== (l.visible !== false)) lv[l.id] = c.checked; }); if (Object.keys(lv).length) v.lv = lv; else delete v.lv; }, lvBack = () => { if (lv0) v.lv = lv0; else delete v.lv; draw(); };
            lpLvLive = () => { lvRead(); draw(); };   /* aperçu en direct, Annuler revient en arrière */
            openTopoModal('☰ Calques de la fenêtre' + (v.title ? ' « ' + esc(v.title) + ' »' : ''), `<div style="font-size:13px;color:#e5e7eb;min-width:320px;max-width:420px"><div style="color:#9ca3af;font-size:12px;margin-bottom:8px">Cochés : affichés dans cette fenêtre seulement. Les autres fenêtres et le plan ne changent pas.</div>
                <div style="display:flex;gap:6px;margin-bottom:6px"><button type="button" class="mf-btn" onclick="document.querySelectorAll('.lpv-cb').forEach(c=>c.checked=true);lpLvLive()">Tout cocher</button><button type="button" class="mf-btn" onclick="document.querySelectorAll('.lpv-cb').forEach(c=>c.checked=false);lpLvLive()">Tout décocher</button></div>
                <div style="max-height:52vh;overflow-y:auto">${rows}</div></div>`,
                [['Comme le plan', () => { delete v.lv; closeTopoModal(); saveState(); draw(); updateCommandMessageText('FENÊTRE : calques comme dans le plan.'); }, false], ['Annuler', () => { lpLvLive = () => {}; closeTopoModal(); lvBack(); }, false],
                 ['Valider', () => { lpLvLive = () => {}; lvRead(); closeTopoModal(); saveState(); draw();
                    updateCommandMessageText('FENÊTRE : ' + (v.lv ? Object.keys(v.lv).length + ' calque(s) réglé(s) pour cette fenêtre.' : 'calques comme dans le plan.')); }, true]]); }
        /* carroyage d'une fenêtre de plan (vue de dessus) : croix aux coordonnées rondes du système du plan, pas choisi pour 4 à 8 croix sur la largeur ;
           chaque coordonnée est écrite une fois, au bord : X près du haut, Y près du bord gauche (même quand la vue est tournée) */
        function lpGridStep(v) { const g = v.w * v.scale / 1000 / 6, N = [1, 2, 5]; let best = 1; for (let e = -1; e < 6; e++) N.forEach(n => { const st = n * Math.pow(10, e); if (st <= g) best = st; }); return best; }
        function lpGridDraw(c, v, k, rx, ry, rw, rh) { if (!v.grid || !lpNorthOk(v) || !isFinite(v.scale) || v.scale <= 0) return; const st = lpGridStep(v), a = (v.a || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
            const Xc = (worldToMm(v.cx) + geoOrigin.x) / 1000, Yc = (-worldToMm(v.cy) + geoOrigin.y) / 1000, f = 1000 / v.scale * k, cx = rx + rw / 2, cy = ry + rh / 2;   /* m réels → px */
            const S = (X, Y) => { const dx = X - Xc, dy = Y - Yc, u = dx * ca + dy * sa, w = -dx * sa + dy * ca; return { x: cx + u * f, y: cy - w * f }; };
            const Rm = Math.hypot(rw, rh) / 2 / f, x0 = Math.floor((Xc - Rm) / st) * st, x1 = Math.ceil((Xc + Rm) / st) * st, y0 = Math.floor((Yc - Rm) / st) * st, y1 = Math.ceil((Yc + Rm) / st) * st; if ((x1 - x0) / st * (y1 - y0) / st > 4000) return;
            const arm = 2.2 * k, inside = (p) => p.x > rx + 1 && p.x < rx + rw - 1 && p.y > ry + 1 && p.y < ry + rh - 1, topX = new Map(), leftY = new Map();
            c.save(); c.setLineDash([]); c.beginPath();
            for (let X = x0; X <= x1 + 1e-9; X += st) for (let Y = y0; Y <= y1 + 1e-9; Y += st) { const p = S(X, Y); if (!inside(p)) continue; c.moveTo(p.x - arm * ca, p.y - arm * sa); c.lineTo(p.x + arm * ca, p.y + arm * sa); c.moveTo(p.x - arm * sa, p.y + arm * ca); c.lineTo(p.x + arm * sa, p.y - arm * ca);   /* bras parallèles aux axes du carroyage */
                const kx = X.toFixed(3), ky = Y.toFixed(3); if (!topX.has(kx) || p.y < topX.get(kx).y) topX.set(kx, p); if (!leftY.has(ky) || p.x < leftY.get(ky).x) leftY.set(ky, p); }
            c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = Math.max(1.6, 0.6 * k); c.stroke(); c.strokeStyle = '#111'; c.lineWidth = Math.max(0.6, 0.25 * k); c.stroke();   /* liseré blanc : lisible sur la photo */ const fs = 2.1 * k, lab = (n) => nfr(n, st < 1 ? 1 : 0); c.font = fs + 'px Helvetica, Arial, sans-serif'; c.fillStyle = '#111';
            const txt = (t, x, y, rot) => { c.save(); c.translate(x, y); if (rot) c.rotate(-Math.PI / 2); const w = c.measureText(t).width; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(-1, -fs, w + 2, fs * 1.25); c.fillStyle = '#111'; c.textBaseline = 'alphabetic'; c.fillText(t, 0, 0); c.restore(); };
            topX.forEach((p, kx) => { const X = +kx, ty = a === 0 ? ry + fs * 1.3 : p.y - arm * 1.4; txt('X ' + lab(X), p.x + 0.6 * k, ty, false); });
            leftY.forEach((p, ky) => { const Y = +ky, tx = a === 0 ? rx + fs * 1.3 : p.x - arm * 1.4; txt('Y ' + lab(Y), tx, p.y - 0.6 * k, true); });
            c.restore(); }
        // flèche du nord d'une fenêtre de plan : en haut à droite, 14 mm, tournée comme la vue
        function lpNorthDraw(c, v, k, rx, ry, rw, rh) { if (!v.north || !lpNorthOk(v) || typeof sitNorth !== 'function') return; const R = 7 * k, X = rx + rw - R - 4 * k, Y = ry + R + 4 * k;
            c.save(); c.translate(X, Y); c.rotate((v.a || 0) * Math.PI / 180); sitNorth(c, 0, 0, R); c.restore(); }
        function lpRenderVp(tctx, v, k, rx, ry, rw, rh) { const lvK = lvlOn; let r; lvlOn = false; try { r = lpRenderVp0(tctx, v, k, rx, ry, rw, rh); } finally { lvlOn = lvK; }   /* une fenêtre de présentation montre toute la maquette, quel que soit l'étage où l'on dessine */ try { tctx.save(); lpPath(tctx, v, rx, ry, rw, rh); tctx.clip(); lpGridDraw(tctx, v, k, rx, ry, rw, rh); lpNorthDraw(tctx, v, k, rx, ry, rw, rh); tctx.restore(); } catch (e) {} return r; }
        function lpRenderVp0(tctx, v, k, rx, ry, rw, rh) {
            if (v && v.lv && !v._lvOn) { const L = lpSpace === 'paper' && lpModelStore && lpModelStore.layers ? lpModelStore.layers : layers, keepV = L.map(l => l.visible); v._lvOn = true;
                try { L.forEach(l => { l.visible = lpVpVis(v, l); }); return lpRenderVp(tctx, v, k, rx, ry, rw, rh); } finally { L.forEach((l, i) => { l.visible = keepV[i]; }); delete v._lvOn; } }
            const keep = { x: camera.x, y: camera.y, zoom: camera.zoom }, c = lpCamFor(v, k, rx, ry, rw, rh);
            camera.x = c.x; camera.y = c.y; camera.zoom = c.zoom;
            if (v.v3) { camera.x = keep.x; camera.y = keep.y; camera.zoom = keep.zoom; const im = lp3DImg(v); tctx.save(); lpPath(tctx, v, rx, ry, rw, rh); tctx.clip(); tctx.fillStyle = '#fff'; tctx.fillRect(rx, ry, rw, rh);
                if (im && im.complete && im.naturalWidth) { const r = Math.max(rw / im.naturalWidth, rh / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r; tctx.drawImage(im, rx + (rw - w) / 2, ry + (rh - h) / 2, w, h); }
                tctx.restore(); return; }
            if (lpIsSit(v)) { camera.x = keep.x; camera.y = keep.y; camera.zoom = keep.zoom; sitRender(tctx, v, k, rx, ry, rw, rh); return; }
            if (lpIsDoc(v)) { camera.x = keep.x; camera.y = keep.y; camera.zoom = keep.zoom; if (docEd && docEd.v === v && tctx.canvas === canvas) return;   /* en cours d'écriture : la page d'écriture est posée dessus */ const R = docRender(tctx, v, k, rx, ry, rw, rh);
                if (R.over && tctx.canvas === canvas) { tctx.save(); tctx.fillStyle = '#b91c1c'; tctx.font = 'bold 12px sans-serif'; tctx.textAlign = 'right'; tctx.textBaseline = 'bottom'; tctx.fillText('⚠ texte trop long : la fin dépasse du cadre', rx + rw - 6, ry + rh - 4); tctx.restore(); } return; }
            if (lpIsImg(v) && !v.src) { camera.x = keep.x; camera.y = keep.y; camera.zoom = keep.zoom; if (tctx.canvas !== canvas) return;   /* cadre photo vide : invite à l'écran, rien à l'impression */
                tctx.save(); tctx.fillStyle = 'rgba(190,242,100,0.07)'; tctx.fillRect(rx, ry, rw, rh); tctx.setLineDash([10, 7]); tctx.strokeStyle = '#65a30d'; tctx.lineWidth = 2; tctx.strokeRect(rx + 6, ry + 6, rw - 12, rh - 12); tctx.setLineDash([]);
                const f = Math.max(10, Math.min(24, rw / 46)); tctx.fillStyle = '#3f6212'; tctx.textAlign = 'center'; tctx.textBaseline = 'middle'; tctx.font = Math.round(f * 2.2) + 'px sans-serif'; tctx.fillText('📷', rx + rw / 2, ry + rh / 2 - f * 1.8);
                tctx.font = 'bold ' + Math.round(f) + 'px sans-serif'; tctx.fillText(/^(PCMI[78]|DP[78])/.test(String(layoutData.pcCode || '')) ? 'Double-clic : importer ' + (v.ph || 'la photo') + ', ou prendre la vue aérienne ou le plan' : 'Double-clic ici pour importer ' + (v.ph || 'la photo'), rx + rw / 2, ry + rh / 2 + f * 0.2); tctx.font = Math.round(f * 0.7) + 'px sans-serif'; tctx.fillStyle = '#4d7c0f'; tctx.fillText('Elle remplit la page ; le cadre reste fixé à la feuille.', rx + rw / 2, ry + rh / 2 + f * 1.6); tctx.fillText('Repère l\'angle de prise de vue sur la situation et la masse.', rx + rw / 2, ry + rh / 2 + f * 2.5); tctx.restore(); return; }
            if (lpIsImg(v)) { camera.x = keep.x; camera.y = keep.y; camera.zoom = keep.zoom; const im = lpImg(v); if (im) { const B = lpImgBox(v, im, rx, ry, rw, rh, k); tctx.save(); lpPath(tctx, v, rx, ry, rw, rh); tctx.clip(); tctx.drawImage(im, B.x, B.y, B.w, B.h); tctx.restore(); } return; }
            const kS = shapes, kT = tinCache, kU = printSettings.unit; if (lpSpace === 'paper') { shapes = lpModelStore.shapes; tinCache = lpVpTin; if (lpModelStore.unit && lpModelStore.unit !== kU) { printSettings.unit = lpModelStore.unit; applyUnitSettings(); } }   /* cotes du plan dans l'unité du plan (la feuille, elle, est en mm) */
            tctx.save(); lpPath(tctx, v, rx, ry, rw, rh); tctx.clip();
            try {
                if (lpIsOrtho(v)) { const kv = view2d, ks = selectedShapes; view2d = { a: v.a || 0, e: v.e }; selectedShapes = []; lpInkFlag = true; try { drawOrthoView(tctx); } finally { view2d = kv; selectedShapes = ks; lpInkFlag = false; } }
                else {
                    const fl = Math.max(0.25 * k, 0.8), f = REF_MM_PER_PX * k;
                    dimensionTextsToDraw = []; screenTextsToDraw = []; ptLabelGrid = new Set();
                    tctx.save(); tctx.translate(camera.x, camera.y); tctx.scale(camera.zoom, camera.zoom); dimMmW = k / camera.zoom;
                    // réglage « plateformes » : les points cotés sous une plateforme sont masqués, la cote de la plateforme est écrite en son milieu
                    const PF = v.plat ? shapes.filter(q => isPlateforme(q) && !q.gen && ((layers.find(x => x.id === (q.layerId || 'layer-0')) || {}).visible !== false)).map(q => { const R = platRing(q), xs = R.map(p => p.x), ys = R.map(p => p.y); return { q, R, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; }) : null;
                    const under = (x, y) => PF.some(P => x >= P.b[0] && x <= P.b[2] && y >= P.b[1] && y <= P.b[3] && pointInPolygon(x, y, P.R));
                    try { for (const s of shapesInDrawOrder()) { const l = layers.find(x => x.id === (s.layerId || 'layer-0')); if (l && !l.visible) continue; if (PF && s.type === 'point' && under(s.x, s.y)) continue; drawSingleShape(tctx, s, true, false, 0, 0, camera.zoom / fl); }
                        if (PF) PF.forEach(P => { const S = platSurf(P.q), c = polyCentroidW(P.R); dimensionTextsToDraw.push({ worldX: c.x, worldY: c.y, text: platName(P.q) + ' · ' + (S.flat || Math.abs(S.zmax - S.zmin) < 1 ? fmtZ(S.zp) + ' m' : fmtZ(S.zmin) + ' à ' + fmtZ(S.zmax) + ' m'), layerId: P.q.layerId, color: (c => /^#f{3,6}$/i.test(c) ? '#000000' : c)(effectiveColor(P.q, true) || '#000000') }); });
                    } finally { dimMmW = null; }
                    tctx.restore();
                    drawAnnotations(tctx, worldToScreen, f, camera.zoom, true);
                }
            } finally { tctx.restore(); camera.x = keep.x; camera.y = keep.y; camera.zoom = keep.zoom; if (lpSpace === 'paper') { lpVpTin = tinCache; shapes = kS; tinCache = kT; if (printSettings.unit !== kU) { printSettings.unit = kU; applyUnitSettings(); } } }
        }
        // dessin de la feuille (textes, traits hors fenêtres) en rendu impression, à l'échelle 1 (1 mm = 1 mm de feuille)
        function lpRenderPaper(tctx, ox, oy, k) {
            const list = lpPaperShapes(); if (!list.length) return;
            const keep = { x: camera.x, y: camera.y, zoom: camera.zoom }, kS = shapes, fl = Math.max(0.25 * k, 0.8), f = REF_MM_PER_PX * k;
            camera.zoom = k / mmToWorld(1); camera.x = ox; camera.y = oy; shapes = list;
            try {
                dimensionTextsToDraw = []; screenTextsToDraw = []; ptLabelGrid = new Set();
                tctx.save(); tctx.translate(camera.x, camera.y); tctx.scale(camera.zoom, camera.zoom); dimMmW = k / camera.zoom;
                try { for (const s of shapesInDrawOrder()) { const l = layers.find(x => x.id === (s.layerId || 'layer-0')); if (l && !l.visible) continue; drawSingleShape(tctx, s, true, false, 0, 0, camera.zoom / fl); } } finally { dimMmW = null; }
                tctx.restore(); drawAnnotations(tctx, worldToScreen, f, camera.zoom, true);
            } finally { shapes = kS; camera.x = keep.x; camera.y = keep.y; camera.zoom = keep.zoom; }
        }
        // cartouche (mêmes dimensions que l'impression rapide)
        function lpCartouche(tctx, cX, cY, k, D) { D = D || cartoucheData;
            const pt = (v) => v * 0.3528 * k, cW = CART_W * k, cH = CART_H * k, logoW = CART_LOGO * k, rowH = cH / 4;
            tctx.save(); tctx.setLineDash([]); tctx.fillStyle = '#fff'; tctx.fillRect(cX, cY, cW, cH); tctx.strokeStyle = '#000';
            tctx.lineWidth = Math.max(1, 0.35 * k); tctx.strokeRect(cX, cY, cW, cH);
            tctx.lineWidth = Math.max(0.5, 0.2 * k); tctx.beginPath(); tctx.moveTo(cX + logoW, cY); tctx.lineTo(cX + logoW, cY + cH);
            for (let i = 1; i <= 3; i++) { tctx.moveTo(cX + logoW, cY + rowH * i); tctx.lineTo(cX + cW, cY + rowH * i); } tctx.stroke();
            tctx.fillStyle = '#000'; tctx.font = pt(CART_FONT) + 'px Helvetica, Arial, sans-serif'; tctx.textAlign = 'left'; tctx.textBaseline = 'alphabetic';
            const ind = cartoucheIndice(D.indice || ''), indW = ind ? 11 * k : 0;
            const rows = [D.planName ? 'Plan : ' + D.planName : 'Plan :', 'Client : ' + (D.clientName || ''), 'Dessin : ' + (D.draftsmanName || ''), 'Échelle : ' + (layoutData.vps.some(v => !lpFlat(v) && !v.v3) ? [...new Set(layoutData.vps.filter(v => !v.v3).filter(v => !lpFlat(v)).map(v => lpScaleTxt(v.scale)))].join(', ') : '—')];
            rows.forEach((t, i) => tctx.fillText(t, cX + logoW + 1.2 * k, cY + rowH * i + rowH * 0.68, cW - logoW - 2.4 * k - (i === 0 ? indW : 0)));
            if (ind) { tctx.font = 'bold ' + pt(CART_FONT) + 'px Helvetica, Arial, sans-serif'; tctx.textAlign = 'right'; tctx.fillText(ind, cX + cW - 1.2 * k, cY + rowH * 0.68); }
            tctx.fillStyle = 'rgb(80,80,80)'; tctx.font = pt(CART_FONT - 1) + 'px Helvetica, Arial, sans-serif'; tctx.textAlign = 'right';
            tctx.fillText(new Date().toLocaleDateString('fr-FR'), cX + cW - 1.2 * k, cY + rowH * 3 + rowH * 0.68);
            const logo = getLogoImg();
            if (logo) { const lb = logoBox((CART_LOGO - 2) * k, logo); tctx.drawImage(logo, cX + k + lb.x, cY + k + lb.y, lb.w, lb.h); }
            tctx.restore();
        }
        // contenu de la feuille (cadre, fenêtres, échelles, cartouche) ; printing = rendu du fichier (toutes les fenêtres)
        function lpDrawSheet(tctx, ox, oy, k, printing) { lpSheetStart(tctx, ox, oy, k); for (const v of layoutData.vps) lpSheetVp(tctx, v, ox, oy, k, printing); lpSheetEnd(tctx, ox, oy, k, printing); }
        function lpSheetStart(tctx, ox, oy, k) { const P = lpPage();
            tctx.save(); tctx.setLineDash([]); tctx.strokeStyle = '#000'; tctx.lineWidth = Math.max(1, 0.5 * k);
            tctx.strokeRect(ox + P.m * k, oy + P.m * k, (P.W - 2 * P.m) * k, (P.H - 2 * P.m) * k); tctx.restore(); }
        function lpSheetVp(tctx, v, ox, oy, k, printing) { const pt = (q) => q * 0.3528 * k; {
                const rx = ox + v.x * k, ry = oy + v.y * k, rw = v.w * k, rh = v.h * k;
                if (printing || v.id !== lpActiveId) lpRenderVp(tctx, v, k, rx, ry, rw, rh);
                if (v.eye && v.eye.on) { try { eyeRender(tctx, v, k, rx, ry, rw, rh); } catch (e) {} }   /* prise de vue : mini-plan et œil */
                tctx.save(); tctx.setLineDash([]); tctx.strokeStyle = '#000'; tctx.lineWidth = Math.max(0.8, 0.25 * k);
                if (!v.noFrame) { lpPath(tctx, v, rx, ry, rw, rh); tctx.stroke(); }
                else if (!printing) { tctx.strokeStyle = 'rgba(37,99,235,.35)'; tctx.lineWidth = 1; tctx.setLineDash([4, 4]); lpPath(tctx, v, rx, ry, rw, rh); tctx.stroke(); tctx.setLineDash([]); }
                tctx.fillStyle = '#111'; tctx.font = 'bold ' + pt(lpTitlePt()) + 'px Helvetica, Arial, sans-serif'; tctx.textAlign = 'left'; tctx.textBaseline = 'alphabetic';
                const lab = lpFlat(v) ? (v.title || '') : v.v3 ? (v.title ? v.title + ' — ' : '') + 'Vue 3D' : (v.title ? v.title + ' — ' : '') + 'Éch. ' + lpScaleTxt(v.scale) + (lpIsOrtho(v) ? ' — ' + viewName(v.a || 0, v.e) : '');
                if (lab) { if (v.round) lpArcText(tctx, lab, rx + rw / 2, ry + rh / 2, rw / 2 + 2 * k); else tctx.fillText(lab, rx, ry - 2 * k); }
                tctx.restore();
            } }
        function lpSheetEnd(tctx, ox, oy, k, printing) { const P = lpPage(), pt = (q) => q * 0.3528 * k;
            if (layoutData.cartouche) { const D = lpCartSrc(), cd = cartDims(P.W, P.H, P.m, layoutData.cartType), sv = layoutData.vps.filter(v => !lpFlat(v) && !v.v3), sc = sv.length ? [...new Set(sv.map(v => lpScaleTxt(v.scale)))].join(', ') : '';
                if (cd.a4) drawCartA4(tctx, ox + (P.W - P.m - cd.w) * k, oy + (P.H - P.m - cd.h) * k, k, cartInfo(sc, layoutData.paper, D), cd.w, cd.h);
                else lpCartouche(tctx, ox + (P.W - P.m - CART_W) * k, oy + (P.H - P.m - CART_H) * k, k, D); }
            if (printing || lpSpace !== 'paper') lpRenderPaper(tctx, ox, oy, k);
            if (layoutData.folds && Math.min(P.W, P.H) >= 419) lpFoldMarks(tctx, ox, oy, k, P);
            const credit = layoutData.vps.length ? basemapCredit() : '';
            if (credit) { tctx.save(); tctx.fillStyle = 'rgb(110,110,110)'; tctx.font = pt(6) + 'px Helvetica, Arial, sans-serif'; tctx.textAlign = 'left'; tctx.fillText(credit, ox + (P.m + 2) * k, oy + (P.H - P.m - 2) * k); tctx.restore(); }
        }
        // traits de pliage (format A4 final, cartouche dessus) : plis verticaux à 210 mm du bord droit puis tous les 190 mm,
        // plis horizontaux tous les 297 mm depuis le bas ; repères de 8 mm sur les bords de la feuille
        // plis normalisés : 1er volet de 210 × 297 au coin bas-droite (là où est le cartouche A4), puis tous les 190 mm vers la gauche, tous les 297 mm vers le haut
        function lpFolds(P) { const xs = [], ys = []; for (let x = P.W - 210; x > 20; x -= 190) xs.push(x); for (let y = P.H - 297; y > 20; y -= 297) ys.push(y); return { xs, ys }; }
        function lpFoldMarks(c, ox, oy, k, P) {
            const { xs, ys } = lpFolds(P);
            c.save(); c.strokeStyle = '#000'; c.lineWidth = Math.max(0.8, 0.25 * k); c.setLineDash([]); c.beginPath();
            const L = 8;
            xs.forEach(x => { c.moveTo(ox + x * k, oy); c.lineTo(ox + x * k, oy + L * k); c.moveTo(ox + x * k, oy + P.H * k); c.lineTo(ox + x * k, oy + (P.H - L) * k); });
            ys.forEach(y => { c.moveTo(ox, oy + y * k); c.lineTo(ox + L * k, oy + y * k); c.moveTo(ox + P.W * k, oy + y * k); c.lineTo(ox + (P.W - L) * k, oy + y * k); });
            c.stroke(); c.restore();
        }
        function drawLayout() {
            const P = lpPage(), c = ctx, k = lpCam.k;
            c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2b3038'; c.fillRect(0, 0, canvas.width, canvas.height);
            c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 18; c.shadowOffsetY = 4; c.fillStyle = '#fff'; c.fillRect(lpCam.x, lpCam.y, P.W * k, P.H * k); c.restore();
            lpDrawSheet(c, lpCam.x, lpCam.y, k, false);
            const A = lpVp(lpActiveId);
            if (!A && lpSpace === 'paper') {   // dessin sur la feuille : outils, accroches, poignées, aperçus
                lpApplyPaperCam();
                const pc = document.getElementById('prop-color'), keepPC = pc.value; if (/^#f{3}(f{3})?$/i.test(keepPC)) pc.value = '#000000';
                lpInner = true; lpInkFlag = true; lpNoFill = true;
                try { draw(); } finally { lpInner = false; lpInkFlag = false; lpNoFill = false; pc.value = keepPC; }
            }
            if (A) {   // fenêtre active : le plan est dessiné « en vrai » (outils, accroches, aperçus), sur papier blanc
                lpSyncFromCam(A); lpApplyCam(A);
                const r = lpRect(A);
                c.save(); lpPath(c, A, r.x, r.y, r.w, r.h); c.clip();
                if (lpIsOrtho(A)) { c.fillStyle = '#fff'; c.fillRect(r.x, r.y, r.w, r.h); c.restore(); lpRenderVp(c, A, k, r.x, r.y, r.w, r.h); c.save(); }
                else {
                    const pc = document.getElementById('prop-color'), keepPC = pc.value; if (/^#f{3}(f{3})?$/i.test(keepPC)) pc.value = '#000000';
                    lpInner = true; lpInkFlag = true;
                    try { lpWithLv(A, () => draw()); } finally { lpInner = false; lpInkFlag = false; pc.value = keepPC; }   /* calques propres à la fenêtre, aussi quand elle est active */
                    { const r = lpRect(A); lpGridDraw(c, A, lpCam.k, r.x, r.y, r.w, r.h); lpNorthDraw(c, A, lpCam.k, r.x, r.y, r.w, r.h); }
                }
                c.restore();
                c.save(); c.strokeStyle = A.locked ? '#f59e0b' : '#2563eb'; c.lineWidth = 2.5; c.setLineDash([]); if (A.round) { c.beginPath(); c.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2 + 1, 0, 7); c.stroke(); } else c.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2); c.restore();
            }
            const Sv = lpVp(lpSelId);
            if (Sv && Sv !== A) { const r = lpRect(Sv); c.save(); c.strokeStyle = Sv.locked ? '#f59e0b' : '#ec4899'; c.lineWidth = 2; c.setLineDash([6, 4]); lpPath(c, Sv, r.x, r.y, r.w, r.h); c.stroke(); c.restore();
                if (!lpFixed(Sv) && Sv.id !== lp3D.id) lpDrawHandles(c, Sv, true, lpHov && lpHov.v === Sv ? lpHov.c : -1); }
            { const Hv = lpHov && lpHov.v; if (Hv && Hv !== Sv && Hv !== A) { const r = lpRect(Hv); c.save(); c.strokeStyle = 'rgba(29,116,245,.6)'; c.lineWidth = 1.5; lpPath(c, Hv, r.x, r.y, r.w, r.h); c.stroke(); c.restore(); lpDrawHandles(c, Hv, false, lpHov.c); } }
            { const Hc = (lpCartEd && lpCartEd.cell) || (lpHov && lpHov.cell); if (Hc && !A) { const x = lpCam.x + Hc.x * k, y = lpCam.y + Hc.y * k, w = Hc.w * k, h = Hc.h * k; c.save(); c.fillStyle = 'rgba(37,99,235,.12)'; c.fillRect(x, y, w, h); c.strokeStyle = '#2563eb'; c.lineWidth = 1.5; c.setLineDash([]); c.strokeRect(x, y, w, h);
                if (!lpCartEd) { const t = Hc.lab + (Hc.key === 'logo' ? '' : ' — clic pour écrire'); c.font = '12px sans-serif'; const tw = c.measureText(t).width; c.fillStyle = 'rgba(17,24,39,.92)'; c.fillRect(x, y - 22, tw + 12, 19); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(t, x + 6, y - 12.5); } c.restore(); } }
            if ((mode === 'lpvp' || mode === 'lpimg' || mode === 'lpsit' || mode === 'lpdoc') && lpVpStart) { const a = { x: lpCam.x + lpVpStart.x * k, y: lpCam.y + lpVpStart.y * k }; c.save(); c.strokeStyle = '#2563eb'; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.strokeRect(a.x, a.y, currentX_screen - a.x, currentY_screen - a.y); c.restore(); }
            if (mode === 'lpvpc' && lpVpStart) { const a = { x: lpCam.x + lpVpStart.x * k, y: lpCam.y + lpVpStart.y * k }; c.save(); c.strokeStyle = '#2563eb'; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.beginPath(); c.arc(a.x, a.y, Math.hypot(currentX_screen - a.x, currentY_screen - a.y), 0, 7); c.stroke(); c.restore(); }
            lpDrawButtons(c);
            // rosace : vue de la fenêtre active / sélectionnée
            const tv = A || Sv, svg = document.getElementById('rose-svg');
            if (svg) { const a = tv ? (tv.a || 0) : 0, e = tv ? (tv.e === undefined ? 90 : tv.e) : 90, kk = 'lp|' + a + '|' + e; if (svg.dataset.k !== kk) { svg.dataset.k = kk; svg.innerHTML = roseSVG(a, e, '2d'); } }
            updateCursorCoords();
        }
        function toggleLayout(on) {
            on = on === undefined ? !layoutOn : !!on; if (on === layoutOn) return;
            if (on) {
                if (typeof is3DOpen === 'function' && is3DOpen()) close3D();
                if (isOrthoView()) { view2d = { a: 0, e: 90 }; view2dAnim = null; orthoCenterCamera(); }
                if (mode !== 'select-box') setMode('select-box');
                lpSaved = { x: camera.x, y: camera.y, zoom: camera.zoom }; layoutOn = true; lpActiveId = null; lpSelId = null; lpVpStart = null; selectedShapes = []; lpFit();
                lpUsePaper(); lpApplyPaperCam();
                const tp = document.querySelector('.pal[data-pal="topo"]'); if (tp) { lpTopoClosed = tp.classList.contains('closed'); tp.classList.add('closed', 'pal-locked'); }
                { const vp = document.querySelector('.pal[data-pal="vrd"]'); if (vp) { vp.dataset.lpClosed = vp.classList.contains('closed') ? '1' : ''; vp.classList.add('closed', 'pal-locked'); } }   // VRD : comme Topo, rien à tracer sur la feuille
                updateCommandMessageText(layoutData.vps.length ? 'MISE EN PAGE : dessinez et écrivez sur la feuille (1 mm = 1 mm) ; double-clic dans une fenêtre pour y travailler sur le plan (molette = échelle).' : 'MISE EN PAGE : tracez une fenêtre (palette Présentation ou FE + Espace), 2 coins sur la feuille ; elle se met à l\'échelle de ce que vous regardiez. Les outils dessinent sur la feuille, à l\'échelle 1.');
            } else {
                if (mode !== 'select-box') setMode('select-box'); isDrawing = false;
                lp3D.id = null; lp3D.drag = null; lpIELeave(); sitLeave(); lpUseModel(); layoutOn = false; lpActiveId = null; lpSelId = null; lpVpStart = null; lpDrag = null;
                const tp = document.querySelector('.pal[data-pal="topo"]'); if (tp) { tp.classList.remove('pal-locked'); tp.classList.toggle('closed', lpTopoClosed); }
                { const vp = document.querySelector('.pal[data-pal="vrd"]'); if (vp) { vp.classList.remove('pal-locked'); vp.classList.toggle('closed', vp.dataset.lpClosed === '1'); } }
                if (lpSaved) { camera.x = lpSaved.x; camera.y = lpSaved.y; camera.zoom = lpSaved.zoom; }
                const svg = document.getElementById('rose-svg'); if (svg) svg.dataset.k = ''; updateRose();
                updateCommandMessageText('Retour au plan.');
            }
            document.getElementById('btn-layout').classList.toggle('lp-on', layoutOn); document.getElementById('pal-pres').classList.toggle('hidden', !layoutOn);
            if (!layoutOn) { lpEndCartEdit(true); lpHov = null; if (lpMenuShown()) lpMenuClose(); } lpTabsRender();
            draw();
        }
        // 3 boutons flottants par fenêtre (écran seulement) : nommer, verrouiller, cadre visible
        const LP_BTNS = [['doc', '✍', 'Écrire ou modifier le texte (traitement de texte : titres, gras, italique, polices, tailles, couleurs, listes, alignement)'], ['lay', '☰', 'Calques de cette fenêtre : choisir ceux qu\'elle affiche (sans toucher aux autres fenêtres ni au plan)'], ['plat', 'Z', 'Plateformes : masque les points cotés sous les plateformes et écrit la cote de chaque plateforme'], ['v3d', '3D', 'Vue 3D / plan 2D : la fenêtre part du point de vue de la vue 3D ; double-clic dedans pour la piloter (tourner, déplacer, zoomer)'], ['name', '✎', 'Nommer la fenêtre (titre écrit avant l\'échelle)'], ['lock', '🔒', 'Verrouiller / déverrouiller (ni déplacement, ni taille, ni échelle, ni cadrage)'], ['frame', '▢', 'Afficher / masquer le cadre (à l\'impression)'], ['grid', '#', 'Carroyage : croix aux coordonnées rondes (Lambert / CC) et coordonnées écrites au bord de la fenêtre — afficher / masquer'], ['north', 'N', 'Flèche du nord dans cette fenêtre (plan de masse : obligatoire) ; elle suit la rotation de la vue'], ['sit', '⌖', 'Plan de situation : adresse, échelle, fond, doigt, boussole, échelle graphique ; double-clic dans la carte pour la régler à la souris'], ['img', '⤢', 'Taille et place de l\'image dans son cadre (entière ou remplie, agrandir, recentrer) ; double-clic dans l\'image pour la placer à la souris'], ['eye', '👁', 'Prise de vue : petit plan de situation en haut à droite, avec l\'œil et l\'angle de la photo (posé tout seul ; dans le mini-plan, presser puis glisser pour le régler) ; re-clic pour le retirer'], ['full', '⛶', 'Pleine page fixée : la fenêtre prend toute la feuille et ne bouge plus ; re-clic pour la libérer']];
        function lpBtnRects(v) { if (lpIsDoc(v)) return lpBtnRects0(v, ['doc', 'frame', 'full']); if (lpIsSit(v)) return lpBtnRects0(v, ['name', 'lock', 'frame', 'sit', 'eye', 'full']); if (lpIsImg(v)) return lpBtnRects0(v, ['img', 'name', 'lock', 'frame', 'eye', 'full']); if (v.v3) return lpBtnRects0(v, ['v3d', 'name', 'lock', 'frame', 'full']); return lpBtnRects0(v, ['lay', 'plat', 'v3d', 'name', 'lock', 'frame', 'full'].concat(lpNorthOk(v) ? ['grid', 'north'] : [])); }
        const lpNorthOk = (v) => !lpFlat(v) && !v.v3 && Math.abs((v.e === undefined ? 90 : v.e) - 90) < 1e-6;   /* vue de dessus seulement */
        function lpBtnRects0(v, ids) { const B = ids ? LP_BTNS.filter(b => ids.includes(b[0])) : LP_BTNS, r = lpRect(v), s = 20, g = 3, x0 = r.x + r.w - B.length * s - (B.length - 1) * g, y0 = r.y - s - 4; return B.map((b, i) => ({ id: b[0], ico: b[1], tip: b[2], x: x0 + i * (s + g), y: y0, s })); }
        function lpDrawButtons(c) {
            if (lpInner) return;
            for (const v of layoutData.vps) {
                if (v.id === lp3D.id) { lpPlace3D(v); const r = lpRect(v); c.save(); c.strokeStyle = '#22d3ee'; c.lineWidth = 2.5; c.setLineDash([]); c.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);   // fenêtre 3D pilotée
                    const t = 'Vue 3D active : glisser = tourner · clic droit ou molette enfoncée = déplacer · molette = zoom · Échap = figer'; c.font = '12px sans-serif'; const tw = c.measureText(t).width; c.fillStyle = 'rgba(8,145,178,.92)'; c.fillRect(r.x, r.y + r.h + 4, tw + 12, 20); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(t, r.x + 6, r.y + r.h + 14); c.restore(); }
                sitHint(c, v);
                if (v.id === lpIE.id) { const r = lpRect(v); c.save(); c.strokeStyle = '#22d3ee'; c.lineWidth = 2.5; c.setLineDash([]); c.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);   // image en cadrage
                    const t = 'Image : glisser = déplacer · molette = agrandir / réduire · Échap = finir'; c.font = '12px sans-serif'; const tw = c.measureText(t).width; c.fillStyle = 'rgba(8,145,178,.92)'; c.fillRect(r.x, r.y + r.h + 4, tw + 12, 20); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(t, r.x + 6, r.y + r.h + 14); c.restore(); }
                lpBtnRects(v).forEach(b => {
                    const on = (b.id === 'lay' && v.lv && Object.keys(v.lv).length > 0) || (b.id === 'lock' && v.locked) || (b.id === 'eye' && v.eye && v.eye.on) || (b.id === 'full' && lpPinned(v)) || (b.id === 'frame' && !v.noFrame) || (b.id === 'name' && v.title) || (b.id === 'v3d' && v.v3) || (b.id === 'plat' && v.plat) || (b.id === 'north' && !!v.north) || (b.id === 'grid' && !!v.grid) || (b.id === 'sit' && lpSE.id === v.id) || (b.id === 'img' && (lpIE.id === v.id || v.ifit === 'cover' || (+v.iz || 1) !== 1 || !!v.ix || !!v.iy));
                    c.save(); c.fillStyle = on ? (b.id === 'lock' ? '#b45309' : '#1d4ed8') : 'rgba(31,41,55,.88)'; c.strokeStyle = '#6b7280'; c.lineWidth = 1;
                    c.beginPath(); c.roundRect ? c.roundRect(b.x, b.y, b.s, b.s, 4) : c.rect(b.x, b.y, b.s, b.s); c.fill(); c.stroke();
                    c.fillStyle = '#fff'; c.font = '12px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
                    if (b.id === 'lock') { c.strokeStyle = '#fff'; c.lineWidth = 1.4; const x = b.x + b.s / 2, y = b.y + b.s / 2; c.strokeRect(x - 4.5, y - 1, 9, 6.5); c.beginPath(); c.arc(x, y - 2, 3, Math.PI, v.locked ? 2 * Math.PI : 1.75 * Math.PI); c.stroke(); }
                    else if (b.id === 'frame') { c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.setLineDash(v.noFrame ? [2, 2] : []); c.strokeRect(b.x + 5, b.y + 5, b.s - 10, b.s - 10); }
                    else c.fillText(b.ico, b.x + b.s / 2, b.y + b.s / 2 + 1);
                    c.restore();
                });
            }
        }
        function lpButtonAt(sx, sy) { for (const v of layoutData.vps) for (const b of lpBtnRects(v)) if (sx >= b.x && sx <= b.x + b.s && sy >= b.y && sy <= b.y + b.s) return { v, b }; return null; }
        // petit champ de saisie flottant (remplace prompt(), bloqué dans certains navigateurs / aperçus)
        function askText(label, value, sx, sy, cb) {
            const old = document.getElementById('ask-pop'); if (old) old.remove();
            const host = canvas.parentElement, d = document.createElement('div'); d.id = 'ask-pop';
            d.style.cssText = 'position:absolute;z-index:60;left:' + Math.max(4, Math.min(sx, host.clientWidth - 290)) + 'px;top:' + Math.max(4, Math.min(sy, host.clientHeight - 90)) + 'px;background:#1f2937;border:1px solid #4b5563;border-radius:8px;padding:8px;box-shadow:0 10px 30px rgba(0,0,0,.5);width:280px;font-family:inherit';
            d.innerHTML = '<div style="font-size:12px;color:#d1d5db;margin-bottom:6px">' + label + '</div><input type="text" style="width:100%;background:#111827;color:#fff;border:1px solid #3b82f6;border-radius:6px;padding:5px 8px;outline:none;font-size:14px"><div style="font-size:11px;color:#9ca3af;margin-top:5px">Entrée = valider · Échap = annuler</div>';
            host.appendChild(d); const inp = d.querySelector('input'); inp.value = value || ''; inp.focus(); inp.select(); let done = false;
            const end = (ok) => { if (done) return; done = true; d.remove(); if (ok) cb(inp.value); draw(); };
            inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); end(true); } if (e.key === 'Escape') { e.preventDefault(); end(false); } });
            inp.addEventListener('blur', () => setTimeout(() => end(true), 0));
        }
