        // =====================================================================
        // RÉSEAUX VRD (palette VRD) : une tranchée « typée » par son réseau (eaux usées, pluviales, eau potable, incendie, arrosage, gaz,
        // électricité BT / HTA, télécom, éclairage). Le réseau donne la couleur, le code écrit le long du tracé, le grillage avertisseur
        // (couleur normalisée), les tubes, la profondeur et l'ouvrage du réseau, posé d'un clic sur les sommets voulus (regards ronds, regards de tirage
        // carrés, chambres télécom). En gravitaire, le fil d'eau descend tout seul de la pente mini en gardant la couverture mini.
        // s.trench.net = code ; s.trench.pmin = pente mini (%) ; s.trench.rm = ouvrage par défaut ; s.trench.rauto = un ouvrage à chaque sommet (seulement si on le coche au tracé)
        // sommet : q.reg (ouvrage), q.regM (modèle du catalogue OUV) ou q.regD (regard rond, Ø intérieur mm)
        // =====================================================================
        const OUV = {
            R800: { k: 'rond', L: 800, W: 800, n: 'Regard Ø800' }, R1000: { k: 'rond', L: 1000, W: 1000, n: 'Regard Ø1000' }, R1200: { k: 'rond', L: 1200, W: 1200, n: 'Regard Ø1200' },
            C300: { k: 'rect', L: 300, W: 300, n: 'Regard de tirage 300×300' }, C400: { k: 'rect', L: 400, W: 400, n: 'Regard de tirage 400×400' }, C500: { k: 'rect', L: 500, W: 500, n: 'Regard de tirage 500×500' },
            C600: { k: 'rect', L: 600, W: 600, n: 'Regard de tirage 600×600' }, C800: { k: 'rect', L: 800, W: 800, n: 'Regard de tirage 800×800' }, C1000: { k: 'rect', L: 1000, W: 1000, n: 'Regard de tirage 1000×1000' },
            L0T: { k: 'rect', L: 420, W: 240, n: 'Chambre L0T' }, L1T: { k: 'rect', L: 520, W: 380, n: 'Chambre L1T' }, L2T: { k: 'rect', L: 1160, W: 380, n: 'Chambre L2T' },
            L3T: { k: 'rect', L: 1380, W: 520, n: 'Chambre L3T' }, L4T: { k: 'rect', L: 1870, W: 520, n: 'Chambre L4T' }, L5T: { k: 'rect', L: 1790, W: 880, n: 'Chambre L5T' },
            L6T: { k: 'rect', L: 2420, W: 880, n: 'Chambre L6T' }, K1C: { k: 'rect', L: 750, W: 750, n: 'Chambre K1C' }, K2C: { k: 'rect', L: 1500, W: 750, n: 'Chambre K2C' },
            K3C: { k: 'rect', L: 2250, W: 750, n: 'Chambre K3C' }, M1C: { k: 'rect', L: 1870, W: 1050, n: 'Chambre M1C' }, M3C: { k: 'rect', L: 2370, W: 1050, n: 'Chambre M3C' },
        };
        const OUV_GROUPS = [['Regards ronds', ['R800', 'R1000', 'R1200']], ['Regards de tirage carrés', ['C300', 'C400', 'C500', 'C600', 'C800', 'C1000']], ['Chambres télécom', ['L0T', 'L1T', 'L2T', 'L3T', 'L4T', 'L5T', 'L6T', 'K1C', 'K2C', 'K3C', 'M1C', 'M3C']]];
        // remplissages types : sous chaussée (eaux, gaz) et sous trottoir (réseaux secs)
        const NET_LAY = (sable) => [{ mat: 'BB', h: 60 }, { mat: 'GNT_0_315', h: 300 }, { mat: '__REM', h: 0, v: true }, { mat: 'SABLE', h: sable }];
        // grillage avertisseur : couleurs de la norme (rouge électricité, jaune gaz, bleu eau potable, marron assainissement, vert télécom)
        const NET = {
            EU: { n: 'Eaux usées', f: 'Humide gravitaire', col: '#b45309', g: ['marron', '#92400e'], grav: true, pmin: 1, rm: 'R1000', tr: { W: 800, H: 1300, hp: 100, gap: 50, tubes: [{ mat: 'PVC_CR8_200', n: 1 }], layers: NET_LAY(400) } },
            EP: { n: 'Eaux pluviales', f: 'Humide gravitaire', col: '#0d9488', g: ['marron', '#92400e'], grav: true, pmin: 0.5, rm: 'R1000', tr: { W: 900, H: 1400, hp: 100, gap: 50, tubes: [{ mat: 'PVC_CR8_315', n: 1 }], layers: NET_LAY(500) } },
            AEP: { n: 'Eau potable', f: 'Humide en charge', col: '#2563eb', g: ['bleu', '#2563eb'], grav: false, tr: { W: 500, H: 1100, hp: 100, gap: 50, tubes: [{ mat: 'PEHD_EAU_110', n: 1 }], layers: NET_LAY(300) } },
            DI: { n: 'Défense incendie', f: 'Humide en charge', col: '#7c3aed', g: ['bleu', '#2563eb'], grav: false, tr: { W: 600, H: 1200, hp: 100, gap: 50, tubes: [{ mat: 'FONTE_150', n: 1 }], layers: NET_LAY(370) } },
            ARR: { n: 'Arrosage', f: 'Humide en charge', col: '#0891b2', g: ['bleu', '#2563eb'], grav: false, tr: { W: 300, H: 700, hp: 100, gap: 50, tubes: [{ mat: 'PEHD_EAU_63', n: 1 }], layers: [{ mat: 'TERRE VEGETALE', h: 200 }, { mat: '__REM', h: 0, v: true }, { mat: 'SABLE', h: 260 }] } },
            GAZ: { n: 'Gaz', f: 'Sec en charge', col: '#ca8a04', g: ['jaune', '#eab308'], grav: false, tr: { W: 400, H: 1000, hp: 100, gap: 50, tubes: [{ mat: 'PE_GAZ_63', n: 1 }], layers: NET_LAY(260) } },
            BT: { n: 'Électricité BT', f: 'Sec', col: '#dc2626', g: ['rouge', '#dc2626'], grav: false, rm: 'C600', tr: { W: 500, H: 1000, hp: 100, gap: 50, tubes: [{ mat: 'TPC_160', n: 2 }], layers: NET_LAY(360) } },
            HTA: { n: 'Électricité HTA', f: 'Sec', col: '#be123c', g: ['rouge', '#dc2626'], grav: false, rm: 'C800', tr: { W: 600, H: 1100, hp: 100, gap: 50, tubes: [{ mat: 'TPC_160', n: 3 }], layers: NET_LAY(360) } },
            TEL: { n: 'Télécom / fibre', f: 'Sec', col: '#16a34a', g: ['vert', '#16a34a'], grav: false, rm: 'L2T', tr: { W: 400, H: 900, hp: 100, gap: 30, tubes: [{ mat: 'PVC_TEL_45', n: 4 }], layers: NET_LAY(250) } },
            ECL: { n: 'Éclairage public', f: 'Sec', col: '#ea580c', g: ['rouge', '#dc2626'], grav: false, rm: 'C400', tr: { W: 400, H: 900, hp: 100, gap: 50, tubes: [{ mat: 'TPC_90', n: 1 }], layers: NET_LAY(250) } },
        };
        const NET_KEY = 'momocad-nets';
        let netLast = (() => { try { const v = JSON.parse(localStorage.getItem(NET_KEY)); if (v && typeof v === 'object') return v; } catch (e) {} return {}; })();
        function netSaveLast(tr) { if (!tr || !tr.net) return; netLast[tr.net] = Object.assign(trClone(tr), { name: '' }); try { localStorage.setItem(NET_KEY, JSON.stringify(netLast)); } catch (e) {} }
        // profil de départ d'un réseau : le dernier réglé sur ce poste, sinon celui d'origine
        function netPreset(code, fresh) { const N = NET[code] || NET.EU; if (!fresh && netLast[code]) return Object.assign(trClone(netLast[code]), { net: code, rauto: false });   // les ouvrages ne se posent jamais d'office
            return Object.assign(trDefault(), trClone(N.tr), { name: '', net: code, grav: !!N.grav, pmin: N.grav ? N.pmin : 0, rm: N.rm || '', rauto: false, rd: 1000 }); }
        function netLayerId(code) { const N = NET[code]; if (!N) return trLayerId(); const id = ensureLayer('Réseau ' + code + ' — ' + N.n, N.col); return id; }
        const netOf = (s) => s && s.trench && s.trench.net && NET[s.trench.net] ? NET[s.trench.net] : null;
        // ouvrage du sommet : modèle choisi au sommet, sinon regard rond de Ø donné, sinon celui du réseau
        function ouvOf(s, q) { const tr = s.trench || {};
            if (q.regM && OUV[q.regM]) return Object.assign({ m: q.regM }, OUV[q.regM]);
            if (hasZ(q.regD)) return { m: 'R' + q.regD, k: 'rond', L: +q.regD, W: +q.regD, n: 'Regard Ø' + trM(+q.regD) + ' ' + LUN() };
            if (tr.rm && OUV[tr.rm]) return Object.assign({ m: tr.rm }, OUV[tr.rm]);
            const d = +tr.rd || 1000; return { m: 'R' + d, k: 'rond', L: d, W: d, n: 'Regard Ø' + trM(d) + ' ' + LUN() }; }
        // direction du réseau au sommet i (bissectrice aux coudes) : les chambres et regards carrés s'y alignent
        function netDirAt(P, i) { const u = (a, b) => { const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / L, y: (b.y - a.y) / L }; };
            const a = i > 0 ? u(P[i - 1], P[i]) : null, b = i < P.length - 1 ? u(P[i], P[i + 1]) : null, m = a && b ? { x: a.x + b.x, y: a.y + b.y } : (a || b || { x: 1, y: 0 });
            return Math.hypot(m.x, m.y) > 1e-9 ? Math.atan2(m.y, m.x) : Math.atan2((b || a).y, (b || a).x); }
        function netRect(cx, cy, L, W, a) { const c = Math.cos(a), s = Math.sin(a), l = L / 2, w = W / 2; return [[-l, -w], [l, -w], [l, w], [-l, w]].map(([x, y]) => ({ x: cx + x * c - y * s, y: cy + x * s + y * c })); }
        // ouvrage en plan (intérieur + extérieur, voile de 8 cm), au centre (x, y), dans la direction a
        function netDrawOuv(c, O, x, y, a, ls) {
            const e = mmToWorld(80);
            if (O.k === 'rond') { const R = mmToWorld(O.L / 2); c.beginPath(); c.arc(x, y, R, 0, 2 * Math.PI); c.stroke(); c.beginPath(); c.arc(x, y, R + e, 0, 2 * Math.PI); c.stroke(); return; }
            [0, 2 * e].forEach(k => { const R = netRect(x, y, mmToWorld(O.L) + k, mmToWorld(O.W) + k, a); c.beginPath(); c.moveTo(R[0].x, R[0].y); R.slice(1).forEach(p => c.lineTo(p.x, p.y)); c.closePath(); c.stroke(); });
            if (/^Chambre/.test(O.n)) { const R = netRect(x, y, mmToWorld(O.L), mmToWorld(O.W), a); c.beginPath(); c.moveTo(R[0].x, R[0].y); c.lineTo(R[2].x, R[2].y); c.moveTo(R[1].x, R[1].y); c.lineTo(R[3].x, R[3].y); c.stroke(); }
        }
        // libellé du réseau le long du tracé : code + premier tube (« EU Ø200 », « TEL 4 × Ø45 »)
        function netTag(s) { const N = netOf(s); if (!N) return ''; const t = (s.trench.tubes || [])[0], n = t ? Math.max(1, Math.round(+t.n || 1)) : 0, dn = t ? trTubeDn(t.mat) : 0;
            return s.trench.net + (t ? ' ' + (n > 1 ? n + ' × ' : '') + 'Ø' + dn : ''); }

        // ---- fil d'eau gravitaire : chaque sommet descend au moins de la pente mini depuis l'amont, sans remonter au-dessus de la couverture mini
        const netSeqC = new WeakMap();
        function netSeq(s, G) {
            const tr = s.trench, sig = renderEpoch + '|' + (+tr.H || 0) + '|' + (+tr.hp || 0) + '|' + (+tr.pmin || 0) + '|' + s.points.map(q => q.x + ',' + q.y + ',' + (hasZ(q.feM) ? q.feM : '')).join(';');
            const c = netSeqC.get(s); if (c && c.sig === sig) return c.v;
            const v = [], A = []; let prev = null;
            s.points.forEach((q, i) => { const g = G(q.x, q.y), base = hasZ(g) ? Math.round(g - (+tr.H || 0) + (+tr.hp || 0)) : -(+tr.H || 0) + (+tr.hp || 0);
                let a = base; if (prev !== null) { const L = worldToMm(Math.hypot(q.x - s.points[i - 1].x, q.y - s.points[i - 1].y)); a = Math.min(base, Math.round(prev - (+tr.pmin || 0) / 100 * L)); }
                A.push(a); const fe = hasZ(q.feM) ? q.feM : a; v.push(fe); prev = fe; });
            const r = { fe: v, feA: A }; netSeqC.set(s, { sig, v: r }); return r;
        }
        const netGravAuto = (tr) => tr && tr.grav !== false && +tr.pmin > 0;

        // ---- palette : lancer un réseau
        let netCur = 'EU';
        function startNet(code) {
            if (!NET[code]) code = netCur; netCur = code;
            trEdit = netPreset(code); trEditFrom = 'tool';
            openTopoModal('Réseau ' + code + ' — ' + NET[code].n, `<p class="mf-hint" style="margin-bottom:8px;">Règle le réseau, puis <b>Tracer</b> : clique les sommets ${NET[code].grav ? 'de l\'<b>amont vers l\'aval</b>' : 'dans l\'ordre'}. Il se cale sous le sol fini (terrain et plateformes) ; un clic sur un sommet y pose son ouvrage (regard, chambre…) et règle FE et tampon.</p><div id="tr-box" data-ctx="tool">${trEditorHTML('tool')}</div>`,
                [['Annuler', () => closeTopoModal(), false], ['Tracer', () => netStartDraw(), true]]);
        }
        function netStartDraw() { const tr = trClone(trEdit); netSaveLast(tr); closeTopoModal(); setMode('pline'); trenchDraw = tr;
            const bp = document.getElementById('btn-pline'); if (bp) bp.classList.remove('active'); const b = document.getElementById('btn-net-' + tr.net.toLowerCase()); if (b) b.classList.add('active'); try { markActivePal(); } catch (e) {}
            updateCommandMessage(); }
        // en-tête « réseau » du profil type (tiroir de l'outil et fenêtre Y)
        function netHeadHTML(t) {
            const N = NET[t.net], E = MF.esc; if (!N) return '';
            const opts = Object.keys(NET).map(k => [k, k + ' — ' + NET[k].n]);
            const ouv = `<select class="mf-in mf-sel" style="width:15rem;" onchange="trEdit.rm=this.value;trRerender()"><option value=""${!t.rm ? ' selected' : ''}>Regard rond (Ø ci-dessous)</option>${OUV_GROUPS.map(([g, L]) => `<optgroup label="${E(g)}">${L.map(m => `<option value="${m}"${t.rm === m ? ' selected' : ''}>${E(OUV[m].n)}</option>`).join('')}</optgroup>`).join('')}</select>`;
            let h = `<div class="mf-row"><span class="mf-l">Réseau</span><span class="mf-c"><select class="mf-in mf-sel" style="width:15rem;" onchange="netSwitch(this.value)">${opts.map(([v, l]) => `<option value="${v}"${v === t.net ? ' selected' : ''}>${E(l)}</option>`).join('')}</select></span></div>`;
            h += MF.hint(`<span style="display:inline-block;width:18px;height:4px;background:${N.col};vertical-align:middle;margin-right:6px;border-radius:2px"></span>${E(N.f)} · grillage avertisseur <b class="text-white">${N.g[0]}</b> · code « ${t.net} » écrit le long du tracé`);
            h += MF.row('Ouvrage du réseau', ouv, '') + MF.hint('Posé à la main : clic sur un sommet, puis « un ouvrage à ce sommet ».');
            h += `<label class="mf-ck"><input type="checkbox" ${t.rauto ? 'checked' : ''} onchange="trEdit.rauto=this.checked"><span>Pour ce tracé seulement : poser cet ouvrage à <b>chaque sommet</b></span></label>`;
            if (t.grav !== false) h += MF.row('Pente mini (fil d\'eau calculé)', `<input class="mf-in" style="width:4.6rem;" value="${nfr(+t.pmin || 0, 2)}" oninput="netPmin(this.value)">`, '%') + MF.hint('Gravitaire : le fil d\'eau part de la couverture mini en amont et descend d\'au moins cette pente ; il s\'enfonce là où le terrain ne descend pas assez. 0 = profondeur constante sous le sol.');
            return h + `<div class="mf-sub">Tranchée et tubes</div>`;
        }
        function netPmin(v) { const n = trNum(v); if (n >= 0) trEdit.pmin = n; }
        function netSwitch(code) { if (!NET[code]) return; const keep = trEdit.name; trEdit = netPreset(code); if (trEditFrom === 'shape') trEdit.name = keep; netCur = code; trRerender();
            const tt = document.getElementById('tm-title'); if (tt && trEditFrom === 'tool') tt.textContent = 'Réseau ' + code + ' — ' + NET[code].n; }
        // le tracé fini devient un réseau : calque du réseau ; ouvrage à chaque sommet seulement si coché
        function netCreate(P) {
            const tr = trClone(trenchDraw), N = NET[tr.net], n = shapes.filter(s => s.trench && s.trench.net === tr.net).length + 1; if (!tr.name) tr.name = tr.net + ' ' + n;
            const s = { type: 'poly', layerId: netLayerId(tr.net), points: P.map(q => ({ x: q.x, y: q.y })), open: true, hatch: false, trench: tr, zk: 1, name: tr.name };
            if (tr.rauto) s.points.forEach(q => { q.reg = true; });
            { const L = layers.find(l => l.id === s.layerId); if (L && N) { L.color = L.color || N.col; } }
            trSync(s); shapes.push(s); return s;
        }
        // tous les sommets reçoivent l'ouvrage du réseau (Y › Réseau)
        function netOuvAll() { const one = selectedShapes[0]; if (!one || !one.trench) return; if (trEdit) one.trench.rm = trEdit.rm;
            one.points.forEach(q => { q.reg = true; delete q.regM; delete q.regD; }); saveState(); draw(); try { openSelectionParamModal(); } catch (e) {} updateCommandMessageText('RÉSEAU : ' + (OUV[one.trench.rm] ? OUV[one.trench.rm].n : 'regard rond') + ' à chacun des ' + one.points.length + ' sommets.'); }

        // ---- profil en long du réseau : sol fini, fil d'eau, génératrice, ouvrages, et le cartouche (cotes, profondeurs, distances, pentes)
        function netProfileData(s) {
            const G = trGround(); trSync(s, G); const tr = s.trench, t0 = (tr.tubes || [])[0], dn = t0 ? trTubeDn(t0.mat) : 0;
            const V = [], S = []; let d = 0;
            s.points.forEach((q, i) => { if (i) d += mOf(Math.hypot(q.x - s.points[i - 1].x, q.y - s.points[i - 1].y)); const N = trNode(s, i, G), O = q.reg ? ouvOf(s, q) : null;
                V.push({ i, d, fe: q.z, sol: hasZ(N.tA) ? N.tA : undefined, t: q.reg && hasZ(N.t) ? N.t : (hasZ(N.tA) ? N.tA : undefined), O, p: i < s.points.length - 1 ? trSlope(s, i) : null }); });
            for (let i = 0; i < s.points.length - 1; i++) { const a = s.points[i], b = s.points[i + 1], Lm = mOf(Math.hypot(b.x - a.x, b.y - a.y)), n = Math.max(1, Math.min(400, Math.ceil(Lm / 0.5)));
                for (let k = 0; k <= n; k++) { if (i && !k) continue; const t = k / n, g = G(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); S.push({ d: V[i].d + Lm * t, z: hasZ(g) ? g : undefined }); } }
            const zs = V.map(v => v.fe).concat(S.map(x => x.z).filter(hasZ)), zmin = Math.min(...zs), zmax = Math.max(...zs, ...V.map(v => v.fe + dn));
            return { s, V, S, dn, L: d, zmin, zmax, pc: Math.floor(zmin / 1000) * 1000 - 1000 };
        }
        function netProfileSVG(D) {
            const W = 900, H = 300, m = { l: 70, r: 24, t: 14, b: 26 }, sx = (W - m.l - m.r) / Math.max(1, D.L), zr = Math.max(1000, D.zmax + 500 - D.pc);
            const X = (d) => m.l + d * sx, Y = (z) => H - m.b - (z - D.pc) / zr * (H - m.t - m.b), N = netOf(D.s), col = N ? N.col : '#38bdf8';
            const pl = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
            let h = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#0b1220;border-radius:6px;display:block" font-family="Arial" font-size="11">`;
            for (let z = Math.ceil(D.pc / 1000) * 1000; z <= D.pc + zr; z += 1000) h += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(z)}" y2="${Y(z)}" stroke="#1f2937"/><text x="${m.l - 6}" y="${Y(z) + 4}" fill="#6b7280" text-anchor="end">${nfr(z / 1000, 0)}</text>`;
            const segs = []; let cur = []; D.S.forEach(p => { if (hasZ(p.z)) cur.push([X(p.d), Y(p.z)]); else if (cur.length) { segs.push(cur); cur = []; } }); if (cur.length) segs.push(cur);
            segs.forEach(sg => { h += `<path d="${pl(sg)}" fill="none" stroke="#a3a3a3" stroke-width="1.6"/>`; });
            D.V.forEach(v => { if (!v.O) return; const w = Math.max(3, mOf(mmToWorld(v.O.L)) * sx), top = hasZ(v.t) ? v.t : v.fe + 1000; h += `<rect x="${X(v.d) - w / 2}" y="${Y(top)}" width="${w}" height="${Math.max(2, Y(v.fe - 200) - Y(top))}" fill="#374151" stroke="#9ca3af"/>`; });
            h += `<path d="${pl(D.V.map(v => [X(v.d), Y(v.fe)]))}" fill="none" stroke="${col}" stroke-width="2.4"/>`;
            if (D.dn) h += `<path d="${pl(D.V.map(v => [X(v.d), Y(v.fe + D.dn)]))}" fill="none" stroke="${col}" stroke-width="1" stroke-dasharray="4 3"/>`;
            D.V.forEach(v => { h += `<circle cx="${X(v.d)}" cy="${Y(v.fe)}" r="3" fill="${col}"/><text x="${X(v.d)}" y="${H - 8}" fill="#9ca3af" text-anchor="middle">${v.i + 1}</text>`; });
            return h + `<text x="${m.l + 4}" y="${m.t + 10}" fill="#6b7280">gris : sol fini · trait plein : fil d'eau · tirets : génératrice supérieure · rectangles : ouvrages</text></svg>`;
        }
        function netProfileRows(D) { return D.V.map((v, k) => ({ n: v.i + 1, ouv: v.O ? v.O.n : '', dp: k ? v.d - D.V[k - 1].d : 0, d: v.d, sol: v.sol, t: v.t, fe: v.fe, prof: hasZ(v.t) ? (v.t - v.fe) / 1000 : NaN, p: v.p })); }
        function netProfileTSV(D) { return 'Sommet\tOuvrage\tDistance partielle (m)\tDistance cumulée (m)\tSol fini (m)\tTampon (m)\tFil d\'eau (m)\tProfondeur (m)\tPente vers le suivant (%)\n'
            + netProfileRows(D).map(r => [r.n, r.ouv, nfr(r.dp, 2), nfr(r.d, 2), hasZ(r.sol) ? fmtZ(r.sol) : '', hasZ(r.t) ? fmtZ(r.t) : '', fmtZ(r.fe), isFinite(r.prof) ? nfr(r.prof, 2) : '', r.p === null ? '' : nfr(r.p, 2)].join('\t')).join('\n'); }
        let netProfLast = null;
        function openNetProfile(s) {
            s = s || selectedShapes[0]; if (!s || !s.trench || s.points.length < 2) { updateCommandMessageText('PROFIL DU RÉSEAU : sélectionne d\'abord un réseau (ou une tranchée).'); return; }
            const D = netProfileData(s); netProfLast = D; const R = netProfileRows(D);
            const td = (t, st) => `<td style="padding:2px 6px;text-align:right;${st || ''}">${t}</td>`;
            const body = netProfileSVG(D) + `<div style="max-height:240px;overflow:auto;margin-top:8px;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;"><thead><tr style="color:#9ca3af;text-align:right;"><th style="text-align:left;padding:3px 6px;">Sommet</th><th style="text-align:left;padding:3px 6px;">Ouvrage</th><th style="padding:3px 6px;">Dist.</th><th style="padding:3px 6px;">Cumul</th><th style="padding:3px 6px;">Sol fini</th><th style="padding:3px 6px;">FE</th><th style="padding:3px 6px;">Prof.</th><th style="padding:3px 6px;">Pente</th></tr></thead><tbody>`
                + R.map(r => `<tr style="border-top:1px solid #374151;"><td style="padding:2px 6px;">${r.n}</td><td style="padding:2px 6px;color:#d1d5db;">${MF.esc(r.ouv) || '—'}</td>${td(nfr(r.dp, 2))}${td(nfr(r.d, 2))}${td(hasZ(r.sol) ? fmtZ(r.sol) : '—')}${td(fmtZ(r.fe), 'color:#bef264;')}${td(isFinite(r.prof) ? nfr(r.prof, 2) : '—')}${td(r.p === null ? '' : nfr(r.p, 2) + ' %', s.trench.grav !== false && r.p !== null && r.p <= 0.0005 ? 'color:#f87171;' : '')}</tr>`).join('') + '</tbody></table></div>';
            openTopoModal('📈 Profil en long — ' + (s.trench.name || s.name || 'réseau'), body, [['Copier (tableur)', () => copyText(netProfileTSV(D)), false], ['Exporter CSV', () => downloadText('profil_' + (s.trench.name || 'reseau').replace(/[^\w-]+/g, '_') + '.csv', netProfileTSV(D).replace(/\t/g, ';')), false], ['Dessiner dans le plan', () => netProfileDraw(D, 10), true]]);
        }
        // dessin du profil sous le plan : distances à l'échelle, hauteurs exagérées, cartouche en dessous
        function netProfileDraw(D, exag) {
            D = D || netProfLast; if (!D) return; exag = exag || 10;
            const bb = getShapesBoundingBox(shapes.filter(x => !isBg(x) && x.gen !== 'netprofile')) || { minX: 0, maxY: 0 }, prev = shapes.filter(x => x.gen === 'netprofile');
            const pbb = prev.length ? getShapesBoundingBox(prev) : null, ox = bb.minX + mmToWorld(9000), oy = (pbb ? pbb.maxY : bb.maxY) + mmToWorld(6000 + (D.zmax + 3500 - D.pc) * exag);   // sous le plan (et sous les profils déjà dessinés), toute sa hauteur comprise
            const X = (d) => ox + mmToWorld(d * 1000), Y = (z) => oy - mmToWorld((z - D.pc) * exag), N = netOf(D.s);
            const lay = ensureLayer('Profils des réseaux', N ? N.col : '#a3e635'), grp = 'grp-np-' + Date.now(), add = (o) => shapes.push(Object.assign({ layerId: lay, gen: 'netprofile', zk: 1, groupId: grp }, o));
            const T = mmToWorld(300), rowH = mmToWorld(1600), rows = ['Sommets / ouvrages', 'Sol fini', 'Fil d\'eau', 'Profondeurs', 'Distances partielles', 'Distances cumulées', 'Pentes'];
            // tracés
            const segs = []; let cur = []; D.S.forEach(p => { if (hasZ(p.z)) cur.push({ x: X(p.d), y: Y(p.z) }); else if (cur.length) { segs.push(cur); cur = []; } }); if (cur.length) segs.push(cur);
            segs.forEach(sg => { if (sg.length > 1) add({ type: 'poly', points: sg, open: true, hatch: false }); });
            add({ type: 'poly', points: D.V.map(v => ({ x: X(v.d), y: Y(v.fe) })), open: true, hatch: false, width: 2 });
            if (D.dn) add({ type: 'poly', points: D.V.map(v => ({ x: X(v.d), y: Y(v.fe + D.dn) })), open: true, hatch: false, dash: 'dashed' });
            D.V.forEach(v => { if (!v.O) return; const w = mmToWorld(v.O.L) / 2, top = hasZ(v.t) ? v.t : v.fe + 1000; add({ type: 'poly', points: [{ x: X(v.d) - w, y: Y(top) }, { x: X(v.d) + w, y: Y(top) }, { x: X(v.d) + w, y: Y(v.fe - 200) }, { x: X(v.d) - w, y: Y(v.fe - 200) }], open: false, hatch: false }); });
            // plan de comparaison et cartouche
            add({ type: 'line', x1: X(0) - mmToWorld(9000), y1: oy, x2: X(D.L), y2: oy });
            add({ type: 'text', x: X(0) - mmToWorld(8800), y: oy - mmToWorld(500), content: 'PC ' + fmtZ(D.pc) + ' m', size: T });
            add({ type: 'text', x: X(0), y: Y(D.zmax) - mmToWorld(2500), content: 'Profil en long — ' + (D.s.trench.name || 'réseau') + ' — hauteurs × ' + exag, size: mmToWorld(500) });
            rows.forEach((lb, r) => { const y0 = oy + rowH * r, y1 = y0 + rowH; add({ type: 'line', x1: X(0) - mmToWorld(9000), y1, x2: X(D.L), y2: y1 }); add({ type: 'text', x: X(0) - mmToWorld(8800), y: y0 + rowH * 0.62, content: lb, size: T }); });
            add({ type: 'line', x1: X(0) - mmToWorld(9000), y1: oy, x2: X(0) - mmToWorld(9000), y2: oy + rowH * rows.length });
            const vt = (x, r, txt) => add({ type: 'text', x: x + mmToWorld(120), y: oy + rowH * (r + 0.62), content: txt, size: mmToWorld(260) });
            netProfileRows(D).forEach((rw, k) => { const v = D.V[k], x = X(v.d);
                add({ type: 'line', x1: x, y1: Y(hasZ(v.sol) ? Math.max(v.sol, v.fe) : v.fe), x2: x, y2: oy + rowH * rows.length, dash: 'dashed' });
                vt(x, 0, String(rw.n) + (v.O ? ' ' + v.O.m : '')); vt(x, 1, hasZ(rw.sol) ? fmtZ(rw.sol) : '—'); vt(x, 2, fmtZ(rw.fe)); vt(x, 3, isFinite(rw.prof) ? nfr(rw.prof, 2) : '—'); vt(x, 5, nfr(rw.d, 2));
                if (k < D.V.length - 1) { const xm = (x + X(D.V[k + 1].d)) / 2; add({ type: 'text', x: xm - mmToWorld(400), y: oy + rowH * 4.62, content: nfr(D.V[k + 1].d - v.d, 2), size: mmToWorld(260) }); add({ type: 'text', x: xm - mmToWorld(500), y: oy + rowH * 6.62, content: nfr(rw.p, 2) + ' %', size: mmToWorld(260) }); } });
            saveState(); closeTopoModal(); zoomToFitShapes(shapes.filter(x => x.groupId === grp)); draw();
            updateCommandMessageText('PROFIL EN LONG de « ' + (D.s.trench.name || 'réseau') + ' » dessiné sous le plan (calque « Profils des réseaux »), hauteurs × ' + exag + ', cartouche en dessous.');
        }
