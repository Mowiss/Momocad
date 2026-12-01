// Téléphone : MomoCAD devient une visionneuse. Deux boutons (Ouvrir, Momo), le plan au doigt (glisser, pincer), les étages en pastilles,
// Momo glissé sur le plan → balade avec joystick (marcher), glisser ailleurs (regarder), ✕ (retour au plan). Portrait par défaut, paysage possible.
module.exports = { name: 'telephone', timeout: 480, page: { phone: true }, run: async (H, t) => {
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
    let c3; for (let k = 0; k < 3; k++) { await H.wait(400); await T('touchStart', [[196, 300]]); await T('touchEnd', []); await H.wait(60); await T('touchStart', [[196, 300]]); await T('touchEnd', []); await H.wait(80); c3 = await ev(() => ({ ...camera })); if (c3.zoom !== c2.zoom) break; }   /* une machine chargée peut dépasser les 330 ms d'une double touche : on refait le geste */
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
    await T('touchStart', [jc]); await T('touchMove', [[jc[0], jc[1] - 60]]); await H.wait(600); await p.waitForFunction((o) => Math.hypot(V3.fps.pos.x - o.x, V3.fps.pos.y - o.y) > 0.8, f0, { timeout: 12000 }).catch(() => {});   /* la marche dépend des images par seconde : sur une machine chargée, on attend qu'il ait marché */ const f1 = await ev(() => ({ x: V3.fps.pos.x, y: V3.fps.pos.y, joy: !!V3.fps.joy })); await T('touchEnd', []); await H.wait(100);
    const f2 = await ev(() => ({ joy: V3.fps.joy })); await glisse([[300, 300]], [[200, 300]]); const f3 = await ev(() => V3.fps.yaw);
    // 📷 en balade : rendu photo (qualité Standard, toutes options, portrait en 1080 × 1920), barre d'avancement, puis le PNG enregistré
    const ph = await ev(async () => { const r = { btn: !!document.getElementById('ph-photo') && getComputedStyle(document.getElementById('ph-photo')).display !== 'none' }; const s0 = window.rdSave; let saved = false, bar = false, opts = null; window.rdSave = () => { saved = true; };
        V3.rdSize = [72, 128]; V3.rdSpp = 2; const iv = setInterval(() => { const pr = document.getElementById('ph-rd'), f = document.getElementById('ph-rd-fill'); if (pr && f && getComputedStyle(pr).display !== 'none' && pr.getBoundingClientRect().width > 0 && parseFloat(f.style.width) > 0 && document.elementFromPoint(innerWidth / 2, innerHeight / 2) && pr.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2))) bar = true; if (RD && !opts) opts = { q: studio.q, res: studio.res, fmt: studio.fmt, tout: ['sh', 'grass', 'tree', 'leaf', 'fin', 'refl', 'haze'].every(k => studio[k]) }; }, 20);
        try { document.getElementById('ph-photo').click(); for (let i = 0; i < 400 && (RD || !saved); i++) await new Promise(res => setTimeout(res, 50)); } finally { clearInterval(iv); window.rdSave = s0; V3.rdSize = null; V3.rdSpp = null; }
        const fin = document.getElementById('ph-rd'), done = !!fin && /Photo prête/.test(fin.textContent) && !!fin.querySelector('.pr-img') && /Enregistrer/.test(fin.textContent); if (fin) fin.remove();
        try { rdUI('off'); } catch (e) {} return Object.assign(r, { bar, saved, done, opts, img: !!(RD_LAST && RD_LAST.cv && RD_LAST.cv.width === 72 && RD_LAST.cv.height === 128) }); });
    t.eq('téléphone, balade : 📷 lance un rendu Standard Full HD toutes options (portrait), sa barre d\'avancement par-dessus tout, puis l\'image et le PNG', ph, { btn: true, bar: true, saved: true, done: true, opts: { q: 'standard', res: 'fhd', fmt: '9:16', tout: true }, img: true });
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
    // Tests depuis le téléphone : étude annuelle seulement (ni dates ni sondes) ; orage historique le plus défavorable → test d'écoulement et note pluviométrique (PDF)
    await ev(() => { window.__pdfs = []; const keep = window.jspdf, J = keep.jsPDF; window.jspdf = Object.assign({}, keep, { jsPDF: function (o) { const d = new J(o); d.save = (fn) => { __pdfs.push({ fn, pages: d.getNumberOfPages(), txt: d.output().length }); }; return d; } });
        ecLatLon = () => ({ lat: 44.56, lon: 6.08 });   // plan d'essai non géoréférencé : le point du site est imposé
        // heures du site sans fuseau (comme l'archive météo les donne) : la date lue est la date locale, quel que soit le fuseau de la machine qui fait tourner les tests
        const H = [], P = []; for (let i = 0; i < 24 * 400; i++) { const d = new Date(Date.UTC(2018, 0, 1) + i * 3600e3); H.push(d.toISOString().slice(0, 13) + ':00'); P.push(0); }
        [[500, [2, 6, 12, 4]], [3000, [8, 31, 22, 9, 3]], [6000, [5, 9, 30, 30, 10]]].forEach(([i0, v]) => v.forEach((x, k) => { P[i0 + k] = x; }));   // 3 orages : la plus forte pointe (31 mm/h, 73 mm) et le plus gros cumul (84 mm, pointe 30) ; sur ce terrain plat, c'est le cumul qui laisse le plus d'eau
        window.fetch = async (u) => ({ ok: /archive-api\.open-meteo/.test(u), status: 200, json: async () => ({ hourly: { time: H, precipitation: P } }) }); });
    await ev(() => document.getElementById('ph-tests').click()); await H.wait(200);
    const t0 = await ev(() => ({ cartes: [...document.querySelectorAll('#ph-menu .ph-ct')].map(e => e.textContent), dates: document.querySelectorAll('#ph-menu .ph-chips').length, sonde: /sonde/i.test(document.getElementById('ph-menu').textContent), annuelle: !!document.getElementById('ph-an-go') }));
    await ev(() => phPluvioGo()); await p.waitForFunction(() => __pdfs.length >= 1, null, { timeout: 120000 }).catch(() => {}); await H.wait(200);
    const t3 = await ev(() => { const T = pluvioNote && pluvioNote.test; return { pdf: (__pdfs[0] || {}).fn, orage: T && T.storm ? [new Date(T.storm.start).getDate() + '/' + (new Date(T.storm.start).getMonth() + 1), T.storm.peak, T.storm.tot, T.storm.h] : null, pluie: T ? Math.round(T.rainV) > 0 : false, res: /retenue/.test(document.getElementById('ph-pv-res').textContent) }; });
    await ev(() => document.querySelector('#ph-menu .ph-close').click());
    t.eq('Tests au téléphone : soleil et lumière = la seule étude annuelle (plus de dates ni de sondes) ; orages historiques essayés sur le terrain fini, le plus défavorable gardé (84 mm en 5 h plutôt que la pointe de 31 mm/h), note pluviométrique en PDF',
        { t0, t3 }, { t0: { cartes: ['☀️ Soleil et lumière', '💧 Pluvio'], dates: 0, sonde: false, annuelle: true }, t3: { pdf: 'maison_note_pluvio.pdf', orage: ['8/9', 30, 84, 5], pluie: true, res: true } });
    // Partager (téléphone) : deux façons. « Plan + lien » : le plan en .json (accepté par le partage Android) et le lien de MomoCAD.
    // « Visionneuse tout-en-un » : UN fichier .html (visionneuse + plan) ; on l'ouvre, la maison s'affiche sans rien toucher.
    const sh = await ev(async () => { window.__got = []; navigator.share = async (d) => { __got.push(d); }; navigator.canShare = (d) => !!(d && d.files && d.files.length);
        const vis = getComputedStyle(document.getElementById('ph-share')).display !== 'none'; phShare(); const ch = [...document.querySelectorAll('#ph-menu .ph-mi b')].map(b => b.textContent);
        [...document.querySelectorAll('#ph-menu .ph-mi')][1].click(); await new Promise(r => setTimeout(r, 300)); const g = __got[0], f = g && g.files[0], txt = f ? await f.text() : '';
        return { vis, ch, nom: f && f.name, type: f && f.type, plan: !!txt && JSON.parse(txt).shapes.length > 3, lien: !!g && /https?:\/\/\S+[?&]recu=maison/.test(g.text) && /1️⃣[\s\S]*2️⃣[\s\S]*3️⃣/.test(g.text) }; });
    t.eq('Partager au téléphone : choix « tout-en-un » ou « plan + lien » ; le plan part en .json avec le lien de MomoCAD', sh,
        { vis: true, ch: ['Visionneuse tout-en-un', 'Plan + lien'], nom: 'maison.json', type: 'application/json', plan: true, lien: true });
    const appHTML = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'index.html'), 'utf8');
    const one = await ev(async (app) => { phAppHTML = async () => app; __got = []; phShare(); [...document.querySelectorAll('#ph-menu .ph-mi')][0].click(); for (let i = 0; i < 50 && !__got.length; i++) await new Promise(r => setTimeout(r, 100));
        const f = __got[0] && __got[0].files[0]; return f ? { nom: f.name, type: f.type, html: await f.text() } : null; }, appHTML);
    const tmp = require('path').join(require('os').tmpdir(), 'mc-tout-en-un-' + process.pid + '.html'); if (one) require('fs').writeFileSync(tmp, one.html);
    const p2 = await ctx.newPage(); const e2 = []; p2.on('pageerror', e => e2.push(String(e))); await p2.goto('file://' + tmp); await p2.waitForFunction(() => window.bldZones && bldZones().length === 1, null, { timeout: 30000 }).catch(() => {}); await p2.waitForTimeout(500);
    const o2 = await p2.evaluate(() => ({ phone: document.body.classList.contains('mc-phone'), has: document.body.classList.contains('ph-has'), maison: bldZones().length, nom: document.getElementById('ph-name').textContent.trim(), etages: document.querySelectorAll('#ph-lv button').length }));
    await p2.close(); try { require('fs').unlinkSync(tmp); } catch (e) {}
    // le lien reçu (…?recu=maison) ouvre la visionneuse sur une page d'accueil qui explique, pas à pas, comment ouvrir la pièce jointe
    const p3 = await ctx.newPage(); await p3.goto('file://' + require('path').join(__dirname, '..', '..', 'index.html') + '?recu=maison'); await p3.waitForTimeout(1500);
    const rc = await p3.evaluate(() => { const e = document.getElementById('ph-empty'); return { vis: getComputedStyle(e).display !== 'none' && e.classList.contains('recu'), nom: e.querySelector('.ph-wel-n').textContent, etapes: e.querySelectorAll('ol li').length, bouton: e.querySelector('.ph-wel-b').textContent.trim() }; }); await p3.close();
    t.eq('lien reçu : page d\'accueil « On t\'a envoyé un plan » avec 3 étapes et un gros bouton « Ouvrir le plan »', rc, { vis: true, nom: '« maison »', etapes: 3, bouton: '📂 Ouvrir le plan' });
    t.eq('Visionneuse tout-en-un : un seul fichier .html ; ouvert, il montre directement la maison (visionneuse, étages), sans rien choisir', { nom: one && one.nom, type: one && one.type, ouvert: o2, erreurs: e2.length },
        { nom: 'maison.html', type: 'text/html', ouvert: { phone: true, has: true, maison: 1, nom: 'maison', etages: 2 }, erreurs: 0 });
    // menu ⋯ : version complète et télécharger l'appli (sans proposition du navigateur : la marche à suivre s'affiche)
    await ev(() => document.getElementById('ph-more').click()); await H.wait(150);
    const mn = await ev(() => { const B = [...document.querySelectorAll('#ph-menu .ph-mi b')].map(b => b.textContent); [...document.querySelectorAll('#ph-menu .ph-mi')][1].click(); return B; }); await H.wait(150);
    const how = await ev(() => document.getElementById('ph-howto').textContent); await ev(() => document.querySelector('#ph-menu .ph-close').click());
    t.eq('menu Plus : « Mes plans » et « Télécharger l\'appli », pas de version complète sur téléphone ; sans installation possible ici, la marche à suivre s\'affiche', { mn, how: how.length > 30, ferme: await ev(() => !document.getElementById('ph-menu')) }, { mn: ['Mes plans', 'Télécharger l\'appli'], how: true, ferme: true });
    // 5) le téléphone tourné en paysage : tout reste utilisable (joystick à gauche, Momo à droite)
    await p.setViewportSize({ width: 851, height: 393 }); await H.wait(400); await p.waitForFunction(() => canvas.width === innerWidth, null, { timeout: 5000 }).catch(() => {});
    const l = await ev(() => { const m = document.getElementById('ph-momo').getBoundingClientRect(), o = document.getElementById('ph-open').getBoundingClientRect(); return { momo: m.left > innerWidth / 2 && m.bottom <= innerHeight + 1, ouvrir: o.top < 80, canvas: canvas.width === innerWidth && canvas.height === innerHeight }; });
    t.eq('paysage : Ouvrir en haut, Momo à droite, le plan occupe tout l\'écran', l, { momo: true, ouvrir: true, canvas: true });
    // 6) attente du test pluvio : le nuage traverse la vallée, il pleut au-dessus d'elle, l'eau monte jusqu'à engloutir la maison puis redescend ; « Arrêter » prévient
    const pv = await ev(() => { let st = false; const A = phPvAnim(() => { st = true; }), q = (s) => document.querySelector(s), X = () => +/translate\(([-\d.]+)/.exec(q('#pvw-cloud').getAttribute('transform'))[1], Wy = () => +q('#pvw-water').getAttribute('y');
        const r = []; [0.05, 0.5, 0.97].forEach(f => { A.set(f); r.push({ x: X(), w: Wy(), pluie: q('#pvw-rain').getAttribute('opacity') === '1' }); }); q('#pvw-stop').click(); A.close();
        return { traverse: r[0].x < r[1].x && r[1].x < r[2].x, monte: r[1].w < 113 && r[0].w > 135 && r[2].w > 135, pluie: !r[0].pluie && r[1].pluie && !r[2].pluie, arret: st, parti: !q('#ph-pv-wait') }; });
    t.eq('Test pluvio au téléphone : écran d\'attente — nuage qui traverse la vallée, pluie au-dessus, l\'eau engloutit la maison puis redescend ; Arrêter', pv, { traverse: true, monte: true, pluie: true, arret: true, parti: true });
} };
