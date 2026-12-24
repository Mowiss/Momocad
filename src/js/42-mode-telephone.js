        /* ---- MODE TÉLÉPHONE : sur un téléphone, MomoCAD devient une VISIONNEUSE ----
           Plein écran sur le plan, deux boutons seulement : « Ouvrir » en haut (un fichier du téléphone), Momo en bas (on le fait glisser sur le plan pour se promener).
           Plan : un doigt = déplacer, deux doigts = zoomer (pincer), double touche = zoom avant ; pastilles d'étages si le bâtiment en a.
           Balade : joystick en bas pour marcher (plus on le pousse, plus on va vite), glisser ailleurs = regarder, toucher une porte = l'ouvrir, ✕ = retour au plan.
           Portrait par défaut ; le paysage marche aussi (le joystick passe en bas à gauche). Rien ne change sur ordinateur ou tablette. */
        function phoneDetect() { const q = location.search || '';
            if (/[?&](tel|recu)(=|&|$)/.test(q) || document.getElementById('mc-embed')) return true;   // lien reçu (?recu=…) ou tout-en-un : la visionneuse, même sur ordinateur   // tout-en-un : la visionneuse, même sur ordinateur   // sur téléphone, PAS de version complète : toujours la visionneuse
            try { localStorage.removeItem('momocad-ui'); } catch (e) {}   // (ancien choix « version complète » oublié)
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
            top.innerHTML = `<button type="button" id="ph-open" class="ph-tb main" onclick="phOpenPick()">${PH_IC.open}<span>Ouvrir</span></button><div id="ph-name"></div><button type="button" id="ph-tests" class="ph-tb" onclick="phTests()"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6.5L4.6 18.2A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-2.8L14 9.5V3"/><path d="M7.2 15h9.6"/></svg><span>Tests</span></button><button type="button" id="ph-share" class="ph-tb" title="Partager le plan et le lien de MomoCAD" onclick="phShare()"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg><span>Partager</span></button><button type="button" id="ph-more" class="ph-tb" title="Plus" onclick="phMore()">${PH_IC.more}<span>Plus</span></button>`;   /* barre d'outils du haut : boutons de même taille, icône + nom */
            const inp = document.createElement('input'); inp.type = 'file'; inp.id = 'ph-file'; inp.className = 'hidden'; inp.accept = '.mmc,.dxf,.json,.momocad'; inp.onchange = () => { const f = inp.files[0]; inp.value = ''; if (f) phOpenFile(f); };
            const lv = document.createElement('div'); lv.id = 'ph-lv';
            const mo = document.createElement('div'); mo.id = 'ph-momo-w'; mo.innerHTML = `<div id="ph-momo" title="Fais glisser Momo sur le plan pour te promener">${typeof MC_SVG !== 'undefined' ? MC_SVG : ''}</div><div id="ph-momo-t">Glisse Momo sur le plan</div>`;
            const empty = document.createElement('div'); empty.id = 'ph-empty'; empty.innerHTML = '<b>Visionneuse</b><span>Touche « Ouvrir » pour choisir un plan (.mmc) enregistré sur le téléphone.</span><button type="button" id="ph-recent" style="display:none" onclick="phPlans()"></button>';
            { const rc = new URLSearchParams(location.search).get('recu'); if (rc !== null) { const nm = phEsc(rc || 'plan');   // ouvert depuis un lien partagé : la marche à suivre, pas à pas
                empty.classList.add('recu'); empty.innerHTML = `<div class="ph-wel"><div class="ph-wel-h">📩 On t'a envoyé un plan</div><div class="ph-wel-n">« ${nm} »</div>
                    <ol><li><b>Enregistre le fichier joint</b> au message <span>(${nm}.json)</span> : touche-le, puis « Télécharger » ou « Enregistrer ».</li><li>Touche <b>Ouvrir le plan</b> ci-dessous.</li><li>Choisis <b>${nm}.json</b> (souvent dans « Téléchargements »).</li></ol>
                    <button type="button" class="ph-wel-b" onclick="phOpenPick()">📂 Ouvrir le plan</button><div class="ph-wel-f">Ensuite : glisse Momo sur le plan pour te promener dans la maison.</div></div>`; } }
            document.body.append(top, inp, lv, mo, empty);
            mo.querySelector('#ph-momo').addEventListener('click', () => { if (!phPinch) mcToast('Garde le doigt sur Momo et fais-le glisser sur le plan, à l\'endroit où tu veux te promener.', null, 3500); });
            // balade : joystick + zone du regard + ✕, posés sur la vue 3D
            const v = document.getElementById('view3d'), fp = document.createElement('div'); fp.id = 'ph-fps';
            fp.innerHTML = '<div id="ph-look"></div><div id="ph-joy"><div id="ph-knob"></div></div><button type="button" id="ph-x" title="Retour au plan" onclick="phFpsExit()">✕</button><button type="button" id="ph-photo" title="Photo rendue en Full HD, toutes options" onclick="phPhoto()">📷</button><div id="ph-fps-t">Joystick : marcher · glisser : regarder · toucher une porte : l\'ouvrir</div>';
            if (v) v.appendChild(fp); phFpsTouch(fp); phPlanTouch(); phRefresh(); phEmptyRefresh(); phEmbedLoad();
            window.addEventListener('resize', () => setTimeout(() => { if (phRdBusy) return; try { resizeCanvas(); draw(); if (is3DOpen()) place3D(); } catch (e) {} }, 120));   /* pendant la photo, l'écran qui tourne ne touche à rien */
            setInterval(phRefresh, 1200); }
        /* « MES PLANS » : chaque plan ouvert sur le téléphone est gardé en copie dans MomoCAD (stockage du navigateur, rien n'est envoyé) ; la liste permet de le rouvrir ou de faire le ménage */
        function phDb() { return new Promise((res, rej) => { try { const rq = indexedDB.open('momocad-tel', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('plans', { keyPath: 'name' }); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); } catch (e) { rej(e); } }); }
        function phDbDo(mode, fn) { return phDb().then(db => new Promise((res, rej) => { const tx = db.transaction('plans', mode), st = tx.objectStore('plans'), rq = fn(st); tx.oncomplete = () => { db.close(); res(rq && rq.result); }; tx.onerror = () => { db.close(); rej(tx.error); }; })).catch(e => { console.warn('Mes plans :', e); return null; }); }
        const phDbPut = (o) => { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} return phDbDo('readwrite', st => st.put(o)); }, phDbDel = (n) => phDbDo('readwrite', st => st.delete(n)), phDbClear = () => phDbDo('readwrite', st => st.clear()), phDbAll = () => phDbDo('readonly', st => st.getAll()).then(L => (L || []).sort((a, b) => b.t - a.t));
        const phSize = (n) => n >= 1e6 ? (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' ko', phEsc = (x) => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
        async function phPlans() { let m = document.getElementById('ph-menu'); if (m) m.remove(); m = document.createElement('div'); m.id = 'ph-menu'; m.addEventListener('click', (e) => { if (e.target === m) m.remove(); }); document.body.appendChild(m);
            const L = await phDbAll(), tot = L.reduce((a, o) => a + (o.size || 0), 0), d = (t) => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
            m.innerHTML = `<div class="ph-sheet"><div class="ph-h">📁 Mes plans <small>${L.length ? L.length + ' plan' + (L.length > 1 ? 's' : '') + ' · ' + phSize(tot) : ''}</small></div>`
                + (L.length ? `<div class="ph-list">` + L.map((o, i) => `<div class="ph-row"><button type="button" class="ph-po" data-i="${i}"><b>${phEsc(o.name)}</b><small>ouvert le ${d(o.t)} · ${phSize(o.size || 0)}</small></button><button type="button" class="ph-del" data-i="${i}" title="Supprimer la copie">🗑</button></div>`).join('') + `</div><button type="button" class="ph-mi ph-clear"><span>🧹</span><b>Tout supprimer</b><small>Efface les copies gardées sur ce téléphone (les fichiers d'origine ne bougent pas)</small></button>`
                    : `<div id="ph-howto">Aucun plan pour l'instant : chaque plan ouvert avec « Ouvrir » est gardé ici.</div>`)
                + `<button type="button" class="ph-close">Fermer</button></div>`;
            m.querySelector('.ph-close').onclick = () => m.remove();
            m.querySelectorAll('.ph-po').forEach(b => b.onclick = () => { const o = L[+b.dataset.i]; m.remove(); phOpenFile(o.blob, o.name); });
            m.querySelectorAll('.ph-del').forEach(b => b.onclick = async () => { const o = L[+b.dataset.i]; await phDbDel(o.name); mcToast('« ' + o.name + ' » retiré de Mes plans.', null, 2500); phEmptyRefresh(); phPlans(); });
            const c = m.querySelector('.ph-clear'); if (c) c.onclick = () => mcToast('Effacer les ' + L.length + ' copies de Mes plans ?', [['Tout supprimer', async () => { await phDbClear(); phEmptyRefresh(); phPlans(); }]], 6000); }
        function phEmptyRefresh() { phDbAll().then(L => { const b = document.getElementById('ph-recent'); if (b) { b.style.display = L.length ? '' : 'none'; b.innerHTML = '📁 Mes plans <small>(' + L.length + ')</small>'; } }); }
        let phFile = null;   // le fichier ouvert, partagé tel quel (le plan d'origine)
        /* PARTAGER : deux façons, rien ne passe par un serveur (le fichier va du téléphone à la messagerie)
           🏠 « Tout-en-un » : UN fichier .html qui contient la visionneuse ET le plan ; on le touche, la maison s'affiche (pour les proches, sans rien à installer)
           📄 « Plan + lien » : le plan (.json) et le lien de MomoCAD ; à ouvrir avec le bouton Ouvrir */
        function phShare() { const nm = (phFile && phFile.name) || fileName || 'plan', b = phEsc(baseName(nm));
            phSheet(`<div class="ph-h">Partager « ${b} »</div>
                <button type="button" class="ph-mi" onclick="phShareAll()"><span>🏠</span><b>Visionneuse tout-en-un</b><small>Un seul fichier qui contient la visionneuse et le plan : on le touche, la maison s'affiche. Le plus simple pour les proches.</small></button>
                <button type="button" class="ph-mi" onclick="document.getElementById('ph-menu').remove();mcShare(${JSON.stringify(nm).replace(/"/g, '&quot;')})"><span>📄</span><b>Plan + lien</b><small>Le plan (.json) et le lien de MomoCAD : à ouvrir avec le bouton « Ouvrir ».</small></button>
                <div class="ph-sub">Rien ne passe par un serveur : le fichier part directement de ton téléphone dans le message.</div>`); }
        async function phAppHTML() { if (!/^https?:$/.test(location.protocol)) return null; try { const r = await fetch(location.href.split('#')[0], { cache: 'force-cache' }); if (!r.ok) return null; const t = await r.text(); return /<html/i.test(t) && t.length > 100000 ? t : null; } catch (e) { return null; } }
        function phEmbedHTML(app, name, data) { const EM = '<script id="mc-' + 'embed" type="application/json">';   /* écrit en deux morceaux : le code de la page ne contient jamais la balise elle-même */
            { const k = app.indexOf(EM); if (k >= 0) { const e = app.indexOf('<' + '/script>', k); if (e > k) app = app.slice(0, k) + app.slice(e + 10).replace(/^\n/, ''); } }   // un tout-en-un repartagé : on remplace le plan   // un tout-en-un repartagé : on remplace le plan
            const tag = EM + JSON.stringify({ name, data }).replace(/</g, '\\u003c') + '<' + '/script>\n', i = app.search(/<head[^>]*>/i);
            if (i < 0) return null; const j = app.indexOf('>', i) + 1; return app.slice(0, j) + '\n' + tag + app.slice(j); }
        async function phShareAll() { const m = document.getElementById('ph-menu'); if (m) m.remove(); if (!shapes.some(s => s.type !== 'basemap')) { mcToast('Ouvre d\'abord un plan.'); return false; }
            const app = await phAppHTML(); if (!app) { mcToast('La visionneuse tout-en-un se prépare quand MomoCAD est ouvert depuis son adresse internet (ou l\'appli installée).', null, 5000); return false; }
            const nm = baseName((phFile && phFile.name) || fileName || 'plan'), html = phEmbedHTML(app, nm, JSON.stringify(projectData())); if (!html) { mcToast('Préparation impossible.'); return false; }
            const file = new File([html], nm + '.html', { type: 'text/html' });
            return mcShareFile(file, 'Voici le plan « ' + nm + ' » : touche le fichier pour voir la maison (et glisse Momo dessus pour te promener dedans).', false); }
        // ouvert depuis un tout-en-un : le plan est dans la page, il s'affiche tout de suite
        function phEmbedLoad() { const e = document.getElementById('mc-embed'); if (!e) return false; let o = null; try { o = JSON.parse(e.textContent); } catch (er) { return false; } if (!o || !o.data) return false;
            const f = new File([o.data], (o.name || 'plan') + '.json', { type: 'application/json' }); setTimeout(() => phOpenFile(f, f.name), 300); return true; }
        // 📷 de la balade : un rendu photo Full HD, qualité Standard, toutes les options (ombres, herbe, arbres HD, reflets, finition, brume…), barre d'avancement, puis le PNG
        async function phPhoto() { if (typeof RD !== 'undefined' && RD) return; if (!V3 || !V3.root) return; const keep = JSON.stringify(studio), rs0 = V3.rdSize, port = innerHeight > innerWidth;
            let ov = document.getElementById('ph-rd'); if (ov) ov.remove(); ov = document.createElement('div'); ov.id = 'ph-rd';   /* sa propre fenêtre, par-dessus tout : on voit que ça calcule */
            ov.innerHTML = '<div class="pr-card"><div class="pr-t">📷 Photo en cours…</div><div class="pr-bar"><i id="ph-rd-fill"></i></div><div class="pr-i"><span id="ph-rd-step">Préparation…</span><span id="ph-rd-time"></span></div><div class="pr-h">Garde le téléphone comme il est jusqu\'à la fin.</div><button type="button" class="pr-b" onclick="phRdStop = true; if (RD) RD.stop = true">Arrêter (garder l\'image)</button></div>';
            document.body.appendChild(ov); const F = V3.fps; if (F) { F.keys = {}; F.joy = null; }
            let lk = false; try { if (screen.orientation && screen.orientation.lock) { await screen.orientation.lock(screen.orientation.type).then(() => { lk = true; }).catch(() => {}); } } catch (e) {}   /* écran bloqué dans son sens pendant le calcul (quand le téléphone le permet) */
            phRdBusy = true; phRdStop = false; Object.assign(studio, { q: 'standard', res: 'fhd', fmt: port ? '9:16' : '16:9', sh: true, grass: true, tree: true, leaf: true, fin: true, refl: true, earth: true, riv: true, wave: true, realHD: true, bed: true, haze: true, dof: true, gloss: true, rough: true, roughA: 4, flare: true });   /* téléphone : tout actif, rien à régler */ V3.rdTMax = 52;   /* et la photo prête en moins d'une minute : les passes s'arrêtent à l'heure */ if (port && !rs0) V3.rdSize = [1080, 1920];
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            try { await studioRender(); if (!RD_LAST && !phRdStop) { rdStep('Mémoire du téléphone dépassée : nouvel essai, plus léger…', 0.02); Object.assign(studio, { leaf: false, realHD: false, grass: false, earth: false, q: 'rapide' }); await new Promise(r => setTimeout(r, 400)); await studioRender(); } }   /* 2e essai allégé si la carte graphique a lâché */
            catch (e) { mcIncident(e, 'photo du téléphone'); } finally { V3.rdSize = rs0; V3.rdTMax = 0; studio = Object.assign(studioNew(), JSON.parse(keep)); phRdBusy = false; try { if (lk) screen.orientation.unlock(); } catch (e) {} try { resizeCanvas(); if (is3DOpen()) place3D(); } catch (e) {} }
            try { rdUI('off'); } catch (e) {} const ok = typeof RD_LAST !== 'undefined' && RD_LAST && RD_LAST.cv;
            ov.innerHTML = ok ? '<div class="pr-card"><div class="pr-t">📷 Photo prête</div><img class="pr-img" alt=""><div class="pr-i"><span>' + RD_LAST.cv.width + ' × ' + RD_LAST.cv.height + ' px</span></div><div class="pr-r"><button type="button" class="pr-b main" onclick="rdSave()">💾 Enregistrer le PNG</button><button type="button" class="pr-b" onclick="document.getElementById(\'ph-rd\').remove()">Fermer</button></div></div>'
                : '<div class="pr-card"><div class="pr-t">📷 La photo n\'a pas pu se faire</div><div class="pr-h">Le téléphone a manqué de mémoire ou le calcul a été coupé. Réessaie, ou depuis un ordinateur.</div><button type="button" class="pr-b" onclick="document.getElementById(\'ph-rd\').remove()">Fermer</button></div>';
            if (ok) { const im = ov.querySelector('.pr-img'); try { im.src = RD_LAST.cv.toDataURL('image/jpeg', 0.7); } catch (e) {} rdSave(); } }
        let phRdBusy = false, phRdStop = false;
        function phOpenPick() { document.getElementById('ph-file').click(); }
        async function phOpenFile(f, name) { name = name || f.name; let ok = false; try { ok = await loadFileObject(f, name); } catch (e) { mcToast('Impossible d\'ouvrir « ' + name + ' » : ' + (e.message || e)); return; }
            if (ok === false) return; try { const L = document.getElementById('file-name-label'); if (L && !L.textContent.trim()) L.textContent = name; } catch (e) {} phFile = f instanceof File ? f : new File([f], name, { type: 'application/json' }); phDbPut({ name, t: Date.now(), size: f.size || 0, blob: f }).then(phEmptyRefresh);   /* copie gardée dans « Mes plans » */ try { if (V3 && is3DOpen()) close3D(); } catch (e) {} phFit(); phRefresh(true); }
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
        /* menu Plus : Mes plans, installer l'appli (installation proposée par le navigateur, sinon la marche à suivre selon le téléphone) */
        function phMore() { let m = document.getElementById('ph-menu'); if (m) { m.remove(); return; } m = document.createElement('div'); m.id = 'ph-menu';
            const inst = phInstalled(); m.innerHTML = `<div class="ph-sheet"><button type="button" class="ph-mi" onclick="phPlans()"><span>📁</span><b>Mes plans</b><small>Les plans déjà ouverts sur ce téléphone : les rouvrir, faire le ménage</small></button>`
                + `<button type="button" class="ph-mi${inst ? ' off' : ''}" onclick="phInstall()"><span>📲</span><b>${inst ? 'Appli installée' : 'Télécharger l\'appli'}</b><small>${inst ? 'Tu l\'utilises déjà depuis l\'écran d\'accueil' : 'Une icône MomoCAD sur l\'écran d\'accueil, en plein écran, même sans réseau'}</small></button>`
                + `<div id="ph-howto"></div><button type="button" class="ph-close" onclick="phMore()">Fermer</button></div>`;
            m.addEventListener('click', (e) => { if (e.target === m) m.remove(); }); document.body.appendChild(m); }
        const phInstalled = () => !!((window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) || navigator.standalone);
        async function phInstall() { if (phInstalled()) return; const how = document.getElementById('ph-howto');
            if (window.__installPrompt) { try { await installApp(); } catch (e) {} const m = document.getElementById('ph-menu'); if (m) m.remove(); return; }
            const ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), file = location.protocol === 'file:';
            if (how) how.innerHTML = file ? 'Ouvert depuis un fichier, MomoCAD ne peut pas s\'installer : ouvre-le depuis son adresse internet, puis reviens ici.'
                : ios ? 'Sur iPhone : touche <b>Partager</b> <span class="ph-k">⬆︎</span> en bas de Safari, puis <b>Sur l\'écran d\'accueil</b>.'
                : 'Ouvre le menu du navigateur <span class="ph-k">⋮</span> puis <b>Installer l\'application</b> (ou <b>Ajouter à l\'écran d\'accueil</b>).'; }
        /* ---- TESTS depuis le téléphone, avec leur rapport PDF ----
           ☀ Soleil et lumière : l'étude annuelle (assiette, lumière du jour dans les pièces) → rapport PDF.
           💧 Pluvio : l'orage historique le plus défavorable du site (archives horaires des 10 dernières années au point du plan : les plus grosses pointes et les plus gros cumuls
              sont essayés, on garde celui qui laisse le plus d'eau sur le terrain) tombe sur le terrain fini (simulation complète, sans animation) → note pluviométrique avec le bilan et les cuvettes. */
        function phSheet(html) { let m = document.getElementById('ph-menu'); if (m) m.remove(); m = document.createElement('div'); m.id = 'ph-menu'; m.addEventListener('click', (e) => { if (e.target === m) m.remove(); }); m.innerHTML = `<div class="ph-sheet">${html}<button type="button" class="ph-close" onclick="document.getElementById('ph-menu').remove()">Fermer</button></div>`; document.body.appendChild(m); return m; }
        function phTests() {
            phSheet(`<div class="ph-h">🧪 Tests <small>avec leur rapport PDF</small></div>
                <div class="ph-card"><div class="ph-ct">☀️ Soleil et lumière</div><div class="ph-sub">Sur toute l'année. Dehors : les heures de soleil sur l'assiette. Dedans, pièce par pièce : la lumière du jour (ciel, soleil et reflets sur les murs blancs) et les heures où le soleil entre.</div>
                    <div class="ph-btns"><button type="button" class="ph-b pri" id="ph-an-go" onclick="phAnGo()">📅 Étude annuelle + PDF</button></div><div id="ph-an-res" class="ph-res"></div></div>
                <div class="ph-card"><div class="ph-ct">💧 Pluvio</div><div class="ph-sub">Les plus gros orages des 10 dernières années au point du plan (archives météo horaires) sont essayés sur le terrain fini ; le plus défavorable est gardé pour le rapport : ruissellement, infiltration, cuvettes.</div>
                    <div class="ph-btns"><button type="button" class="ph-b pri" id="ph-pv-go" onclick="phPluvioGo()">💧 Lancer le test + PDF</button></div><div id="ph-pv-res" class="ph-res"></div></div>`); }
        async function phAnGo() { const b = document.getElementById('ph-an-go'), el = document.getElementById('ph-an-res'); if (b) { b.disabled = true; b.textContent = '⏳ Calcul de l\'année…'; }
            try { const R = await solAnRun('all'); if (R) { await solAnPDF(); if (el) el.innerHTML = (R.ext ? `<div>🌳 Assiette : <b>${solAnH(R.ext.y)}</b> de soleil par an</div>` : '') + (R.int || []).map(B => `<div>🏠 ${phEsc(B.nm)} : lumière du jour <b>${nfr(B.df, 1)} %</b>, autonome <b>${Math.round(B.aut)} %</b> du temps (${B.rooms.length} pièces)</div>`).join('') + '<div class="ph-ok">📄 Étude annuelle enregistrée (PDF).</div>'; } }
            catch (e) { if (el) el.innerHTML = '<div class="ph-err">' + phEsc(e.message || e) + '</div>'; } if (b) { b.disabled = false; b.textContent = '📅 Étude annuelle + PDF'; } }
        /* l'orage le plus défavorable POUR CE TERRAIN : les plus fortes pointes et les plus gros cumuls des 10 ans sont essayés sur le terrain fini,
           on garde celui qui laisse le plus d'eau sur le site (cuvettes, film d'eau), puis celui qui ruisselle le plus */
        const phCands = (S) => { const a = S.slice().sort((x, y) => y.peak - x.peak || y.tot - x.tot).slice(0, 3), b = S.slice().sort((x, y) => y.tot - x.tot).slice(0, 2); return a.concat(b.filter(x => !a.includes(x))); };
        function phRain(E, W) { E.d.fill(0); E.dmax.fill(0); E.out = 0; E.rainV = 0; E.infV = 0; E.t = 0; if (E.spill) E.spill.length = 0; E.hyeto = W.hyeto; E.I = W.peak; E.Tr = W.h * 60; E.Td = 30; ecRun(E, undefined, undefined, 30); let held = 0; for (let k = 0; k < E.n; k++) held += E.d[k] * E.c * E.c; return held; }
        // écran d'attente du test pluvio : une maison au fond d'une vallée, un nuage la traverse de gauche à droite, il pleut, l'eau monte jusqu'à engloutir la maison puis redescend
        function phPvAnim(onStop) { const el = document.createElement('div'); el.id = 'ph-pv-wait';
            el.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(3,7,18,.72);display:flex;align-items:center;justify-content:center;padding:16px';
            el.innerHTML = `<div style="background:#0f172a;border:1px solid #334155;border-radius:16px;padding:14px 14px 16px;width:min(340px,100%);text-align:center;color:#e5e7eb;font:14px system-ui,sans-serif;box-shadow:0 12px 40px #0008">
                <svg viewBox="0 0 300 170" style="width:100%;display:block;border-radius:10px" aria-hidden="true"><style>.pvr{stroke:#93c5fd;stroke-width:1.6;stroke-linecap:round;stroke-dasharray:5 9;animation:pvr .45s linear infinite}@keyframes pvr{to{stroke-dashoffset:-14}}</style>
                <defs><linearGradient id="pvw-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#475569"/><stop offset="1" stop-color="#94a3b8"/></linearGradient><clipPath id="pvw-val"><path d="M0 0H300V42Q238 58 192 140H108Q62 58 0 42Z"/></clipPath></defs>
                <rect width="300" height="170" fill="url(#pvw-sky)"/>
                <g id="pvw-rain" opacity="0">${Array.from({ length: 9 }, (_, i) => `<line class="pvr" x1="${-32 + i * 8}" y1="18" x2="${-38 + i * 8}" y2="150" style="animation-delay:-${(i * 0.07).toFixed(2)}s"/>`).join('')}</g>
                <path d="M0 42Q62 58 108 140H192Q238 58 300 42V170H0Z" fill="#3f6212"/><path d="M0 60Q70 76 112 146H188Q230 76 300 60V170H0Z" fill="#4d7c0f"/>
                <g transform="translate(131,113)"><rect x="2" y="12" width="34" height="18" fill="#f5f5f4"/><polygon points="-3,14 19,-2 41,14" fill="#b91c1c"/><rect x="7" y="18" width="8" height="12" fill="#78350f"/><rect x="21" y="16" width="9" height="7" fill="#7dd3fc" stroke="#e7e5e4" stroke-width="1"/></g>
                <rect id="pvw-water" x="0" y="170" width="300" height="60" fill="#2563eb" opacity=".78" clip-path="url(#pvw-val)"/>
                <g id="pvw-cloud"><ellipse cx="0" cy="22" rx="34" ry="12" fill="#e2e8f0"/><circle cx="-14" cy="14" r="13" fill="#e2e8f0"/><circle cx="8" cy="10" r="16" fill="#f1f5f9"/><circle cx="24" cy="17" r="10" fill="#e2e8f0"/></g></svg>
                <div style="margin-top:10px;font-weight:600">Test pluviométrique</div><div id="pvw-sub" style="color:#94a3b8;font-size:12px;margin-top:2px">Archives météo…</div>
                <div style="height:8px;background:#1e293b;border-radius:4px;margin:10px 4px 4px;overflow:hidden"><div id="pvw-bar" style="height:100%;width:0;background:#bef264;transition:width .2s"></div></div><div id="pvw-pc" style="font-size:12px;color:#cbd5e1">0 %</div>
                <button type="button" id="pvw-stop" style="margin-top:10px;padding:9px 22px;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#e5e7eb;font-size:14px">Arrêter</button></div>`;
            document.body.appendChild(el); el.querySelector('#pvw-stop').onclick = () => { onStop(); el.querySelector('#pvw-pc').textContent = 'Arrêt…'; };
            const set = (f, sub) => { f = Math.max(0, Math.min(1, f)); const q = (s) => el.querySelector(s); if (!q('#pvw-cloud')) return; const x = -45 + 390 * f;
                q('#pvw-cloud').setAttribute('transform', `translate(${x.toFixed(1)},0)`); q('#pvw-rain').setAttribute('transform', `translate(${x.toFixed(1)},0)`);
                q('#pvw-rain').setAttribute('opacity', x > 40 && x < 270 ? '1' : '0');   // il pleut tant que le nuage est au-dessus de la vallée
                const lv = Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, (f - 0.12) / 0.8))), 1.3); q('#pvw-water').setAttribute('y', (142 - 46 * lv).toFixed(1));   // l'eau monte, engloutit la maison, redescend
                q('#pvw-bar').style.width = Math.round(f * 100) + '%'; if (!/Arrêt/.test(q('#pvw-pc').textContent)) q('#pvw-pc').textContent = Math.round(f * 100) + ' %'; if (sub) q('#pvw-sub').textContent = sub; };
            set(0); return { set, close: () => el.remove() }; }
        async function phPluvioGo() { const b = document.getElementById('ph-pv-go'), el = document.getElementById('ph-pv-res'), say = (h) => { if (el) el.innerHTML = h; };
            const busy = (on, t) => { if (b) { b.disabled = on; b.textContent = t || '💧 Lancer le test + PDF'; } };
            let E = null; try { E = ecGrid(15000); } catch (e) {} if (!E) { say('<div class="ph-err">Il faut un terrain (au moins 3 points cotés) pour faire pleuvoir.</div>'); return; }
            const ll = ecLatLon(E); if (!ll) { say('<div class="ph-err">Le plan n\'est pas géoréférencé : impossible de savoir où chercher les orages.</div>'); return; }
            let stop = false; const A = phPvAnim(() => { stop = true; }), fin = (h) => { A.close(); busy(false); if (h != null) say(h); }; A.set(0.03, 'Lecture des archives météo (10 ans)…');
            busy(true, '⏳ Archives météo…'); say('Lecture des pluies horaires des 10 dernières années au point ' + nfr(ll.lat, 4) + ' N, ' + nfr(ll.lon, 4) + ' E…');
            let S = null; try { const end = new Date(Date.now() - 7 * 864e5), st = new Date(end.getTime() - 10 * 365.25 * 864e5), d = (x) => x.toISOString().slice(0, 10);
                const r = await fetch('https://archive-api.open-meteo.com/v1/archive?latitude=' + ll.lat.toFixed(4) + '&longitude=' + ll.lon.toFixed(4) + '&start_date=' + d(st) + '&end_date=' + d(end) + '&hourly=precipitation&timezone=Europe%2FParis');
                if (!r.ok) throw new Error('service météo : ' + r.status); const J = await r.json(), H = J.hourly || {}; if (!H.time || !H.precipitation) throw new Error('réponse vide'); S = ecStorms(H.time, H.precipitation, 8); }
            catch (e) { fin('<div class="ph-err">Archives météo injoignables (' + phEsc(e.message || e) + '). Il faut une connexion Internet.</div>'); return; }
            if (stop) { fin('Test arrêté.'); return; } const C = phCands(S); if (!C.length) { fin('Aucun épisode de plus de 5 mm sur 10 ans à ce point.'); return; }
            let W = C[0], best = -1; for (let i = 0; i < C.length; i++) { busy(true, '⏳ Orage ' + (i + 1) + ' / ' + C.length + '…'); say('Essai des ' + C.length + ' plus gros orages sur le terrain fini, pour garder le plus défavorable…'); A.set(0.15 + 0.7 * i / C.length, 'Orage ' + (i + 1) + ' sur ' + C.length + ' essayé sur le terrain…'); await new Promise(r => setTimeout(r, 60)); if (stop) { fin('Test arrêté.'); return; }
                const h = phRain(E, C[i]), sc = h * 1e3 + E.out; if (sc > best + 1e-9) { best = sc; W = C[i]; } }
            const dl = new Date(W.start).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); busy(true, '⏳ Il pleut…'); say(`Orage le plus défavorable : <b>${dl}</b>, ${nfr(W.tot, 0)} mm en ${W.h} h, pointe ${nfr(W.peak, 0)} mm/h. Simulation sur le terrain fini…`); A.set(0.88, 'Le plus défavorable : ' + dl); await new Promise(r => setTimeout(r, 60)); if (stop) { fin('Test arrêté.'); return; }
            try { const held = phRain(E, W); E.storm = { start: W.start, tot: W.tot, h: W.h, peak: W.peak, hyeto: W.hyeto, ll, n: S.length, tried: C.length }; pluvioSaveTest(E, held); const N = pluvioCfg(); N.I = Math.round(W.peak); N.Tr = 60; N.S = pluvioSurf();   // pluie de projet de la note : l'heure la plus forte de l'orage
                pluvioPDF(); const ov = (E.ret || []).filter(z => z.pct >= 0.98).length;
                say(`<div>Orage du <b>${dl}</b> : ${nfr(W.tot, 0)} mm en ${W.h} h, pointe ${nfr(W.peak, 0)} mm/h.</div><div>Pluie ${nfr(E.rainV, 1)} m³ · infiltrée ${nfr(E.infV, 1)} m³ · sortie ${nfr(E.out, 1)} m³ · <b>retenue ${nfr(held, 2)} m³</b></div><div>${E.ret.length ? E.ret.length + ' cuvette(s)' + (ov ? ', dont <b>' + ov + ' pleine(s)</b>' : '') : '✓ Aucune cuvette : l\'eau a partout une pente pour partir.'}</div><div class="ph-ok">📄 Note pluviométrique enregistrée (PDF).</div>`); }
            catch (e) { say('<div class="ph-err">Test impossible : ' + phEsc(e.message || e) + '</div>'); } A.set(1); await new Promise(r => setTimeout(r, 250)); fin(); }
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
                if (p.j) { const c = jc(); setJ(e.clientX - c.x, e.clientY - c.y); } else { fpsLook(-(e.clientX - p.x) * 1.2, -(e.clientY - p.y) * 1.2);   /* la vue suit le doigt (on « attrape » le décor) */ } p.x = e.clientX; p.y = e.clientY; });
            const up = (e) => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId);
                if (p.j) { joy.classList.remove('on'); knob.style.transform = ''; const F = V3 && V3.fps; if (F) F.joy = null; }
                else if (e.type === 'pointerup' && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 12 && performance.now() - p.t < 400) { try { fpsDoor(); } catch (er) {} } };
            el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', (e) => e.preventDefault()); }
        function phFpsExit() { try { fpsStop(); } catch (e) {} setTimeout(() => phRefresh(true), 50); }
        if (PHONE) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', phoneInit); else phoneInit(); }
