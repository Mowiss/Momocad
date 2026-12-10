        // DESSIN DE L'ÉCRAN — boucle de dessin (draw, image d'attente pendant la navigation), ligne de commande, fenêtre des propriétés
        /* mémo d'image : pendant un même dessin, la géométrie ne bouge pas : le modèle fini et les arbres des bois sont calculés une fois au lieu de 15 */
        let FRAME_MEMO = null;
        function draw() { const top = !FRAME_MEMO; if (top) FRAME_MEMO = new Map(); const t0 = performance.now(); clearTimeout(NAV.t); NAV.snap = null;
            try { return drawFrame(); } finally { if (top) { FRAME_MEMO = null; const dt = performance.now() - t0; NAV.ms = NAV.ms ? NAV.ms * 0.6 + dt * 0.4 : dt; NAV.full = true; } } }
        /* navigation fluide (glisser la vue, molette) : si un dessin complet est lent, l'image du dernier dessin est déplacée / agrandie à la volée,
           et le plan est redessiné net dès que la vue s'arrête */
        const NAV = { snap: null, full: false, ms: 0, t: 0 };
        function navDraw() { if (layoutOn || NAV.ms < 14 || !(NAV.snap || NAV.full)) { draw(); return; }
            if (!NAV.snap) return draw();
            const S = NAV.snap, k = camera.zoom / S.z; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.imageSmoothingEnabled = true;
            ctx.drawImage(S.c, camera.x - S.x * k, camera.y - S.y * k, S.c.width * k, S.c.height * k); NAV.full = false;
            clearTimeout(NAV.t); NAV.t = setTimeout(() => draw(), 160); }
        function navBegin() { if (layoutOn || NAV.snap || !NAV.full || NAV.ms < 14) return; const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); NAV.snap = { c, x: camera.x, y: camera.y, z: camera.zoom }; }
        function drawFrame() {
            try { cl2Chip(); } catch (e) {}
            if (layoutOn && !lpInner) { drawLayout(); return; }
            if (lpInner) { if (!lpNoFill) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); } } else
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const vrose = document.getElementById('view-rose'); if (vrose) vrose.style.display = (mode === 'print' || mode === 'preview') ? 'none' : '';
            if (typeof isOrthoView === 'function' && isOrthoView()) { updateRose(); drawOrthoView(ctx); return; }
            drawFullPlan(ctx, true);
            if (mode !== 'print' && mode !== 'preview' && !layoutOn) drawOriginIcon();
            if (batDraw) batDrawCand(ctx);
            if (EC) ecDraw2D(ctx);
            if (SOLAN && SOLAN.show && mode !== 'print') solAnDraw2D(ctx);
            if (mode === 'preview') { const c0 = previewPin || { x: currentX_screen, y: currentY_screen }; drawPreviewSheet(c0.x, c0.y); }
            updateCursorCoords();

            if (mode === 'print') {
                const rect = getPrintRect();
                ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(canvas.width, 0); ctx.lineTo(canvas.width, canvas.height); ctx.lineTo(0, canvas.height); ctx.closePath();
                ctx.rect(currentX_screen + rect.w/2, currentY_screen - rect.h/2, -rect.w, rect.h);
                ctx.fill("evenodd");
                ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
                ctx.strokeRect(currentX_screen - rect.w/2, currentY_screen - rect.h/2, rect.w, rect.h);
                const m = 10; ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 0.5; ctx.setLineDash([4, 4]);
                ctx.strokeRect(currentX_screen - rect.w/2 + m, currentY_screen - rect.h/2 + m, rect.w - 2*m, rect.h - 2*m);
                ctx.setLineDash([]);
                // Silhouette du cartouche (coin bas-droite) pour visualiser la zone réservée
                const P0 = pageDims(), pxPerMm = rect.w / P0.drawW;
                if (printSettings.cartouche) {
                    const cdm = cartDims(P0.pageW, P0.pageH, P0.margin), cWpx = cdm.w * pxPerMm, cHpx = cdm.h * pxPerMm;
                    const innerRight = currentX_screen + rect.w/2, innerBottom = currentY_screen + rect.h/2;
                    ctx.strokeStyle = "rgba(255,200,0,0.7)"; ctx.lineWidth = 1.5;
                    ctx.strokeRect(innerRight - cWpx, innerBottom - cHpx, cWpx, cHpx);
                    ctx.fillStyle = "rgba(255,200,0,0.08)";
                    ctx.fillRect(innerRight - cWpx, innerBottom - cHpx, cWpx, cHpx);
                }
                ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.font = "bold 14px sans-serif";
                ctx.fillText(`${printSettings.paper} ${P0.land ? 'paysage' : 'portrait'} — ${currentPrintScale} → ${printSettings.output === 'pdf' ? 'PDF' : printSettings.output.toUpperCase()}`, currentX_screen, currentY_screen - rect.h/2 - 10);
            }

            if (mode === 'rotate' && rotateCenter && !isPanning) {
                let curA = Math.atan2(currentY - rotateCenter.y, currentX - rotateCenter.x), diff = curA - rotateStartAngle;
                if (typedInput.length > 0) diff = -(parseFloat(typedInput)*Math.PI/180);
                let full = "A= " + (-diff*180/Math.PI).toFixed(1) + "°";   // affiché en sens trigonométrique
                let cs = worldToScreen(rotateCenter.x, rotateCenter.y), ms = worldToScreen(currentX, currentY);
                ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(cs.x, cs.y); ctx.lineTo(ms.x, ms.y); ctx.stroke(); ctx.setLineDash([]);
                ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(cs.x, cs.y, 5, 0, Math.PI*2); ctx.fill();
                ctx.font = "bold 12px Arial"; let meas = ctx.measureText(full);
                ctx.fillStyle = "rgba(30,30,30,0.9)"; ctx.fillRect(ms.x+15, ms.y+15, meas.width+10, 22);
                ctx.fillStyle = '#ffffff'; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(full, ms.x+20, ms.y+26);
            }

            if (isScaleMode() && scaleCenter && !isPanning) {
                let d2 = Math.hypot(currentX - scaleCenter.x, currentY - scaleCenter.y);
                let f = (scaleRefDist > 0.0001) ? d2 / scaleRefDist : 1;
                let full = "×" + f.toFixed(2);
                let cs = worldToScreen(scaleCenter.x, scaleCenter.y), ms = worldToScreen(currentX, currentY);
                ctx.strokeStyle = '#10b981'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(cs.x, cs.y); ctx.lineTo(ms.x, ms.y); ctx.stroke(); ctx.setLineDash([]);
                ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(cs.x, cs.y, 5, 0, Math.PI*2); ctx.fill();
                ctx.font = "bold 12px Arial"; let meas = ctx.measureText(full);
                ctx.fillStyle = "rgba(30,30,30,0.9)"; ctx.fillRect(ms.x+15, ms.y+15, meas.width+10, 22);
                ctx.fillStyle = '#ffffff'; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(full, ms.x+20, ms.y+26);
            }

            // paroi en cours : longueur du tronçon (comme pour les droites)
            if (mode === 'wall' && wallTool && wallStart && wallArc && !isPanning) {   /* paroi en arc : aperçu en pointillés par le point de passage */
                const cur = { x: currentX, y: currentY }, A = wallArc.mid ? wallArcPts(wallStart, wallArc.mid, cur) : null; ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = '#bef264'; ctx.lineWidth = 2; ctx.beginPath(); const s0 = worldToScreen(wallStart.x, wallStart.y); ctx.moveTo(s0.x, s0.y);
                (A ? A.pts : [cur]).forEach(q => { const s = worldToScreen(q.x, q.y); ctx.lineTo(s.x, s.y); }); ctx.stroke(); if (wallArc.mid) { const m = worldToScreen(wallArc.mid.x, wallArc.mid.y); ctx.setLineDash([]); ctx.fillStyle = '#bef264'; ctx.beginPath(); ctx.arc(m.x, m.y, 4, 0, 7); ctx.fill(); } ctx.restore(); }
            if (mode === 'wall' && wallTool && wallStart && !isPanning) {
                const cur = wallTarget(currentX, currentY, shiftHeld), dist = Math.hypot(cur.x - wallStart.x, cur.y - wallStart.y);
                const full = 'L=' + (typedInput.length > 0 ? typedInput + '_ ' + currentUnit : calculateRealDistance(dist)) + '  (' + wallThick(wallTool) + ' mm)';
                const p = worldToScreen(currentX, currentY); ctx.font = "bold 12px Arial"; const meas = ctx.measureText(full);
                ctx.fillStyle = "rgba(30,30,30,0.9)"; ctx.fillRect(p.x + 15, p.y + 15, meas.width + 10, 22); ctx.fillStyle = '#ffffff'; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(full, p.x + 20, p.y + 26);
            }
            if (isDrawing && !isPanning && (mode === 'line' || mode === 'rect' || mode === 'circle' || isPolyMode() || mode === 'arc')) {
                let full = "";
                if (mode === 'arc') {
                    if (arcStep === 1) { let dist = Math.hypot(currentX - arcCenter.x, currentY - arcCenter.y); full = "R= " + (typedInput.length > 0 ? typedInput + "_ " + currentUnit : calculateRealDistance(dist)); }
                    else if (arcStep === 2) { let diffA = (arcLastA === null ? 0 : arcAcc) * 180 / Math.PI; if (typedInput.length > 0) diffA = parseFloat(typedInput); full = "A= " + diffA.toFixed(1) + "°"; }
                } else if (mode === 'rect') {
                    // Aide dédiée rectangle : largeur ⬌ × hauteur ⬍
                    let wWorld, hWorld;
                    if (rectDimStep === 1) {
                        wWorld = rectWidthVal;
                        hWorld = (typedInput.length > 0 && !isNaN(parseFloat(typedInput))) ? (parseFloat(typedInput)/unitsPerSquare)*GRID_SIZE : Math.abs(currentY - startY);
                    } else {
                        wWorld = (typedInput.length > 0 && !isNaN(parseFloat(typedInput))) ? (parseFloat(typedInput)/unitsPerSquare)*GRID_SIZE : Math.abs(currentX - startX);
                        hWorld = Math.abs(currentY - startY);
                    }
                    full = "⬌ " + calculateRealDistance(wWorld) + "  ⬍ " + calculateRealDistance(hWorld);
                } else {
                    let lp = isPolyMode() && currentPolygon.length > 0 ? currentPolygon[currentPolygon.length-1] : {x:startX, y:startY};
                    let dist = Math.hypot(currentX-lp.x, currentY-lp.y);
                    if (typedInput.length > 0) full = (mode === 'circle' ? "R=" : "L=") + typedInput + "_ " + currentUnit;
                    else full = (mode === 'circle' ? "R=" : "L=") + calculateRealDistance(dist);
                }
                if (full !== "") { let p = worldToScreen(currentX, currentY); ctx.font = "bold 12px Arial"; let meas = ctx.measureText(full); ctx.fillStyle = "rgba(30,30,30,0.9)"; ctx.fillRect(p.x+15, p.y+15, meas.width+10, 22); ctx.fillStyle = '#ffffff'; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(full, p.x+20, p.y+26); }
            }

            try { mailLegendDraw(ctx); } catch (e) {}
            updatePropertiesPopup();
            updateCommandMessage();
            updateGroupButtons(); updateTitle();
        }

        function updateCommandMessage() {
            let msg = "Prêt.";
            if (mode === 'select-box' && selectedShapes.length > 0 && moveTypedX !== null) msg = "DÉPLACER : ΔX = " + fmtLen(moveTypedX) + "  →  ΔY = " + (typedInput || "…") + " " + currentUnit + " puis [Espace].";
            else if (mode === 'select-box' && selectedShapes.length > 0 && typedInput.length > 0) msg = "DÉPLACER : ΔX = " + typedInput + " " + currentUnit + " puis [Espace] pour ΔY (ou [Entrée] = horizontal seul)" + (selectedShapes.some(isBg) ? " — ou [%] : opacité " + typedInput + " %." : ".");
            else if (mode === 'select-box' && selectedShapes.length > 0) msg = `${selectedShapes.length} objet(s) sélectionné(s). — Déplacer : tapez ΔX [Espace] ΔY [Espace] (${currentUnit})` + (selectedShapes.some(isBg) ? " | Opacité : XX%" : "") + " | Paramétrer ? [Y/N]";
            else if (mode === 'select-box') msg = selectedShapes.length > 0 ? `${selectedShapes.length} objet(s) sélectionné(s). — Paramétrer la sélection ? [Y/N]` : "SÉLECTION : chaque clic ajoute un objet, recliquer le retire — clic, clic dans le vide = fenêtre — bouton maintenu en glissant = lasso — Échap vide la sélection.";
            else if (mode === 'line') msg = isDrawing ? "LIGNE : Spécifiez le point suivant (distance + Espace)." : "LIGNE : Spécifiez le premier point.";
            else if (mode === 'rect') {
                if (!isDrawing) msg = "RECTANGLE : Spécifiez le premier coin.";
                else if (rectDimStep === 0) msg = "RECTANGLE : coin opposé, ou ⬌ largeur" + (typedInput ? " = " + typedInput + " " + currentUnit : "") + " puis [Espace].";
                else msg = "RECTANGLE : ⬌ " + calculateRealDistance(rectWidthVal) + "  →  ⬍ hauteur" + (typedInput ? " = " + typedInput + " " + currentUnit : "") + " puis [Espace].";
            }
            else if (mode === 'circle') msg = isDrawing ? "CERCLE : Spécifiez le rayon (valeur + Espace)." : "CERCLE : Spécifiez le centre.";
            else if (mode === 'arc') { if (arcStep === 0) msg = "ARC : Spécifiez le centre."; else if (arcStep === 1) msg = "ARC : Spécifiez le rayon et le point de départ."; else msg = "ARC : Spécifiez l'angle de fin (valeur + Espace)."; }
            else if (mode === 'vrd-pan') msg = 'PANNEAU ' + signCur.c + ' (' + (SIGNS[signCur.c] || {}).n + ') : ' + (signA ? 'clique le côté vers lequel il regarde — clic droit = reprendre le pied.' : 'clique son pied (accroche possible), puis le côté qu\'il regarde ; Échap pour finir.');
            else if (isPolyMode() && revDraw) msg = 'REVÊTEMENT (' + (REV[revDraw] || REV.ENR).n.toLowerCase() + ') : ' + (isDrawing ? 'point suivant du contour — clic droit = retirer le dernier, clic sur le 1er point ou double-clic = fermer.' : 'cliquez le premier point du contour.');
            else if (mode === 'pline' && bordDraw) msg = 'BORDURE ' + bordDraw.t + ' : ' + (isDrawing ? 'point suivant (ou longueur + Espace) — clic droit = retirer le dernier, Espace / double-clic = terminer, clic sur le 1er point = îlot fermé.' : 'cliquez le premier point de la ligne de bordure.');
            else if (mode === 'pline' && trenchDraw && trenchDraw.net) msg = 'RÉSEAU ' + trenchDraw.net + ' (' + (NET[trenchDraw.net] || {}).n + ') : ' + (isDrawing ? 'sommet suivant' + (trenchDraw.grav !== false ? ', vers l\'aval' : '') + ' (ou longueur + Espace) — clic droit = retirer le dernier, Espace / double-clic = terminer, Entrée = terminer et quitter.' : 'cliquez le premier sommet' + (trenchDraw.grav !== false ? ', à l\'amont.' : '.'));
            else if (mode === 'pline' && trenchDraw) msg = 'TRANCHÉE « ' + (trenchDraw.name || 'nouvelle') + ' » (' + trM(trenchDraw.W) + ' × ' + trM(trenchDraw.H) + ' ' + LUN() + ') : ' + (isDrawing ? 'sommet suivant, vers l\'aval (ou longueur + Espace) — Espace / double-clic = terminer, Entrée = terminer et quitter.' : 'cliquez le premier sommet, à l\'amont.');
            else if (mode === 'pline' && batDraw) msg = 'BÂTIMENT EXISTANT : ' + (isDrawing ? 'coin suivant — Espace / double-clic = terminer (le contour se ferme tout seul).' : 'cliquez dans un bâtiment (contour fermé du dessin, bâtiment ou zone hachurée du plan PDF), ou cliquez son premier coin pour le tracer.');
            else if (mode === 'recoupe') msg = rcpMsg();
            else if (mode === 'pline' && ctDraw) msg = (ctDraw === 'bar' ? 'BAR' : 'PLAN DE TRAVAIL') + ' : ' + (isDrawing ? 'angle suivant — Espace / double-clic = terminer.' : 'cliquez le début, le long du mur (tracé = ' + ({ gauche: 'face gauche', axe: 'axe', droite: 'face droite' }[ctOpt[ctDraw].just]) + ').');
            else if (mode === 'pline' && stair2Draw) msg = 'ESCALIER D\'ÉTAGE : ' + (isDrawing ? 'sommet suivant (un palier à chaque angle) — Espace / double-clic = terminer.' : 'cliquez le pied de l\'escalier, puis tracez vers le haut (par ' + (st2Opt.just === 'axe' ? 'l\'axe' : 'la ' + st2Opt.just) + ').');
            else if (mode === 'pline' && brkDraw) msg = 'LIGNE DE RUPTURE : ' + (isDrawing ? 'sommet suivant, de préférence sur un point coté — Espace / double-clic = terminer.' : 'cliquez le premier sommet (accroché sur un point coté).');
            else if (mode === 'pline') msg = 'POLYLIGNE : ' + (isDrawing ? 'point suivant (ou longueur + Espace) — clic droit = retirer le dernier point, Espace / Échap / double-clic = terminer, clic sur le 1er point = fermer.' : 'cliquez le premier point.');
            else if (mode === 'pen') msg = 'PLUME : ' + (penPts.length ? 'clic = point anguleux, cliquer-glisser = point courbe — Espace / Échap / double-clic = terminer, clic sur le 1er point = fermer.' : 'cliquez (ou cliquez-glissez) le premier point.');
            else if (mode === 'lpvp') msg = 'FENÊTRE : ' + (lpVpStart ? 'cliquez le coin opposé.' : 'cliquez le 1er coin sur la feuille.');
            else if (mode === 'lpvpc') msg = 'FENÊTRE RONDE : ' + (lpVpStart ? 'cliquez pour le rayon.' : 'cliquez le centre sur la feuille.');
            else if (mode === 'lpsit') msg = 'SITUATION : ' + (lpVpStart ? 'cliquez le coin opposé du cadre.' : 'cliquez le 1er coin du cadre de la carte (elle se centre sur le projet, doigt posé dessus).');
            else if (mode === 'lpdoc') msg = 'TEXTE MIS EN FORME : ' + (lpVpStart ? 'cliquez le coin opposé du cadre.' : 'cliquez le 1er coin du cadre sur la feuille.');
            else if (mode === 'lpimg') msg = 'IMAGE : ' + (lpVpStart ? 'cliquez le coin opposé du cadre.' : 'cliquez le 1er coin du cadre, puis choisissez l\'image.');
            else if (mode === 'mirror') msg = 'COPIE MIROIR (' + selectedShapes.length + ' objet(s)) : ' + (!mirrorA ? 'cliquez le 1er point de l\'axe.' : !mirrorB ? 'cliquez le 2e point de l\'axe (Maj / ortho = axe H ou V).' : 'Espace = copie miroir (garde l\'original) · Suppr = miroir sans l\'original · Échap = annuler.');
            else if (mode === 'paintzone' && brushTool) msg = 'PEINDRE — zone : cliquez dans un contour fermé pour le peindre, ou dans une zone peinte pour la repeindre ; Échap pour finir.';
            else if (isPolyMode() && brushPolyDraw && brushTool) msg = 'PINCEAU — polygone : ' + (isDrawing ? 'sommet suivant — recliquez le 1er point ou double-clic pour peindre la zone ; Échap annule.' : 'cliquez le 1er sommet de la zone à peindre ; Échap pour finir.');
            else if (isPolyMode() && boisDraw) msg = 'ZONE BOISÉE : ' + (isDrawing ? 'point suivant du contour — clic sur le 1er point ou double-clic pour fermer.' : 'cliquez le premier point du contour du bois.');
            else if (isPolyMode() && waterDraw) msg = 'NIVEAU D\'EAU : ' + (isDrawing ? 'point suivant du contour — clic sur le 1er point ou double-clic pour fermer.' : 'cliquez le premier point du contour de la zone d\'eau.');
            else if (isPolyMode()) msg = 'POLYGONE : ' + (isDrawing ? "Spécifiez le point suivant (clic sur le 1er point ou double-clic pour fermer ; clic droit = retirer le dernier point)." : "Spécifiez le point de départ du contour.");
            else if (mode === 'stamp' && stamp) msg = 'BLOC ' + stamp.b.name + ' : ×' + nfr(stamp.sc, 2) + ' · ' + (((Math.round(stamp.rot * 180 / Math.PI) % 360) + 360) % 360) + '° — clic = poser · Maj+molette = taille · Ctrl+molette = rotation (15°) · Échap pour finir.';
            else if (mode === 'wall' && wallTool) msg = 'PAROI ' + wallTool.name + ' ' + wallThick(wallTool) + ' mm, tracé = ' + ({ gauche: 'face gauche', axe: 'axe', droite: 'face droite' }[wallTool.align] || 'face gauche') + ' : ' + (!wallStart ? (typedInput ? 'épaisseur = ' + typedInput + ' mm + Espace' : 'cliquez le début — ou tapez une épaisseur (mm) + Espace ; Tab inverse le côté.') : wallArc ? (wallArc.mid ? 'ARC : cliquez la fin de l\'arc (A = revenir au droit).' : 'ARC : cliquez un point de passage de l\'arc, puis sa fin (A = revenir au droit).') : 'cliquez la fin, ou tapez la longueur' + (typedInput ? ' = ' + typedInput + ' ' + currentUnit : '') + ' + Espace — A = tronçon en arc — les parois s\'enchaînent, Échap pour finir.');
            else if (mode === 'stretch') msg = !stretchWin ? (!stretchA ? 'ÉTIRER : cliquez le 1er coin de la fenêtre (entourez les sommets à déplacer).' : 'ÉTIRER : cliquez le 2e coin de la fenêtre.') : !stretchBase ? 'ÉTIRER : ' + selectedShapes.length + ' objet(s) touché(s). Cliquez le point de base.' : 'ÉTIRER : cliquez la destination, ou tapez une distance' + (typedInput ? ' = ' + typedInput + ' ' + currentUnit : '') + ' puis Entrée (Maj = ortho).';
            else if (mode === 'fillet') msg = !filletA ? 'ARRONDIR : cliquez la 1re droite (côté à garder).' : !filletB ? 'ARRONDIR : cliquez la 2e droite (côté à garder).' : 'ARRONDIR : R = ' + (typedInput || '…') + ' ' + currentUnit + ' puis [Espace]' + (filletR !== null && !typedInput ? ' (Espace seul : ' + String(filletR).replace('.', ',') + ')' : '') + ' — 0 = angle vif.';
            else if (mode === 'opening') msg = !openA ? 'OUVERTURE : cliquez sur le mur le début de l\'ouverture (les accroches aident : angle, milieu, extrémité…).' : 'OUVERTURE : tapez la largeur' + (typedInput ? ' = ' + typedInput.replace('.', ',') + ' ' + currentUnit : ' (dernière : ' + String(openLast.w).replace('.', ',') + ' m)') + ' + Espace — la souris choisit le côté — ou cliquez la fin le long du mur.';
            else if (mode === 'bool') msg = BOOL_NAMES[boolKind] + ' : ' + (!boolA ? 'cliquez le 1er volume' + (boolKind === 'sub' ? ' (celui que l\'on garde)' : '') + '.' : 'cliquez le 2e volume' + (boolKind === 'sub' ? ' (celui que l\'on retire)' : '') + '.') + ' Échap pour annuler.';
            else if (mode === 'elevate') msg = 'ÉLEVER : cliquez l\'objet à monter ou descendre (ou sélectionnez-les avant de lancer l\'outil).';
            else if (mode === 'stack') msg = !stackObjs ? 'POSER SUR : cliquez l\'objet à poser (ou sélectionnez-les avant).' : 'POSER SUR (' + stackObjs.length + ' objet(s)) : cliquez le support — un volume, une plateforme, un objet coté, ou le terrain.';
            else if (mode === 'tilt') msg = 'INCLINER : cliquez le volume à incliner (angles autour de X et Y dans la fenêtre Y).';
            else if (mode === 'revolve') msg = !revProf ? 'RÉVOLUTION : cliquez le profil (forme fermée : demi-coupe en vraie grandeur, hauteur vers le haut du plan).' : !revAxis ? 'RÉVOLUTION : cliquez un point de l\'axe de rotation (verticale de la coupe, à gauche ou à droite du profil).' : 'RÉVOLUTION : cliquez où poser le volume sur le plan (centre).';
            else if (mode === 'sweep') msg = 'BALAYAGE : cliquez le tracé (droite, polyligne, arc, cercle) — profil ' + sweepPreset(lastSweepPreset)[1] + ', modifiable ensuite avec Y.';
            else if (mode === 'sweeppick') msg = 'BALAYAGE : cliquez la forme fermée qui sert de profil (section dessinée en vraie grandeur). Échap pour annuler.';
            else if (mode === 'extrude') msg = 'EXTRUDER : cliquez un rectangle, une polyligne fermée ou un cercle (ou sélectionnez-les avant).';
            else if (mode === 'pierce') msg = !pierceTarget ? 'PERCER : cliquez le volume à percer (pavé, extrusion, cylindre, volume soudé, maillage).' : 'PERCER : cliquez la forme fermée à évider de part en part (elle devient un trou). Échap pour finir.';
            else if (mode === 'bmplace' && bmPlace) msg = 'FOND DE CARTE (' + bmPlace.P.code + ') : ' + (bmPlace.loading ? 'chargement de la carte… ' : '') + 'rayon ' + (typedInput ? typedInput + ' m [Espace]' : bmPlace.R.toLocaleString('fr-FR') + ' m (tapez une valeur + Espace)') + ' — déplacez le cercle clair et cliquez pour l\'implanter. Échap pour quitter.';
            else if (mode === 'cubpick') msg = "CUBATURES : cliquez dans la forme qui deviendra une plateforme (polyligne fermée, hachure ou cercle), puis donnez sa cote. Échap pour annuler.";
            else if (mode === 'profile') msg = profileAxis.length ? "PROFIL EN LONG : point suivant de l'axe — [Espace] ou double-clic pour calculer (" + profileAxis.length + " point(s))." : "PROFIL EN LONG : 1er point de l'axe.";
            else if (mode === 'slope') msg = slopeP1 ? "PENTE : 2e point (la flèche indique le sens de la descente)." : "PENTE : 1er point (sur un point coté, un trait 3D ou la surface du terrain).";
            else if (mode === 'topo') {
                if (typedInput) msg = "POINT TOPO : altitude = " + typedInput + " m puis [Espace].";
                else if (lastTopo && shapes.includes(lastTopo)) msg = "POINT TOPO : posé" + (hasZ(lastTopo.z) ? " à Z " + fmtZ(lastTopo.z) + " m" : " sans altitude") + " — tapez l'altitude + [Espace] pour la changer, ou cliquez le point suivant.";
                else msg = "POINT TOPO : cliquez pour poser un point (Z repris du point accroché), puis tapez son altitude + [Espace].";
            }
            else if (mode === 'gridcal') msg = !gcal || !gcal.s ? 'CALER SUR 2 CROIX : cliquez sur le fond (plan PDF ou image) à caler.' : 'CALER SUR 2 CROIX : cliquez la ' + (gcal.P.length ? '2e croix, loin de la 1re (à l\'autre bout du plan)' : '1re croix du quadrillage') + ' — les croix lues dans le PDF sont entourées en vert et aimantent le clic. Échap pour arrêter.';
            else if (mode === 'calibrate') {
                if (!calTarget) msg = "CALIBRER : cliquez sur le fond perso à mettre à l'échelle.";
                else if (!calP1) msg = "CALIBRER : 1er point d'une longueur connue sur l'image (ex. une cote, un bord de bâtiment).";
                else if (!calP2) msg = "CALIBRER : 2e point de la longueur connue.";
                else msg = "CALIBRER : distance réelle entre les 2 points = " + (typedInput || "…") + " " + currentUnit + " puis [Espace].";
            }
            else if (isDimMode()) {
                const nm = (mode === 'dim-ortho' ? 'COTE ORTHO' : 'COTE LIBRE') + ' [' + DIM_CHAIN_LABEL[dimChain] + ']';
                if (dimStep === 0) msg = typedInput ? nm + " : type " + typedInput + " (" + ({ '0': 'simple', '1': 'cumulée', '2': 'successive' }[typedInput] || '?') + ") — VALIDEZ avec [Espace] pour appliquer ce mode."
                                                    : nm + " : 1er point — ou changez de mode : tapez 1 = cumulée, 2 = successive, 0 = simple, puis VALIDEZ avec [Espace].";
                else if (dimStep === 1) msg = nm + " : 2e point.";
                else if (dimStep === 2) msg = nm + " : position de la ligne de cote.";
                else msg = nm + " : point suivant (" + (dimChain === 'cumul' ? "depuis le 1er point" : "depuis le dernier point") + ") — [Espace] ou [Échap] pour terminer.";
            }
            else if (mode === 'dim-angle') { if (dimAngleStep === 0) msg = "ANGLE : Cliquez sur la 1ère droite (D1)."; else if (dimAngleStep === 1) msg = "ANGLE : Cliquez sur la 2ème droite (D2)."; else msg = "ANGLE : Cliquez pour poser l'arc de cotation."; }
            else if (mode === 'move') {
                if (selectedShapes.length === 0) msg = "DÉPLACER : Cliquez sur un objet.";
                else if (moveTypedX !== null) msg = "DÉPLACER : ΔX = " + fmtLen(moveTypedX) + "  →  ΔY = " + (typedInput || "…") + " " + currentUnit + " puis [Espace].";
                else if (typedInput.length > 0) msg = "DÉPLACER : ΔX = " + typedInput + " " + currentUnit + " puis [Espace] pour ΔY.";
                else if (!moveBasePoint) msg = "DÉPLACER : Point de base, ou tapez ΔX [Espace] ΔY [Espace] (" + currentUnit + ").";
                else msg = "DÉPLACER : Point de destination.";
            }
            else if (mode === 'rotate') { if (selectedShapes.length === 0) msg = "ROTATION : Cliquez sur un objet."; else if (!rotateCenter) msg = "ROTATION : Point de base (centre de rotation)."; else msg = "ROTATION : Angle de rotation (valeur + Espace)."; }
            else if (isScaleMode()) {
                const lbl = mode === 'scale-up' ? "ÉCHELLE" : "RÉDUIRE";
                if (selectedShapes.length === 0) msg = lbl + " : Sélectionnez des éléments (ou cliquez un objet).";
                else if (!scaleCenter) msg = lbl + " : tapez le facteur" + (typedInput ? " = " + typedInput.replace('.', ',') : " (2 = double, 0,5 = moitié, /4 = divisé par 4)") + " + Espace, ou cliquez le point de base.";
                else msg = lbl + " : 2e point pour définir le facteur (ou le facteur + Espace).";
            }
            else if (mode === 'trim') msg = "AJUSTER : Cliquez sur la portion à supprimer.";
            else if (mode === 'extend') msg = "PROLONGER : Cliquez près de l'extrémité à étendre.";
            else if (mode === 'offset') { if (!typedInput || isNaN(parseFloat(typedInput))) msg = "DÉCALER : Distance de décalage (valeur + Espace)."; else if (!offsetTarget) msg = `DÉCALER (${typedInput} ${currentUnit}) : Sélectionnez l'objet.`; else msg = `DÉCALER (${typedInput} ${currentUnit}) : Cliquez du côté voulu.`; }
            else if (mode === 'paste') msg = "COLLER : Spécifiez le point d'insertion.";
            else if (mode === 'text') msg = "TEXTE : Spécifiez le point d'insertion.";
            else if (mode === 'detail') msg = detailStep === 0 ? "DÉTAIL : Cliquez le point à désigner." : "DÉTAIL : Cliquez pour placer l'étiquette.";
            else if (mode === 'hatch') msg = "HACHURES : Cliquez à l'intérieur d'une zone fermée par des traits (re-cliquez dans une hachure pour la retirer).";
            else if (mode === 'print') msg = "IMPRESSION " + printSettings.paper + " → " + (printSettings.output === 'pdf' ? 'PDF' : printSettings.output.toUpperCase()) + " : ESPACE (pivoter) | MOLETTE (échelle) | CLIC (générer) | réglages : bouton ⛯.";
            else if (mode === 'preview') msg = "APERÇU " + (previewPin ? "(page figée)" : "(la page suit la souris)") + " : MOLETTE (échelle) | ESPACE (pivoter) | CLIC (" + (previewPin ? "libérer" : "figer") + " la page) | ENTRÉE (imprimer) | ÉCHAP (quitter).";
            msg = t2Message(msg);
            if (flashMsg && Date.now() < flashUntil) msg = flashMsg;
            if (cmdBuffer) { const a = CMD_ALIASES[cmdBuffer]; msg = 'COMMANDE : ' + cmdBuffer + '  →  ' + (a ? a[1] + ' — [Espace] pour lancer' : Object.keys(CMD_ALIASES).filter(x => x.startsWith(cmdBuffer)).map(x => x + ' = ' + CMD_ALIASES[x][1]).join(' · ') || 'inconnue'); }
            const el = document.getElementById('command-text');
            if (solidTool === 'box' && solidDalle && mode === 'poly') msg = 'DALLE : ' + (isDrawing ? 'sommet suivant (' + currentPolygon.length + ' posé' + (currentPolygon.length > 1 ? 's' : '') + ') ; recliquez le 1er point (ou double-clic) pour fermer le contour.' : 'cliquez le 1er angle du contour, puis les suivants : forme libre (ou sélectionnez d\'abord un contour fermé).') + ' Épaisseur 20 cm, réglable avec Y.';
            else if (solidTool === 'roof' && mode === 'poly') msg = 'TOITURE : ' + (isDrawing ? 'sommet ' + (currentPolygon.length + 1) + ' — autant de sommets que le bâtiment en a ; recliquez le 1er point pour refermer. Accroche aux angles et aux faces des murs.' : 'cliquez le 1er angle du contour (forme libre, autant de côtés qu\'il faut), ou sélectionnez d\'abord le contour du bâtiment.') + ' Ensuite : terrasse, 1 pan, 2 pans ou pans multiples.';
            else if (solidTool && (mode === 'rect' || mode === 'circle' || mode === 'line')) msg = msg.replace(/^(RECTANGLE|CERCLE|LIGNE)/, SOLID_NAMES[solidTool].toUpperCase()) + (solidTool === 'sphere' ? '' : solidTool === 'roof' ? ' — ensuite : 1 ou 2 pans, égout et faîtage.' : ' — la hauteur se tape ensuite.');
            if (el) el.textContent = msg;
        }

        function updatePropertiesPopup() {
            const popup = document.getElementById('properties-popup'), content = document.getElementById('prop-popup-content'), title = document.getElementById('prop-popup-title');
            if (!popup || !content || !title) return; // garde-fou : ne jamais casser draw()
            spFollowSel();
            if (selectedShapes.length === 0) { popup.classList.add('hidden'); return; }
            popup.classList.remove('hidden');
            title.textContent = selectedShapes.length === 1 ? 'Propriétés de l\'objet' : `Sélection multiple (${selectedShapes.length})`;
            let totalLength = 0, totalArea = 0, radius = 0;
            const distFactor = unitsPerSquare / GRID_SIZE, areaFactor = distFactor * distFactor;
            selectedShapes.forEach(s => {
                if (s.type === 'line') { totalLength += Math.hypot(s.x2 - s.x1, s.y2 - s.y1) * distFactor; }
                else if (s.type === 'dim') { const g = dimGeom(s); if (g) totalLength += g.dist * distFactor; }
                else if (s.type === 'circle') { let r = s.r * distFactor; radius = r; totalLength += 2 * Math.PI * r; totalArea += Math.PI * r * r; }
                else if (s.type === 'arc') { let r = s.r * distFactor; radius = r; let dAngle = s.endAngle - s.startAngle; if (dAngle < 0) dAngle += 2 * Math.PI; totalLength += r * dAngle; }
                else if (s.type === 'hatch') { totalArea += hatchArea(s) * areaFactor; }
                else if (s.type === 'poly') { let pLen = 0; for (let i = 0; i < polyEdges(s); i++) { const q = s.points[(i + 1) % s.points.length]; pLen += Math.hypot(q.x - s.points[i].x, q.y - s.points[i].y); } totalLength += pLen * distFactor; if (!s.open && s.points.length > 2) { let area = 0; for (let i = 0; i < s.points.length; i++) { let j = (i + 1) % s.points.length; area += s.points[i].x * s.points[j].y; area -= s.points[j].x * s.points[i].y; } totalArea += Math.abs(area / 2) * areaFactor; } }
            });
            let html = '';
            const fmt = (val) => fmtLen(val);
            const fmtArea = (val) => fmtSurface(val);
            if (selectedShapes.length === 1 && (selectedShapes[0].type === 'circle' || selectedShapes[0].type === 'arc')) html += `<div class="flex justify-between items-center"><span>Rayon:</span> <span class="font-mono text-cyan-300 ml-4 font-bold">${fmt(radius)}</span></div>`;
            if (selectedShapes.length === 1 && selectedShapes[0].type === 'dim-angle') {
                const s = selectedShapes[0];
                const a1 = Math.atan2(s.p1.y - s.vertex.y, s.p1.x - s.vertex.x);
                const a2 = Math.atan2(s.p2.y - s.vertex.y, s.p2.x - s.vertex.x);
                let diff = Math.abs(a2 - a1); if (diff > Math.PI) diff = 2*Math.PI - diff;
                html += `<div class="flex justify-between items-center"><span>Angle:</span> <span class="font-mono text-orange-300 ml-4 font-bold">${(diff*180/Math.PI).toFixed(2)}°</span></div>`;
            }
            if (selectedShapes.length === 1 && selectedShapes[0].type === 'dimr') { const g = t2DimRGeom(selectedShapes[0]); if (g) html += `<div class="flex justify-between items-center"><span>${selectedShapes[0].dia ? 'Diamètre' : 'Rayon'}:</span> <span class="font-mono text-amber-300 ml-4 font-bold">${fmtLen((selectedShapes[0].dia ? 2 : 1) * g.r * distFactor)}</span></div>`; }
            if (totalLength > 0) { let lbl = (selectedShapes.length === 1 && (selectedShapes[0].type === 'circle' || (selectedShapes[0].type === 'poly' && !selectedShapes[0].open))) ? 'Périmètre:' : 'Longueur:'; if (selectedShapes.length > 1) lbl = 'Long. totale:'; html += `<div class="flex justify-between items-center"><span>${lbl}</span> <span class="font-mono text-blue-300 ml-4 font-bold">${fmt(totalLength)}</span></div>`; }
            if (totalArea > 0) { let lbl = selectedShapes.length > 1 ? 'Aire totale:' : 'Aire:'; html += `<div class="flex justify-between items-center"><span>${lbl}</span> <span class="font-mono text-green-400 ml-4 font-bold">${fmtArea(totalArea)}</span></div>`; }
            if (selectedShapes.length === 1 && ['line', 'poly', 'circle', 'arc', 'point'].includes(selectedShapes[0].type)) {
                const b = selectedShapes[0], esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
                const zin = (what, z, label) => `<div class="flex justify-between items-center"><span>${label}</span> <span class="font-mono text-lime-300 ml-4">${hasZ(z) ? fmtZ(z) + ' m' : '—'}</span></div>`;
                html += `<div class="border-t border-gray-600 mt-1 pt-1"></div>`;
                if (b.type === 'line') {
                    html += zin('z1', b.z1, 'Z départ:') + zin('z2', b.z2, 'Z arrivée:');
                    if (hasZ(b.z1) && hasZ(b.z2)) {
                        const L = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) * distFactor * (UNIT_MM[currentUnit] || 1), dz = b.z2 - b.z1;
                        html += `<div class="flex justify-between items-center"><span>Dénivelée:</span> <span class="font-mono text-lime-300 ml-4">${dz >= 0 ? '+' : ''}${fmtZ(dz)} m</span></div>`;
                        if (L > 0) html += `<div class="flex justify-between items-center"><span>Pente:</span> <span class="font-mono text-lime-300 ml-4 font-bold">${(dz / L * 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %</span></div>`;
                        html += `<div class="flex justify-between items-center"><span>Longueur 3D:</span> <span class="font-mono text-lime-300 ml-4">${fmtLen(Math.hypot(L, dz) / (UNIT_MM[currentUnit] || 1))}</span></div>`;
                    }
                } else if (b.type === 'poly') {
                    const zs = b.points.map(p => p.z).filter(hasZ);
                    html += `<div class="flex justify-between items-center"><span>Z sommets:</span> <span class="font-mono text-lime-300 ml-4">${zs.length ? fmtZ(arrMin(zs)) + (arrMax(zs) !== arrMin(zs) ? ' → ' + fmtZ(arrMax(zs)) : '') + ' m (' + zs.length + '/' + b.points.length + ')' : '—'}</span></div>`;
                    html += zin('all', zs.length && zs.every(z => z === zs[0]) && zs.length === b.points.length ? zs[0] : undefined, 'Z de tous:');
                    if (isPlateforme(b)) { const t = platTalus(b); html += `<div class="flex justify-between items-center"><span>Plateforme:</span> <span class="font-mono text-lime-300 ml-4">${talusInfo(b, true)}</span></div>`; }
                } else if (b.type === 'point') {
                    html += `<div class="flex justify-between items-center"><span>Point topo:</span> <span class="font-mono text-lime-300 ml-4">X ${fmtNum(realX(b.x) / (UNIT_MM[currentUnit] || 1))}  Y ${fmtNum(realY(b.y) / (UNIT_MM[currentUnit] || 1))}</span></div>`;
                    html += zin('z', b.z, 'Altitude Z:');
                    html += `<div class="flex justify-between items-center"><span>Matricule:</span> <span class="ml-4 text-gray-200">${esc(b.mat || '—')}</span></div>`;
                    if (b.code) html += `<div class="flex justify-between items-center"><span>Code:</span> <span class="ml-4 text-gray-300">${esc(b.code)}</span></div>`;
                } else { html += zin('z', b.z, 'Altitude Z:'); if (isPlateforme(b)) { const t = platTalus(b); html += `<div class="flex justify-between items-center"><span>Plateforme ronde:</span> <span class="font-mono text-lime-300 ml-4">${talusInfo(b, true)}</span></div>`; } }
                html += `<div class="text-gray-500 text-xs mt-1">Modifier le Z${b.type === 'point' ? ' / matricule' : ''} : tapez <b>Y</b></div>`;
            }
            if (selectedShapes.length === 1 && selectedShapes[0].type === 'mesh') {
                const m = selectedShapes[0], k = m.sc || 1, esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
                html += `<div class="flex justify-between items-center"><span>Maillage 3D:</span> <span class="text-violet-300 ml-4 truncate max-w-[10rem]" title="${esc(m.name || '')}">${esc(m.name || 'maillage')}</span></div>`;
                html += `<div class="flex justify-between items-center"><span>Triangles:</span> <span class="font-mono text-violet-300 ml-4">${(m.ntri || 0).toLocaleString('fr-FR')}</span></div>`;
                html += `<div class="flex justify-between items-center"><span>Taille:</span> <span class="font-mono text-violet-300 ml-4">${nfr((m.bb.x1 - m.bb.x0) * k / 1000, 2)} × ${nfr((m.bb.y1 - m.bb.y0) * k / 1000, 2)} × ${nfr(m.bb.h * k / 1000, 2)} m</span></div>`;
                html += `<div class="flex justify-between items-center"><span>Z bas → haut:</span> <span class="font-mono text-lime-300 ml-4">${fmtZ(m.z0)} → ${fmtZ(m.z0 + m.bb.h * k)} m</span></div>`;
            }
            if (selectedShapes.length === 1 && selectedShapes[0].type === 'bgimage') {
                const b = selectedShapes[0], esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
                html += `<div class="flex justify-between items-center"><span>Fond perso:</span> <span class="text-sky-300 ml-4 truncate max-w-[10rem]" title="${esc(b.name || '')}">${esc(b.name || 'image')}</span></div>`;
                html += `<div class="flex justify-between items-center"><span>Taille:</span> <span class="font-mono text-sky-300 ml-4">${fmtLen(b.w * distFactor)} × ${fmtLen(b.h * distFactor)}</span></div>`;
                html += `<div class="flex justify-between items-center"><span>Opacité:</span> <span class="font-mono text-sky-300 ml-4">${Math.round((b.opacity === undefined ? 1 : b.opacity) * 100)} %</span></div>`;
                html += `<button class="mt-2 w-full px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white text-xs" onclick="startCalibrate()">📏 Calibrer l'échelle (2 clics + distance)</button>`;
                html += `<button class="mt-1 w-full px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs" onclick="gcalStart()">🧭 Caler sur 2 croix du carroyage</button>`;
            }
            if (selectedShapes.length === 1 && selectedShapes[0].type === 'basemap') {
                const b = selectedShapes[0], esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
                const realR = worldToMm(b.r) / 1000;
                html += `<div class="flex justify-between items-center"><span>Fond de carte:</span> <span class="font-mono text-emerald-300 ml-4">R ${realR.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m</span></div>`;
                if (Math.abs(realR - b.radiusM) > 1e-6 * b.radiusM) html += `<div class="text-yellow-300 text-xs">Agrandi/réduit : n'est plus à l'échelle (d'origine ${b.radiusM.toLocaleString('fr-FR')} m)</div>`;
                html += `<div class="text-gray-400 text-xs">${b.label ? esc(b.label) + ' — ' : ''}${b.lat.toFixed(5)}, ${b.lon.toFixed(5)}</div>`;
                html += `<div class="flex justify-between items-center"><span>Opacité:</span> <span class="font-mono text-emerald-300 ml-4">${Math.round((b.opacity === undefined ? 1 : b.opacity) * 100)} %</span></div>`;
                html += `<label class="flex justify-between items-center mt-1"><span>Carte:</span> <select class="ml-4 bg-gray-700 text-emerald-300 border border-gray-600 rounded px-1 py-0.5 text-xs outline-none" title="Changer la carte de fond (nouveau téléchargement)" onchange="changeBasemapBase(this.value)">${Object.keys(BM_BASES).filter(k => BM_PHOTO.includes(k) || k === (b.base || 'sat')).map(k => `<option value="${k}" ${(b.base || 'sat') === k ? 'selected' : ''}>${BM_BASES[k].name}</option>`).join('')}</select></label>`;
                html += `<label class="flex justify-between items-center mt-1"><span>Netteté:</span> <select class="ml-4 bg-gray-700 text-emerald-300 border border-gray-600 rounded px-1 py-0.5 text-xs outline-none" title="Retélécharger ce fond plus net (même carte, même cercle)" onchange="bmSharpen(this.value)">${[['std', 'Standard'], ['hd', 'Haute'], ['uhd', 'Très haute']].map(([k, l]) => `<option value="${k}" ${(b.hd || 'std') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
                html += `<button type="button" class="mt-1.5 w-full text-xs bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded px-2 py-1 text-green-300" title="Grille de points cotés sur le cercle du fond (calque TN IGN), pas réglé dans ⛯ Paramètres › Fond de plan" onclick="tnFetchSelected()">⛰ Terrain IGN : points cotés${b.tnPas ? ' (pas ' + b.tnPas + ' m ✓)' : ''}</button>`;
                html += `<button type="button" class="mt-1 w-full text-xs bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded px-2 py-1 text-pink-300" title="Parcelles (et bâti) de la zone, en polylignes sur des calques « Cadastre » : on peut s'y accrocher, les coter, les modifier" onclick="cadFetchSelected()">🗺 Cadastre vectorisé sur un calque${b.cadVec ? ' (' + b.cadVec.n + ' parcelles ✓)' : ''}</button>`;
                html += `<div class="text-gray-400 text-xs mt-1.5 mb-0.5">Calques</div>`;
                BM_OVL_LIST.forEach(k => { const has = !!basemapStore[b.mapId + '_' + k];
                    html += `<label class="flex justify-between items-center cursor-pointer select-none py-px" title="${has ? 'Afficher / masquer : ' + BM_OVLS[k].sub : 'Pas encore téléchargé : cochez pour le télécharger (' + BM_OVLS[k].sub + ')'}"><span>${BM_OVLS[k].name}${has ? '' : ' <span class="text-gray-500">⇣</span>'}</span> <input type="checkbox" class="bm-switch ml-4" data-ovl="${k}" ${bmOvlOn(b, k) ? 'checked' : ''} onchange="toggleBasemapOverlay('${k}', this.checked)"></label>`; });
            }
            if (html === '') html = '<div class="text-gray-500 italic">Aucune géométrie calculable</div>';
            if (selectedShapes.length === 1 && selectedShapes[0].solid) { const V = solidVolume(selectedShapes[0]); if (V > 0) html += `<div class="border-t border-gray-600 mt-1 pt-1"></div><div class="flex justify-between items-center"><span>${SOLID_NAMES[selectedShapes[0].solid.kind] || 'Volume'}:</span> <span class="font-mono text-violet-300 ml-4 font-bold">${nfr(V, 3)} m³</span></div>`; }
            if (selectedShapes.length === 1 && selectedShapes[0].type === 'mesh' && selectedShapes[0].csg) html += `<div class="border-t border-gray-600 mt-1 pt-1"></div><div class="flex justify-between items-center"><span>${selectedShapes[0].name || 'Volume'}:</span> <span class="font-mono text-violet-300 ml-4 font-bold">${nfr(meshVolume(selectedShapes[0]), 3)} m³</span></div>`;
            if (selectedShapes.length === 1 && selectedShapes[0].sweep) { const I = sweepInfo(selectedShapes[0]); if (I) html += `<div class="border-t border-gray-600 mt-1 pt-1"></div><div class="flex justify-between items-center"><span>Balayage:</span> <span class="font-mono text-violet-300 ml-4">${sweepPreset(selectedShapes[0].sweep.p)[0]}</span></div><div class="flex justify-between items-center"><span>Section:</span> <span class="font-mono text-violet-300 ml-4">${nfr(I.A, 4)} m²</span></div><div class="flex justify-between items-center"><span>Volume:</span> <span class="font-mono text-violet-300 ml-4 font-bold">${nfr(I.vol, 3)} m³</span></div>`; }
            content.innerHTML = html;
        }

        // =====================================================================
        // EVENTS
