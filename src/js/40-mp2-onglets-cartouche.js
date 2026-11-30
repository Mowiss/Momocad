        // MISE EN PAGE — onglets des présentations, menu ⚙ (configurateur), cartouche à cases, logo
        function lpRemove(i) {
            lpSync(); const L = layouts[i]; if (!L) return; if (layouts.length < 2) { updateCommandMessageText('PRÉSENTATIONS : il en faut au moins une.'); return; }
            if (L === layoutData) lpSwitch(i > 0 ? i - 1 : 1);
            layouts.splice(layouts.indexOf(L), 1); delete lpHistById[L.id]; layoutIdx = layouts.indexOf(layoutData);
            lpTabsRender(); if (lpMenuShown()) lpMenuRender(); updateCommandMessageText('PRÉSENTATION « ' + lpName(L, i) + ' » supprimée.'); draw(); }
        function lpMove(i, d) { lpSync(); const j = i + d; if (j < 0 || j >= layouts.length) return; const t = layouts[i]; layouts[i] = layouts[j]; layouts[j] = t; layoutIdx = layouts.indexOf(layoutData); lpTabsRender(); if (lpMenuShown()) lpMenuRender(); }
        function lpTabsRender() {
            const el = document.getElementById('lp-tabs'); if (!el) return;
            if (!layoutOn) { el.style.display = 'none'; return; }
            lpSync(); el.style.display = 'flex'; const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
            el.innerHTML = layouts.map((L, i) => '<button type="button" class="lp-tab' + (i === layoutIdx ? ' on' : '') + '" data-i="' + i + '" title="' + (i === layoutIdx ? 'Présentation ouverte — double-clic : renommer · clic droit : réglages' : 'Ouvrir cette présentation (double-clic : renommer)') + '">' + (i + 1) + '. ' + esc(lpName(L, i)) + '</button>').join('')
                + '<button type="button" class="lp-tab-add" title="Configurateur des présentations : en ajouter, régler format, orientation, cartouche, marge, pliage">+</button>'; }
        function lpRename(i, sx, sy) { lpSync(); const L = layouts[i]; if (!L) return;
            askText('Nom de la présentation (onglet ; c\'est aussi le titre du cartouche tant qu\'il n\'en a pas d\'autre)', lpName(L, i), sx, sy, (t) => { L.name = t.trim(); lpTabsRender(); if (lpMenuShown()) lpMenuRender(); draw(); }); }
        document.addEventListener('click', (e) => {
            const t = e.target.closest && e.target.closest('#lp-tabs button'); if (!t) return; e.preventDefault();
            if (t.classList.contains('lp-tab-add')) { lpMenuOpen(); return; }
            lpSwitch(+t.dataset.i); });
        document.addEventListener('dblclick', (e) => { const t = e.target.closest && e.target.closest('#lp-tabs .lp-tab'); if (!t) return; e.preventDefault(); const r = t.getBoundingClientRect(), h = canvas.getBoundingClientRect(); lpRename(+t.dataset.i, r.left - h.left, r.bottom - h.top + 6); });
        document.addEventListener('contextmenu', (e) => { const t = e.target.closest && e.target.closest('#lp-tabs .lp-tab'); if (!t) return; e.preventDefault(); lpSwitch(+t.dataset.i); lpMenuOpen(); });
        // ---- menu ⚙ des présentations : format, orientation, cartouche, marge, pliage de chacune ----
        let piDelAsk = -1;
        const lpMenuShown = () => { const o = document.getElementById('lp-menu'); return !!o && o.style.display === 'flex'; };
        function lpCartVal(L) { return L.cartouche ? ((L.cartType || cartoucheData.type) === 'a4' ? 'a4' : 'mini') : 'none'; }
        function lpThumb(L) { const sz = PAPER_SIZES[L.paper] || PAPER_SIZES.A1, land = L.orient === 'landscape', W = land ? sz[1] : sz[0], H = land ? sz[0] : sz[1], k = Math.min(46 / W, 30 / H), w = W * k, h = H * k, x = (50 - w) / 2, y = (32 - h) / 2, m = (+L.margin || 10) * k;
            let t = '<svg width="50" height="32" viewBox="0 0 50 32"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#fff" rx="1"/><rect x="' + (x + m) + '" y="' + (y + m) + '" width="' + Math.max(0, w - 2 * m) + '" height="' + Math.max(0, h - 2 * m) + '" fill="none" stroke="#6b7280" stroke-width=".5"/>';
            (L.vps || []).forEach(v => { t += '<rect x="' + (x + v.x * k) + '" y="' + (y + v.y * k) + '" width="' + v.w * k + '" height="' + v.h * k + '" fill="#bfdbfe" stroke="#2563eb" stroke-width=".4"/>'; });
            if (L.cartouche) { const cd = cartDims(W, H, L.margin, L.cartType); t += '<rect x="' + (x + w - m - cd.w * k) + '" y="' + (y + h - m - cd.h * k) + '" width="' + cd.w * k + '" height="' + cd.h * k + '" fill="#fde68a" stroke="#111" stroke-width=".4"/>'; }
            return t + '</svg>'; }
        function lpMenuRender() {
            const o = document.getElementById('lp-menu'); if (!o) return; lpSync(); const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
            const opt = (v, cur, lab) => '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + lab + '</option>';
            let h = '<div class="lpm-card"><div class="lpm-head"><h3>⚙ Présentations</h3><button type="button" class="lpm-x" data-a="close" title="Fermer (Échap)">✕</button></div><div class="lpm-body"><div class="lpm-grid">'
                + ['', '', 'Nom (onglet)', 'Format', 'Orientation', 'Cartouche', 'Marge', 'Pliage', ''].map(t => '<div class="lpm-th">' + t + '</div>').join('');
            layouts.forEach((L, i) => { const cur = i === layoutIdx ? ' lpm-cur' : '', sz = PAPER_SIZES[L.paper] || PAPER_SIZES.A1, big = Math.min(sz[0], sz[1]) >= 419;
                h += '<div class="lpm-n' + cur + '" data-i="' + i + '"><span class="lpm-n">' + (i + 1) + '</span></div>'
                  + '<div class="' + cur + '" title="' + (L.vps || []).length + ' fenêtre(s)">' + lpThumb(L) + '</div>'
                  + '<div class="' + cur + '"><input type="text" data-i="' + i + '" data-f="name" value="' + esc(lpName(L, i)) + '"></div>'
                  + '<div><select data-i="' + i + '" data-f="paper">' + Object.keys(PAPER_SIZES).map(p => opt(p, L.paper, p)).join('') + '</select></div>'
                  + '<div><select data-i="' + i + '" data-f="orient">' + opt('portrait', L.orient, 'Portrait') + opt('landscape', L.orient, 'Paysage') + '</select></div>'
                  + '<div><select data-i="' + i + '" data-f="cart">' + opt('none', lpCartVal(L), 'Sans cartouche') + opt('mini', lpCartVal(L), 'Minimaliste 70 × 20') + opt('a4', lpCartVal(L), 'A4 grands plans' + (big ? '' : ' (A2 et +)')) + '</select></div>'
                  + '<div style="display:flex;align-items:center;gap:4px"><input type="number" min="0" max="50" step="1" data-i="' + i + '" data-f="margin" value="' + (+L.margin || 10) + '" style="width:48px"><span class="lpm-sub">mm</span></div>'
                  + '<div><label class="lpm-ck" title="Traits de pliage au format A4 (feuilles A2 et plus)"><input type="checkbox" data-i="' + i + '" data-f="folds"' + (L.folds ? ' checked' : '') + '>' + (big ? 'oui' : '<span class="lpm-sub">A2 et +</span>') + '</label></div>'
                  + '<div class="lpm-act" data-row="' + i + '">' + (piDelAsk === i ? '<span class="lpm-ask">Supprimer ?</span><button type="button" class="lpm-txt lpm-yes" data-a="delok" data-i="' + i + '">Oui</button><button type="button" class="lpm-txt" data-a="delno" data-i="' + i + '">Non</button>'
                  : (i === layoutIdx ? '<span class="lpm-cur-b" title="Présentation affichée">ouverte</span>' : '<button type="button" class="lpm-txt" data-a="open" data-i="' + i + '" title="Ouvrir cette présentation">' + ICO('open', 15) + '</button>')
                  + '<button type="button" data-a="up" data-i="' + i + '" title="Monter (ordre des onglets)"' + (i ? '' : ' disabled') + '>' + ICO('up') + '</button><button type="button" data-a="down" data-i="' + i + '" title="Descendre"' + (i < layouts.length - 1 ? '' : ' disabled') + '>' + ICO('down') + '</button>'
                  + '<button type="button" data-a="dup" data-i="' + i + '" title="Dupliquer (fenêtres, textes de la feuille, cartouche)">' + ICO('copy') + '</button><button type="button" class="lpm-danger" data-a="del" data-i="' + i + '" title="Supprimer cette présentation"' + (layouts.length > 1 ? '' : ' disabled') + '>' + ICO('trash') + '</button>') + '</div>'; });
            h += '</div></div><div class="lpm-foot"><div style="display:flex;flex-direction:column;gap:6px"><label class="lpm-ck" title="Traits et textes nets à toutes les échelles, épaisseurs exactes en mm. Décoché : la feuille en image (plus léger sur un plan très chargé)."><input type="checkbox" data-f="lpvec"' + (printSettings.lpVec !== false ? ' checked' : '') + '> PDF vectoriel (toutes les présentations)</label>'
                + '<span class="lpm-sub">Le cartouche se remplit sur la feuille : un clic sur une case. Le titre suit le nom de l\'onglet tant qu\'on ne l\'a pas écrit.</span></div>'
                + '<div style="display:flex;gap:8px"><button type="button" class="lpm-btn" data-a="add" style="background:#065f46;border-color:#10b981">+ Nouvelle présentation</button><button type="button" class="lpm-btn" data-a="addpc" style="background:#1e3a8a;border-color:#3b82f6" title="Permis de construire (maison individuelle) : une présentation par pièce, PCMI1 à PCMI8, cartouche rempli">+ Nouveau PC</button><button type="button" class="lpm-btn" data-a="adddp" style="background:#4c1d95;border-color:#8b5cf6" title="Déclaration préalable : une présentation par pièce, DP1 à DP8, cartouche rempli">+ Nouvelle DP</button><button type="button" class="lpm-btn" data-a="dos" style="background:#14532d;border-color:#4ade80" title="Momo prof contrôle le dossier PC / DP : pièces présentes, échelles, nord, cotes, altitudes NGF">🎓 Momo contrôle le dossier</button><button type="button" class="lpm-btn pri" data-a="close">Fermer</button></div></div></div>';
            o.innerHTML = h; }
        function lpMenuSet(i, f, el) {
            if (f === 'lpvec') { printSettings.lpVec = !!el.checked; try { localStorage.setItem('momocad-print', JSON.stringify(printSettings)); } catch (e) {} return; }
            const L = layouts[i]; if (!L) return;
            if (f === 'name') L.name = el.value.trim();
            else if (f === 'paper' || f === 'orient') L[f] = el.value;
            else if (f === 'margin') L.margin = Math.max(0, Math.min(50, parseFloat(String(el.value).replace(',', '.')) || 0));
            else if (f === 'folds') L.folds = !!el.checked;
            else if (f === 'cart') { if (el.value === 'none') L.cartouche = false; else { L.cartouche = true; L.cartType = el.value; } }
            if (L === layoutData) { lpDefaults = { paper: L.paper, orient: L.orient, cartouche: L.cartouche, cartType: L.cartType, margin: L.margin, folds: L.folds }; try { localStorage.setItem('momocad-lp', JSON.stringify(lpDefaults)); } catch (e) {}
                if (layoutOn && f !== 'name') { lpFit(); if (!lpActiveId) lpApplyPaperCam(); else { const A = lpVp(lpActiveId); if (A) lpApplyCam(A); } } }
            lpTabsRender(); if (f !== 'name') lpMenuRender(); draw(); }
        function lpMenuOpen() {
            lpSync(); piDelAsk = -1; let o = document.getElementById('lp-menu');
            if (!o) { o = document.createElement('div'); o.id = 'lp-menu'; document.body.appendChild(o);
                o.addEventListener('mousedown', (e) => { if (e.target === o) lpMenuClose(); });
                o.addEventListener('change', (e) => { const el = e.target; if (el && el.dataset && el.dataset.f) lpMenuSet(+el.dataset.i, el.dataset.f, el); });
                o.addEventListener('keydown', (e) => { const el = e.target; if (e.key === 'Enter' && el && el.dataset && el.dataset.f === 'name') { e.preventDefault(); el.blur(); } });
                o.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button[data-a]'); if (!b) return; const a = b.dataset.a, i = +b.dataset.i;
                    if (a === 'close') lpMenuClose(); else if (a === 'open') { if (!layoutOn) toggleLayout(true); lpSwitch(i); } else if (a === 'up') lpMove(i, -1); else if (a === 'down') lpMove(i, 1);
                    else if (a === 'dup') { lpSync(); lpAdd(layouts[i]); } else if (a === 'add') lpAdd(); else if (a === 'addpc') { lpMenuClose(); lpAddSet('pc'); } else if (a === 'adddp') { lpMenuClose(); lpAddSet('dp'); }   /* le dossier créé, le configurateur se ferme : la 1re pièce et Momo sont là */ else if (a === 'dos') { lpMenuClose(); dosMomo(true); return; }
                    else if (a === 'del') { piDelAsk = i; lpMenuRender(); } else if (a === 'delno') { piDelAsk = -1; lpMenuRender(); } else if (a === 'delok') { piDelAsk = -1; lpRemove(i); } }); }
            lpMenuRender(); o.style.display = 'flex'; }
        function lpMenuClose() { const o = document.getElementById('lp-menu'); if (!o) return; const ae = document.activeElement; if (ae && o.contains(ae)) ae.blur(); o.style.display = 'none'; draw(); }
        window.addEventListener('keydown', (e) => { if (!lpMenuShown()) return; if (e.key === 'Escape') { e.preventDefault(); lpMenuClose(); } e.stopPropagation(); }, true);   // menu ouvert : le clavier ne part pas au dessin
        // ---- CARTOUCHE À CASES : un clic sur une case de la feuille pour l'écrire ----
        // titre, indice, phase, tableau des indices : propres à la présentation ; logo, chantier, maîtres d'ouvrage / d'œuvre, conducteur, dessinateur : communs au projet
        const LP_CART_OWN = ['planName', 'indice', 'phase'];
        function lpCartSrc(L) { L = L || layoutData; const c = L.cart || {}, D = Object.assign({}, cartoucheData);
            D.planName = (c.planName != null && c.planName !== '') ? c.planName : (L.name || cartoucheData.planName || lpName(L, Math.max(0, layouts.indexOf(L))));
            if (c.indice != null) D.indice = c.indice; if (c.phase != null) D.phase = c.phase; if (Array.isArray(c.revisions)) D.revisions = c.revisions; return D; }
        function lpCartCells() {
            if (!layoutData.cartouche) return []; const P = lpPage(), cd = cartDims(P.W, P.H, P.m, layoutData.cartType), out = [];
            if (cd.a4) { const s = cd.w / CART_A4_W, X = P.W - P.m - cd.w, Y = P.H - P.m - cd.h, HH = cd.h / s;
                const C = (key, x, y, w, h, lab, multi) => out.push({ key, x: X + x * s, y: Y + y * s, w: w * s, h: h * s, lab, multi: !!multi });
                C('logo', 3, 4, 92, 74, 'Logo — cliquer pour choisir une image'); C('site', 98, 5, 107, 72, 'Chantier — adresse', 1); C('planName', 5, 82, 200, 36, 'Titre du plan', 1);
                C('moa', 5, 121, 100, 47, 'Maître d\'ouvrage', 1); C('moe', 105, 121, 100, 47, 'Maître d\'œuvre', 1);
                C('conducteur', 5, 170, 108, 7.5, 'Conducteur de travaux'); C('draftsmanName', 5, 177.5, 108, 7.5, 'Dessinateur'); C('indice', 113, 177.5, 45, 7.5, 'Indice'); C('phase', 158, 177.5, 47, 7.5, 'Phase (EXE, PRO, DCE…)');
                const t0 = 188, hh = 6, rh = (HH - 4 - t0 - hh) / (CART_REV_ROWS + 1), cx1 = 20, cx2 = 42;
                for (let i = 0; i < CART_REV_ROWS; i++) { const y = t0 + hh + rh * i; C('rev.' + i + '.ind', 5, y, cx1 - 5, rh, 'Indice, ligne ' + (i + 1)); C('rev.' + i + '.date', cx1, y, cx2 - cx1, rh, 'Date, ligne ' + (i + 1)); C('rev.' + i + '.txt', cx2, y, 205 - cx2, rh, 'Modifications, ligne ' + (i + 1)); }
            } else { const X = P.W - P.m - CART_W, Y = P.H - P.m - CART_H, r = CART_H / 4, Lg = CART_LOGO;
                const C = (key, x, y, w, h, lab) => out.push({ key, x: X + x, y: Y + y, w, h, lab, multi: false });
                C('logo', 0, 0, Lg, CART_H, 'Logo — cliquer pour choisir une image'); C('planName', Lg, 0, CART_W - Lg - 12, r, 'Nom du plan'); C('indice', CART_W - 12, 0, 12, r, 'Indice');
                C('clientName', Lg, r, CART_W - Lg, r, 'Client'); C('draftsmanName', Lg, 2 * r, CART_W - Lg, r, 'Dessinateur'); }
            return out; }
        function lpCartCellAt(sx, sy) { if (!layoutOn || lpActiveId) return null; const p = lpToMm(sx, sy); return lpCartCells().find(c => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) || null; }
        function lpCartGet(key) { const D = lpCartSrc();
            if (key.startsWith('rev.')) { const [, i, f] = key.split('.'); return ((D.revisions || [])[+i] || {})[f] || ''; }
            if (key === 'moa') return D.moa || D.clientName || ''; return D[key] || ''; }
        function lpCartSet(key, val) {
            val = String(val || '').split(/\r?\n/).map(x => x.replace(/\s+$/, '')).join('\n').trim();
            if (key.startsWith('rev.')) { const [, i, f] = key.split('.'); const L = layoutData; L.cart = L.cart || {}; const R = JSON.parse(JSON.stringify(lpCartSrc().revisions || []));
                while (R.length <= +i) R.push({}); R[+i][f] = val; while (R.length && !(R[R.length - 1].ind || R[R.length - 1].date || R[R.length - 1].txt)) R.pop(); L.cart.revisions = R; }
            else if (LP_CART_OWN.includes(key)) { layoutData.cart = layoutData.cart || {}; layoutData.cart[key] = val; }
            else { cartoucheData[key] = val; saveCartoucheData(); } }
        let lpCartEd = null;
        function lpEndCartEdit(ok) { const E = lpCartEd; if (!E) return; lpCartEd = null; if (ok && E.ta.value !== E.v0) { lpCartSet(E.cell.key, E.ta.value); updateCommandMessageText('CARTOUCHE : ' + E.cell.lab.replace(/ —.*$/, '') + (E.ta.value.trim() ? ' mis à jour.' : ' vidé.')); } E.ta.remove(); E.lab.remove(); draw(); }
        function lpCartEdit(cell) {
            lpEndCartEdit(true); if (cell.key === 'logo') { lpLogoPick(); return; }
            const host = canvas.parentElement, k = lpCam.k, ta = document.createElement('textarea'), lab = document.createElement('div'), v0 = lpCartGet(cell.key);
            const w = Math.max(cell.multi ? 220 : 150, cell.w * k), h = Math.max(cell.multi ? 74 : 28, cell.h * k), x = Math.max(4, Math.min(host.clientWidth - w - 4, lpCam.x + cell.x * k)), y = Math.max(22, Math.min(host.clientHeight - h - 40, lpCam.y + cell.y * k));
            ta.id = 'lp-cart-ed'; ta.value = v0; ta.placeholder = cell.lab; ta.spellcheck = false; ta.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;' + (cell.multi ? '' : 'white-space:nowrap;overflow:hidden;');
            lab.id = 'lp-cart-lab'; lab.textContent = cell.lab + (cell.multi ? ' · Maj+Entrée : à la ligne' : '') + ' · Entrée : valider · Échap : annuler'; lab.style.left = x + 'px'; lab.style.top = (y - 19) + 'px';
            host.appendChild(lab); host.appendChild(ta); lab.style.left = Math.max(4, Math.min(x, host.clientWidth - lab.offsetWidth - 6)) + 'px'; lpCartEd = { cell, ta, lab, v0 };
            ta.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); lpEndCartEdit(false); } else if (e.key === 'Enter' && !(cell.multi && e.shiftKey)) { e.preventDefault(); lpEndCartEdit(true); }
                else if (e.key === 'Tab') { e.preventDefault(); const L = lpCartCells().filter(c => c.key !== 'logo'), j = L.findIndex(c => c.key === cell.key), n = L[(j + (e.shiftKey ? L.length - 1 : 1)) % L.length]; lpEndCartEdit(true); if (n) lpCartEdit(n); } });
            ta.addEventListener('blur', () => setTimeout(() => { if (lpCartEd && lpCartEd.ta === ta) lpEndCartEdit(true); }, 0));
            setTimeout(() => { ta.focus(); ta.select(); }, 0); draw(); }
        function lpLogoPick() {
            let inp = document.getElementById('lp-logo-input');
            if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'lp-logo-input'; inp.style.display = 'none'; document.body.appendChild(inp);
                inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; if (!f) return; const fr = new FileReader();
                    fr.onload = () => { const im = new Image(); im.onload = () => { const M = 600, r = Math.min(1, M / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.naturalWidth * r)); cv.height = Math.max(1, Math.round(im.naturalHeight * r));
                        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); lpSetLogo(cv.toDataURL('image/png')); updateCommandMessageText('CARTOUCHE : logo « ' + f.name + ' » posé (commun à toutes les présentations).'); };
                        im.src = fr.result; }; fr.readAsDataURL(f); inp.value = ''; }); }
            inp.click(); }
        function lpSetLogo(url) { cartoucheData.logo = url; saveCartoucheData(); logoImg = new Image(); logoImg.onload = () => draw(); logoImg.src = url; draw(); }
