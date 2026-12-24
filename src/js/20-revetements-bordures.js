        // =====================================================================
        // REVÊTEMENTS et BORDURES (palette VRD)
        // Revêtement : un contour fermé + sa sorte (enrobé, béton, pavés, stabilisé, gravillons, espace vert) et sa structure en couches
        //   (la même que celle des plateformes : m², m³ en place et foisonnés, tonnes, prix du catalogue), le décaissement compté en déblai.
        //   En plan : la teinte et le motif de la sorte, son nom et sa surface ; en 3D : une surface posée sur le sol fini.
        //   s.rev = { t: code, dec: décaissement compté } ; s.struct = { layers: [{ mat, e (cm) }], ff }
        // Bordure : une polyligne (ouverte ou fermée pour un îlot) + son type ; largeur, hauteur, hauteur vue, côté de pose, fondation béton.
        //   s.bord = { t, l, h, vue, side: 'c' | 'g' | 'd', fe (semelle, mm) } (mm) ; comptée en ml, avec son béton de fondation.
        // =====================================================================
        const REV = {
            ENR: { n: 'Enrobé', col: '#6b7280', c3: '#3f3f46', pat: 'dots', st: [['BB', 6], ['GNT_0_315', 30]] },
            ENRL: { n: 'Enrobé voirie lourde', col: '#52525b', c3: '#27272a', pat: 'dots', st: [['BB', 8], ['GB3', 12], ['GNT_0_315', 40]] },
            BET: { n: 'Béton balayé', col: '#cbd5e1', c3: '#c4c4c0', pat: 'lines', st: [['BETON', 15], ['GNT_0_315', 20]] },
            DES: { n: 'Béton désactivé', col: '#d6c3a3', c3: '#bfae8e', pat: 'gravel', st: [['BETON', 15], ['GNT_0_315', 20]] },
            PAV: { n: 'Pavés', col: '#c08457', c3: '#a8714a', pat: 'grid', st: [['PAVE', 8], ['SABLE', 4], ['GNT_0_315', 30]] },
            STA: { n: 'Stabilisé', col: '#e8d9a8', c3: '#d9c48e', pat: 'dots', st: [['STABILISE', 10], ['GNT_0_315', 20]] },
            GRA: { n: 'Gravillons', col: '#a8a29e', c3: '#9c958e', pat: 'gravel', st: [['CONCASSE', 10], ['GEOTEXTILE', 0]] },
            EV: { n: 'Espace vert', col: '#65a30d', c3: '#4d7c0f', pat: 'grass', st: [['TERRE VEGETALE', 30]] },
        };
        // dimensions indicatives (mm) : largeur, hauteur, hauteur vue au-dessus du revêtement ; modifiables bordure par bordure
        const BORD = {
            T1: { n: 'Bordure T1', l: 120, h: 200, vue: 100 }, T2: { n: 'Bordure T2', l: 150, h: 250, vue: 140 }, T3: { n: 'Bordure T3', l: 170, h: 280, vue: 160 },
            A2: { n: 'Bordure A2 (franchissable)', l: 200, h: 150, vue: 40 }, P1: { n: 'Bordure P1 (espaces verts)', l: 80, h: 200, vue: 50 }, JAR: { n: 'Bordure de jardin', l: 50, h: 250, vue: 30 },
            CS1: { n: 'Caniveau CS1', l: 250, h: 135, vue: 0 }, CS2: { n: 'Caniveau CS2', l: 500, h: 140, vue: 0 }, CC1: { n: 'Caniveau CC1', l: 300, h: 180, vue: 0 }, CC2: { n: 'Caniveau CC2', l: 400, h: 120, vue: 0 },
        };
        let revCur = 'ENR', revDraw = null, bordDraw = null;
        let bordCur = (() => { try { const v = JSON.parse(localStorage.getItem('momocad-bord')); if (v && BORD[v.t]) return v; } catch (e) {} return { t: 'T2', l: 150, h: 250, vue: 140, side: 'c', fe: 150 }; })();
        const revStruct = (t) => ({ layers: (REV[t] || REV.ENR).st.map(([mat, e]) => ({ mat, e })), ff: true });
        const revLayerId = (t) => ensureLayer('Revêtement — ' + (REV[t] || REV.ENR).n, (REV[t] || REV.ENR).col);
        const revArea = (s) => Math.abs(polyArea(s.points)) * Math.pow(mOf(1), 2);   // m²
        function revRows(s) {
            const A = revArea(s), st = structOf(s), rows = st ? structQty(st, A) : [];
            if (s.rev.dec !== false && st) { const v = A * structThick(st) / 100; if (v > 1e-9) { const m = structMat('__DEB'), q = { name: 'Décaissement sous ' + (REV[s.rev.t] || REV.ENR).n.toLowerCase(), code: '__DEB', v, vf: v * m.coef, t: v * m.d, A: 0, surf: false }; rows.unshift(Object.assign(q, matCost(m, q), { prix: +m.prix || 0 })); } }
            return rows;
        }
        function bordRows(s) {
            const B = s.bord, L = shapeLengthM(s), rows = [{ name: (BORD[B.t] || { n: B.t }).n + ' (' + nfr(B.l / 10, 0) + ' × ' + nfr(B.h / 10, 0) + ' cm)', code: 'BORD_' + B.t, v: 0, vf: 0, t: 0, A: 0, ml: L, qp: L, cout: 0, pu: 'ml', prix: 0, surf: false }];
            const fe = +B.fe || 0; if (fe > 0 && L > 0) { const m = structMat('BETON'), v = L * (B.l + 200) / 1000 * fe / 1000, q = { name: 'Béton de fondation des bordures', code: 'BETON', v, vf: v * (m.coef || 1), t: v * (m.d || 2.4), A: 0, surf: false }; rows.push(Object.assign(q, matCost(m, q), { prix: +m.prix || 0 })); }
            return rows;
        }
        // lignes pour Σ Métré : revêtements, bordures
        function vrdMetreRows() { const out = [];
            shapes.forEach(s => { if (s.rev && s.type === 'poly' && !s.open && s.points.length > 2) revRows(s).forEach(r => out.push(Object.assign(r, { name: 'Revêtements : ' + r.name, terr: r.code === '__DEB' })));
                if (s.bord && s.type === 'poly' && s.points.length > 1) bordRows(s).forEach(r => out.push(Object.assign(r, { name: 'Bordures : ' + r.name }))); });
            return out.concat(signRows()); }

        // ---- plan
        function revCentroid(P) { const c = polyCentroid(P); if (c && isFinite(c.x) && pointInPolygon(c.x, c.y, P)) return c; const xs = P.map(p => p.x), ys = P.map(p => p.y); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }; }
        function drawRev2D(c, s, col, sel, dx, dy, ls, isPrinting) {
            const R = REV[s.rev.t] || REV.ENR, P = s.points.map(q => ({ x: q.x + dx, y: q.y + dy })); if (P.length < 3) return;
            c.save(); c.beginPath(); P.forEach((p, k) => k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath();
            c.globalAlpha = isPrinting ? 0.22 : 0.3; c.fillStyle = R.col; c.fill(); c.clip();
            const xs = P.map(p => p.x), ys = P.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), g = (R.pat === 'grass' ? 16 : R.pat === 'grid' ? 11 : 8) / ls;
            if ((x1 - x0) / g * (y1 - y0) / g < 40000) { c.globalAlpha = isPrinting ? 0.55 : 0.6; c.strokeStyle = sel ? '#ec4899' : R.col; c.fillStyle = sel ? '#ec4899' : R.col; c.lineWidth = 0.8 / ls; c.setLineDash([]); c.beginPath();
                if (R.pat === 'lines') { for (let k = x0 - (y1 - y0); k < x1; k += g) { c.moveTo(k, y1); c.lineTo(k + (y1 - y0), y0); } }
                else if (R.pat === 'grid') { for (let x = Math.floor(x0 / g) * g; x < x1; x += g) { c.moveTo(x, y0); c.lineTo(x, y1); } for (let y = Math.floor(y0 / g) * g; y < y1; y += g) { c.moveTo(x0, y); c.lineTo(x1, y); } }
                else if (R.pat === 'grass') { for (let y = Math.floor(y0 / g) * g, r = 0; y < y1; y += g, r++) for (let x = Math.floor(x0 / g) * g + (r % 2) * g / 2; x < x1; x += g) { c.moveTo(x - 2.5 / ls, y); c.lineTo(x, y + 4 / ls); c.lineTo(x + 2.5 / ls, y); } }
                else { const rr = (R.pat === 'gravel' ? 1.6 : 0.9) / ls; for (let y = Math.floor(y0 / g) * g, r = 0; y < y1; y += g, r++) for (let x = Math.floor(x0 / g) * g + (r % 2) * g / 2; x < x1; x += g) { c.moveTo(x + rr, y); c.arc(x, y, rr, 0, 2 * Math.PI); } }
                if (R.pat === 'dots') c.fill(); else c.stroke(); }
            c.restore();
            const ct = revCentroid(s.points);
            screenTextsToDraw.push({ kind: 'text', layerId: s.layerId, wx: ct.x + dx, wy: ct.y + dy, lines: [s.name || R.n, nfr(revArea(s), 1) + ' m²'], color: sel ? '#ec4899' : isPrinting ? '#111827' : '#f3f4f6', sizePx: 11 });
        }
        // côté de pose : la polyligne est le nu de la bordure côté gauche ('g') ou droit ('d') du sens du tracé, ou son axe ('c')
        function bordEdges(s, P) { const B = s.bord, l = mmToWorld(B.l), a = B.side === 'g' ? [-l, 0] : B.side === 'd' ? [0, l] : [-l / 2, l / 2], Q = s.open ? P : P.concat([P[0]]); return { Q, a, O: a.map(d => trOffset(Q, d)) }; }
        function drawBord2D(c, s, col, sel, dx, dy, ls) {
            const P = s.points.map(q => ({ x: q.x + dx, y: q.y + dy })); if (P.length < 2) return; const E = bordEdges(s, P), cl = sel ? '#ec4899' : col;
            c.save(); c.setLineDash([]); c.strokeStyle = cl; c.lineWidth = 1.2 / ls; c.globalAlpha = 0.9;
            E.O.forEach(O => { c.beginPath(); O.forEach((p, k) => k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); });
            // joints tous les mètres (éléments de 1 m)
            c.lineWidth = 0.7 / ls; c.globalAlpha = 0.6; c.beginPath(); const step = mmToWorld(1000), Q = E.Q; let n = 0;
            for (let i = 0; i < Q.length - 1 && n < 4000; i++) { const a = Q[i], b = Q[i + 1], L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1e-9) continue; const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy, ny = ux;
                for (let d = step; d < L - step * 0.05; d += step, n++) { const x = a.x + ux * d, y = a.y + uy * d; c.moveTo(x + nx * E.a[0], y + ny * E.a[0]); c.lineTo(x + nx * E.a[1], y + ny * E.a[1]); } }
            c.stroke(); c.restore();
            let best = -1, bi = 0; for (let i = 0; i < Q.length - 1; i++) { const L = Math.hypot(Q[i + 1].x - Q[i].x, Q[i + 1].y - Q[i].y); if (L > best) { best = L; bi = i; } }
            const a = Q[bi], b = Q[bi + 1]; let na = Math.atan2(b.y - a.y, b.x - a.x); while (na > Math.PI / 2) na -= Math.PI; while (na <= -Math.PI / 2) na += Math.PI;
            const mid = (E.a[0] + E.a[1]) / 2, L = best || 1, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L, off = mid + (E.a[1] - E.a[0]) / 2 + 9 / ls;
            dimensionTextsToDraw.push({ text: s.bord.t, worldX: (a.x + b.x) / 2 + nx * off, worldY: (a.y + b.y) / 2 + ny * off, color: cl, layerId: s.layerId, angle: na, al: true });
        }

        // ---- 3D : revêtement posé sur le sol fini, bordures en éléments sur leur ligne
        function v3Hexa(root, c, color, op) { const g = new THREE.BufferGeometry(), v = []; c.forEach(q => v.push(q[0], q[1], q[2])); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
            g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 2, 6, 7, 2, 7, 3, 1, 5, 6, 1, 6, 2, 3, 7, 4, 3, 4, 0]); g.computeVertexNormals();
            const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(color), transparent: op < 1, opacity: op, side: THREE.DoubleSide })); root.add(m); return m; }
        function vrdBuild3D(root, P, Zm, vis) {
            const G = trGround(), zAt = (x, y, dflt) => { const z = G(x, y); return hasZ(z) ? z : dflt; };
            (vis || shapes).forEach(s => {
                if (s.rev && s.type === 'poly' && !s.open && s.points.length > 2) {
                    const R = REV[s.rev.t] || REV.ENR, C = s.points.map(q => new THREE.Vector2(q.x, q.y)); let tri; try { tri = THREE.ShapeUtils.triangulateShape(C, []); } catch (e) { return; }
                    const lim = mmToWorld(1000), T = []; const split = (a, b, c, k) => { const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), m = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
                        if (k > 7 || T.length > 60000 || Math.max(d(a, b), d(b, c), d(c, a)) <= lim) { T.push(a, b, c); return; } const ab = m(a, b), bc = m(b, c), ca = m(c, a); split(a, ab, ca, k + 1); split(ab, b, bc, k + 1); split(ca, bc, c, k + 1); split(ab, bc, ca, k + 1); };
                    tri.forEach(([i, j, k]) => split(s.points[i], s.points[j], s.points[k], 0));
                    const z0 = hasZ(s.points[0].z) ? s.points[0].z : 0, pos = []; T.forEach(q => { const r = P(q.x, q.y); pos.push(r.x, r.y, Zm(zAt(q.x, q.y, z0)) + 0.02 + v3RoughZ(r.x, r.y)); });
                    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
                    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(R.c3), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.userData.rev = s.rev.t; root.add(m);
                }
                if (s.bord && s.type === 'poly' && s.points.length > 1) {
                    const B = s.bord, E = bordEdges(s, s.points), Q = E.Q, z0 = hasZ(s.points[0].z) ? s.points[0].z : 0;
                    for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1e-9) continue; const n = Math.max(1, Math.min(300, Math.round(mOf(L)))), nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
                        for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, A = { x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0 }, Bq = { x: a.x + (b.x - a.x) * t1, y: a.y + (b.y - a.y) * t1 };
                            const za = zAt(A.x, A.y, z0), zb = zAt(Bq.x, Bq.y, z0), c = (q, d, z) => { const r = P(q.x + nx * d, q.y + ny * d); return [r.x, r.y, Zm(z) + v3RoughZ(r.x, r.y)]; }, gap = t1 < 1 ? 0.004 : 0;
                            const Bg = { x: Bq.x - (b.x - a.x) / L * mmToWorld(gap * 1000), y: Bq.y - (b.y - a.y) / L * mmToWorld(gap * 1000) };
                            const m = v3Hexa(root, [c(A, E.a[0], za + B.vue - B.h), c(Bg, E.a[0], zb + B.vue - B.h), c(Bg, E.a[1], zb + B.vue - B.h), c(A, E.a[1], za + B.vue - B.h),
                                c(A, E.a[0], za + B.vue), c(Bg, E.a[0], zb + B.vue), c(Bg, E.a[1], zb + B.vue), c(A, E.a[1], za + B.vue)], '#d4d4d8', 1); m.userData.bord = B.t; } }
                }
            });
        }

        // ---- outils
        function startRev() {
            const E = MF.esc, selC = selectedShapes.filter(s => s.type === 'poly' && !s.open && s.points.length > 2 && !s.trench && !s.solid && !s.wallMat);
            const opts = Object.keys(REV).map(k => `<label style="display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:7px;cursor:pointer;border:1px solid #374151;" class="rv-opt"><input type="radio" name="rv-t" value="${k}" ${k === revCur ? 'checked' : ''} onchange="revCur=this.value;revPreview()"><span style="display:inline-block;width:22px;height:14px;border-radius:3px;background:${REV[k].col};border:1px solid #4b5563"></span><span>${E(REV[k].n)}</span></label>`).join('');
            openTopoModal('Revêtement', `<p class="mf-hint" style="margin-bottom:8px;">Choisis la sorte, puis <b>Tracer</b> le contour (recliquer le 1er point pour fermer)${selC.length ? ', ou applique-la aux contours sélectionnés' : ''}. La structure se règle ensuite dans <kbd>Y</kbd>.</p>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">${opts}</div><div id="rv-prev" class="mf-hint" style="margin-top:8px"></div>`,
                [['Annuler', () => closeTopoModal(), false]].concat(selC.length ? [['Appliquer aux ' + selC.length + ' contour' + (selC.length > 1 ? 's' : '') + ' sélectionné' + (selC.length > 1 ? 's' : ''), () => { closeTopoModal(); selC.forEach(s => revMake(s, revCur)); saveState(); draw(); updateCommandMessageText('REVÊTEMENT : ' + selC.length + ' contour(s) en ' + REV[revCur].n.toLowerCase() + '.'); }, false]] : [], [['Tracer', () => { closeTopoModal(); setMode('poly'); revDraw = revCur; markVrd('btn-vrd-rev'); updateCommandMessage(); }, true]]));
            revPreview();
        }
        function revPreview() { const el = document.getElementById('rv-prev'); if (!el) return; const st = revStruct(revCur); el.innerHTML = 'Structure de départ : ' + st.layers.map(l => MF.esc(matLabel(structMat(l.mat))) + (structMat(l.mat).surf ? '' : ' ' + l.e + ' cm')).join(' · ') + ' — soit ' + nfr(structThick(st), 0) + ' cm décaissés.'; }
        function markVrd(id) { document.querySelectorAll('.tool-btn.active').forEach(b => b.classList.remove('active')); const b = document.getElementById(id); if (b) b.classList.add('active'); try { markActivePal(); } catch (e) {} }
        function revMake(s, t) { s.rev = { t, dec: true }; s.struct = revStruct(t); s.layerId = revLayerId(t); s.name = REV[t].n; s.hatch = false; return s; }
        function revCreate(P) { const s = revMake({ type: 'poly', points: P.map(q => ({ x: q.x, y: q.y })), open: false }, revDraw || revCur); shapes.push(s); saveState(); draw();
            updateCommandMessageText('REVÊTEMENT « ' + s.name + ' » : ' + nfr(revArea(s), 1) + ' m². Tracez le suivant, ou Échap ; sa structure se règle dans Y.'); return s; }
        function revSetType(t) { const one = selectedShapes[0]; if (!one || !one.rev || !REV[t]) return; const was = REV[one.rev.t] && one.name === REV[one.rev.t].n; one.rev.t = t; one.struct = revStruct(t); one.layerId = revLayerId(t); if (was || !one.name) one.name = REV[t].n; saveState(); draw(); openSelectionParamModal(); }
        function revUnset() { const one = selectedShapes[0]; if (!one || !one.rev) return; delete one.rev; delete one.struct; saveState(); draw(); closeSelectionParamModal(); updateCommandMessageText('Le contour n\'est plus un revêtement.'); }

        function bordSave() { try { localStorage.setItem('momocad-bord', JSON.stringify(bordCur)); } catch (e) {} }
        function bordFormHTML(B, pre) { const E = MF.esc, cm = (v) => nfr(v / 10, 1);
            return MF.row('Type', `<select id="${pre}-t" class="mf-in mf-sel" style="width:15rem;" onchange="bordPick('${pre}',this.value)">${Object.keys(BORD).map(k => `<option value="${k}"${k === B.t ? ' selected' : ''}>${E(BORD[k].n)}</option>`).join('')}</select>`, '')
                + MF.row('Largeur', MF.num(pre + '-l', cm(B.l)), 'cm') + MF.row('Hauteur', MF.num(pre + '-h', cm(B.h)), 'cm') + MF.row('Hauteur vue (au-dessus du revêtement)', MF.num(pre + '-vue', cm(B.vue)), 'cm')
                + MF.row('Semelle béton (épaisseur)', MF.num(pre + '-fe', cm(B.fe || 0)), 'cm')
                + MF.row('Côté de pose', MF.seg(pre + '-side', [['c', 'Axe sur le trait'], ['g', 'À gauche du trait'], ['d', 'À droite du trait']], B.side || 'c'), '')
                + MF.hint('Dimensions indicatives : ajuste-les à la fiche de ton fournisseur. Le trait est l\'axe de la bordure, ou son nu si elle est posée d\'un côté (gauche / droite dans le sens du tracé).'); }
        function bordPick(pre, t) { const D = BORD[t]; if (!D) return; const set = (k, v) => { const e = document.getElementById(pre + '-' + k); if (e) e.value = nfr(v / 10, 1); }; set('l', D.l); set('h', D.h); set('vue', D.vue); }
        function bordRead(pre, B) { const n = (k) => { const e = document.getElementById(pre + '-' + k); const v = e ? trNum(e.value) : NaN; return isFinite(v) && v >= 0 ? Math.round(v * 10) : undefined; };
            const t = (document.getElementById(pre + '-t') || {}).value; if (BORD[t]) B.t = t; ['l', 'h', 'vue', 'fe'].forEach(k => { const v = n(k); if (v !== undefined) B[k] = v; }); B.l = Math.max(20, B.l); B.h = Math.max(B.vue + 20, B.h);
            const sd = document.querySelector('input[name="' + pre + '-side"]:checked'); if (sd) B.side = sd.value; return B; }
        function startBord() {
            const selL = selectedShapes.filter(s => s.type === 'poly' && s.points.length > 1 && !s.trench && !s.solid && !s.wallMat && !s.rev);
            openTopoModal('Bordure', `<p class="mf-hint" style="margin-bottom:8px;">Règle la bordure, puis <b>Tracer</b> sa ligne (recliquer le 1er point ferme un îlot)${selL.length ? ', ou pose-la sur les polylignes sélectionnées' : ''}.</p><div class="flex flex-col gap-1.5">${bordFormHTML(bordCur, 'bd')}</div>`,
                [['Annuler', () => closeTopoModal(), false]].concat(selL.length ? [['Poser sur la sélection (' + selL.length + ')', () => { bordRead('bd', bordCur); bordSave(); closeTopoModal(); selL.forEach(s => bordMake(s)); saveState(); draw(); updateCommandMessageText('BORDURE ' + bordCur.t + ' posée sur ' + selL.length + ' polyligne(s).'); }, false]] : [],
                [['Tracer', () => { bordRead('bd', bordCur); bordSave(); closeTopoModal(); setMode('pline'); bordDraw = trClone(bordCur); markVrd('btn-vrd-bord'); updateCommandMessage(); }, true]]));
        }
        function bordMake(s, B) { s.bord = trClone(B || bordCur); s.layerId = ensureLayer('Bordures', '#d4d4d8'); s.name = (BORD[s.bord.t] || { n: 'Bordure' }).n; s.hatch = false; return s; }
        function bordCreate(P, closed) { const s = bordMake({ type: 'poly', points: P.map(q => ({ x: q.x, y: q.y })), open: !closed }, bordDraw); shapes.push(s); saveState(); draw();
            updateCommandMessageText('BORDURE ' + s.bord.t + ' : ' + nfr(shapeLengthM(s), 2) + ' ml. Tracez la suivante, Entrée pour finir.'); return s; }
        function bordApplyY() { const one = selectedShapes[0]; if (!one || !one.bord || !document.getElementById('yb-t')) return; bordRead('yb', one.bord); one.name = (BORD[one.bord.t] || { n: 'Bordure' }).n; }
        function bordUnset() { const one = selectedShapes[0]; if (!one || !one.bord) return; delete one.bord; saveState(); draw(); closeSelectionParamModal(); updateCommandMessageText('La polyligne n\'est plus une bordure.'); }
        function revQtyHTML(rows, head) { const P = rows.some(r => r.prix > 0), tot = rows.reduce((a, r) => a + (r.cout || 0), 0);
            return (head ? MF.hint(head) : '') + `<table class="st-q"><tr><th>Poste</th><th>Quantité</th><th>tonnes</th>${P ? '<th>montant</th>' : ''}</tr>${rows.map(r => `<tr><td>${MF.esc(r.name)}</td><td>${r.pu === 'ml' ? nfr(r.ml, 2) + ' ml' : r.surf ? nfr(r.A, 1) + ' m²' : nfr(r.v, 2) + ' m³'}</td><td>${r.pu === 'ml' || r.surf ? '—' : nfr(r.t, 1)}</td>${P ? '<td>' + (r.prix > 0 ? nfr(r.cout, 2) + ' €' : '—') + '</td>' : ''}</tr>`).join('')}${P ? `<tr><td><b>Total HT</b></td><td></td><td></td><td><b>${nfr(tot, 2)} €</b></td></tr>` : ''}</table>`; }
