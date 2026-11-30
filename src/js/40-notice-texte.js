        // ---- notice (PCMI4) : un cadre de texte mis en forme, écrit dans un vrai petit traitement de texte, dessiné sur la feuille (écran, impression, PDF) ----
        // fenêtre { kind: 'doc', html } : titres, paragraphes, listes, gras, italique, souligné, barré, police, taille (pt), couleur, alignement
        const lpIsDoc = (v) => v && v.kind === 'doc';
        const DOC_FONTS = [['sans', 'Sans (Helvetica)', 'Helvetica, Arial, sans-serif'], ['serif', 'Serif (Times)', '"Times New Roman", Times, Georgia, serif'], ['mono', 'Machine (Courier)', '"Courier New", Courier, monospace']];
        const DOC_FAM = (k) => (DOC_FONTS.find(f => f[0] === k) || DOC_FONTS[0])[2];
        const DOC_SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28];
        const DOC_BLOCK = { H1: { size: 16, b: true, after: 0.6, before: 0.4 }, H2: { size: 13, b: true, after: 0.45, before: 0.55 }, H3: { size: 11.5, b: true, after: 0.35, before: 0.45 }, P: { size: 10.5, after: 0.45 }, DIV: { size: 10.5, after: 0.45 }, LI: { size: 10.5, after: 0.2 } };
        // modèle de notice : la structure attendue, avec des exemples [EN ROSE] à remplacer (le rose disparaît dès qu'on écrit à la place)
        const DOC_PINK = '#db2777', dk = (t) => '<span style="color:' + DOC_PINK + '">[' + t + ']</span>';
        const DOC_TEMPLATE = '<h1 style="text-align:center">Notice décrivant le terrain et le projet</h1>'
            + '<p><b>Projet :</b> ' + dk('construction d\'une maison individuelle / de deux garages accolés…') + '<br><b>Adresse :</b> ' + dk('n°, rue, code postal, commune') + '<br><b>Parcelle(s) :</b> ' + dk('section et numéro, ex. AB 123') + ' — <b>Surface du terrain :</b> ' + dk('xxx') + ' m²<br><b>Demandeur :</b> ' + dk('nom, prénom') + '</p>'
            + '<h2>1. L\'état initial du terrain et de ses abords</h2>'
            + '<p>Le terrain, d\'une surface de ' + dk('xxx') + ' m², est situé ' + dk('en entrée de village / dans un lotissement / en zone pavillonnaire') + '. Il présente une pente ' + dk('faible / moyenne / forte') + ' orientée vers le ' + dk('sud') + '. Il est aujourd\'hui ' + dk('nu / occupé par une maison et un abri de jardin') + '.</p>'
            + '<p>La végétation existante se compose de ' + dk('une haie de thuyas en limite nord, deux noyers…') + '. Les constructions voisines sont ' + dk('des maisons individuelles en R+1, enduit clair, toitures en tuiles') + '. Le terrain est desservi par ' + dk('la rue / le chemin communal…') + ' et raccordé aux réseaux ' + dk('eau, électricité, assainissement collectif / individuel') + '.</p>'
            + '<h2>2. Le projet</h2>'
            + '<h3>a) L\'aménagement prévu pour le terrain</h3><p>Le projet consiste en ' + dk('la construction de…') + '. Les terrassements sont limités à ' + dk('l\'emprise de la construction et de l\'accès') + ' ; ' + dk('les arbres existants sont conservés / la haie est remplacée…') + '.</p>'
            + '<h3>b) L\'implantation, l\'organisation, la composition et le volume des constructions</h3><p>La construction est implantée ' + dk('à x m de la voie et à x m de la limite séparative est') + ', ' + dk('dans le prolongement de l\'existant / en retrait de la rue') + '. D\'une emprise au sol de ' + dk('xx') + ' m², elle s\'élève à ' + dk('x,xx') + ' m au faîtage, en ' + dk('rez-de-chaussée / R+1') + ', avec une toiture ' + dk('à deux pans / terrasse') + '.</p>'
            + '<h3>c) Le traitement des constructions, clôtures, végétations ou aménagements situés en limite de terrain</h3><p>' + dk('Clôture en grillage rigide vert de 1,50 m doublée d\'une haie d\'essences locales ; portail coulissant…') + '</p>'
            + '<h3>d) Les matériaux et les couleurs des constructions</h3><ul><li>Façades : ' + dk('enduit gratté fin, teinte… (référence du nuancier)') + '</li><li>Toiture : ' + dk('tuiles… / bac acier… teinte…') + '</li><li>Menuiseries : ' + dk('aluminium gris anthracite RAL 7016') + '</li><li>Portes de garage : ' + dk('sectionnelles, teinte…') + '</li></ul>'
            + '<h3>e) Le traitement des espaces libres, notamment les plantations</h3><p>' + dk('Les espaces libres sont engazonnés ; x arbres d\'essences locales sont plantés ; les surfaces de circulation sont en gravier / enrobé…') + '</p>'
            + '<h3>f) L\'organisation et l\'aménagement des accès au terrain, aux constructions et aux aires de stationnement</h3><p>L\'accès se fait depuis ' + dk('la rue…') + ' par ' + dk('l\'accès existant / un nouvel accès de x m de large') + '. ' + dk('x') + ' places de stationnement sont prévues ' + dk('devant les garages / sur la parcelle') + '.</p>';
        // ce que le dossier sait déjà : adresse et parcelles (plan de situation), surface (cadastre, sinon le dessin de la parcelle), demandeur (cartouche)
        function docSiteInfo() { const I = {}; try { const S = (layouts || []).flatMap(L => (L.vps || []).filter(v => v.kind === 'sit' && v.sit && !v.photo)), o = S.length ? S[0].sit : null, lab = (o && o.lab) || {};
                const ad = [lab.road, [lab.cp, lab.city].filter(Boolean).join(' ')].filter(x => x && String(x).trim()).join(', '); if (lab.city) I.adr = ad;
                const P = (o && o.parcels && o.parcels.length ? o.parcels : sitParcels()) || []; const names = P.map(p => p.name).filter(Boolean); if (names.length) I.par = names.join(', ');
                const M = sitModel().filter(x => x.type === 'poly' && x.points && x.points.length >= 3 && (x.cad || /parcelle/i.test(x.name || ''))), byName = (n) => M.find(x => (x.cad && x.cad.section ? x.cad.section + ' ' + x.cad.numero : String(x.name || '').replace(/^parcelle\s*/i, '')) === n);
                let m2 = 0, ok = names.length > 0; names.forEach(n => { const x = byName(n); if (!x) { ok = false; return; } m2 += x.cad && +x.cad.m2 > 0 ? +x.cad.m2 : Math.abs(polyArea(x.points)) * Math.pow(worldToMm(1), 2) / 1e6; }); if (ok && m2 > 0) I.m2 = nfr(Math.round(m2), 0);
                const cl = (cartoucheData && cartoucheData.clientName || '').trim(); if (cl) I.dem = cl; } catch (e) {} return I; }
        // remplit les exemples roses que le dossier sait déjà (le texte posé est en noir) ; rend le nombre de cases remplies
        function docFill(ed) { const I = docSiteInfo(), K = [[/^\[n°, rue, code postal, commune\]$/, I.adr], [/^\[section et numéro, ex\. AB 123\]$/, I.par], [/^\[xxx\]$/, I.m2], [/^\[nom, prénom\]$/, I.dem]]; let n = 0;
            [...ed.querySelectorAll('span')].filter(e => /219,\s*39,\s*119|#db2777/i.test(e.getAttribute('style') || '')).forEach(e => { const t = e.textContent.trim(), k = K.find(x => x[0].test(t) && x[1]); if (k) { e.replaceWith(document.createTextNode(k[1])); n++; } }); return n; }
        const docPinkLeft = (html) => /\[[^\]]{1,200}\]/.test(docText(html)) && /219,\s*39,\s*119|#db2777/i.test(html || '');
        const docText = (html) => { try { return (new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim(); } catch (e) { return ''; } };
        const docTouched = (v) => { const t = docText(v.html), t0 = docText(DOC_TEMPLATE); return t.length > 40 && t !== t0; };
        // nettoyage : seulement les balises et les styles du traitement de texte (rien d'actif, rien d'importé en trop d'un copier-coller)
        function docClean(html) { const D = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html'), out = document.createElement('div');
            const OK = { P: 'p', DIV: 'p', H1: 'h1', H2: 'h2', H3: 'h3', UL: 'ul', OL: 'ol', LI: 'li', BR: 'br', B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's', SPAN: 'span', FONT: 'span' };
            const ST = ['font-family', 'font-size', 'color', 'text-align', 'font-weight', 'font-style', 'text-decoration'];
            const walk = (src, dst) => src.childNodes.forEach(n => { if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.textContent)); return; } if (n.nodeType !== 1) return;
                if (/^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|EMBED|svg|SVG|MATH|NOSCRIPT|TITLE|META|LINK)$/.test(n.tagName)) return; const tg = OK[n.tagName]; if (!tg) { walk(n, dst); return; } const e = document.createElement(tg);
                const st = []; ST.forEach(k => { const val = n.style && n.style.getPropertyValue(k); if (val && !/url\(|expression/i.test(val)) st.push(k + ':' + val); });
                if (n.tagName === 'FONT') { if (n.getAttribute('face')) st.push('font-family:' + n.getAttribute('face')); if (n.getAttribute('color')) st.push('color:' + n.getAttribute('color')); }
                if (n.getAttribute && n.getAttribute('align')) st.push('text-align:' + n.getAttribute('align')); if (st.length) e.setAttribute('style', st.join(';'));
                dst.appendChild(e); walk(n, e); });
            walk(D.body, out); return out.innerHTML; }
        // ---- mise en lignes : blocs → lignes de mots, en mm ----
        function docFamKey(f) { f = String(f || '').toLowerCase(); return /courier|mono/.test(f) ? 'mono' : /times|georgia|serif/.test(f) && !/sans/.test(f) ? 'serif' : 'sans'; }
        function docBlocks(html) { const D = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html'), B = []; let cur = null;
            const inh = (st, e) => { const s = Object.assign({}, st), cs = e.style || {}; const t = e.tagName;
                if (t === 'B' || t === 'STRONG') s.b = true; if (t === 'I' || t === 'EM') s.i = true; if (t === 'U') s.u = true; if (t === 'S' || t === 'STRIKE' || t === 'DEL') s.s = true;
                if (cs.fontWeight) s.b = /bold|[6-9]00/.test(cs.fontWeight); if (cs.fontStyle) s.i = /italic|oblique/.test(cs.fontStyle); if (cs.textDecoration) { if (/underline/.test(cs.textDecoration)) s.u = true; if (/line-through/.test(cs.textDecoration)) s.s = true; }
                if (cs.fontFamily) s.fam = docFamKey(cs.fontFamily); if (cs.color) s.col = cs.color;
                if (cs.fontSize) { const m = /([\d.]+)(pt|px)/.exec(cs.fontSize); if (m) s.size = m[2] === 'px' ? +m[1] * 0.75 : +m[1]; } return s; };
            const open = (tag, st, list, al) => { const K = DOC_BLOCK[tag] || DOC_BLOCK.P; cur = { tag, runs: [], list, al: al || 'left', after: K.after, before: K.before || 0, size: st.size }; B.push(cur); };
            const walk = (node, st, list) => node.childNodes.forEach(n => {
                if (n.nodeType === 3) { if (!cur) open('P', st, null); cur.runs.push({ t: n.textContent, st }); return; } if (n.nodeType !== 1) return; const t = n.tagName;
                if (t === 'BR') { if (!cur) open('P', st, null); cur.runs.push({ br: true, st }); return; }
                if (t === 'UL' || t === 'OL') { cur = null; walk(n, st, { ol: t === 'OL', n: 0, lvl: (list ? list.lvl + 1 : 0) }); cur = null; return; }
                if (DOC_BLOCK[t]) { const K = DOC_BLOCK[t], s0 = Object.assign({}, st, { size: K.size, b: K.b || st.b }), s = inh(s0, n); const al = (n.style && n.style.textAlign) || 'left';
                    let mk = null; if (t === 'LI' && list) { list.n++; mk = list.ol ? list.n + '.' : (['•', '◦', '▪'][list.lvl % 3]); }
                    open(t, s, t === 'LI' && list ? { mk, lvl: list.lvl } : null, al); walk(n, s, list); cur = null; return; }
                walk(n, inh(st, n), list); });
            walk(D.body, { size: 10.5, fam: 'sans', col: '#111111' }, null); return B.filter(b => b.runs.length || b.tag !== 'P' || true); }
        const docFont = (st, k) => (st.i ? 'italic ' : '') + (st.b ? 'bold ' : '') + (st.size * 0.3528 * k).toFixed(2) + 'px ' + DOC_FAM(st.fam);
        // dessin du texte dans un cadre (rx, ry, rw, rh en px ; k = px par mm) ; rend { over: true } si le texte dépasse le cadre
        function docRender(tctx, v, k, rx, ry, rw, rh) { const pad = 4 * k, X0 = rx + pad, W = rw - 2 * pad; let y = ry + pad, over = false, first = true;
            tctx.save(); tctx.beginPath(); tctx.rect(rx, ry, rw, rh); tctx.clip(); tctx.textBaseline = 'alphabetic'; tctx.textAlign = 'left';
            for (const b of docBlocks(v.html)) { const ind = b.list ? (6 + b.list.lvl * 6) * k : 0, bs = (b.size || 10.5) * 0.3528 * k; if (!first) y += b.before * bs; first = false;
                // mots (et espaces) avec leur style, puis lignes
                const toks = []; b.runs.forEach(r => { if (r.br) { toks.push({ br: true, st: r.st }); return; } String(r.t).replace(/ /g, ' ').split(/(\s+)/).forEach(w => { if (w) toks.push({ t: /^\s+$/.test(w) ? ' ' : w, sp: /^\s+$/.test(w), st: r.st }); }); });
                const lines = []; let L = { w: [], wd: 0, h: bs }; const push = () => { while (L.w.length && L.w[L.w.length - 1].sp) { L.wd -= L.w[L.w.length - 1].wd; L.w.pop(); } lines.push(L); L = { w: [], wd: 0, h: bs }; };
                toks.forEach(o => { if (o.br) { push(); return; } tctx.font = docFont(o.st, k); const wd = tctx.measureText(o.t).width, hh = o.st.size * 0.3528 * k;
                    if (o.sp && !L.w.length) return; if (!o.sp && L.wd + wd > W - ind && L.w.length) push(); L.w.push(Object.assign({ wd }, o)); L.wd += wd; L.h = Math.max(L.h, hh); });
                if (L.w.length || !lines.length) push();
                lines.forEach((ln, li) => { const lh = ln.h * 1.28; if (y + lh > ry + rh - pad * 0.5) { over = over || ln.w.some(w => !w.sp); return; } y += lh; const base = y - ln.h * 0.28;
                    const free = W - ind - ln.wd, gaps = ln.w.filter(w => w.sp).length, just = b.al === 'justify' && li < lines.length - 1 && gaps > 0;
                    let x = X0 + ind + (b.al === 'center' ? free / 2 : b.al === 'right' ? free : 0);
                    if (li === 0 && b.list) { const s0 = ln.w[0] ? ln.w[0].st : { size: b.size || 10.5, fam: 'sans', col: '#111' }; tctx.font = docFont(Object.assign({}, s0, { b: false, i: false }), k); tctx.fillStyle = s0.col || '#111'; tctx.textAlign = 'right'; tctx.fillText(b.list.mk, X0 + ind - 1.6 * k, base); tctx.textAlign = 'left'; }
                    ln.w.forEach(w => { if (w.sp) { x += w.wd + (just ? free / gaps : 0); return; } tctx.font = docFont(w.st, k); tctx.fillStyle = w.st.col || '#111'; tctx.fillText(w.t, x, base);
                        if (w.st.u || w.st.s) { tctx.strokeStyle = w.st.col || '#111'; tctx.lineWidth = Math.max(0.5, w.st.size * 0.03 * k); tctx.beginPath(); const yy = w.st.u ? base + w.st.size * 0.06 * k : base - w.st.size * 0.1 * k; tctx.moveTo(x, yy); tctx.lineTo(x + w.wd, yy); tctx.stroke(); }
                        x += w.wd; }); });
                y += b.after * bs; }
            tctx.restore(); return { over }; }
        // ---- l'éditeur : la page à sa taille, barre d'outils, valider / annuler ----
        let docEd = null;
        function docEdit(v) { if (!v) return; docClose(); const ov = document.createElement('div'); ov.id = 'doc-ed'; const pxmm = 96 / 25.4;
            ov.innerHTML = `<style>#doc-ed{position:absolute;inset:0;z-index:45;pointer-events:none;font-family:system-ui,sans-serif;overflow:hidden}#doc-ed>*{pointer-events:auto}
                #doc-ed .de-bar{position:absolute;top:8px;left:50%;transform:translateX(-50%);max-width:96%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;padding:8px 12px;background:#111827f2;border:1px solid #374151;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.45);box-sizing:border-box}
                #doc-ed .de-b{min-width:34px;height:34px;padding:0 9px;border-radius:8px;border:2px solid #4b5563;background:#1f2937;color:#e5e7eb;font-size:14px;cursor:pointer}
                #doc-ed .de-b.on{background:#bef264;color:#1a2e05;border-color:#1a2e05;outline:2px solid #bef264}
                #doc-ed select.de-b{padding:0 6px}#doc-ed .de-sep{width:1px;height:26px;background:#374151;margin:0 3px}
                #doc-ed .de-page{position:absolute;left:0;top:0;transform-origin:0 0;background:#fff;color:#111;outline:3px solid #bef264;box-shadow:0 0 0 6px #1a2e0566}
                #doc-ed .de-ed{outline:none;width:100%;height:100%;box-sizing:border-box;padding:${4 * pxmm}px;font-family:Helvetica,Arial,sans-serif;font-size:10.5pt;line-height:1.28;overflow:hidden}
                #doc-ed .de-ed h1,#doc-ed .de-ed h2,#doc-ed .de-ed h3{font-weight:bold}#doc-ed .de-ed b,#doc-ed .de-ed strong{font-weight:bold}#doc-ed .de-ed ul{list-style:disc}#doc-ed .de-ed ol{list-style:decimal}#doc-ed .de-ed ul ul{list-style:circle}#doc-ed .de-ed h1{font-size:16pt;margin:.4em 0 .6em}#doc-ed .de-ed h2{font-size:13pt;margin:.55em 0 .45em}#doc-ed .de-ed h3{font-size:11.5pt;margin:.45em 0 .35em}#doc-ed .de-ed p{margin:0 0 .45em}#doc-ed .de-ed ul,#doc-ed .de-ed ol{margin:0 0 .45em;padding-left:${6 * pxmm}px}#doc-ed .de-ed li{margin:0 0 .2em}
                #doc-ed .de-foot{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:flex;gap:10px;align-items:center;padding:8px 12px;background:#111827f2;border:1px solid #374151;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.45);color:#9ca3af;font-size:12.5px;white-space:nowrap}
                #doc-ed .de-ok{background:#2563eb;color:#fff;border:0;border-radius:8px;padding:8px 18px;font-weight:600;cursor:pointer}#doc-ed .de-no{background:#4b5563;color:#fff;border:0;border-radius:8px;padding:8px 14px;cursor:pointer}
                #doc-ed .de-over{color:#fca5a5;font-weight:600;margin-right:auto}</style>
                <div class="de-bar">
                  <select class="de-b" data-c="block" title="Type de paragraphe"><option value="p">Paragraphe</option><option value="h1">Titre 1</option><option value="h2">Titre 2</option><option value="h3">Titre 3</option></select>
                  <select class="de-b" data-c="font" title="Police">${DOC_FONTS.map(f => `<option value="${f[0]}">${f[1]}</option>`).join('')}</select>
                  <select class="de-b" data-c="size" title="Taille (points)"><option value="">Taille</option>${DOC_SIZES.map(s => `<option value="${s}">${String(s).replace('.', ',')} pt</option>`).join('')}</select>
                  <span class="de-sep"></span>
                  <button class="de-b" data-c="bold" title="Gras (Ctrl+B)"><b>G</b></button><button class="de-b" data-c="italic" title="Italique (Ctrl+I)"><i>I</i></button><button class="de-b" data-c="underline" title="Souligné (Ctrl+U)"><u>S</u></button><button class="de-b" data-c="strikeThrough" title="Barré"><s>ab</s></button>
                  <label class="de-b" title="Couleur du texte" style="display:flex;align-items:center;gap:4px">A<input type="color" data-c="color" value="#111111" style="width:22px;height:20px;border:0;background:none;padding:0"></label>
                  <span class="de-sep"></span>
                  <button class="de-b" data-c="justifyLeft" title="Aligné à gauche">⯇≡</button><button class="de-b" data-c="justifyCenter" title="Centré">≡</button><button class="de-b" data-c="justifyRight" title="Aligné à droite">≡⯈</button><button class="de-b" data-c="justifyFull" title="Justifié">☰</button>
                  <span class="de-sep"></span>
                  <button class="de-b" data-c="insertUnorderedList" title="Liste à puces">• —</button><button class="de-b" data-c="insertOrderedList" title="Liste numérotée">1. —</button><button class="de-b" data-c="outdent" title="Diminuer le retrait">⇤</button><button class="de-b" data-c="indent" title="Augmenter le retrait">⇥</button>
                  <span class="de-sep"></span>
                  <button class="de-b" data-c="undo" title="Annuler (Ctrl+Z)">↶</button><button class="de-b" data-c="redo" title="Rétablir (Ctrl+Y)">↷</button><button class="de-b" data-c="removeFormat" title="Effacer la mise en forme">⌫ forme</button><button class="de-b" data-c="docFill" title="Reprendre du dossier ce qu'il sait déjà : adresse et parcelles (plan de situation), surface (cadastre), demandeur (cartouche) — seuls les exemples roses sont remplis">📍 Remplir</button>
                </div>
                <div class="de-page" style="width:${v.w * pxmm}px;height:${v.h * pxmm}px"><div class="de-ed" contenteditable="true" spellcheck="true" lang="fr"></div></div>
                <div class="de-foot"><span class="de-over" hidden>⚠ Le texte dépasse le cadre : la fin ne sera pas imprimée. Raccourcis-le, ou baisse la taille.</span><span>Tu écris dans le cadre de la feuille ; un clic en dehors enregistre. Les textes <b style="color:#f472b6">[en rose]</b> sont à remplacer.</span><button class="de-no">Annuler</button><button class="de-ok">Valider</button></div>`;
            (document.getElementById('canvas-container') || document.body).appendChild(ov); const ed = ov.querySelector('.de-ed'), page = ov.querySelector('.de-page'); ed.innerHTML = v.html || DOC_TEMPLATE;
            /* la page d'écriture est posée pile sur le cadre de la feuille, à son échelle ; elle suit le zoom et le déplacement de la vue */
            const fit = () => { if (!docEd) return; const r = lpRect(v); page.style.left = r.x + 'px'; page.style.top = r.y + 'px'; page.style.transform = 'scale(' + (r.w / (v.w * pxmm)) + ')'; docEd.raf = requestAnimationFrame(fit); };
            const out = (e) => { if (docEd && e.target === canvas) { e.stopPropagation(); e.preventDefault(); docSave(); } }; canvas.addEventListener('mousedown', out, true);
            try { document.execCommand('styleWithCSS', false, true); document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
            try { const S = (layouts || []).flatMap(L => (L.vps || []).filter(x => x.kind === 'sit' && x.sit && !x.photo))[0], o = S && S.sit;   /* adresse pas encore demandée (pastille éteinte) : on la demande, et on remplit à l'arrivée */
                if (o && !(o.lab && o.lab.city) && isFinite(o.lat)) { o.lab = Object.assign({ on: false, fx: 0.012, fy: 0.018, lat: o.pin ? o.pin.lat : o.lat, lon: o.pin ? o.pin.lon : o.lon }, o.lab || {}); sitAddr(o, S.id).then(() => { if (docEd && docEd.ed === ed) { const n = docFill(ed); if (n) updateCommandMessageText('NOTICE : adresse retrouvée et posée (' + n + ' case' + (n > 1 ? 's' : '') + ').'); } }).catch(() => {}); } } catch (e) {}
            const nf = docFill(ed); if (nf) updateCommandMessageText('NOTICE : ' + nf + ' case' + (nf > 1 ? 's' : '') + ' remplie' + (nf > 1 ? 's' : '') + ' d\'après le plan de situation, le cadastre et le cartouche (adresse, parcelle, surface, demandeur) — à relire.');
            docEd = { v, ov, ed, fit, out, html0: v.html, raf: 0, momo: false }; try { const mr = document.getElementById('mt-root'); if (mr && mr.classList.contains('open') && window.MomoTuto && MomoTuto.setVisible) { MomoTuto.setVisible(false); docEd.momo = true; } } catch (e) {}   /* Momo se range le temps d'écrire */ fit(); draw();
            ov.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); docSave(); } }); ov.addEventListener('keyup', (e) => { e.stopPropagation(); docState(); });
            ov.addEventListener('mousedown', (e) => { if (e.target.closest('button.de-b')) e.preventDefault(); });   // garder la sélection du texte
            ov.addEventListener('click', (e) => { const b = e.target.closest('button.de-b'); if (!b) return; ed.focus(); if (b.dataset.c === 'docFill') { const n = docFill(ed); updateCommandMessageText(n ? 'NOTICE : ' + n + ' case(s) remplie(s) d\'après le dossier.' : 'NOTICE : rien de plus à reprendre (plan de situation sans adresse, parcelle non trouvée, ou cases déjà remplies).'); docState(); return; } document.execCommand(b.dataset.c, false, null); docState(); });
            ov.querySelectorAll('select.de-b').forEach(s => s.addEventListener('change', () => { ed.focus(); const c = s.dataset.c, val = s.value;
                if (c === 'block') document.execCommand('formatBlock', false, val); else if (c === 'font') document.execCommand('fontName', false, DOC_FAM(val)); else if (c === 'size' && val) docSize(+val); docState(); }));
            ov.querySelector('input[data-c=color]').addEventListener('input', (e) => { ed.focus(); document.execCommand('foreColor', false, e.target.value); });
            const pinks = () => [...ed.querySelectorAll('span')].filter(e => /219,\s*39,\s*119|#db2777/i.test(e.getAttribute('style') || ''));
            ed.addEventListener('input', () => { pinks().forEach(e => { if (!/^\s*\[[^\]]*\]\s*$/.test(e.textContent)) { e.style.color = ''; if (!e.getAttribute('style') || !e.getAttribute('style').trim()) { while (e.firstChild) e.parentNode.insertBefore(e.firstChild, e); e.remove(); } } }); docState(); });   /* écrit à la place d'un exemple rose : le texte redevient noir */
            ed.addEventListener('click', (e) => { const sp = e.target.closest && e.target.closest('span'); if (sp && pinks().includes(sp) && /^\s*\[/.test(sp.textContent)) { const r = document.createRange(); r.selectNodeContents(sp); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } });   /* un clic sur un exemple rose le sélectionne en entier : on tape, il est remplacé */ document.addEventListener('selectionchange', docState);
            ed.addEventListener('paste', (e) => { const h = e.clipboardData && e.clipboardData.getData('text/html'), t = e.clipboardData && e.clipboardData.getData('text/plain'); if (!h && !t) return; e.preventDefault(); document.execCommand('insertHTML', false, h ? docClean(h) : t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')); });
            ov.querySelector('.de-ok').addEventListener('click', () => docSave()); ov.querySelector('.de-no').addEventListener('click', () => docClose());
            ed.focus(); docState(); }
        // taille en points sur la sélection (le navigateur ne connaît que 7 tailles : on pose la vraie)
        function docSize(pt) { const ed = docEd && docEd.ed; if (!ed) return; document.execCommand('fontSize', false, '7'); ed.querySelectorAll('font[size="7"], [style*="xxx-large"]').forEach(f => { if (f.tagName === 'FONT') { const s = document.createElement('span'); if (f.getAttribute('face')) s.style.fontFamily = f.getAttribute('face'); if (f.getAttribute('color')) s.style.color = f.getAttribute('color'); s.style.fontSize = pt + 'pt'; while (f.firstChild) s.appendChild(f.firstChild); f.replaceWith(s); } else f.style.fontSize = pt + 'pt'; }); }   /* les autres réglages (gras, police, couleur) restent */
        // boutons allumés selon la sélection (vert franc, bord épais), dépassement du cadre
        function docState() { if (!docEd) return; const ov = docEd.ov; ov.querySelectorAll('button.de-b').forEach(b => { let on = false; try { on = ['bold', 'italic', 'underline', 'strikeThrough', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull', 'insertUnorderedList', 'insertOrderedList'].includes(b.dataset.c) && document.queryCommandState(b.dataset.c); } catch (e) {} b.classList.toggle('on', !!on); });
            try { const bl = String(document.queryCommandValue('formatBlock') || 'p').toLowerCase().replace(/[<>]/g, ''); const s = ov.querySelector('select[data-c=block]'); if (s && ['p', 'h1', 'h2', 'h3'].includes(bl)) s.value = bl; } catch (e) {}
            const ed = docEd.ed, ovf = ed.scrollHeight > ed.clientHeight + 2; ov.querySelector('.de-over').hidden = !ovf; }
        function docSave() { if (!docEd) return; const { v, ed } = docEd; v.html = docClean(ed.innerHTML); docClose(); saveState(); draw(); updateCommandMessageText('NOTICE : texte enregistré sur la feuille (double-clic dans le cadre pour le reprendre).'); }
        function docClose() { if (!docEd) return; document.removeEventListener('selectionchange', docState); cancelAnimationFrame(docEd.raf); canvas.removeEventListener('mousedown', docEd.out, true); if (docEd.momo) { try { MomoTuto.setVisible(true); } catch (e) {} } docEd.ov.remove(); docEd = null; draw(); }
