        // =====================================================================
        // PANNEAUX DE SIGNALISATION (palette VRD) : catalogue des panneaux courants (intersection, danger, interdiction, obligation,
        // indication, chantier), posés en 2 clics (le pied, puis le côté vers lequel le panneau regarde). En plan : le panneau dessiné
        // à taille d'écran constante, sa face orientée et son code ; en 3D : le mât et le panneau ; comptés par code dans Σ Métré.
        // s = { type: 'circle', r, x, y, sign: { c: code, a: angle de la face (plan), v: valeur (vitesse, hauteur…), h: hauteur du bas du panneau (mm) } }
        // =====================================================================
        const SIGNS = {
            AB4: { n: 'Stop', f: 'oct', g: 'Intersection' }, AB3a: { n: 'Cédez le passage', f: 'triinv', g: 'Intersection' }, AB6: { n: 'Route prioritaire', f: 'diam', g: 'Intersection' }, AB25: { n: 'Carrefour à sens giratoire', f: 'tri', p: 'giratoire', g: 'Intersection' },
            A14: { n: 'Autres dangers', f: 'tri', p: '!', g: 'Danger' }, A13b: { n: 'Passage pour piétons', f: 'tri', p: 'pieton', g: 'Danger' }, A13a: { n: 'Endroit fréquenté par les enfants', f: 'tri', p: 'enfants', g: 'Danger' }, A2b: { n: 'Ralentisseur dos-d\'âne', f: 'tri', p: 'bosse', g: 'Danger' },
            B0: { n: 'Circulation interdite', f: 'disc', g: 'Interdiction' }, B1: { n: 'Sens interdit', f: 'sensint', g: 'Interdiction' }, B14: { n: 'Limitation de vitesse', f: 'disc', p: 'num', v: '30', g: 'Interdiction' },
            B12: { n: 'Hauteur limitée', f: 'disc', p: 'txt', v: '3,5 m', g: 'Interdiction' }, B13: { n: 'Poids limité', f: 'disc', p: 'txt', v: '3,5 t', g: 'Interdiction' }, B6a1: { n: 'Stationnement interdit', f: 'stat', g: 'Interdiction' }, B6d: { n: 'Arrêt et stationnement interdits', f: 'statx', g: 'Interdiction' },
            B21a1: { n: 'Contournement obligatoire par la droite', f: 'oblig', p: 'flecheBD', g: 'Obligation' }, B21c1: { n: 'Direction obligatoire à droite', f: 'oblig', p: 'flecheD', g: 'Obligation' }, B22a: { n: 'Piste ou bande cyclable obligatoire', f: 'oblig', p: 'velo', g: 'Obligation' },
            C1a: { n: 'Parc de stationnement', f: 'carre', p: 'P', g: 'Indication' }, C12: { n: 'Sens unique', f: 'carre', p: 'flecheH', g: 'Indication' }, C20a: { n: 'Passage pour piétons', f: 'carre', p: 'c20', g: 'Indication' }, C27: { n: 'Surélévation de chaussée', f: 'carre', p: 'bosseC', g: 'Indication' },
            AK5: { n: 'Travaux', f: 'trijaune', p: 'travaux', g: 'Chantier' }, AK14: { n: 'Autres dangers (chantier)', f: 'trijaune', p: '!', g: 'Chantier' }, KC1: { n: 'Panneau d\'information (chantier)', f: 'rectjaune', p: 'txt', v: 'TRAVAUX', g: 'Chantier' },
        };
        const SIGN_RED = '#d2232a', SIGN_BLUE = '#1f5fbf', SIGN_YEL = '#f5c400';
        // la face du panneau, centrée en (0, 0), dans un carré de demi-côté R
        function signFace(c, code, R, val) {
            const S = SIGNS[code] || SIGNS.A14, v = val !== undefined && val !== '' ? val : S.v, poly = (pts, fill) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = fill; c.fill(); };
            const disc = (r, fill) => { c.beginPath(); c.arc(0, 0, r, 0, 2 * Math.PI); c.fillStyle = fill; c.fill(); };
            const tri = (r, up, dy) => up ? [[0, -r + dy], [r * 0.95, r * 0.7 + dy], [-r * 0.95, r * 0.7 + dy]] : [[0, r - dy], [r * 0.95, -r * 0.7 - dy], [-r * 0.95, -r * 0.7 - dy]];
            c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
            let ink = '#111', pr = R * 0.52, py = 0;   // couleur, taille et centre du pictogramme
            switch (S.f) {
                case 'oct': { const o = (r) => Array.from({ length: 8 }, (_, k) => [r * Math.cos(Math.PI / 8 + k * Math.PI / 4), r * Math.sin(Math.PI / 8 + k * Math.PI / 4)]); poly(o(R), '#fff'); poly(o(R * 0.9), SIGN_RED);
                    c.fillStyle = '#fff'; c.font = 'bold ' + (R * 0.5) + 'px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STOP', 0, R * 0.04); c.restore(); return; }
                case 'triinv': poly(tri(R, false, 0.12 * R), SIGN_RED); poly(tri(R * 0.62, false, 0.16 * R), '#fff'); c.restore(); return;
                case 'diam': { const d = (r) => [[0, -r], [r, 0], [0, r], [-r, 0]]; poly(d(R), '#fff'); poly(d(R * 0.86), '#111'); poly(d(R * 0.8), '#fff'); poly(d(R * 0.56), SIGN_YEL); c.restore(); return; }
                case 'tri': case 'trijaune': poly(tri(R, true, 0.12 * R), SIGN_RED); poly(tri(R * 0.66, true, 0.2 * R), S.f === 'tri' ? '#fff' : SIGN_YEL); pr = R * 0.34; py = R * 0.2; break;
                case 'disc': disc(R, SIGN_RED); disc(R * 0.78, '#fff'); pr = R * 0.5; break;
                case 'sensint': disc(R, SIGN_RED); c.fillStyle = '#fff'; c.fillRect(-R * 0.66, -R * 0.15, R * 1.32, R * 0.3); c.restore(); return;
                case 'stat': case 'statx': disc(R, SIGN_RED); disc(R * 0.76, SIGN_BLUE); c.strokeStyle = SIGN_RED; c.lineWidth = R * 0.16; c.beginPath(); c.moveTo(-R * 0.54, -R * 0.54); c.lineTo(R * 0.54, R * 0.54);
                    if (S.f === 'statx') { c.moveTo(R * 0.54, -R * 0.54); c.lineTo(-R * 0.54, R * 0.54); } c.stroke(); c.restore(); return;
                case 'oblig': disc(R, '#fff'); disc(R * 0.92, SIGN_BLUE); ink = '#fff'; break;
                case 'carre': c.fillStyle = '#fff'; c.fillRect(-R * 0.92, -R * 0.92, R * 1.84, R * 1.84); c.fillStyle = SIGN_BLUE; c.fillRect(-R * 0.84, -R * 0.84, R * 1.68, R * 1.68); ink = '#fff'; break;
                case 'rectjaune': c.fillStyle = '#111'; c.fillRect(-R, -R * 0.62, R * 2, R * 1.24); c.fillStyle = SIGN_YEL; c.fillRect(-R * 0.92, -R * 0.54, R * 1.84, R * 1.08); pr = R * 0.9; break;
                default: disc(R, '#9ca3af');
            }
            // pictogramme
            c.translate(0, py); c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = Math.max(1, pr * 0.16);
            const man = (x, s) => { c.beginPath(); c.arc(x, -s * 0.78, s * 0.17, 0, 2 * Math.PI); c.fill(); c.beginPath(); c.moveTo(x, -s * 0.55); c.lineTo(x - s * 0.05, s * 0.1); c.lineTo(x - s * 0.35, s * 0.8); c.moveTo(x - s * 0.05, s * 0.1); c.lineTo(x + s * 0.3, s * 0.8);
                c.moveTo(x - s * 0.4, -s * 0.15); c.lineTo(x, -s * 0.42); c.lineTo(x + s * 0.38, -s * 0.05); c.stroke(); };
            const arrow = (x0, y0, x1, y1) => { const a = Math.atan2(y1 - y0, x1 - x0), h = pr * 0.45; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - Math.cos(a) * h * 0.5, y1 - Math.sin(a) * h * 0.5); c.lineWidth = pr * 0.24; c.stroke();
                c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - Math.cos(a - 0.6) * h, y1 - Math.sin(a - 0.6) * h); c.lineTo(x1 - Math.cos(a + 0.6) * h, y1 - Math.sin(a + 0.6) * h); c.closePath(); c.fill(); };
            const txt = (t, sz) => { c.font = 'bold ' + sz + 'px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, sz * 0.05); };
            switch (S.p) {
                case '!': c.fillRect(-pr * 0.12, -pr * 0.9, pr * 0.24, pr * 1.25); c.beginPath(); c.arc(0, pr * 0.72, pr * 0.15, 0, 2 * Math.PI); c.fill(); break;
                case 'pieton': man(0, pr); break;
                case 'enfants': man(-pr * 0.38, pr * 0.85); man(pr * 0.42, pr * 0.7); break;
                case 'bosse': c.beginPath(); c.moveTo(-pr, pr * 0.5); c.lineTo(-pr * 0.5, pr * 0.5); c.quadraticCurveTo(0, -pr * 0.6, pr * 0.5, pr * 0.5); c.lineTo(pr, pr * 0.5); c.stroke(); break;
                case 'giratoire': for (let k = 0; k < 3; k++) { const a0 = k * 2 * Math.PI / 3 - Math.PI / 2, a1 = a0 + 1.5; c.beginPath(); c.arc(0, 0, pr * 0.62, a0, a1); c.lineWidth = pr * 0.2; c.stroke(); arrow(Math.cos(a1 - 0.2) * pr * 0.62, Math.sin(a1 - 0.2) * pr * 0.62, Math.cos(a1 + 0.15) * pr * 0.62, Math.sin(a1 + 0.15) * pr * 0.62); } break;
                case 'travaux': man(-pr * 0.15, pr * 0.85); c.beginPath(); c.moveTo(pr * 0.2, -pr * 0.1); c.lineTo(pr * 0.75, pr * 0.75); c.stroke(); c.beginPath(); c.moveTo(pr * 0.35, pr * 0.85); c.quadraticCurveTo(pr * 0.8, pr * 0.3, pr * 1.0, pr * 0.85); c.fill(); break;
                case 'num': txt(String(v || ''), pr * (String(v || '').length > 2 ? 0.95 : 1.25)); break;
                case 'txt': txt(String(v || ''), pr * (S.f === 'rectjaune' ? 0.34 : String(v || '').length > 4 ? 0.55 : 0.7)); break;
                case 'flecheBD': arrow(-pr * 0.55, -pr * 0.55, pr * 0.55, pr * 0.55); break;
                case 'flecheD': c.beginPath(); c.moveTo(-pr * 0.3, pr * 0.8); c.lineTo(-pr * 0.3, 0); c.lineWidth = pr * 0.24; c.stroke(); arrow(-pr * 0.3, 0, pr * 0.8, 0); break;
                case 'flecheH': arrow(0, pr * 0.85, 0, -pr * 0.85); break;
                case 'velo': c.lineWidth = pr * 0.12; [-0.5, 0.5].forEach(x => { c.beginPath(); c.arc(x * pr, pr * 0.3, pr * 0.32, 0, 2 * Math.PI); c.stroke(); }); c.beginPath(); c.moveTo(-pr * 0.5, pr * 0.3); c.lineTo(-pr * 0.1, -pr * 0.2); c.lineTo(pr * 0.3, -pr * 0.2); c.lineTo(pr * 0.5, pr * 0.3); c.moveTo(-pr * 0.1, -pr * 0.2); c.lineTo(0, pr * 0.3); c.lineTo(pr * 0.3, -pr * 0.2); c.stroke(); break;
                case 'P': txt('P', pr * 1.7); break;
                case 'c20': poly([[0, -pr * 0.95], [pr * 0.95, pr * 0.75], [-pr * 0.95, pr * 0.75]], '#fff'); c.strokeStyle = '#111'; c.fillStyle = '#111'; c.lineWidth = pr * 0.1; man(0, pr * 0.45); break;
                case 'bosseC': c.beginPath(); c.moveTo(-pr, pr * 0.55); c.lineTo(-pr * 0.55, pr * 0.55); c.lineTo(-pr * 0.3, 0); c.lineTo(pr * 0.3, 0); c.lineTo(pr * 0.55, pr * 0.55); c.lineTo(pr, pr * 0.55); c.lineTo(pr, pr * 0.75); c.lineTo(-pr, pr * 0.75); c.closePath(); c.fill(); break;
            }
            c.restore();
        }
        // vignette du catalogue (image) et texture 3D, gardées une fois faites
        const SIGN_IMG = new Map();
        function signCanvas(code, val, px, back) { const k = code + '|' + (val || '') + '|' + px + (back ? '|b' : ''); let cv = SIGN_IMG.get(k); if (cv) return cv;
            cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'); c.translate(px / 2, px / 2); signFace(c, code, px * 0.47, val);
            if (back) { c.globalCompositeOperation = 'source-in'; c.fillStyle = '#9ca3af'; c.fillRect(-px, -px, 2 * px, 2 * px); }
            SIGN_IMG.set(k, cv); return cv; }
        const signOf = (s) => s && s.sign && s.type === 'circle' ? s.sign : null;
        // ---- plan : le panneau à taille d'écran constante, une barre pour sa face et une flèche vers le côté qu'il regarde, son code
        function drawSign2D(c, s, sel, dx, dy, ls, isPrinting) {
            const G = s.sign, x = s.x + dx, y = s.y + dy, R = 11 / ls, u = { x: Math.cos(G.a || 0), y: Math.sin(G.a || 0) }, n = { x: -u.y, y: u.x };
            c.save(); c.setLineDash([]); c.strokeStyle = sel ? '#ec4899' : (isPrinting ? '#111' : '#e5e7eb'); c.lineWidth = 2.2 / ls;
            c.beginPath(); c.moveTo(x - n.x * 8 / ls, y - n.y * 8 / ls); c.lineTo(x + n.x * 8 / ls, y + n.y * 8 / ls); c.stroke();   // la face du panneau, vue de dessus
            c.lineWidth = 1.2 / ls; c.beginPath(); c.moveTo(x, y); c.lineTo(x + u.x * 14 / ls, y + u.y * 14 / ls); c.stroke();
            c.beginPath(); c.moveTo(x + u.x * 17 / ls, y + u.y * 17 / ls); c.lineTo(x + u.x * 12 / ls + n.x * 3 / ls, y + u.y * 12 / ls + n.y * 3 / ls); c.lineTo(x + u.x * 12 / ls - n.x * 3 / ls, y + u.y * 12 / ls - n.y * 3 / ls); c.closePath(); c.fillStyle = c.strokeStyle; c.fill();
            const cx = x - u.x * (R + 6 / ls), cy = y - u.y * (R + 6 / ls);   // le dessin du panneau, derrière sa face, toujours droit
            c.translate(cx, cy); signFace(c, G.c, R, G.v);
            if (sel) { c.strokeStyle = '#ec4899'; c.lineWidth = 2 / ls; c.strokeRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2); }
            c.restore();
            screenTextsToDraw.push({ kind: 'text', layerId: s.layerId, wx: cx - R, wy: cy + R * 2.3, lines: [G.c + (G.v && SIGNS[G.c] && SIGNS[G.c].p && SIGNS[G.c].p !== '!' && /num|txt/.test(SIGNS[G.c].p) ? ' ' + G.v : '')], color: sel ? '#ec4899' : isPrinting ? '#111827' : '#e5e7eb', sizePx: 10 });
        }
        // ---- 3D : mât Ø60 et panneau (face peinte, dos gris), orienté vers le côté qu'il regarde
        function signBuild3D(root, P, Zm, vis) {
            const G = trGround();
            (vis || shapes).forEach(s => { const S = signOf(s); if (!S) return; const Q = P(s.x, s.y), Q2 = P(s.x + Math.cos(S.a || 0) * mmToWorld(1000), s.y + Math.sin(S.a || 0) * mmToWorld(1000)), ang = Math.atan2(Q2.y - Q.y, Q2.x - Q.x);
                const z0g = G(s.x, s.y), z0 = Zm(hasZ(z0g) ? z0g : 0) + v3RoughZ(Q.x, Q.y), hb = (+S.h || 2300) / 1000, D = (SIGNS[S.c] || {}).f, size = /tri/.test(D) ? 1.0 : D === 'rectjaune' ? 1.2 : 0.7, top = z0 + hb + size;
                const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, top - z0, 10), new THREE.MeshLambertMaterial({ color: new THREE.Color('#9ca3af') })); pole.rotation.x = Math.PI / 2; pole.position.set(Q.x, Q.y, (z0 + top) / 2); pole.userData.sign = S.c; root.add(pole);
                const mk = (back) => { const tex = new THREE.CanvasTexture(signCanvas(S.c, S.v, 256, back)); try { tex.colorSpace = THREE.SRGBColorSpace; } catch (e) {} const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.FrontSide }));
                    m.rotation.order = 'ZXY'; m.rotation.z = ang + (back ? -Math.PI / 2 : Math.PI / 2);   /* plan vertical (X 90°), puis tourné : la face regarde vers « ang », le dos à l'opposé */ m.rotation.x = Math.PI / 2; const off = back ? -0.045 : 0.04; m.position.set(Q.x + Math.cos(ang) * off, Q.y + Math.sin(ang) * off, z0 + hb + size / 2); m.userData.signFace = back ? 'dos' : S.c; root.add(m); };
                mk(false); mk(true); });
        }
        // ---- l'outil : le catalogue, puis 2 clics
        let signCur = (() => { try { const v = JSON.parse(localStorage.getItem('momocad-sign')); if (v && SIGNS[v.c]) return v; } catch (e) {} return { c: 'AB4', v: '', h: 2300 }; })(), signA = null;
        function startSign() {
            const E = MF.esc, groups = [...new Set(Object.values(SIGNS).map(x => x.g))];
            const cell = (k) => `<button type="button" class="sg-cell" data-c="${k}" title="${E(k + ' — ' + SIGNS[k].n)}" onclick="signPick('${k}')" style="display:flex;flex-direction:column;align-items:center;gap:2px;padding:5px 2px;border-radius:8px;border:2px solid ${k === signCur.c ? '#bef264' : '#374151'};background:${k === signCur.c ? '#1a2e05' : '#111827'};cursor:pointer;width:74px"><img src="${signCanvas(k, '', 96).toDataURL()}" width="44" height="44" alt=""><span style="font:bold 10px Arial;color:#e5e7eb">${k}</span></button>`;
            const body = groups.map(g => `<div class="mf-sub">${E(g)}</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px">${Object.keys(SIGNS).filter(k => SIGNS[k].g === g).map(cell).join('')}</div>`).join('')
                + `<div id="sg-sel" class="mf-hint" style="margin-top:8px"></div>`
                + MF.row('Valeur écrite (vitesse, hauteur, poids, texte)', MF.txt('sg-v', signCur.v || '', 'selon le panneau'), '') + MF.row('Hauteur du bas du panneau', MF.num('sg-h', nfr((signCur.h || 2300) / 1000, 2)), 'm');
            openTopoModal('Panneau de signalisation', `<p class="mf-hint" style="margin-bottom:8px;">Choisis le panneau, puis <b>Poser</b> : clique son <b>pied</b>, puis le côté vers lequel il <b>regarde</b> (d'où viennent ceux qui le lisent).</p>` + body,
                [['Annuler', () => closeTopoModal(), false], ['Poser', () => { signReadForm(); closeTopoModal(); setMode('vrd-pan'); signA = null; updateCommandMessage(); }, true]]);
            signPick(signCur.c, true);
        }
        function signPick(k, keepVal) { if (!SIGNS[k]) return; if (!keepVal && k !== signCur.c) { const e = document.getElementById('sg-v'); if (e) e.value = SIGNS[k].v || ''; } signCur.c = k;
            document.querySelectorAll('.sg-cell').forEach(b => { const on = b.dataset.c === k; b.style.borderColor = on ? '#bef264' : '#374151'; b.style.background = on ? '#1a2e05' : '#111827'; });
            const el = document.getElementById('sg-sel'); if (el) el.innerHTML = `<b class="text-white">${k}</b> — ${MF.esc(SIGNS[k].n)}${SIGNS[k].p === 'num' || SIGNS[k].p === 'txt' ? ' · valeur ci-dessous' : ''}`; }
        function signReadForm() { const v = document.getElementById('sg-v'), h = document.getElementById('sg-h'); if (v) signCur.v = v.value.trim(); if (h) { const n = trNum(h.value); if (n > 0) signCur.h = Math.round(n * 1000); }
            try { localStorage.setItem('momocad-sign', JSON.stringify(signCur)); } catch (e) {} }
        function signClick(w) { const sn = findSnap(w.x, w.y), q = sn ? { x: sn.x, y: sn.y } : w;
            if (!signA) { signA = q; updateCommandMessageText('PANNEAU ' + signCur.c + ' : clique maintenant le côté vers lequel il regarde (Échap pour arrêter).'); draw(); return; }
            const a = Math.hypot(q.x - signA.x, q.y - signA.y) > 1e-9 ? Math.atan2(q.y - signA.y, q.x - signA.x) : 0;
            const s = signMake(signA.x, signA.y, a); shapes.push(s); signA = null; saveState(); draw();
            updateCommandMessageText('PANNEAU ' + s.sign.c + ' (' + SIGNS[s.sign.c].n.toLowerCase() + ') posé. Clique le pied du suivant, ou Échap.'); }
        function signMake(x, y, a, def) { const D = def || signCur, S = SIGNS[D.c] || SIGNS.AB4; return { type: 'circle', x, y, r: mmToWorld(400), hatch: false, layerId: ensureLayer('Panneaux de signalisation', '#e5e7eb'), name: D.c + ' — ' + S.n, sign: { c: D.c, a, v: S.p === 'num' || S.p === 'txt' ? (D.v || S.v || '') : '', h: D.h || 2300 } }; }
        function drawSignPreview(c) { if (mode !== 'vrd-pan') return; const ls = camera.zoom; const p = signA || { x: currentX, y: currentY }, a = signA ? Math.atan2(currentY - signA.y, currentX - signA.x) : -Math.PI / 2;
            c.save(); c.globalAlpha = 0.75; drawSign2D(c, { x: p.x, y: p.y, sign: { c: signCur.c, a, v: signCur.v }, layerId: activeLayerId }, false, 0, 0, ls, false); c.restore();
            if (signA) { c.save(); c.strokeStyle = '#bef264'; c.setLineDash([5 / ls, 4 / ls]); c.lineWidth = 1 / ls; c.beginPath(); c.moveTo(signA.x, signA.y); c.lineTo(currentX, currentY); c.stroke(); c.restore(); } }
        function signSetY(k, v) { const one = selectedShapes[0], S = signOf(one); if (!S) return; if (k === 'c' && SIGNS[v]) { S.c = v; S.v = SIGNS[v].p === 'num' || SIGNS[v].p === 'txt' ? (SIGNS[v].v || '') : ''; one.name = v + ' — ' + SIGNS[v].n; }
            else if (k === 'v') S.v = v; else if (k === 'h') { const n = trNum(v); if (n > 0) S.h = Math.round(n * 1000); } else if (k === 'a') { const n = trNum(v); if (isFinite(n)) S.a = -n * Math.PI / 180; }
            saveState(); draw(); if (k === 'c') openSelectionParamModal(); }
        function signRows() { const by = {}; shapes.forEach(s => { const S = signOf(s); if (!S) return; const k = S.c + (S.v ? ' ' + S.v : ''); by[k] = by[k] || { n: 0, S }; by[k].n++; });
            return Object.keys(by).sort().map(k => ({ name: 'Panneaux : ' + k + ' — ' + (SIGNS[by[k].S.c] || { n: '' }).n, code: 'PAN_' + by[k].S.c, v: 0, vf: 0, t: 0, A: 0, qp: by[k].n, n: by[k].n, cout: 0, pu: 'u', prix: 0, surf: false })); }
