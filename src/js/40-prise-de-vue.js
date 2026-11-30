        // ---- prise de vue (PCMI7, PCMI8, DP7, DP8…) : un petit plan de situation en haut à droite de l'image, avec l'œil et l'angle de vue ----
        // v.eye = { on, lat, lon, a (degrés depuis le nord, sens horaire), fov (degrés), S (échelle du mini-plan), man (posé à la main), mv (fenêtre de carte du mini-plan) }
        const EYE_W = 74, EYE_H = 54;   /* taille du mini-plan sur la feuille (mm) */
        function eyeCenter() { const S = (layouts || []).flatMap(L => (L.vps || []).filter(v => v.kind === 'sit' && v.sit && isFinite(v.sit.lat)));
            const s = S.find(v => !v.photo) || S[0]; if (s) return { lat: s.sit.lat, lon: s.sit.lon, parcels: s.sit.parcels || [] }; const ll = sitProjectLL(); return ll ? { lat: ll.lat, lon: ll.lon, parcels: (sitParcels() || []) } : null; }
        // pose automatique : depuis le sud du projet, regard vers le nord (proche : 25 m ; lointain : 120 m)
        function eyeAuto(v, far) { const c = eyeCenter(); if (!c) return null; const o = { lat: c.lat, lon: c.lon, S: far ? 5000 : 2000 }, d = far ? 120 : 25, q = sitFromMm(o, 0, d * 1000 / o.S);
            return (v.eye = Object.assign(v.eye || {}, { on: true, lat: q.lat, lon: q.lon, a: 0, fov: far ? 50 : 70, S: o.S, man: false, clat: c.lat, clon: c.lon, parcels: c.parcels })); }
        function eyeRect(v, rx, ry, rw, rh, k) { const w = Math.min(EYE_W * k, rw * 0.34), h = w * EYE_H / EYE_W, m = 3 * k; return { x: rx + rw - w - m, y: ry + m, w, h }; }
        function eyeMap(v) { const E = v.eye; if (!E.mv) E.mv = { id: v.id + '-eye', kind: 'sit', x: 0, y: 0, w: EYE_W, h: EYE_H, sit: {} };
            const o = E.mv.sit; Object.assign(o, { lat: E.clat, lon: E.clon, S: E.S || 2000, base: 'osm', ov: { routes: false, cad: false }, pin: null, parcels: E.parcels || [], parOn: true, cmp: { on: true, st: 'nord', fx: 0.9, fy: 0.2, mm: 9, man: true }, bar: { on: true, fx: 0.05, fy: 0.9, man: true }, lab: { on: false } }); return E.mv; }
        // l'œil (paupières en pointe, cristallin, pupille) et les deux bords du champ de vision
        function eyeGlyph(c, X, Y, ang, fov, R, L) { c.save(); c.translate(X, Y); c.rotate(ang); c.lineCap = 'round'; c.lineJoin = 'round';
            const F = [], halo = (f) => F.push(f);   /* tous les liserés blancs d'abord, puis les traits noirs : aucun trait n'en efface un autre */
            const h = fov / 2 * Math.PI / 180; halo(() => { c.beginPath(); c.moveTo(R * 1.5, -R * 0.95); c.lineTo(R * 1.5 + L * Math.cos(h), -R * 0.95 - L * Math.sin(h)); c.moveTo(R * 1.5, R * 0.95); c.lineTo(R * 1.5 + L * Math.cos(h), R * 0.95 + L * Math.sin(h)); });
            halo(() => { c.beginPath(); c.moveTo(R * 0.85, -R * 1.05); c.lineTo(-R * 1.0, 0); c.lineTo(R * 0.85, R * 1.05); });   /* paupières en pointe */
            halo(() => { c.beginPath(); c.ellipse(R * 0.05, 0, R * 0.26, R * 0.66, 0, 0, Math.PI * 2); });   /* cristallin */
            halo(() => { c.beginPath(); c.arc(-R * 0.75, 0, R * 1.45, -0.62, 0.62); });   /* cornée */
            F.forEach(f => { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = R * 0.42; f(); c.stroke(); }); F.forEach(f => { c.strokeStyle = '#111'; c.lineWidth = R * 0.17; f(); c.stroke(); });
            c.restore(); }
        function eyeRender(c, v, k, rx, ry, rw, rh) { const E = v.eye; if (!E || !E.on || !isFinite(E.lat)) return; const r = eyeRect(v, rx, ry, rw, rh, k), mv = eyeMap(v);
            c.save(); c.setLineDash([]); c.fillStyle = '#fff'; c.fillRect(r.x - 0.8 * k, r.y - 0.8 * k, r.w + 1.6 * k, r.h + 1.6 * k); sitRender(c, mv, k * r.w / (EYE_W * k), r.x, r.y, r.w, r.h);
            const kk = r.w / EYE_W, o = mv.sit, q = sitToMm(o, E.lat, E.lon), X = r.x + r.w / 2 + q.x * kk, Y = r.y + r.h / 2 + q.y * kk;
            c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip(); eyeGlyph(c, X, Y, (E.a - 90) * Math.PI / 180, E.fov || 60, 4.2 * kk, 20 * kk); c.restore();
            c.save(); c.strokeStyle = '#111'; c.lineWidth = Math.max(1, 0.35 * k); c.strokeRect(r.x, r.y, r.w, r.h); c.fillStyle = '#111'; c.font = 'bold ' + (2.4 * kk) + 'px Helvetica, Arial, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'bottom';
            c.fillStyle = 'rgba(255,255,255,.85)'; const t = 'Prise de vue', tw = c.measureText(t).width; c.fillRect(r.x, r.y, tw + 3 * kk, 3.6 * kk); c.fillStyle = '#111'; c.fillText(t, r.x + 1.5 * kk, r.y + 3.2 * kk); c.restore(); }
        // à la souris : dans le mini-plan, presser = l'endroit d'où l'on regarde, glisser = la direction du regard
        function eyeHit(v, sx, sy) { if (!v || !v.eye || !v.eye.on) return false; const R = lpRect(v), r = eyeRect(v, R.x, R.y, R.w, R.h, lpCam.k); return sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h; }
        function eyeAt(v, sx, sy) { const R = lpRect(v), r = eyeRect(v, R.x, R.y, R.w, R.h, lpCam.k), kk = r.w / EYE_W, o = eyeMap(v).sit; return sitFromMm(o, (sx - r.x - r.w / 2) / kk, (sy - r.y - r.h / 2) / kk); }
        function eyeDown(v, sx, sy) { const p = eyeAt(v, sx, sy); Object.assign(v.eye, { lat: p.lat, lon: p.lon, man: true }); lpDrag = { id: v.id, kind: 'eye', sx, sy }; updateCommandMessageText('PRISE DE VUE : glissez vers ce que la photo regarde.'); draw(); }
        function eyeDrag(v, sx, sy) { const D = lpDrag; if (Math.hypot(sx - D.sx, sy - D.sy) < 4) return; v.eye.a = (Math.atan2(sx - D.sx, -(sy - D.sy)) * 180 / Math.PI + 360) % 360; draw(); }
        // bouton 👁 au-dessus d'une image ou d'une carte : mini-plan de prise de vue (posé tout seul) ; re-clic : retiré
        function eyeToggle(v) { if (v.eye && v.eye.on) { v.eye.on = false; updateCommandMessageText('PRISE DE VUE : mini-plan retiré.'); }
            else { const far = /PCMI8|DP8/.test(String((layoutData && layoutData.pcCode) || '')) || (lpIsSit(v) && v.sit && v.sit.S >= 5000); if (!eyeAuto(v, far)) { mcToast('Lieu du projet inconnu : faites d\'abord le plan de situation (ou placez le plan avec le fond de carte).'); return; }
                updateCommandMessageText('PRISE DE VUE : mini-plan posé en haut à droite. Dans le mini-plan, pressez à l\'endroit d\'où la photo est prise et glissez vers ce qu\'elle regarde.'); }
            saveState(); draw(); }
        // cadre de photo vide : importer une photo, ou prendre la vue aérienne / le plan OSM du lieu
        function eyeChoose(v) { const far = /PCMI8|DP8/.test(String((layoutData && layoutData.pcCode) || ''));
            openTopoModal('📷 ' + (v.ph ? v.ph.charAt(0).toUpperCase() + v.ph.slice(1) : 'Image'), `<div style="display:flex;flex-direction:column;gap:8px;min-width:340px;font-size:13px;color:#e5e7eb">
                <button type="button" class="mf-btn" style="padding:10px;text-align:left" onclick="closeTopoModal();eyeImport('${v.id}')"><b>📷 Importer une photo</b><br><span style="color:#9ca3af">Ta photo du terrain ; tu places ensuite l'œil sur le mini-plan.</span></button>
                <button type="button" class="mf-btn" style="padding:10px;text-align:left" onclick="closeTopoModal();eyeMapView('${v.id}','photo')"><b>🛰 Vue aérienne</b><br><span style="color:#9ca3af">La photo aérienne du lieu, ${far ? 'vue large' : 'vue rapprochée'} ; la prise de vue se pose toute seule.</span></button>
                <button type="button" class="mf-btn" style="padding:10px;text-align:left" onclick="closeTopoModal();eyeMapView('${v.id}','osm')"><b>🗺 Plan OpenStreetMap</b><br><span style="color:#9ca3af">Le plan des rues autour, ${far ? 'vue large' : 'vue rapprochée'} ; la prise de vue se pose toute seule.</span></button></div>`, [['Annuler', () => closeTopoModal()]]); }
        function eyeImport(id) { const v = lpVp(id); if (!v) return; lpImgFrame = { into: v.id }; const inp = document.getElementById('lp-img-input'); if (inp) inp.click(); }
        function eyeMapView(id, base) { const v = lpVp(id); if (!v) return; const c = eyeCenter(); if (!c) { mcToast('Lieu du projet inconnu : faites d\'abord le plan de situation.'); return; } const far = /PCMI8|DP8/.test(String((layoutData && layoutData.pcCode) || ''));
            const keep = { id: v.id, x: v.x, y: v.y, w: v.w, h: v.h, pin: v.pin, ph: v.ph }; Object.keys(v).forEach(k => delete v[k]); Object.assign(v, keep, { kind: 'sit', photo: true, title: '', noFrame: true,
                sit: { lat: c.lat, lon: c.lon, S: far ? 2500 : 1000, base, ov: { routes: false, cad: false }, pin: null, parcels: c.parcels, parOn: true, cmp: { on: true, st: 'nord', fx: 0.95, fy: 0.62, mm: 20 }, bar: { on: true, fx: 0.03, fy: 0.95 }, lab: { on: false } } });
            eyeAuto(v, far); v.eye.a = 0; saveState(); draw(); updateCommandMessageText((base === 'osm' ? 'PLAN OSM' : 'VUE AÉRIENNE') + ' posé(e) en pleine page, prise de vue placée sur le mini-plan.'); }
        // nouvelle photo importée dans un cadre de prise de vue : mini-plan posé tout seul, à régler
        function eyeAfterImport(v) { if (!v || !/^(PCMI[78]|DP[78])/.test(String((layoutData && layoutData.pcCode) || ''))) return; if (!v.eye || !v.eye.on) { if (!eyeAuto(v, /PCMI8|DP8/.test(layoutData.pcCode))) setTimeout(() => updateCommandMessageText('PHOTO posée. La prise de vue (mini-plan) viendra quand le lieu du projet sera connu : plan de situation (PCMI1) ou fond de carte, puis bouton 👁 au-dessus de la photo.'), 50); } }
