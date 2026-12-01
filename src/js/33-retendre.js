        // =====================================================================
        // RETENDRE : comme une toile qu'on retend avec des clous. Chaque clou relie un point de l'objet (plan importé, image, traits)
        // au point du dessin modèle où il doit aller. 1 clou = déplacer, 2 = déplacer + tourner + échelle, 3 et plus = la toile se déforme
        // (plaque mince : chaque clou tombe exactement à sa place, et entre les clous l'objet se tend en douceur).
        // =====================================================================
        // résolution d'un système linéaire (pivot partiel) ; null si singulier
        function wpSolve(A, B) { const n = A.length, M = A.map((r, i) => r.concat(B[i])), w = B[0].length;
            for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]];
                for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; if (f) for (let k = c; k < n + w; k++) M[r][k] -= f * M[c][k]; } }
            return M.map((r, i) => r.slice(n).map(v => v / r[i])); }
        // similitude (déplacer + tourner + échelle) au plus près des clous
        function wpSim(S, D) { const n = S.length, sc = S.reduce((a, p) => ({ x: a.x + p.x / n, y: a.y + p.y / n }), { x: 0, y: 0 }), dc = D.reduce((a, p) => ({ x: a.x + p.x / n, y: a.y + p.y / n }), { x: 0, y: 0 });
            let a = 0, b = 0, q = 0; S.forEach((p, i) => { const sx = p.x - sc.x, sy = p.y - sc.y, dx = D[i].x - dc.x, dy = D[i].y - dc.y; a += sx * dx + sy * dy; b += sx * dy - sy * dx; q += sx * sx + sy * sy; });
            if (!(q > 1e-18)) return (x, y) => ({ x: x + dc.x - sc.x, y: y + dc.y - sc.y }); a /= q; b /= q;
            return (x, y) => { const u = x - sc.x, v = y - sc.y; return { x: dc.x + a * u - b * v, y: dc.y + b * u + a * v }; }; }
        // la déformation complète : f(x, y) → point du dessin
        function wpFn(P) { const S = P.map(p => p.a), D = P.map(p => p.b), n = P.length; if (!n) return (x, y) => ({ x, y });
            if (n === 1) return (x, y) => ({ x: x + D[0].x - S[0].x, y: y + D[0].y - S[0].y });
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; S.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
            const k = Math.max(x1 - x0, y1 - y0) || 1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, N = S.map(p => ({ x: (p.x - cx) / k, y: (p.y - cy) / k }));
            let area = 0; for (let i = 2; i < n; i++) area = Math.max(area, Math.abs((N[i - 1].x - N[0].x) * (N[i].y - N[0].y) - (N[i].x - N[0].x) * (N[i - 1].y - N[0].y)));
            if (n === 2 || area < 1e-4) return wpSim(S, D);   /* clous alignés : la toile ne peut que glisser, tourner et grandir */
            const U = (r2) => r2 > 1e-20 ? r2 * Math.log(r2) * 0.5 : 0, A = [], B = [];
            for (let i = 0; i < n; i++) { const r = []; for (let j = 0; j < n; j++) r.push(U((N[i].x - N[j].x) ** 2 + (N[i].y - N[j].y) ** 2)); r.push(1, N[i].x, N[i].y); A.push(r); B.push([D[i].x, D[i].y]); }
            [[1, 1], ['x'], ['y']].forEach((_, t) => { const r = N.map(p => t === 0 ? 1 : t === 1 ? p.x : p.y).concat([0, 0, 0]); A.push(r); B.push([0, 0]); });
            const W = wpSolve(A, B); if (!W) return wpSim(S, D);
            return (x, y) => { const u = (x - cx) / k, v = (y - cy) / k; let X = W[n][0] + W[n + 1][0] * u + W[n + 2][0] * v, Y = W[n][1] + W[n + 1][1] * u + W[n + 2][1] * v;
                for (let i = 0; i < n; i++) { const g = U((u - N[i].x) ** 2 + (v - N[i].y) ** 2); X += W[i][0] * g; Y += W[i][1] * g; } return { x: X, y: Y }; }; }
        // échelle et rotation locales (pour les cercles, textes…)
        function wpLocal(F, x, y, h) { const o = F(x, y), a = F(x + h, y), b = F(x, y + h), ax = (a.x - o.x) / h, ay = (a.y - o.y) / h, bx = (b.x - o.x) / h, by = (b.y - o.y) / h;
            return { k: Math.sqrt(Math.abs(ax * by - ay * bx)) || 1, rot: Math.atan2(ay, ax) }; }
        // une forme vectorielle déformée (en place)
        function wpShape(s, F, h) { const mv = (p) => { const q = F(p.x, p.y); p.x = q.x; p.y = q.y; }, xy = (kx, ky) => { const q = F(s[kx], s[ky]); s[kx] = q.x; s[ky] = q.y; };
            xPtsOf(s).forEach(L => L.forEach(mv));
            if (s.type === 'line' || s.type === 'slope') { xy('x1', 'y1'); xy('x2', 'y2'); }
            else if (s.type === 'dim') { xy('x1', 'y1'); xy('x2', 'y2'); xy('ox', 'oy'); }
            else if (s.type === 'poly') s.points.forEach(mv);
            else if (s.type === 'hatch') s.loops.forEach(l => l.forEach(mv));
            else if (s.type === 'dim-angle') [s.vertex, s.p1, s.p2].forEach(mv);
            else if (s.type === 'dimr') { xy('x', 'y'); xy('ax', 'ay'); xy('lx', 'ly'); }
            else if (s.type === 'detail') { xy('tx', 'ty'); xy('lx', 'ly'); }
            else if (s.type === 'circle' || s.type === 'arc') { const L = wpLocal(F, s.x, s.y, h); xy('x', 'y'); s.r *= L.k; if (s.type === 'arc') { s.startAngle = (s.startAngle || 0) + L.rot; s.endAngle = (s.endAngle || 0) + L.rot; } }
            else if (s.type === 'text') { const L = wpLocal(F, s.x, s.y, h); xy('x', 'y'); s.size = (s.size || 20) * L.k; }
            else if (s.x !== undefined && s.y !== undefined) xy('x', 'y'); }
        // tracés PDF : chaque sommet suit la toile (rangés sous un nouveau nom : l'annulation garde l'ancien)
        function wpVec(s, F) { const v = vecStore[s.vecId]; if (!v) return; const m = vecM(s), xy = new Float32Array(v.xy.length);
            for (let i = 0; i < xy.length; i += 2) { const w = vecW(m, v.xy[i], v.xy[i + 1]), q = F(w.x, w.y), p = vecP(m, q.x, q.y); xy[i] = p.x; xy[i + 1] = p.y; }
            const id = 'vec' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); vecStore[id] = { W: v.W, H: v.H, xy, st: v.st, cl: v.cl }; s.vecId = id; }
        // image : redessinée déformée, triangle par triangle, dans une nouvelle image droite qui l'englobe
        function wpImg(s, F) { const im = bmImg(s.mapId); if (!im) return false; const G = 48, P = [];
            for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const w = bgUV(s, i / G, j / G); P.push(F(w.x, w.y)); }
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; P.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
            const iw = im.naturalWidth, ih = im.naturalHeight, ppu = Math.hypot(iw, ih) / Math.hypot(s.w, s.h), lim = Math.min(1, 5000 / Math.max((x1 - x0) * ppu, (y1 - y0) * ppu));
            const k = ppu * lim, cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round((x1 - x0) * k)); cv.height = Math.max(1, Math.round((y1 - y0) * k)); const c = cv.getContext('2d');
            const tri = (u0, v0, u1, v1, u2, v2, a, b, d) => {   /* triangle de l'image (pixels) → triangle de la nouvelle image */
                const X0 = (a.x - x0) * k, Y0 = (a.y - y0) * k, X1 = (b.x - x0) * k, Y1 = (b.y - y0) * k, X2 = (d.x - x0) * k, Y2 = (d.y - y0) * k, den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0); if (!den) return;
                const ma = ((X1 - X0) * (v2 - v0) - (X2 - X0) * (v1 - v0)) / den, mc = ((X2 - X0) * (u1 - u0) - (X1 - X0) * (u2 - u0)) / den, mb = ((Y1 - Y0) * (v2 - v0) - (Y2 - Y0) * (v1 - v0)) / den, md = ((Y2 - Y0) * (u1 - u0) - (Y1 - Y0) * (u2 - u0)) / den;
                const gx = (X0 + X1 + X2) / 3, gy = (Y0 + Y1 + Y2) / 3, gr = (X, Y) => { const dx = X - gx, dy = Y - gy, L = Math.hypot(dx, dy) || 1; return [X + dx / L * 0.6, Y + dy / L * 0.6]; };   /* un demi-pixel de plus : pas de fente entre triangles */
                c.save(); c.beginPath(); c.moveTo(...gr(X0, Y0)); c.lineTo(...gr(X1, Y1)); c.lineTo(...gr(X2, Y2)); c.closePath(); c.clip(); c.setTransform(ma, mb, mc, md, X0 - ma * u0 - mc * v0, Y0 - mb * u0 - md * v0); c.drawImage(im, 0, 0); c.restore(); };
            for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const q = (ii, jj) => P[jj * (G + 1) + ii], u = (ii) => ii / G * iw, v = (jj) => jj / G * ih;
                tri(u(i), v(j), u(i + 1), v(j), u(i), v(j + 1), q(i, j), q(i + 1, j), q(i, j + 1)); tri(u(i + 1), v(j), u(i + 1), v(j + 1), u(i), v(j + 1), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)); }
            const id = 'bg' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); let url = ''; try { url = cv.toDataURL('image/webp', 0.9); } catch (e) {} if (!/^data:image\/webp/.test(url)) url = cv.toDataURL('image/png');
            basemapStore[id] = url; bmImg(id); Object.assign(s, { mapId: id, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, rot: 0 }); delete s.pdfTopo; delete s.pdfGrid; delete s.pdfBat; s.warped = 1; return true; }
        // ---- l'outil ----
        function startWarp() { setMode('warp'); t2.wp = { step: selectedShapes.length ? 1 : 0, P: [], a: null }; draw(); }
        function wpBox() { const b = getShapesBoundingBox(selectedShapes); return b ? Math.max(b.maxX - b.minX, b.maxY - b.minY) || 1 : 1; }
        function wpApply() { const W = t2.wp; if (!W || !W.P.length || !selectedShapes.length) return; const F = wpFn(W.P), h = wpBox() / 1000; let lost = 0, img = 0;
            selectedShapes.forEach(s => { if (s.type === 'pdfvec') wpVec(s, F); else if (s.type === 'bgimage') { img++; if (!wpImg(s, F)) lost++; } else if (s.type !== 'basemap' && s.type !== 'mesh') wpShape(s, F, h); else lost++; });
            const n = W.P.length; t2.wp = null; typedInput = ''; invalidateCache(); saveState(); draw();
            updateCommandMessageText('RETENDU avec ' + n + ' clou' + (n > 1 ? 's' : '') + (n === 1 ? ' (déplacé)' : n === 2 ? ' (déplacé, tourné, mis à l\'échelle)' : ' : chaque clou est à sa place, la toile tendue entre eux') + '.' + (img ? ' Image redessinée déformée.' : '') + (lost ? ' ' + lost + ' objet(s) non déformable(s) laissé(s) tel(s) quel(s).' : '')); }
        function wpDown(w) { const W = t2.wp; if (!W) return false;
            if (W.step === 0) { const t = findShapeAt(w.x, w.y); if (t) { const g = expandGroups([t]), had = g.every(x => selectedShapes.includes(x)); selectedShapes = had ? selectedShapes.filter(x => !g.includes(x)) : selectedShapes.concat(g.filter(x => !selectedShapes.includes(x))); } draw(); return true; }
            const p = t2Pt(w.x, w.y), q = { x: p.x, y: p.y }; if (!W.a) W.a = q; else { W.P.push({ a: W.a, b: q }); W.a = null; } typedInput = ''; draw(); return true; }
        function wpKey(e, k, ok, bs) { const W = t2.wp; if (!W) return false;
            if (W.step === 0 && ok && selectedShapes.length) { e.preventDefault(); W.step = 1; draw(); return true; }
            if (bs) { e.preventDefault(); if (W.a) W.a = null; else W.P.pop(); draw(); return true; }
            if (ok && W.step === 1 && W.P.length && !W.a) { e.preventDefault(); wpApply(); return true; }
            return false; }
        function wpMsg() { const W = t2.wp || { step: 0, P: [] }, n = W.P.length;
            if (W.step === 0) return 'RETENDRE : cliquez l\'objet à retendre (plan importé, image, traits), re-clic = retirer, puis Espace.';
            return 'RETENDRE (' + n + ' clou' + (n > 1 ? 's' : '') + ') : ' + (W.a ? 'cliquez où ce point doit aller sur le dessin modèle.' : 'cliquez un point de l\'objet (un angle, un repère du plan), puis où il doit aller.')
                + (n && !W.a ? '  Espace = retendre ; ⌫ = retirer le dernier clou.' : '') + (n === 0 ? '  Plus il y a de clous, plus la toile se tend dans tous les sens.' : ''); }
        // aperçu : la toile (quadrillage de l'objet) tendue par les clous, et les traits déformés en transparence
        function wpPreview(c) { const W = t2.wp; if (!W || W.step === 0) return; const z = camera.zoom, cur = t2Pt(currentX, currentY), P = W.P.concat(W.a ? [{ a: W.a, b: { x: cur.x, y: cur.y } }] : []);
            const box = getShapesBoundingBox(selectedShapes);
            if (P.length && box) { const F = wpFn(P), G = 12, X = (i) => box.minX + (box.maxX - box.minX) * i / G, Y = (j) => box.minY + (box.maxY - box.minY) * j / G;
                c.save(); c.strokeStyle = 'rgba(190,242,100,.75)'; c.lineWidth = 1 / z; c.setLineDash([]);
                for (let i = 0; i <= G; i++) { c.beginPath(); for (let j = 0; j <= G * 2; j++) { const q = F(X(i), box.minY + (box.maxY - box.minY) * j / (G * 2)); j ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); } c.stroke(); }
                for (let j = 0; j <= G; j++) { c.beginPath(); for (let i = 0; i <= G * 2; i++) { const q = F(box.minX + (box.maxX - box.minX) * i / (G * 2), Y(j)); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); } c.stroke(); }
                c.restore();
                const vecs = selectedShapes.filter(s => s.type !== 'bgimage' && s.type !== 'pdfvec' && s.type !== 'basemap' && s.type !== 'mesh'); if (vecs.length && vecs.length < 1500) { const h = wpBox() / 1000; c.save(); c.globalAlpha = 0.55; vecs.forEach(s0 => { const s = JSON.parse(JSON.stringify(s0)); wpShape(s, F, h); drawSingleShape(c, s, false, false, 0, 0); }); c.restore(); } }
            c.save(); P.forEach((p, i) => { const live = W.a && i === P.length - 1; c.strokeStyle = '#f59e0b'; c.fillStyle = '#f59e0b'; c.lineWidth = 2 / z; c.setLineDash(live ? [5 / z, 4 / z] : []);
                c.beginPath(); c.moveTo(p.a.x, p.a.y); c.lineTo(p.b.x, p.b.y); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(p.a.x, p.a.y, 4 / z, 0, 2 * Math.PI); c.fill();
                const r = 6 / z; c.fillStyle = '#bef264'; c.strokeStyle = '#1a2e05'; c.lineWidth = 2 / z; c.beginPath(); c.arc(p.b.x, p.b.y, r, 0, 2 * Math.PI); c.fill(); c.stroke();   /* le clou */
                if (!live) { c.fillStyle = '#1a2e05'; c.font = 'bold ' + (8 / z) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), p.b.x, p.b.y + 0.5 / z); } });
            if (W.a && !P.length) { c.fillStyle = '#f59e0b'; c.beginPath(); c.arc(W.a.x, W.a.y, 4 / z, 0, 2 * Math.PI); c.fill(); } c.restore(); }
