        // ============ CONTRÔLE DU DOSSIER (permis de construire, déclaration préalable) : les 8 pièces, leurs échelles, le nord, les cotes, les altitudes ============
        /* Chaque pièce est retrouvée par son code au début du nom de sa présentation (PCMI1…, DP1…). Les contrôles lisent ce que montrent ses fenêtres :
           situation (carte, doigt, nord, échelle), plan de masse (construction, cotes, altitudes NGF, nord, échelle), coupe, façades, notice, insertion, photos.
           ✓ fait · ⚠ à vérifier · ✗ manquant — les symboles portent le sens, pas seulement la couleur. */
        const DOS_KIND = { pc: ['sit', 'masse', 'coupe', 'notice', 'facade', 'insertion', 'photo', 'photo'], dp: ['sit', 'masse', 'coupe', 'facade', 'aspect', 'insertion', 'photo', 'photo'] };
        // rectangle du plan (monde) vu par une fenêtre de plan
        function dosVpRect(v) { if (!v || !isFinite(v.scale) || v.scale <= 0) return null; const hw = mmToWorld(v.w / 2 * v.scale), hh = mmToWorld(v.h / 2 * v.scale), R = Math.hypot(hw, hh), rot = Math.abs((((v.a || 0) % 360) + 360) % 360) > 1e-6;
            return rot ? { x0: v.cx - R, x1: v.cx + R, y0: v.cy - R, y1: v.cy + R } : { x0: v.cx - hw, x1: v.cx + hw, y0: v.cy - hh, y1: v.cy + hh }; }
        function dosIn(r, s) { try { const b = getShapesBoundingBox([s]); return !!b && b.maxX >= r.x0 && b.minX <= r.x1 && b.maxY >= r.y0 && b.minY <= r.y1; } catch (e) { return false; } }
        const dosPlanVps = (L) => (L.vps || []).filter(v => !lpFlat(v) && !v.v3);
        // contrôle d'une pièce : liste de { st: 'ok' | 'warn' | 'bad', t }
        function dosCheckPiece(L, kind, M) { const out = [], ok = (t) => out.push({ st: 'ok', t }), warn = (t) => out.push({ st: 'warn', t }), bad = (t) => out.push({ st: 'bad', t });
            const P = dosPlanVps(L), paperTxt = (L.paperShapes || []).filter(x => x.type === 'text' && !x.lpNeed && String(x.content || '').trim().length > 2);
            const seen = (pred) => P.some(v => { const r = dosVpRect(v); return r && M.some(s => pred(s) && dosIn(r, s)); });
            if (kind === 'sit') { const S = (L.vps || []).filter(v => v.kind === 'sit'); if (!S.length) { bad('pas de plan de situation : palette Présentation › Plan de situation'); return out; }
                const o = sitOpt(S[0]); if (!isFinite(o.lat)) bad('lieu inconnu : bouton ⌖ › adresse'); else ok('carte du lieu');
                (o.parcels && o.parcels.length && o.parOn !== false) ? ok('parcelle surlignée') : o.pin ? ok('doigt sur le terrain') : warn('ni parcelle surlignée ni doigt sur le terrain (bouton ⌖ › Parcelle du projet, ou double-clic dans la carte puis clic sur le terrain)');
                (o.lab && o.lab.on) ? ok('pastille (commune, rue, coordonnées)') : warn('pas de pastille commune, rue, coordonnées (bouton ⌖)');
                o.cmp.on ? ok('nord') : bad('pas de nord (bouton ⌖ › Nord)'); o.bar.on ? ok('échelle graphique') : warn('pas d\'échelle graphique (bouton ⌖)');
                (o.S >= 5000 && o.S <= 25000) ? ok('échelle 1/' + nfr(o.S, 0)) : warn('échelle 1/' + nfr(o.S, 0) + ' (d\'habitude entre 1/5 000 et 1/25 000)'); return out; }
            if (kind === 'masse') { if (!P.length) { bad('pas de fenêtre de plan'); return out; } const sc = Math.max(...P.map(v => v.scale || 0));
                sc <= 500 ? ok('échelle 1:' + nfr(sc, 0)) : warn('échelle 1:' + nfr(sc, 0) + ' (d\'habitude 1:100 à 1:500)');
                seen(s => is3DObj(s) || isWallHatch(s) || s.bld) ? ok('construction dans la fenêtre') : bad('la construction n\'est pas dans la fenêtre');
                seen(s => s.type === 'dim') ? ok('cotes') : warn('pas de cote : distances aux limites, dimensions');
                seen(s => (s.type === 'text' && /\d{3}[,.]\d{1,2}\b|NGF/.test(String(s.content || ''))) || (s.type === 'point' && hasZ(s.z)) || s.lvKey)   /* point topo coté (altitude affichée au plan), cote de niveau, texte « 817,31 » */ ? ok('altitudes (NGF)') : warn('pas d\'altitude NGF lisible (cotes de niveau, points cotés)');
                P.some(v => v.north) ? ok('nord') : bad('pas de nord : bouton N au-dessus de la fenêtre'); return out; }
            if (kind === 'coupe') { const C = M.filter(s => s.cutDef && s.type === 'line' && !s.cutDef.fac).map(s => s.cutDef.id);
                if (!C.length) { bad('aucune coupe dessinée (outil Trait de coupe)'); return out; }
                const shown = C.filter(id => seen(s => s.secOf === id)); if (!shown.length) { bad('aucune coupe dans les fenêtres de cette pièce'); return out; } ok(shown.length + ' coupe' + (shown.length > 1 ? 's' : '') + ' montrée' + (shown.length > 1 ? 's' : ''));
                seen(s => s.secOf && shown.includes(s.secOf) && s.type === 'text' && /^TN /.test(String(s.content || ''))) ? ok('terrain naturel coté') : warn('terrain naturel non coté (avant travaux)');
                const stale = M.filter(s => s.cutDef && s.type === 'line' && shown.includes(s.cutDef.id) && secStale(s)); stale.length ? warn(stale.length + ' coupe(s) à rafraîchir (pastille orange)') : ok('à jour'); return out; }
            if (kind === 'facade') { const F = M.filter(s => s.cutDef && s.type === 'line' && s.cutDef.fac); if (!F.length) { bad('aucune façade dessinée (outil Vue de façade)'); return out; }
                const shown = F.filter(s => seen(x => x.secOf === s.cutDef.id)); if (!shown.length) { bad('aucune façade dans les fenêtres de cette pièce'); return out; }
                ok(shown.map(s => secLab(s.cutDef)).join(', ')); if (F.length < 4) warn(F.length + ' façade' + (F.length > 1 ? 's' : '') + ' dessinée' + (F.length > 1 ? 's' : '') + ' (en général toutes : 4)');
                const stale = shown.filter(s => secStale(s)); if (stale.length) warn(stale.length + ' façade(s) à rafraîchir (pastille orange)'); return out; }
            if (kind === 'notice') { const D = (L.vps || []).filter(v => v.kind === 'doc');
                if (D.some(v => docPinkLeft(v.html))) warn('notice : des textes [en rose] restent à remplacer'); else if (D.some(docTouched) || paperTxt.length) ok('texte de la notice'); else if (D.length) warn('notice : les rubriques sont posées, le texte reste à écrire (double-clic dans le cadre)'); else bad('notice à rédiger (texte sur la feuille)'); return out; }
            const im = (L.vps || []).some(v => (v.kind === 'img' && v.src) || v.v3 || (v.kind === 'sit' && v.photo));   /* un cadre photo encore vide ne compte pas */ im ? ok(kind === 'photo' ? 'photo posée' : 'image posée') : bad(kind === 'photo' ? 'pas de photo (double-clic dans le cadre pour l\'importer)' : 'pas d\'image ni de vue 3D');
            if (kind === 'photo') { (L.vps || []).some(v => v.eye && v.eye.on) ? ok('angle de prise de vue (mini-plan)') : warn('angle de prise de vue à montrer : bouton 👁 au-dessus de la photo (mini-plan)'); } return out; }
        // le dossier : ses pièces, trouvées ou manquantes, et leurs contrôles
        function dosCheck() { const M = typeof lpModelShapes === 'function' && layoutOn ? lpModelShapes() : shapes, res = [];
            Object.keys(LP_SETS).forEach(k => { const K = LP_SETS[k], idx = K.P.map(p => layouts.findIndex(L => new RegExp('^' + p[0] + '(\\b|\\s|$)').test(String(L.name || '')))); if (idx.every(i => i < 0)) return;
                K.P.forEach((p, n) => { const i = idx[n], L = layouts[i], sib = L ? layouts.filter(x => x !== L && new RegExp('^' + p[0] + '-[a-z]$').test(x.pcCode || '')) : [], Lm = sib.length ? Object.assign({}, L, { vps: (L.vps || []).concat(...sib.map(x => x.vps || [])) }) : L, items = L ? dosCheckPiece(Lm, DOS_KIND[k][n], M) : [{ st: 'bad', t: 'présentation manquante' }];   /* ses feuilles de suite (PCMI3-b…) comptent avec elle */
                    if (L) { (L.cartouche && L.cart && L.cart.planName) ? items.push({ st: 'ok', t: 'cartouche' }) : items.push({ st: 'warn', t: 'cartouche vide ou absent' }); if ((L.paperShapes || []).some(x => x.lpNeed)) items.push({ st: 'warn', t: 'bloc « À FOURNIR » encore sur la feuille (à effacer une fois la pièce faite)' }); }
                    const st = items.some(x => x.st === 'bad') ? 'bad' : items.some(x => x.st === 'warn') ? 'warn' : 'ok'; res.push({ set: k, code: p[0], title: p[1], i, st, items }); }); });
            return res; }
        const DOS_SYM = { ok: ['✓', '#bbf7d0', '#14532d'], warn: ['⚠', '#fde68a', '#713f12'], bad: ['✗', '#fecaca', '#7f1d1d'] };
        function dosPanel() { lpSync(); const R = dosCheck(), esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
            if (!R.length) { mcToast('Aucun dossier PC ou DP dans les présentations : menu des présentations › + Nouveau PC ou + Nouvelle DP.'); return; }
            const n = { ok: 0, warn: 0, bad: 0 }; R.forEach(r => n[r.st]++);
            const rows = R.map(r => { const [sy, fg, bg] = DOS_SYM[r.st]; return `<div style="border:1px solid #374151;border-left:5px solid ${fg};background:${bg}33;border-radius:6px;padding:6px 8px;margin-bottom:6px">
                <div style="display:flex;align-items:center;gap:8px"><span style="font-weight:bold;color:${fg};font-size:15px;width:16px">${sy}</span><b>${r.code}</b> <span style="color:#d1d5db;flex:1">${esc(r.title)}</span>${r.i >= 0 ? `<button type="button" class="mf-btn" style="font-size:11.5px" onclick="dosGo(${r.i})">Aller à la pièce</button>` : ''}</div>
                <div style="margin:4px 0 0 24px;display:flex;flex-direction:column;gap:1px">${r.items.filter(x => x.st !== 'ok' || r.st === 'ok').slice(0, 7).map(x => `<span style="color:${DOS_SYM[x.st][1]}">${DOS_SYM[x.st][0]} ${esc(x.t)}</span>`).join('')}</div></div>`; }).join('');
            openTopoModal('✔ Contrôle du dossier', `<div style="font-size:13px;color:#e5e7eb;min-width:360px;max-width:560px"><div style="margin-bottom:8px">${n.ok} pièce${n.ok > 1 ? 's' : ''} ✓ prête${n.ok > 1 ? 's' : ''} · ${n.warn} ⚠ à vérifier · ${n.bad} ✗ incomplète${n.bad > 1 ? 's' : ''}</div><div style="max-height:62vh;overflow:auto">${rows}</div>
                <div style="color:#9ca3af;font-size:12px;margin-top:6px">Contrôle indicatif : il lit ce que montrent les fenêtres de chaque présentation (code PCMI… / DP… au début de son nom). Le service instructeur reste juge des pièces demandées.</div></div>`, [['Fermer', () => closeTopoModal(), true]]); }
        /* le contrôle, c'est Momo prof qui le fait : dans sa bulle, la pièce ouverte (ou tout le dossier), point par point, et le chemin vers ce qui manque */
        function dosMomo(all) { lpSync(); const R = dosCheck(); if (!R.length) { mcToast('Aucun dossier PC ou DP dans les présentations : menu des présentations › + Nouveau PC ou + Nouvelle DP.'); return; }
            const cur = layoutData && R.find(r => r.i === layouts.indexOf(layoutData)), back = { label: '⬅ Revenir au conseil de la pièce', ico: '🎓', fn: () => lpAdvise(layoutData) }, a = { deep: [] };
            if (!all && cur) { const n = cur.items.filter(x => x.st !== 'ok').length;
                Object.assign(a, { code: cur.code, title: n ? 'Il reste ' + n + ' point' + (n > 1 ? 's' : '') + ' à revoir' : 'Cette pièce est prête 👍', why: n ? 'Voici ce que j\'ai lu dans les fenêtres de la feuille :' : 'J\'ai tout trouvé : la pièce peut partir.', checkLab: 'Mon contrôle de ' + cur.code, check: cur.items,
                    btns: [{ ico: '📋', label: 'Contrôle tout le dossier', sub: 'Toutes les pièces du ' + (cur.set === 'dp' ? 'DP' : 'PC') + ', d\'un coup d\'œil', fn: () => dosMomo(true) }, back] }); }
            else { const n = { ok: 0, warn: 0, bad: 0 }; R.forEach(r => n[r.st]++); const bad = R.filter(r => r.st !== 'ok');
                Object.assign(a, { code: 'Dossier', title: bad.length ? n.ok + ' pièce' + (n.ok > 1 ? 's' : '') + ' prête' + (n.ok > 1 ? 's' : '') + ', ' + bad.length + ' à reprendre' : 'Tout le dossier est prêt 👍', why: 'Contrôle indicatif : je lis ce que montrent les fenêtres de chaque pièce. Le service instructeur reste juge.', checkLab: 'Les pièces',
                    check: R.map(r => ({ st: r.st, t: r.code + ' ' + r.title + (r.st === 'ok' ? '' : ' : ' + r.items.filter(x => x.st !== 'ok').map(x => x.t).slice(0, 2).join(' ; ')) })),
                    btns: bad.filter(r => r.i >= 0).slice(0, 4).map(r => ({ ico: r.st === 'bad' ? '✗' : '⚠', label: 'Aller au ' + r.code, sub: r.title, fn: () => { dosGo(r.i); setTimeout(() => dosMomo(false), 250); } })).concat(layoutData && lpAdvOf(layoutData) ? [back] : []) }); }
            loadTuto((ok) => { if (ok && window.MomoTuto && typeof MomoTuto.advise === 'function') MomoTuto.advise(a); else dosPanel(); }); }
        function dosGo(i) { closeTopoModal(); try { lpMenuClose(); } catch (e) {} if (!layoutOn) toggleLayout(true); lpSwitch(i); }
