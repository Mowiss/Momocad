// PARCOURS COMPLET d'un permis de construire, comme Momo le fait : à la souris et au clavier, sans raccourci de programme pour les gestes.
// Murs tracés à la souris → présentation (rosace) → + Nouveau PC → Momo conseille → notice écrite dans le cadre → photo importée (choix) →
// Momo contrôle la pièce → PDF téléchargé → enregistré (.mmc) → rouvert par « Ouvrir » : tout est là.
const fs = require('fs'), path = require('path'), os = require('os');
module.exports = { name: 'parcours-pc', timeout: 300, async run(H, t) {
    const { p } = H, ev = H.ev, wait = (ms) => p.waitForTimeout(ms), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mmc-'));
    await ev(() => { window.showSaveFilePicker = undefined; });   // enregistrer = un téléchargement (comme sur un navigateur sans accès aux dossiers)
    // 1) un bâtiment de 10 × 8 m tracé à la souris avec l'outil mur (choix de la composition comme dans le menu des parois)
    await ev(() => { const m = mmToWorld(1000); shapes = [{ type: 'poly', layerId: 'layer-0', points: [{ x: -4 * m, y: 4 * m }, { x: 14 * m, y: 4 * m }, { x: 14 * m, y: -12 * m }, { x: -4 * m, y: -12 * m }] }]; zoomExtents(); shapes = []; invalidateCache(); draw(); startWallCx(WALL_CX[4]); });   /* vue cadrée sur le futur bâtiment */
    const C = [[0, 0], [10, 0], [10, 8], [0, 8], [0, 0]]; for (const [x, y] of C) await H.click(await H.W(x, y)); await p.keyboard.press('Escape'); await wait(300);
    await H.shot('parcours-murs'); const murs = await ev(() => shapes.filter(s => s.wallCx || s.wallMat).length + ':' + mode + ':' + shapes.length); t.ok('murs tracés à la souris', parseInt(murs) >= 4, murs);
    // 2) présentation par la rosace, puis le configurateur : + Nouveau PC
    await p.click('#rose-svg .rose-pres'); await wait(400); await p.click('#btn-lpmenu'); await wait(300); await p.click('[data-a="addpc"]'); await wait(1500);
    const tabs = await p.$$eval('.lp-tab', T => T.map(b => b.textContent.trim().slice(0, 6)));
    t.eq('+ Nouveau PC : 8 onglets PCMI1 à PCMI8', tabs.length, 8);
    const conseil = await p.evaluate(() => { const b = document.getElementById('mt-bubble'); return b ? b.textContent : ''; });
    t.ok('Momo sort et conseille la pièce ouverte', /PCMI1/.test(conseil) && /Échelle/.test(conseil), conseil.slice(0, 80));
    // 3) la notice : double-clic dans le cadre, on écrit dans la feuille, gras, clic dehors = enregistré
    await H.shot('parcours-pc'); await p.click('.lp-tab[data-i="3"]'); await wait(500);
    const fr = await ev(() => { const v = layoutData.vps.find(x => x.kind === 'doc'), r = lpRect(v), c = canvas.getBoundingClientRect(); return { x: c.left + r.x + r.w * 0.7, y: c.top + r.y + r.h * 0.85, ox: c.left + 6, oy: c.top + 6 }; });
    await p.mouse.dblclick(fr.x, fr.y); await wait(500); t.ok('double-clic dans le cadre : on écrit sur la feuille', await p.$('#doc-ed .de-ed[contenteditable]') !== null);
    await p.click('#doc-ed .de-ed span[style*="db2777"], #doc-ed .de-ed span[style*="219, 39, 119"] >> nth=0'); await p.keyboard.type('maison individuelle de plain-pied'); await wait(100);
    await p.keyboard.press('Shift+Home'); await p.click('#doc-ed button[data-c="bold"]'); await p.keyboard.press('End'); await wait(100);
    await p.mouse.click(fr.ox, fr.oy); await wait(400);
    const notice = await ev(() => { const v = layouts.find(L => L.pcCode === 'PCMI4').vps.find(x => x.kind === 'doc'); return { ferme: !document.getElementById('doc-ed'), txt: /maison individuelle de plain-pied/.test(docText(v.html)), gras: /font-weight: ?bold|<b>/.test(v.html), plusRose: !/\[construction d/.test(docText(v.html)) }; });
    t.eq('notice : texte tapé à la place de l\'exemple rose, mis en gras, enregistré au clic dehors', notice, { ferme: true, txt: true, gras: true, plusRose: true });
    // 4) PCMI7 : double-clic → choix → « Importer une photo » → fichier
    await p.click('.lp-tab[data-i="6"]'); await wait(500);
    const f7 = await ev(() => { const v = layoutData.vps[0], r = lpRect(v), c = canvas.getBoundingClientRect(); return { x: c.left + r.x + r.w / 2, y: c.top + r.y + r.h / 2 }; });
    await p.mouse.dblclick(f7.x, f7.y); await wait(400);
    const png = path.join(tmp, 'photo.png'); fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAFUlEQVR4nGNk+M/AwMDAxMDAwMAAABDyAQOkkC0JAAAAAElFTkSuQmCC', 'base64'));
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }), p.click('text=Importer une photo')]); await fc.setFiles(png); await wait(800);
    const ph = await ev(() => { const v = layoutData.vps[0]; return { src: !!v.src, oeil: !!(v.eye && v.eye.on), fixe: lpPinned(v), dit: /lieu du projet/.test(document.getElementById('command-msg') ? document.getElementById('command-msg').textContent : (document.querySelector('#command-bar') || {}).textContent || '') }; });
    t.eq('PCMI7 : photo importée par le choix, pleine page fixée ; sans lieu connu, pas de mini-plan mais on dit pourquoi', ph, { src: true, oeil: false, fixe: true, dit: true });
    // 5) Momo contrôle la pièce (bouton de sa bulle)
    await ev(() => lpAdvise(layoutData)); await wait(1200); await p.click('#mt-bubble >> text=Momo, contrôle cette pièce'); await wait(500);
    const ctl = await p.evaluate(() => (document.getElementById('mt-bubble') || {}).textContent || '');
    t.ok('Momo contrôle la pièce : photo posée, angle de prise de vue à montrer', /Mon contrôle de PCMI7/.test(ctl) && /photo posée/.test(ctl) && /prise de vue à montrer/.test(ctl), ctl.slice(0, 160));
    // 6) PDF de la feuille : un vrai fichier PDF téléchargé
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#btn-lppdf')]); const pdf = path.join(tmp, 'f.pdf'); await dl.saveAs(pdf);
    const head = fs.readFileSync(pdf).slice(0, 5).toString(); t.ok('PDF de la feuille téléchargé', head === '%PDF-' && fs.statSync(pdf).size > 3000, head + ' ' + fs.statSync(pdf).size);
    // 7) enregistrer (Ctrl+S) puis rouvrir par « Ouvrir » : dossier, notice, photo
    await p.mouse.click(fr.ox, fr.oy); const dlP = p.waitForEvent('download', { timeout: 30000 }); await p.keyboard.press('Control+s'); await p.waitForSelector('#mc-dlg .mc-dlg-in', { timeout: 5000 }); await p.fill('#mc-dlg .mc-dlg-in', 'projet'); await p.keyboard.press('Enter'); const ds = await dlP;   /* le nom se demande dans la fenêtre de MomoCAD */ const mmc = path.join(tmp, 'projet.mmc'); await ds.saveAs(mmc);
    await ev(() => { if (layoutOn) toggleLayout(false); shapes = []; layouts.length = 0; invalidateCache(); draw(); });
    await p.setInputFiles('#project-input', mmc); await wait(2000);
    const re = await ev(() => { const L4 = layouts.find(L => L.pcCode === 'PCMI4'), L7 = layouts.find(L => L.pcCode === 'PCMI7'), d = L4 && L4.vps.find(x => x.kind === 'doc'), im = L7 && L7.vps[0];
        return { n: layouts.filter(L => /^PCMI\d$/.test(L.pcCode || '')).length, notice: !!d && /plain-pied/.test(docText(d.html)), photo: !!(im && im.src), murs: shapes.filter(s => s.wallMat).length > 3 }; });
    t.eq('rouvert par « Ouvrir » : 8 pièces, notice, photo, murs', re, { n: 8, notice: true, photo: true, murs: true });
    fs.rmSync(tmp, { recursive: true, force: true });
} };
