        // =====================================================================
        // MISE EN PAGE (PRÉSENTATIONS) : des feuilles (onglets ; format, cartouche… dans le menu ⚙ de chacune) sur lesquelles on trace des fenêtres.
        // Chaque fenêtre montre le plan à une échelle normalisée (1:S), vue de dessus ou une vue de la rosace.
        // Fenêtre active (double-clic, ou clic avec un outil de dessin) : on y dessine normalement, molette = échelle.
        // Papier en mm, origine en haut à gauche ; à l'écran : lpCam (px par mm, décalage).
        // =====================================================================
        const LP_SCALES = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
        let lpDefaults = { paper: 'A1', orient: 'landscape', cartouche: true, margin: 10 };
        try { Object.assign(lpDefaults, JSON.parse(localStorage.getItem('momocad-lp') || '{}')); } catch (e) {}
        const lpNew = () => ({ id: 'lp' + Math.random().toString(36).slice(2, 9), name: '', paper: lpDefaults.paper, orient: lpDefaults.orient, cartouche: lpDefaults.cartouche, cartType: lpDefaults.cartType || undefined, margin: lpDefaults.margin, folds: !!lpDefaults.folds, cart: {}, vps: [], paperShapes: [] });
        let layoutData = lpNew();
        let lpNoFill = false;
        let layoutOn = false, lpCam = { x: 0, y: 0, k: 1 }, lpActiveId = null, lpSelId = null, lpSaved = null, lpInner = false, lpInkFlag = false, lpTyped = '', lpDrag = null, lpVpStart = null;
        const lpVp = (id) => layoutData.vps.find(v => v.id === id) || null;

        // icônes des boutons de volets (traits nets, lisibles à toutes les tailles, à la place des émojis)
        const ICO_P = { trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>', open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', height: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>' };
        const ICO = (k, n) => `<svg width="${n || 16}" height="${n || 16}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block">${ICO_P[k] || ''}</svg>`;
        // ---- PLUSIEURS PRÉSENTATIONS : onglets sur la zone de dessin ; layoutData = la présentation ouverte ----
        let layouts = [layoutData], layoutIdx = 0; const lpHistById = {};
        function lpSync() {   // garde layoutData dans la liste (même s'il a été remplacé), donne un id et un nom à chacune
            if (!layouts.includes(layoutData)) { if (layouts[layoutIdx]) layouts[layoutIdx] = layoutData; else { layouts.push(layoutData); layoutIdx = layouts.length - 1; } }
            layoutIdx = layouts.indexOf(layoutData);
            layouts.forEach(L => { if (!L.id) L.id = 'lp' + Math.random().toString(36).slice(2, 9); if (!L.cart) L.cart = {}; if (!Array.isArray(L.vps)) L.vps = []; });
            return layouts; }
        const lpName = (L, i) => (L && L.name) || (i === 0 ? 'Plan de masse' : 'Présentation ' + (i + 1));
        function lpResetAll(L) { layoutData = L || lpNew(); layouts = [layoutData]; layoutIdx = 0; Object.keys(lpHistById).forEach(k => delete lpHistById[k]); lpPaperHist = { hist: [], step: -1 }; }
        function lpSwitch(i) {
            lpSync(); if (!layouts[i]) return; if (i === layoutIdx) { lpTabsRender(); return; }
            if (lp3D.id) lp3DLeave(); lpIELeave(); sitLeave(); if (lpActiveId) lpLeaveVp(); lpEndCartEdit(true);
            const paper = lpSpace === 'paper'; if (paper) lpUseModel();
            lpHistById[layoutData.id] = lpPaperHist;
            layoutIdx = i; layoutData = layouts[i]; lpPaperHist = lpHistById[layoutData.id] || { hist: [], step: -1 }; try { lpUpgrade(layoutData); } catch (e) {}
            lpSelId = null; lpDrag = null; lpVpStart = null; selectedShapes = [];
            if (paper) lpUsePaper(); if (layoutOn) { lpFit(); lpApplyPaperCam(); }
            lpTabsRender(); if (lpMenuShown()) lpMenuRender();
            updateCommandMessageText('PRÉSENTATION ' + (i + 1) + ' : « ' + lpName(layoutData, i) + ' » — ' + layoutData.paper + ' ' + (layoutData.orient === 'landscape' ? 'paysage' : 'portrait') + ', ' + layoutData.vps.length + ' fenêtre(s).');
            draw(); lpAdvise(layoutData); }
        function lpAdd(copyOf) {
            lpSync(); const src = copyOf || layoutData; let L;
            if (copyOf) { L = JSON.parse(JSON.stringify(Object.assign({}, copyOf, { paperShapes: copyOf === layoutData ? lpPaperShapes() : (copyOf.paperShapes || []) }))); L.name = lpName(copyOf, layouts.indexOf(copyOf)) + ' (copie)'; }
            else { L = lpNew(); ['paper', 'orient', 'cartouche', 'cartType', 'margin', 'folds'].forEach(k => { L[k] = src[k]; }); L.name = 'Présentation ' + (layouts.length + 1); }
            L.id = 'lp' + Math.random().toString(36).slice(2, 9);
            const at = copyOf ? layouts.indexOf(copyOf) + 1 : layouts.length; layouts.splice(at, 0, L); layoutIdx = layouts.indexOf(layoutData);
            lpSwitch(at); return L; }
