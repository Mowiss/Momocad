        // MISE EN PAGE — fenêtres en vue 3D, actions des boutons, images importées, création des fenêtres, échelle, souris (molette, clics, double-clic)
        // fenêtre en vue 3D : instantané de la vue 3D (dernier point de vue regardé, sinon vue de départ), au format de la fenêtre, fond blanc
        const LP3D_IMG = {};
        function lp3DImg(v) { if (!v.v3 || !v.v3.img) return null; let im = LP3D_IMG[v.id]; if (!im || im._src !== v.v3.img) { im = new Image(); im.onload = () => draw(); im.src = v.v3.img; im._src = v.v3.img; LP3D_IMG[v.id] = im; } return im; }
        // la scène 3D est construite une fois par séance de navigation (lp3D.ready), puis chaque image n'est qu'un rendu
        let lp3D = { id: null, ready: false, drag: null, raf: 0, quick: false, live: false, pk: '' };
        async function lp3DPrep(fresh) {
            await loadThree(); place3D(); const first = !V3; if (!V3) init3D();
            if (fresh || !lp3D.ready || first) { withModel(() => build3DScene()); lp3D.ready = true; } if (first || !V3.dist) { fit3D(); V3.dist *= 1.3; }
        }
        // rend la fenêtre depuis SON point de vue (v.v3 : az, el, dist, cible) ; W = largeur de l'image (petite pendant le geste, grande au lâcher)
        function lp3DRender(v, W) { const el = document.getElementById('view3d'), was = el.style.display; el.style.visibility = 'hidden'; el.style.display = 'block';
            try { const H = Math.max(120, Math.round(W * v.h / Math.max(1, v.w))), R = V3.renderer, cam = V3.camera, keep = { a: cam.aspect, pr: R.getPixelRatio() }, P = v.v3;
                R.setPixelRatio(1); R.setSize(W, H, false); cam.aspect = W / H; R.setClearColor(0xffffff);
                const ce = Math.cos(P.el), t = new THREE.Vector3(P.tx, P.ty, P.tz); cam.position.set(t.x + P.dist * ce * Math.sin(P.az), t.y + P.dist * ce * Math.cos(P.az), t.z + P.dist * Math.sin(P.el)); cam.near = P.dist / 1000; cam.far = P.dist * 100 + V3.R * 10; cam.updateProjectionMatrix(); cam.lookAt(t);
                const kc = V3.cut, pv = V3.pinMesh ? V3.pinMesh.visible : null; V3.noPin = true; if (V3.pinMesh) V3.pinMesh.visible = false; V3.cut = P.cut || null; v3CutCaps(); R.clippingPlanes = v3CutPlanes(); R.render(V3.scene, cam); V3.noPin = false; if (V3.pinMesh && pv !== null) V3.pinMesh.visible = pv; V3.cut = kc; v3CutCaps(); R.clippingPlanes = v3CutPlanes(); P.img = R.domElement.toDataURL(W > 1000 ? 'image/jpeg' : 'image/png', 0.9); R.setClearColor(0x111827); R.setPixelRatio(keep.pr); cam.aspect = keep.a; cam.updateProjectionMatrix();
            } finally { el.style.display = was || 'none'; el.style.visibility = ''; } }
        async function lp3DSnap(v, fromView) {
            updateCommandMessageText('FENÊTRE 3D : calcul de la vue…');
            try { await lp3DPrep(true); } catch (e) { updateCommandMessageText('Vue 3D indisponible : ' + e.message); return; }
            try { if (!v.v3 || fromView || !(v.v3.dist > 0)) v.v3 = { az: V3.az, el: V3.el, dist: V3.dist, tx: V3.target.x, ty: V3.target.y, tz: V3.target.z, cut: V3.cut ? JSON.parse(JSON.stringify(V3.cut)) : undefined };   // départ : le point de vue de la vue 3D
                lp3DRender(v, 1800); } catch (e) { console.error(e); updateCommandMessageText('FENÊTRE 3D : échec (' + e.message + ').'); }
            if (v.v3 && v.v3.img) updateCommandMessageText('FENÊTRE en VUE 3D : double-clic dedans pour la piloter (mêmes gestes qu\'en vue 3D, avec son bandeau d\'affichage). Bouton 3D = retour au plan 2D.');
            draw();
        }
        // piloter la vue d'une fenêtre 3D, directement sur la feuille
        // fenêtre 3D pilotée : la vraie vue 3D (rendu continu, bandeau d'affichage, mêmes gestes de caméra) se pose exactement dans le cadre de la fenêtre
        async function lp3DEnter(v) { try { await lp3DPrep(true); } catch (e) { updateCommandMessageText('Vue 3D indisponible : ' + e.message); return; }
            if (!v.v3 || !(v.v3.dist > 0)) v.v3 = Object.assign(v.v3 || {}, { az: V3.az, el: V3.el, dist: V3.dist, tx: V3.target.x, ty: V3.target.y, tz: V3.target.z });
            const P = v.v3; lp3D.keep = { az: V3.az, el: V3.el, dist: V3.dist, t: V3.target.clone(), cut: V3.cut };
            V3.az = P.az; V3.el = P.el; V3.dist = P.dist; V3.target.set(P.tx, P.ty, P.tz); V3.cut = P.cut || null; V3.anim = null; try { v3CutCaps(); } catch (e) {}
            lp3D.id = v.id; lp3D.live = true; lp3D.pk = ''; lpSelId = v.id;
            const el = document.getElementById('view3d'); el.classList.add('v3-lp'); el.style.display = 'block'; const bd = document.getElementById('v3-band'); bd.classList.add('v3-band-lp'); document.body.appendChild(bd); try { v3Sky(); } catch (e) {} lpPlace3D(v); v3Band(true); draw();
            updateCommandMessageText('FENÊTRE 3D ACTIVE : mêmes gestes qu\'en vue 3D (glisser = tourner, clic droit ou molette enfoncée = déplacer, molette = zoom) et bandeau d\'affichage sous l\'en-tête, comme dans la vue 3D. Échap ou clic hors de la fenêtre pour la figer.'); }
        // recale la vue 3D sur le cadre de la fenêtre (feuille déplacée, zoomée, fenêtre redimensionnée)
        function lpPlace3D(v) { if (!lp3D.live || !V3 || !v) return; const r = lpRect(v), cr = canvas.getBoundingClientRect(), x = Math.round(cr.left + r.x), y = Math.round(cr.top + r.y), w = Math.max(40, Math.round(r.w)), h = Math.max(40, Math.round(r.h)), k = [x, y, w, h].join(',');
            if (k === lp3D.pk) return; const el = document.getElementById('view3d'), sz = lp3D.pk.split(',').slice(2).join(',') !== w + ',' + h; lp3D.pk = k;
            Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
            const v3r = document.getElementById('v3-rose'); if (v3r) Object.assign(v3r.style, { left: 'auto', right: '6px', top: '4px' });
            if (sz) { V3.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); V3.renderer.setSize(w, h); V3.camera.aspect = w / h; V3.camera.updateProjectionMatrix(); }
            // le bandeau d'affichage se pose sous l'en-tête général, sur toute la largeur, exactement comme dans la vue 3D : la fenêtre garde toute sa vue
            const bd = document.getElementById('v3-band'); if (bd && bd.classList.contains('v3-band-lp')) Object.assign(bd.style, { left: cr.left + 'px', top: cr.top + 'px', width: cr.width + 'px' });
            render3D(); }
        function lp3DLeave() { if (!lp3D.id) return; const v = lpVp(lp3D.id), live = lp3D.live; lp3D.id = null; lp3D.drag = null; lp3D.live = false;
            if (live && V3) { if (v && v.v3) Object.assign(v.v3, { az: V3.az, el: V3.el, dist: V3.dist, tx: V3.target.x, ty: V3.target.y, tz: V3.target.z });
                const K = lp3D.keep; if (K) { V3.az = K.az; V3.el = K.el; V3.dist = K.dist; V3.target.copy(K.t); V3.cut = K.cut; } V3.anim = null; try { v3CutCaps(); } catch (e) {}
                const el = document.getElementById('view3d'), bd = document.getElementById('v3-band'); if (bd && bd.classList.contains('v3-band-lp')) { bd.classList.remove('v3-band-lp'); ['width', 'left', 'top'].forEach(k => { bd.style[k] = ''; }); const lab = document.getElementById('v3-labels'); el.insertBefore(bd, lab ? lab.nextSibling : el.firstChild); } el.style.display = 'none'; el.classList.remove('v3-lp'); const v3r = document.getElementById('v3-rose'); if (v3r) v3r.style.right = '14px'; }
            if (v && v.v3) { lp3DRender(v, 1800); } updateCommandMessageText('FENÊTRE 3D figée à ce point de vue.'); draw(); }
        function lp3DSchedule(v, W) { if (lp3D.raf) return; lp3D.raf = requestAnimationFrame(() => { lp3D.raf = 0; try { lp3DRender(v, W); } catch (e) { console.error(e); } draw(); }); }
        function lp3DDown(e, sx, sy) { const v = lpVp(lp3D.id); if (!v || !lpInV(v, sx, sy)) return false; e.preventDefault(); lp3D.drag = { pan: e.shiftKey || e.button === 1, x: sx, y: sy }; canvas.style.cursor = 'grabbing'; return true; }
        function lp3DMove(sx, sy) { const D = lp3D.drag, v = lpVp(lp3D.id); if (!D || !v) return false; const dx = sx - D.x, dy = sy - D.y, P = v.v3; D.x = sx; D.y = sy;
            if (D.pan) { const r = lpRect(v), k = P.dist * 1.1 / Math.max(60, r.h), ca = Math.cos(P.az), sa = Math.sin(P.az), se = Math.sin(P.el);   // déplacement dans le plan de l'écran
                P.tx += (dx * ca - dy * sa * se) * k; P.ty += (-dx * sa - dy * ca * se) * k; P.tz += dy * Math.cos(P.el) * k; }
            else { P.az -= dx * 0.008; P.el = Math.max(-1.55, Math.min(1.55, P.el + dy * 0.008)); }
            lp3DSchedule(v, 700); return true; }
        function lp3DUp() { if (!lp3D.drag) return false; lp3D.drag = null; canvas.style.cursor = ''; const v = lpVp(lp3D.id); if (v) { if (lp3D.raf) { cancelAnimationFrame(lp3D.raf); lp3D.raf = 0; } lp3DRender(v, 1800); draw(); } return true; }
        function lp3DWheel(e, sx, sy) { const v = lpVp(lp3D.id); if (!v || !lpInV(v, sx, sy)) return false; v.v3.dist = Math.max(V3.R * 0.01, Math.min(V3.R * 50, v.v3.dist * (e.deltaY < 0 ? 0.88 : 1.14)));
            lp3DSchedule(v, 900); clearTimeout(lp3D.wt); lp3D.wt = setTimeout(() => { if (lpVp(lp3D.id) === v) { lp3DRender(v, 1800); draw(); } }, 250); return true; }
        function lpButtonAction(v, id, bx, by) {
            if (id === 'name') { askText('Nom de la ' + (lpIsImg(v) ? 'image' : 'fenêtre') + ' (écrit avant l\'échelle ; vide = aucun)', v.title || '', (bx || 100) - 260, (by || 100) + 24, (t) => { v.title = t.trim(); updateCommandMessageText(v.title ? 'Nom : « ' + v.title + ' ».' : 'Nom retiré.'); }); lpSelId = v.id; draw(); return; }
            else if (id === 'lay') { lpVpLayers(v); return; }
            else if (id === 'grid') { v.grid = !v.grid; saveState(); draw(); updateCommandMessageText('FENÊTRE : carroyage ' + (v.grid ? 'affiché (croix tous les ' + nfr(lpGridStep(v), 0) + ' m, coordonnées au bord).' : 'masqué.')); return; }
            else if (id === 'north') { v.north = !v.north; saveState(); draw(); updateCommandMessageText('FENÊTRE : flèche du nord ' + (v.north ? 'affichée (en haut à droite, elle suit la rotation de la vue).' : 'retirée.')); return; }
            else if (id === 'doc') { lpSelId = v.id; docEdit(v); return; }
            else if (id === 'sit') { if (v.locked) { updateCommandMessageText('SITUATION verrouillée (cadenas au-dessus pour la libérer).'); return; } lpSelId = v.id; draw(); sitPanel(v); return; }
            else if (id === 'img') { if (v.locked) { updateCommandMessageText('IMAGE verrouillée (cadenas au-dessus pour la libérer).'); return; } lpSelId = v.id; draw(); lpImgPanel(v); return; }
            else if (id === 'plat') { v.plat = !v.plat; updateCommandMessageText(v.plat ? 'FENÊTRE : plateformes — points cotés sous les plateformes masqués, cote de chaque plateforme écrite.' : 'FENÊTRE : tous les points cotés affichés.'); }
            else if (id === 'v3d') { if (v.v3) { delete v.v3; updateCommandMessageText('FENÊTRE : retour au plan 2D, à l\'échelle ' + lpScaleTxt(v.scale) + '.'); } else lp3DSnap(v); }
            else if (id === 'eye') { lpSelId = v.id; eyeToggle(v); return; }
            else if (id === 'full') { lpSelId = v.id; lpFullToggle(v); return; }
            else if (id === 'lock') { v.locked = !v.locked; updateCommandMessageText((lpIsImg(v) ? 'IMAGE ' : 'FENÊTRE ') + (v.locked ? 'verrouillée : ni déplacement, ni taille, ni échelle, ni cadrage.' : 'déverrouillée.')); }
            else if (id === 'frame') { v.noFrame = !v.noFrame; updateCommandMessageText('Cadre ' + (v.noFrame ? 'masqué (pointillé bleu à l\'écran, rien à l\'impression).' : 'affiché.')); }
            lpSelId = v.id; draw();
        }
        // image brute : cadre tracé puis fichier ; l'image s'ajuste dedans sans déformation
        let lpImgFrame = null;
        /* poser une image dans un cadre existant : UN seul chemin pour l'outil Image, les cadres photo des pièces (double-clic, Momo) et « Ajouter au PC » du rendu */
        function lpPutImage(v, src, name) { if (!v || !src) return null; v.src = src; v.ifit = 'cover'; delete v.iz; delete v.ix; delete v.iy; lpSelId = v.id; try { eyeAfterImport(v); } catch (e) {}
            saveState(); draw(); updateCommandMessageText('IMAGE' + (name ? ' : ' + name : '') + ' posée' + (layoutData.pcCode ? ' sur ' + layoutData.pcCode : '') + (lpPinned(v) ? ' en pleine page' : '') + ' (elle remplit le cadre ; double-clic dedans pour la recadrer ou la zoomer).'); return v; }
        function lpImgLoad(input) {
            const f = input.files && input.files[0]; input.value = ''; const fr = lpImgFrame; lpImgFrame = null; if (!f || !fr) return;
            const rd = new FileReader(); rd.onload = () => {
                const im = new Image(); im.onload = () => {
                    let src = rd.result; const M = 2400, sc = Math.min(1, M / Math.max(im.naturalWidth, im.naturalHeight));
                    if (sc < 1 || f.size > 1.5e6) { const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * sc); cv.height = Math.round(im.naturalHeight * sc); const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height); src = cv.toDataURL('image/jpeg', 0.9); }
                    if (fr.into) { const v0 = layoutData.vps.find(x => x.id === fr.into); if (v0) lpPutImage(v0, src, f.name); return; }
                    const v = { id: 'im' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind: 'img', x: fr.x, y: fr.y, w: fr.w, h: fr.h, src, title: '', noFrame: true };
                    layoutData.vps.push(v); lpSelId = v.id; updateCommandMessageText('IMAGE : ' + f.name + ' posée (' + Math.round(fr.w) + ' × ' + Math.round(fr.h) + ' mm). Glissez pour la déplacer, coins = taille ; boutons au-dessus : nommer, verrouiller, cadre.'); draw();
                }; im.src = rd.result;
            }; rd.readAsDataURL(f);
        }
        // nouvelle fenêtre : cadre tracé, à l'échelle normalisée qui fait tenir ce qu'on regardait sur le plan
        function lpCreateVp(a, b, round) {
            let x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
            if (round) { const R = Math.hypot(b.x - a.x, b.y - a.y); x = a.x - R; y = a.y - R; w = h = 2 * R; }
            if (w < 10 || h < 10) { updateCommandMessageText('FENÊTRE : trop petite (10 mm minimum).'); return; }
            let cx, cy, wMm, hMm; const sv = lpSaved || camera;
            const bb = getShapesBoundingBox(lpModelShapes().filter(s => !isBg(s)));
            if (sv && sv.zoom > 0) { cx = (canvas.width / 2 - sv.x) / sv.zoom; cy = (canvas.height / 2 - sv.y) / sv.zoom; wMm = worldToMm(canvas.width / sv.zoom); hMm = worldToMm(canvas.height / sv.zoom); }
            else if (bb) { cx = bb.centerX; cy = bb.centerY; wMm = worldToMm(bb.maxX - bb.minX) * 1.1; hMm = worldToMm(bb.maxY - bb.minY) * 1.1; }
            else { cx = 0; cy = 0; wMm = w * 100; hMm = h * 100; }
            const need = Math.max(wMm / w, hMm / h), S = LP_SCALES.find(t => t >= need * 0.999) || LP_SCALES[LP_SCALES.length - 1];
            const v = { id: 'vp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), x, y, w, h, cx, cy, scale: S, a: 0, e: 90, round: !!round };
            layoutData.vps.push(v); lpSelId = v.id; lpActiveId = null;
            updateCommandMessageText('FENÊTRE : ' + Math.round(w) + ' × ' + Math.round(h) + ' mm, échelle ' + lpScaleTxt(S) + '. Double-clic dedans pour la régler (molette = échelle, clic molette = cadrer) ; tapez 200 + Entrée pour 1:200 ; Suppr la retire.');
        }
        function lpSetScale(v, S) { if (!(S > 0) || !v || lpFlat(v)) return; if (v.locked) { updateCommandMessageText('FENÊTRE verrouillée : déverrouillez-la (bouton cadenas) pour changer l\'échelle.'); return; } v.scale = S; if (v.id === lpActiveId) lpApplyCam(v); updateCommandMessageText('FENÊTRE : échelle ' + lpScaleTxt(S) + '.'); draw(); }
        function lpAskScale() { const v = lpVp(lpActiveId) || lpVp(lpSelId); if (v && (lpFlat(v) || v.locked)) { lpSetScale(v, 1); return; } if (!v) { updateCommandMessageText('MISE EN PAGE : sélectionnez d\'abord une fenêtre (clic dessus).'); return; }
            const r = lpRect(v); askText('Échelle de la fenêtre : 1 / …', String(v.scale), r.x + 10, Math.max(10, r.y + 10), (t) => { const S = parseFloat(String(t).replace(',', '.').replace(/^1\s*[:/]\s*/, '')); if (S > 0) lpSetScale(v, S); }); }
        // molette : dans la fenêtre active = échelle suivante (le point sous la souris reste en place) ; ailleurs = zoom de la feuille
        function lpWheel(e, sx, sy) {
            const A = lpVp(lpActiveId);
            if (A && lpInV(A, sx, sy) && A.locked) { updateCommandMessageText('FENÊTRE verrouillée : échelle et cadrage figés.'); return; }
            if (A && lpInV(A, sx, sy)) {
                lpSyncFromCam(A); lpApplyCam(A);
                const wp = screenToWorld(sx, sy); let i = LP_SCALES.findIndex(t => t >= A.scale - 1e-9); if (i < 0) i = LP_SCALES.length - 1;
                if (LP_SCALES[i] !== A.scale && e.deltaY > 0) i--;   // échelle libre : on rejoint la plus proche
                i = Math.max(0, Math.min(LP_SCALES.length - 1, i + (e.deltaY < 0 ? -1 : 1)));
                const S = LP_SCALES[i];
                if (!lpIsOrtho(A)) { const r = lpRect(A), z = lpCam.k / (mmToWorld(1) * S); A.cx = (r.x + r.w / 2 - sx) / z + wp.x; A.cy = (r.y + r.h / 2 - sy) / z + wp.y; }
                lpSetScale(A, S); return;
            }
            const p = lpToMm(sx, sy), f = e.deltaY < 0 ? 1.15 : 1 / 1.15; lpCam.k = Math.max(0.05, Math.min(80, lpCam.k * f)); lpCam.x = sx - p.x * lpCam.k; lpCam.y = sy - p.y * lpCam.k;
            if (A) lpApplyCam(A); else lpApplyPaperCam(); draw();
        }
        // clic gauche sur la feuille ; renvoie true si le clic est consommé par la mise en page
        function lpMouseDown(e, sx, sy) {
            if (!isDrawing && !lpVpStart) { const hb = lpButtonAt(sx, sy); if (hb) { e.preventDefault(); lpButtonAction(hb.v, hb.b.id, hb.b.x + hb.b.s, hb.b.y); return true; } }
            if (mode === 'lpvpc') { const pm = lpToMm(sx, sy); if (!lpVpStart) { lpVpStart = pm; updateCommandMessageText('FENÊTRE RONDE : cliquez pour le rayon.'); } else { lpCreateVp(lpVpStart, pm, true); lpVpStart = null; setMode('select-box'); } draw(); return true; }
            if (mode === 'lpimg') { const pm = lpToMm(sx, sy); if (!lpVpStart) { lpVpStart = pm; updateCommandMessageText('IMAGE : cliquez le coin opposé du cadre.'); } else {
                    const a = lpVpStart; lpVpStart = null; setMode('select-box'); const w = Math.abs(pm.x - a.x), h = Math.abs(pm.y - a.y);
                    if (w < 5 || h < 5) updateCommandMessageText('IMAGE : cadre trop petit.'); else { lpImgFrame = { x: Math.min(a.x, pm.x), y: Math.min(a.y, pm.y), w, h }; updateCommandMessageText('IMAGE : choisissez le fichier…'); document.getElementById('lp-img-input').click(); } }
                draw(); return true; }
            if (mode === 'lpdoc') { const pm = lpToMm(sx, sy); if (!lpVpStart) { lpVpStart = pm; updateCommandMessageText('TEXTE MIS EN FORME : cliquez le coin opposé du cadre.'); } else {
                    const a = lpVpStart; lpVpStart = null; setMode('select-box'); const w = Math.abs(pm.x - a.x), h = Math.abs(pm.y - a.y);
                    if (w < 10 || h < 10) updateCommandMessageText('TEXTE : cadre trop petit.'); else { const v = { id: 'dc' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind: 'doc', x: Math.min(a.x, pm.x), y: Math.min(a.y, pm.y), w, h, html: '<p></p>', title: '', noFrame: true }; layoutData.vps.push(v); lpSelId = v.id; saveState(); draw(); docEdit(v); } }
                draw(); return true; }
            if (mode === 'lpsit') { const pm = lpToMm(sx, sy); if (!lpVpStart) { lpVpStart = pm; updateCommandMessageText('SITUATION : cliquez le coin opposé du cadre.'); } else {
                    const a = lpVpStart; lpVpStart = null; setMode('select-box'); const w = Math.abs(pm.x - a.x), h = Math.abs(pm.y - a.y);
                    if (w < 10 || h < 10) updateCommandMessageText('SITUATION : cadre trop petit.'); else sitCreate({ x: Math.min(a.x, pm.x), y: Math.min(a.y, pm.y), w, h }); }
                draw(); return true; }
            if (mode === 'lpvp') { const pm = lpToMm(sx, sy); if (!lpVpStart) { lpVpStart = pm; updateCommandMessageText('FENÊTRE : cliquez le coin opposé.'); } else { lpCreateVp(lpVpStart, pm); lpVpStart = null; setMode('select-box'); } draw(); return true; }
            const A = lpVp(lpActiveId);
            if (A) {
                if (lpInV(A, sx, sy)) { if (lpIsOrtho(A)) { if (mode !== 'select-box') updateCommandMessageText('FENÊTRE en vue ' + viewName(A.a || 0, A.e) + ' : consultation seulement (rosace : Dessus pour y dessiner).'); return true; } return false; }
                if (isDrawing || mode !== 'select-box') return true;   // en cours de tracé : on ne quitte pas la fenêtre
                lpLeaveVp();
            }
            if (mode !== 'select-box') return false;   // les outils dessinent sur la feuille
            if (isDrawing) return false;
            const hd = gripAt(sx, sy) ? null : lpHandleAt(sx, sy);
            if (hd) { const v = hd.v; e.preventDefault(); lpSelId = v.id; selectedShapes = []; lpDrag = { id: v.id, kind: 'size', c: hd.c, s: lpToMm(sx, sy), o: { x: v.x, y: v.y, w: v.w, h: v.h } };
                updateCommandMessageText((lpIsImg(v) ? 'IMAGE' : 'FENÊTRE') + ' : glissez pour la redimensionner' + (v.round ? ' (le rayon).' : hd.c >= 4 ? ' (ce bord seulement).' : ' (ce coin).')); draw(); return true; }
            const wp = screenToWorld(sx, sy), hit = findShapeAt(wp.x, wp.y), cc = hit ? null : lpCartCellAt(sx, sy);
            if (cc) { e.preventDefault(); lpSelId = null; selectedShapes = []; lpCartEdit(cc); return true; }
            const v = lpVpAt(sx, sy);
            if (hit || !v || gripAt(sx, sy)) { if (lpSelId) { lpSelId = null; } return false; }   // objets de la feuille : sélection normale
            lpSelId = v.id; selectedShapes = []; const ci = -1;
            if (!v.locked && eyeHit(v, sx, sy)) { eyeDown(v, sx, sy); return true; }   /* le mini-plan de prise de vue se règle à la souris */
            if (!v.locked && lpPinned(v) && lpIsDoc(v)) { updateCommandMessageText('NOTICE : double-clic dans le cadre (ou bouton ✍ au-dessus) pour écrire le texte ; le cadre est fixé à la feuille.'); draw(); return true; }
            if (!v.locked && lpPinned(v) && lpIsImg(v)) { updateCommandMessageText(v.src ? 'IMAGE fixée à la feuille (pièce en pleine page) : double-clic dedans pour la recadrer ou la zoomer.' : 'CADRE PHOTO : double-clic dedans pour importer ' + (v.ph || 'la photo') + '.'); draw(); return true; }
            if (!v.locked && lpPinned(v)) { updateCommandMessageText('FENÊTRE fixée à la feuille (pièce en pleine page) : ni déplacement ni taille. Double-clic dedans pour régler le cadrage ; l\'échelle et la carte se règlent dans son volet.'); draw(); return true; }
            if (v.locked) { updateCommandMessageText((lpIsImg(v) ? 'IMAGE' : 'FENÊTRE') + ' verrouillée (cadenas au-dessus pour la libérer)' + (lpIsImg(v) ? '.' : ' ; double-clic pour dessiner dedans.')); draw(); return true; }
            lpDrag = { id: v.id, kind: ci >= 0 ? 'size' : 'move', c: ci, s: lpToMm(sx, sy), o: { x: v.x, y: v.y, w: v.w, h: v.h } };
            updateCommandMessageText(lpIsSit(v) ? 'SITUATION : glissez pour la déplacer (coins = taille), Suppr pour la retirer ; double-clic dedans pour poser le doigt, déplacer la carte, changer l\'échelle ; bouton ⌖ : adresse, fond, réglages.' : lpIsImg(v) ? 'IMAGE : glissez pour la déplacer (coins = taille), Suppr pour la retirer ; boutons au-dessus : nommer, verrouiller, cadre.' : 'FENÊTRE ' + lpScaleTxt(v.scale) + ' : glissez pour la déplacer (coins = taille), double-clic pour y travailler, tapez 200 + Entrée pour 1:200, Suppr pour la retirer.');
            draw(); return true;
        }
        function lpEnterVp(v) { lpUseModel(); lpActiveId = v.id; lpSelId = null; selectedShapes = []; lpApplyCam(v); }
        function lpLeaveVp() { lpActiveId = null; lpUsePaper(); lpApplyPaperCam(); }
        function lpMouseMoveDrag(sx, sy) {
            const D = lpDrag, v = lpVp(D.id); if (!v) return; if (D.kind === 'eye') { eyeDrag(v, sx, sy); return; }
            const pm = lpToMm(sx, sy), dx = pm.x - D.s.x, dy = pm.y - D.s.y, o = D.o;
            if (D.kind === 'move') { v.x = o.x + dx; v.y = o.y + dy; }
            else if (v.round || D.c === 8) { const cx = o.x + o.w / 2, cy = o.y + o.h / 2, d = Math.max(10, 2 * Math.hypot(pm.x - cx, pm.y - cy)); v.w = v.h = d; v.x = cx - d / 2; v.y = cy - d / 2; }
            else { const c = D.c; let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
                if (c === 0 || c === 3 || c === 7) x0 += dx; if (c === 1 || c === 2 || c === 5) x1 += dx; if (c === 0 || c === 1 || c === 4) y0 += dy; if (c === 2 || c === 3 || c === 6) y1 += dy;
                v.x = Math.min(x0, x1); v.y = Math.min(y0, y1); v.w = Math.max(10, Math.abs(x1 - x0)); v.h = Math.max(10, Math.abs(y1 - y0)); }
        }
        function lpDblClick(sx, sy) {   // true si consommé
            const A = lpVp(lpActiveId);
            if (A && lpInV(A, sx, sy)) return false;
            if (mode !== 'select-box' || isDrawing) return !!A;   // double-clic d'un outil de la feuille (polyligne…) : on le laisse finir
            let v = lpVpAt(sx, sy);
            if (lpIE.id && !(v && v.id === lpIE.id)) { lpIELeave(); return true; }
            if (lpSE.id && !(v && v.id === lpSE.id)) { sitLeave(); return true; }
            if (lpIsSit(v)) { if (lpSE.id !== v.id) sitEnter(v); return true; }
            if (lpIsDoc(v)) { docEdit(v); return true; }   /* notice : le traitement de texte */
            if (lpIsImg(v) && !v.src && /^(PCMI[78]|DP[78])/.test(String(layoutData.pcCode || ''))) { eyeChoose(v); return true; }   /* photo : importer, ou vue aérienne / plan */
            if (lpIsImg(v) && !v.src) { lpImgFrame = { into: v.id }; const inp = document.getElementById('lp-img-input'); if (inp) inp.click(); return true; }   /* cadre photo vide : on choisit le fichier */
            if (lpIsImg(v)) { if (lpIE.id !== v.id) lpIEEnter(v); return true; }
            if (lp3D.id && !(v && v.id === lp3D.id)) { lp3DLeave(); return true; }
            if (v && v.v3) { if (lp3D.id !== v.id) lp3DEnter(v); return true; }
            if (!v && !A) return false;
            if (v) { lpEnterVp(v);
                updateCommandMessageText('FENÊTRE ACTIVE (' + lpScaleTxt(v.scale) + ') : dessinez et modifiez normalement ; molette = échelle normalisée, clic molette = cadrer, rosace = vue ; double-clic sur la feuille ou Échap pour en sortir.'); }
            else { lpLeaveVp(); updateCommandMessageText('MISE EN PAGE : feuille (1 mm = 1 mm).'); }
            draw(); return true;
        }
