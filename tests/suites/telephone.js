// Téléphone : MomoCAD devient une visionneuse. Deux boutons (Ouvrir, Momo), le plan au doigt (glisser, pincer), les étages en pastilles,
// Momo glissé sur le plan → balade avec joystick (marcher), glisser ailleurs (regarder), ✕ (retour au plan). Portrait par défaut, paysage possible.
module.exports = { name: 'telephone', page: { phone: true }, run: async (H, t) => {
    const { ev, p, ctx } = H;
    const cdp = await ctx.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: Math.round(q[0]), y: Math.round(q[1]), id: i })) });
    const glisse = async (a, b, n = 10) => { await T('touchStart', a); for (let k = 1; k <= n; k++) { await T('touchMove', a.map((q, i) => [q[0] + (b[i][0] - q[0]) * k / n, q[1] + (b[i][1] - q[1]) * k / n])); await H.wait(16); } await T('touchEnd', []); };
    const vis = (id) => ev((id) => { const e = document.getElementById(id) || document.querySelector(id); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; }, id);

    // 1) à l'ouverture : rien que « Ouvrir » et l'invitation, sans les outils de dessin
    const u0 = { phone: await ev(() => document.body.classList.contains('mc-phone') && PHONE), outils: await vis('body > header') || await vis('#tool-pal') || await vis('#command-bar'),
        ouvrir: await vis('#ph-open'), invite: await vis('#ph-empty'), momo: await vis('#ph-momo') };
    t.eq('téléphone : visionneuse plein écran, « Ouvrir » et l\'invitation, aucun outil de dessin, Momo attend un plan', u0, { phone: true, outils: false, ouvrir: true, invite: true, momo: false });

    // 2) un plan de maison à 2 niveaux (RDC à 100 m, R+1 à 103 m, plancher béton) ouvert par le bouton Ouvrir
    const txt = await ev(() => { const m = mmToWorld(1000), R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: x * m, y: -y * m }));
        shapes = []; [[-20, -20], [40, -20], [40, 40], [-20, 40]].forEach(([x, y]) => shapes.push({ type: 'point', layerId: 'layer-0', x: x * m, y: -y * m, z: 100000 }));
        const C = { type: 'poly', layerId: 'layer-0', points: R(0, 0, 12, 10) }; shapes.push(C); const Z = bldMake(C, 'Maison', 100000, 3000); Z.bld.lvls.push({ id: 'l1', z: 103000, h: 3000 });
        shapes.push({ type: 'poly', layerId: 'layer-0', points: R(0, 0, 12, 10).map(q => Object.assign(q, { z: 102800 })), solid: { kind: 'box', H: 200 }, name: 'Plancher', zk: 1 });
        const s = JSON.stringify(projectData()); shapes = []; invalidateCache(); draw(); return s; });
    await p.setInputFiles('#ph-file', { name: 'maison.mmc', mimeType: 'application/json', buffer: Buffer.from(txt) }); await H.wait(1500);
    const u1 = await ev(() => { const Z = bldZones()[0], c = Z.points.reduce((a, q) => ({ x: a.x + q.x / 4, y: a.y + q.y / 4 }), { x: 0, y: 0 }), s = worldToScreen(c.x, c.y);
        return { has: document.body.classList.contains('ph-has'), centre: Math.abs(s.x - canvas.width / 2) < 30 && Math.abs(s.y - canvas.height / 2) < 60, nom: document.getElementById('ph-name').textContent.includes('maison'),
            etages: [...document.querySelectorAll('#ph-lv button')].map(b => b.textContent + (b.classList.contains('on') ? '*' : '')) }; });
    u1.momo = await vis('#ph-momo'); u1.invite = await vis('#ph-empty');
    t.eq('ouvrir un plan : la maison cadrée au centre, son nom en haut, ses étages en pastilles (RDC actif), Momo prêt en bas', u1, { has: true, centre: true, nom: true, etages: ['R + 1', 'RDC*'], momo: true, invite: false });

    // 3) le plan au doigt : glisser déplace, pincer zoome autour des doigts, double touche zoome
    const c0 = await ev(() => ({ ...camera })); await glisse([[200, 400]], [[260, 460]]); const c1 = await ev(() => ({ ...camera }));
    const w0 = await ev(() => screenToWorld(200, 400)); await glisse([[150, 400], [250, 400]], [[100, 400], [300, 400]]); const c2 = await ev(() => ({ ...camera })), w1 = await ev(() => screenToWorld(200, 400));
    await T('touchStart', [[196, 300]]); await T('touchEnd', []); await H.wait(80); await T('touchStart', [[196, 300]]); await T('touchEnd', []); await H.wait(50); const c3 = await ev(() => ({ ...camera }));
    t.eq('plan au doigt : glisser (60 px), pincer (×2 autour des doigts), double touche (×2) ; aucun outil de dessin déclenché', { glisse: [Math.round(c1.x - c0.x), Math.round(c1.y - c0.y)], pince: Math.round(c2.zoom / c1.zoom * 100) / 100, fixe: Math.hypot(w1.x - w0.x, w1.y - w0.y) < 1e-6 * Math.max(1, Math.abs(w0.x)) + 1e-3, double: Math.round(c3.zoom / c2.zoom * 100) / 100, outil: await ev(() => mode + ':' + shapes.length) },
        { glisse: [60, 60], pince: 2, fixe: true, double: 2, outil: 'select-box:6' });

    // 4) étage R+1 choisi, Momo glissé sur la maison : il se pose sur le plancher du R+1 ; joystick = marcher, glisser = regarder, ✕ = retour au plan
    await ev(() => { phFit(); }); await p.evaluate(() => [...document.querySelectorAll('#ph-lv button')].find(b => /R \+ 1/.test(b.textContent)).click()); await H.wait(200);
    const e1 = await ev(() => ({ act: lvlAct, on: [...document.querySelectorAll('#ph-lv button.on')].map(b => b.textContent) }));
    const mb = await ev(() => { const r = document.getElementById('ph-momo').getBoundingClientRect(), Z = bldZones()[0], c = Z.points.reduce((a, q) => ({ x: a.x + q.x / 4, y: a.y + q.y / 4 }), { x: 0, y: 0 }), s = worldToScreen(c.x, c.y), cr = canvas.getBoundingClientRect(); return { a: [r.left + r.width / 2, r.top + r.height / 2], b: [s.x + cr.left, s.y + cr.top] }; });
    // Momo est soulevé par la tête : il se pose à l'endroit de son ombre, sous le doigt
    const hh = await ev(() => document.getElementById('ph-momo').getBoundingClientRect().height);
    await glisse([mb.a], [[mb.b[0], mb.b[1] - hh * 0.9 - 22]], 15);
    await p.waitForFunction(() => window.V3 && V3.fps, null, { timeout: 60000 }).catch(() => {}); await H.wait(1500);
    const f0 = await ev(() => { const F = V3.fps, rp = V3.root.position; return { z: Math.round(((F.pos.z - 1.65 - rp.z) / V3.exag + V3.zmin) * 100) / 100, x: F.pos.x, y: F.pos.y, yaw: F.yaw }; });
    const u4 = { joy: await vis('#ph-joy'), x: await vis('#ph-x'), bandeau: await vis('#v3-band'), plan: await vis('#ph-open') };
    const jc = await ev(() => { const r = document.getElementById('ph-joy').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await T('touchStart', [jc]); await T('touchMove', [[jc[0], jc[1] - 60]]); await H.wait(1800); const f1 = await ev(() => ({ x: V3.fps.pos.x, y: V3.fps.pos.y, joy: !!V3.fps.joy })); await T('touchEnd', []); await H.wait(100);
    const f2 = await ev(() => ({ joy: V3.fps.joy })); await glisse([[300, 300]], [[200, 300]]); const f3 = await ev(() => V3.fps.yaw);
    await ev(() => document.getElementById('ph-x').click()); await H.wait(600); const fin = await ev(() => ({ fps: !!(V3 && V3.fps), v3: is3DOpen(), ouvrir: getComputedStyle(document.getElementById('ph-open')).display !== 'none' }));
    t.eq('Momo sur le R+1 : posé sur son plancher (103 m), joystick + ✕ sans bandeau 3D ; pousser le joystick fait marcher, le lâcher arrête, glisser tourne la tête, ✕ ramène au plan',
        { e1, z: f0.z, u4, marche: Math.hypot(f1.x - f0.x, f1.y - f0.y) > 0.8 && f1.joy, arret: f2.joy === null, regard: f3 - f0.yaw > 0.3, /* doigt vers la gauche : le décor suit le doigt */ fin },
        { e1: { act: 'l1', on: ['R + 1'] }, z: 103, u4: { joy: true, x: true, bandeau: false, plan: false }, marche: true, arret: true, regard: true, fin: { fps: false, v3: false, ouvrir: true } });

    // Mes plans : le plan ouvert est gardé en copie ; on le rouvre depuis la liste, on fait le ménage
    await ev(() => phPlans()); await H.wait(300);
    const mp = await ev(() => [...document.querySelectorAll('#ph-menu .ph-po b')].map(b => b.textContent));
    await ev(() => { shapes = []; invalidateCache(); draw(); document.querySelector('#ph-menu .ph-po').click(); }); await H.wait(1200);
    const re = await ev(() => bldZones().length === 1 && !document.getElementById('ph-menu'));
    await ev(() => phPlans()); await H.wait(300); await ev(() => document.querySelector('#ph-menu .ph-del').click()); await H.wait(400);
    const vide = await ev(() => document.querySelectorAll('#ph-menu .ph-po').length === 0 && /Aucun plan/.test(document.getElementById('ph-menu').textContent)); await ev(() => document.querySelector('#ph-menu .ph-close').click());
    t.eq('Mes plans : copie du plan ouvert, rouverte depuis la liste, supprimée (ménage)', { mp, re, vide }, { mp: ['maison.mmc'], re: true, vide: true });
    // Tests depuis le téléphone : sonde posée au doigt → note d'ensoleillement ; orage historique le plus défavorable → test d'écoulement et note pluviométrique (PDF)
    await ev(() => { window.__pdfs = []; const keep = window.jspdf, J = keep.jsPDF; window.jspdf = Object.assign({}, keep, { jsPDF: function (o) { const d = new J(o); d.save = (fn) => { __pdfs.push({ fn, pages: d.getNumberOfPages(), txt: d.output().length }); }; return d; } });
        ecLatLon = () => ({ lat: 44.56, lon: 6.08 });   // plan d'essai non géoréférencé : le point du site est imposé
        const H = [], P = []; for (let i = 0; i < 24 * 400; i++) { const d = new Date(Date.UTC(2018, 0, 1) + i * 3600e3); H.push(d.toISOString().slice(0, 13) + ':00'); P.push(0); }
        [[500, [2, 6, 12, 4]], [3000, [8, 31, 22, 9, 3]], [6000, [5, 9, 30, 30, 10]]].forEach(([i0, v]) => v.forEach((x, k) => { P[i0 + k] = x; }));   // 3 orages : la plus forte pointe (31 mm/h, 73 mm) et le plus gros cumul (84 mm, pointe 30) ; sur ce terrain plat, c'est le cumul qui laisse le plus d'eau
        window.fetch = async (u) => ({ ok: /archive-api\.open-meteo/.test(u), status: 200, json: async () => ({ hourly: { time: H, precipitation: P } }) }); });
    await ev(() => document.getElementById('ph-tests').click()); await H.wait(200);
    const t0 = await ev(() => ({ cartes: [...document.querySelectorAll('#ph-menu .ph-ct')].map(e => e.textContent), date: document.querySelector('#ph-menu .ph-chips button.on').textContent }));
    await ev(() => { const b = [...document.querySelectorAll('#ph-menu .ph-b')].find(b => /sonde/.test(b.textContent)); b.click(); }); await H.wait(200);
    const sp = await ev(() => { const Z = bldZones()[0], c = Z.points.reduce((a, q) => ({ x: a.x + q.x / 4, y: a.y + q.y / 4 }), { x: 0, y: 0 }), s = worldToScreen(c.x, c.y), r = canvas.getBoundingClientRect(); return [s.x + r.left, s.y + r.top]; });
    await T('touchStart', [sp]); await T('touchEnd', []); await H.wait(400);
    const t1 = await ev(() => ({ sondes: solProbes().length, ouvert: !!document.getElementById('ph-sol-go') }));
    await ev(() => phSolGo()); await p.waitForFunction(() => __pdfs.length >= 1, null, { timeout: 60000 }).catch(() => {}); await H.wait(200);
    const t2 = await ev(() => ({ pdf: (__pdfs[0] || {}).fn, res: /soleil direct/.test(document.getElementById('ph-sol-res').textContent) }));
    await ev(() => phPluvioGo()); await p.waitForFunction(() => __pdfs.length >= 2, null, { timeout: 120000 }).catch(() => {}); await H.wait(200);
    const t3 = await ev(() => { const T = pluvioNote && pluvioNote.test; return { pdf: (__pdfs[1] || {}).fn, orage: T && T.storm ? [new Date(T.storm.start).getUTCDate() + '/' + (new Date(T.storm.start).getUTCMonth() + 1), T.storm.peak, T.storm.tot, T.storm.h] : null, pluie: T ? Math.round(T.rainV) > 0 : false, res: /retenue/.test(document.getElementById('ph-pv-res').textContent) }; });
    await ev(() => document.querySelector('#ph-menu .ph-close').click());
    t.eq('Tests au téléphone : sonde posée au doigt, note d\'ensoleillement en PDF ; orages historiques essayés sur le terrain fini, le plus défavorable gardé (84 mm en 5 h plutôt que la pointe de 31 mm/h), note pluviométrique en PDF',
        { t0, t1, t2, t3 }, { t0: { cartes: ['☀️ Ensoleillement', '💧 Pluvio'], date: '21 mars' }, t1: { sondes: 1, ouvert: true }, t2: { pdf: 'maison_note_ensoleillement.pdf', res: true }, t3: { pdf: 'maison_note_pluvio.pdf', orage: ['7/9', 30, 84, 5], pluie: true, res: true } });
    // Partager (téléphone) : le fichier d'origine et le lien de MomoCAD partent ensemble par le menu de partage du téléphone
    const sh = await ev(async () => { let got = null; navigator.share = async (d) => { got = d; }; navigator.canShare = (d) => !!(d && d.files && d.files.length);
        const vis = getComputedStyle(document.getElementById('ph-share')).display !== 'none'; await phShare(); return { vis, nom: got && got.files[0].name, taille: got && got.files[0].size > 100, lien: !!got && /https?:\/\//.test(got.text) }; });
    t.eq('Partager au téléphone : le plan ouvert (fichier d\'origine) et le lien de MomoCAD, ensemble', sh, { vis: true, nom: 'maison.mmc', taille: true, lien: true });
    // menu ⋯ : version complète et télécharger l'appli (sans proposition du navigateur : la marche à suivre s'affiche)
    await ev(() => document.getElementById('ph-more').click()); await H.wait(150);
    const mn = await ev(() => { const B = [...document.querySelectorAll('#ph-menu .ph-mi b')].map(b => b.textContent); [...document.querySelectorAll('#ph-menu .ph-mi')][1].click(); return B; }); await H.wait(150);
    const how = await ev(() => document.getElementById('ph-howto').textContent); await ev(() => document.querySelector('#ph-menu .ph-close').click());
    t.eq('menu Plus : « Mes plans » et « Télécharger l\'appli », pas de version complète sur téléphone ; sans installation possible ici, la marche à suivre s\'affiche', { mn, how: how.length > 30, ferme: await ev(() => !document.getElementById('ph-menu')) }, { mn: ['Mes plans', 'Télécharger l\'appli'], how: true, ferme: true });
    // 5) le téléphone tourné en paysage : tout reste utilisable (joystick à gauche, Momo à droite)
    await p.setViewportSize({ width: 851, height: 393 }); await H.wait(400); await p.waitForFunction(() => canvas.width === innerWidth, null, { timeout: 5000 }).catch(() => {});
    const l = await ev(() => { const m = document.getElementById('ph-momo').getBoundingClientRect(), o = document.getElementById('ph-open').getBoundingClientRect(); return { momo: m.left > innerWidth / 2 && m.bottom <= innerHeight + 1, ouvrir: o.top < 80, canvas: canvas.width === innerWidth && canvas.height === innerHeight }; });
    t.eq('paysage : Ouvrir en haut, Momo à droite, le plan occupe tout l\'écran', l, { momo: true, ouvrir: true, canvas: true });
} };
