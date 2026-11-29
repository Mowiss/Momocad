        /* ---- MODE TÉLÉPHONE : sur un téléphone, MomoCAD devient une VISIONNEUSE ----
           Plein écran sur le plan, deux boutons seulement : « Ouvrir » en haut (un fichier du téléphone), Momo en bas (on le fait glisser sur le plan pour se promener).
           Plan : un doigt = déplacer, deux doigts = zoomer (pincer), double touche = zoom avant ; pastilles d'étages si le bâtiment en a.
           Balade : joystick en bas pour marcher (plus on le pousse, plus on va vite), glisser ailleurs = regarder, toucher une porte = l'ouvrir, ✕ = retour au plan.
           Portrait par défaut ; le paysage marche aussi (le joystick passe en bas à gauche). Rien ne change sur ordinateur ou tablette. */
        function phoneDetect() { const q = location.search || '';
            if (/[?&]tel(=|&|$)/.test(q)) return true; if (/[?&]pc(=|&|$)/.test(q)) return false;
            let pref = null; try { pref = localStorage.getItem('momocad-ui'); } catch (e) {} if (pref === 'pc') return false;
            const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), small = Math.min(screen.width || 9999, screen.height || 9999) <= 600;
            return coarse && small; }
        const PHONE = phoneDetect();
        const PH_IC = { open: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5 12 11l2.5 2.5"/></svg>',
            more: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>' };
        let phPinch = null;
        function phoneInit() {
            document.body.classList.add('mc-phone');
            try { momoOn = false; } catch (e) {}   // pas d'assistant sur la visionneuse (le réglage enregistré n'est pas touché)
            { const m = document.querySelector('meta[name=viewport]'); if (m) m.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'); }
            const top = document.createElement('div'); top.id = 'ph-top';
            top.innerHTML = `<button type="button" id="ph-open" onclick="phOpenPick()">${PH_IC.open}<span>Ouvrir</span></button><div id="ph-name"></div><button type="button" id="ph-more" title="Plus" onclick="phMore()">${PH_IC.more}</button>`;
            const inp = document.createElement('input'); inp.type = 'file'; inp.id = 'ph-file'; inp.className = 'hidden'; inp.accept = '.mmc,.dxf,.json,.momocad'; inp.onchange = () => { const f = inp.files[0]; inp.value = ''; if (f) phOpenFile(f); };
            const lv = document.createElement('div'); lv.id = 'ph-lv';
            const mo = document.createElement('div'); mo.id = 'ph-momo-w'; mo.innerHTML = `<div id="ph-momo" title="Fais glisser Momo sur le plan pour te promener">${typeof MC_SVG !== 'undefined' ? MC_SVG : ''}</div><div id="ph-momo-t">Glisse Momo sur le plan</div>`;
            const empty = document.createElement('div'); empty.id = 'ph-empty'; empty.innerHTML = '<b>Visionneuse</b><span>Touche « Ouvrir » pour choisir un plan (.mmc) enregistré sur le téléphone.</span>';
            document.body.append(top, inp, lv, mo, empty);
            mo.querySelector('#ph-momo').addEventListener('click', () => { if (!phPinch) mcToast('Garde le doigt sur Momo et fais-le glisser sur le plan, à l\'endroit où tu veux te promener.', null, 3500); });
            // balade : joystick + zone du regard + ✕, posés sur la vue 3D
            const v = document.getElementById('view3d'), fp = document.createElement('div'); fp.id = 'ph-fps';
            fp.innerHTML = '<div id="ph-look"></div><div id="ph-joy"><div id="ph-knob"></div></div><button type="button" id="ph-x" title="Retour au plan" onclick="phFpsExit()">✕</button><div id="ph-fps-t">Joystick : marcher · glisser : regarder · toucher une porte : l\'ouvrir</div>';
            if (v) v.appendChild(fp); phFpsTouch(fp); phPlanTouch(); phRefresh();
            window.addEventListener('resize', () => setTimeout(() => { try { resizeCanvas(); draw(); if (is3DOpen()) place3D(); } catch (e) {} }, 120));
            setInterval(phRefresh, 1200); }
        function phOpenPick() { document.getElementById('ph-file').click(); }
        async function phOpenFile(f) { let ok = false; try { ok = await loadFileObject(f, f.name); } catch (e) { mcToast('Impossible d\'ouvrir « ' + f.name + ' » : ' + (e.message || e)); return; }
            if (ok === false) return; try { if (V3 && is3DOpen()) close3D(); } catch (e) {} phFit(); phRefresh(true); }
        // cadrage à l'ouverture : les bâtiments (sinon tout le dessin), et l'étage le plus bas
        function phFit() { try { resizeCanvas(); } catch (e) {} const Z = bldZones(); if (!Z.length) { try { zoomExtents(); } catch (e) {} draw(); return; }
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; Z.forEach(z => z.points.forEach(q => { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }));
            const w = Math.max(1e-9, x1 - x0), h = Math.max(1e-9, y1 - y0), W = canvas.width, H = canvas.height, land = W > H, k = Math.min((W - (land ? 180 : 0)) / (w * 1.5), (H - (land ? 70 : 170)) / (h * 1.5));   // place laissée aux boutons (en haut et en bas ; sur les côtés en paysage)
            camera.zoom = k; camera.x = W / 2 - (x0 + x1) / 2 * k; camera.y = (H + 20) / 2 - (y0 + y1) / 2 * k;
            const B = phMainBld(); if (B) { try { if (bldCur() !== B) bldActivate(B); const S = B.bld.lvls.slice().sort((a, b) => a.z - b.z), rdc = S.find(L => L.id === 'rdc') || S[0]; lvlOn = true; lvlAct = rdc.id; B.bld.act = rdc.id; lvlRefresh(); } catch (e) {} } draw(); }
        const phMainBld = () => { let best = null; bldZones().forEach(z => { const n = (z.bld.lvls || []).filter(L => !L.roofLv).length; if (n > 1 && (!best || n > best.n)) best = { z, n }; }); return best ? best.z : null; };
        function phLevel(id) { const B = phMainBld(); if (!B) return; try { if (bldCur() !== B) bldActivate(B); lvlOn = true; lvlMarkAll(); lvlAct = id; B.bld.act = id; lvlRefresh(); } catch (e) {} draw(); phRefresh(true); }
        let phSig = '';
        function phRefresh(force) { if (!PHONE) return; const nm = document.getElementById('ph-name'), lab = document.getElementById('file-name-label'), t = (lab && lab.textContent || '').trim(); if (nm) nm.textContent = t;
            const has = shapes.some(s => s.type !== 'basemap'); document.body.classList.toggle('ph-has', has);
            const B = phMainBld(), L = B ? B.bld.lvls.filter(x => !x.roofLv).slice().sort((a, b) => b.z - a.z) : [], act = lvlOn && B && bldCur() === B ? lvlAct : null, sig = L.map(x => x.id).join() + '|' + act;
            if (!force && sig === phSig) return; phSig = sig; const box = document.getElementById('ph-lv'); if (!box) return;
            box.innerHTML = L.length > 1 ? L.map(x => `<button type="button" class="${x.id === act ? 'on' : ''}" onclick="phLevel('${x.id}')">${bldLvlName(B, x.id)}</button>`).join('') : ''; }
        /* menu ⋯ : version complète, installer l'appli (installation proposée par le navigateur, sinon la marche à suivre selon le téléphone) */
        function phMore() { let m = document.getElementById('ph-menu'); if (m) { m.remove(); return; } m = document.createElement('div'); m.id = 'ph-menu';
            const inst = phInstalled(); m.innerHTML = `<div class="ph-sheet"><button type="button" class="ph-mi" onclick="phFull()"><span>🖥️</span><b>Version complète</b><small>Tous les outils de dessin (plus confortable sur ordinateur)</small></button>`
                + `<button type="button" class="ph-mi${inst ? ' off' : ''}" onclick="phInstall()"><span>📲</span><b>${inst ? 'Appli installée' : 'Télécharger l\'appli'}</b><small>${inst ? 'Tu l\'utilises déjà depuis l\'écran d\'accueil' : 'Une icône MomoCAD sur l\'écran d\'accueil, en plein écran, même sans réseau'}</small></button>`
                + `<div id="ph-howto"></div><button type="button" class="ph-close" onclick="phMore()">Fermer</button></div>`;
            m.addEventListener('click', (e) => { if (e.target === m) m.remove(); }); document.body.appendChild(m); }
        function phFull() { try { localStorage.setItem('momocad-ui', 'pc'); } catch (e) {} location.reload(); }
        const phInstalled = () => !!((window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) || navigator.standalone);
        async function phInstall() { if (phInstalled()) return; const how = document.getElementById('ph-howto');
            if (window.__installPrompt) { try { await installApp(); } catch (e) {} const m = document.getElementById('ph-menu'); if (m) m.remove(); return; }
            const ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), file = location.protocol === 'file:';
            if (how) how.innerHTML = file ? 'Ouvert depuis un fichier, MomoCAD ne peut pas s\'installer : ouvre-le depuis son adresse internet, puis reviens ici.'
                : ios ? 'Sur iPhone : touche <b>Partager</b> <span class="ph-k">⬆︎</span> en bas de Safari, puis <b>Sur l\'écran d\'accueil</b>.'
                : 'Ouvre le menu du navigateur <span class="ph-k">⋮</span> puis <b>Installer l\'application</b> (ou <b>Ajouter à l\'écran d\'accueil</b>).'; }
        // ---- plan au doigt : glisser, pincer, double touche
        function phPlanTouch() { const cv = canvas; let last = null, tapT = 0, tapX = 0, tapY = 0, moved = false;
            const pts = (e) => Array.from(e.touches).map(t => { const r = cv.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top }; });
            cv.addEventListener('touchstart', (e) => { if (!PHONE || is3DOpen()) return; e.preventDefault(); const P = pts(e); moved = false;
                if (P.length >= 2) { const c = { x: (P[0].x + P[1].x) / 2, y: (P[0].y + P[1].y) / 2 }; phPinch = { d: Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y) || 1, c, z: camera.zoom, cx: camera.x, cy: camera.y }; last = null; }
                else { last = P[0]; phPinch = null; } }, { passive: false });
            cv.addEventListener('touchmove', (e) => { if (!PHONE || is3DOpen()) return; e.preventDefault(); const P = pts(e);
                if (P.length >= 2 && phPinch) { const c = { x: (P[0].x + P[1].x) / 2, y: (P[0].y + P[1].y) / 2 }, d = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y) || 1, k = Math.max(1e-6, Math.min(1e6, phPinch.z * d / phPinch.d)) / phPinch.z;
                    // le point du plan sous les doigts au départ suit le milieu des doigts
                    camera.zoom = phPinch.z * k; camera.x = c.x - (phPinch.c.x - phPinch.cx) * k; camera.y = c.y - (phPinch.c.y - phPinch.cy) * k; moved = true; draw(); return; }
                if (P.length === 1 && last) { const dx = P[0].x - last.x, dy = P[0].y - last.y; if (Math.abs(dx) + Math.abs(dy) > 1) moved = true; camera.x += dx; camera.y += dy; last = P[0]; draw(); } }, { passive: false });
            cv.addEventListener('touchend', (e) => { if (!PHONE || is3DOpen()) return; e.preventDefault(); const P = pts(e);
                if (P.length === 1) { last = P[0]; phPinch = null; return; } if (P.length) return; const was = phPinch; phPinch = null;
                if (!moved && !was && last) { const now = performance.now(); if (now - tapT < 330 && Math.hypot(last.x - tapX, last.y - tapY) < 30) { phZoomAt(last.x, last.y, 2); tapT = 0; } else { tapT = now; tapX = last.x; tapY = last.y; } }
                last = null; }, { passive: false }); }
        function phZoomAt(x, y, k) { camera.x = x - (x - camera.x) * k; camera.y = y - (y - camera.y) * k; camera.zoom *= k; draw(); }
        // ---- balade : joystick (marcher), le reste de l'écran (regarder), toucher sans glisser (porte)
        function phFpsTouch(el) { const joy = el.querySelector('#ph-joy'), knob = el.querySelector('#ph-knob'), P = new Map();
            const jc = () => { const r = joy.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, R: r.width / 2 }; };
            const setJ = (dx, dy) => { const c = jc(), l = Math.hypot(dx, dy), m = Math.min(l, c.R * 1.25), ux = l ? dx / l : 0, uy = l ? dy / l : 0; knob.style.transform = `translate(${ux * m}px, ${uy * m}px)`;
                const F = V3 && V3.fps; if (F) { const a = m / c.R; F.joy = { f: -uy * a, s: ux * a }; F.dirty = true; } };
            el.addEventListener('pointerdown', (e) => { if (e.target.closest('#ph-x')) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) {} const c = jc(), inJ = Math.hypot(e.clientX - c.x, e.clientY - c.y) < c.R * 1.5;
                P.set(e.pointerId, { j: inJ, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }); if (inJ) { joy.classList.add('on'); setJ(e.clientX - c.x, e.clientY - c.y); } });
            el.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; e.preventDefault();
                if (p.j) { const c = jc(); setJ(e.clientX - c.x, e.clientY - c.y); } else { fpsLook((e.clientX - p.x) * 2, (e.clientY - p.y) * 2); } p.x = e.clientX; p.y = e.clientY; });
            const up = (e) => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId);
                if (p.j) { joy.classList.remove('on'); knob.style.transform = ''; const F = V3 && V3.fps; if (F) F.joy = null; }
                else if (e.type === 'pointerup' && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 12 && performance.now() - p.t < 400) { try { fpsDoor(); } catch (er) {} } };
            el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', (e) => e.preventDefault()); }
        function phFpsExit() { try { fpsStop(); } catch (e) {} setTimeout(() => phRefresh(true), 50); }
        if (PHONE) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', phoneInit); else phoneInit(); }
        else if (!/[?&]pc(=|&|$)/.test(location.search || '')) {   // version complète choisie sur un téléphone : un petit bouton pour revenir à la visionneuse
            let pref = null; try { pref = localStorage.getItem('momocad-ui'); } catch (e) {}
            if (pref === 'pc' && window.matchMedia && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600) window.addEventListener('load', () => { const b = document.createElement('button'); b.id = 'ph-back'; b.type = 'button'; b.textContent = '📱 Visionneuse'; b.onclick = () => { try { localStorage.removeItem('momocad-ui'); } catch (e) {} location.reload(); }; document.body.appendChild(b); }); }
