// Les VRAIS fichiers de Momo (jamais dans le dépôt : ce sont des projets clients) : posés dans un dossier local, ils passent tous par le même parcours.
// Dossier : variable MOMOCAD_REELS, sinon tests/reels/ (ignoré par git). Absent (machines de GitHub) : la suite se saute.
// Pour chaque fichier : ouverture, plan, chaque présentation (et le contrôle du dossier PC/DP), PDF de chaque présentation, vue 3D (géométrie saine),
// coupes déjà posées recalculées, une coupe et une façade neuves au milieu des bâtiments, enregistrer puis rouvrir sans rien perdre.
const fs = require('fs'), path = require('path');
const DIR = process.env.MOMOCAD_REELS || path.join(__dirname, '..', 'reels');
const PDF_OUT = process.env.MOMOCAD_REELS_PDF || '';   // si posé : les PDF produits y sont écrits, pour les regarder

module.exports = { name: 'reels', timeout: 1500, async run(H, t) {
    const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => /\.mmc$/i.test(f)).sort() : [];
    if (!files.length) { t.ok('fichiers réels : aucun ici, suite sautée', true); return; }
    for (const f of files) {
        const txt = fs.readFileSync(path.join(DIR, f), 'utf8');
        const R = await H.ev(async ({ txt, f, pdf }) => {
            const errs = [], on = (e) => errs.push((e.message || e.reason || e) + ''); window.addEventListener('error', on); window.addEventListener('unhandledrejection', on);
            const step = async (name, fn) => { const t0 = performance.now(); try { const v = await fn(); return { ok: v !== false, ms: Math.round(performance.now() - t0), v }; } catch (e) { errs.push(name + ' : ' + (e && e.message || e)); return { ok: false, ms: Math.round(performance.now() - t0), err: (e && e.message || String(e)).slice(0, 160) }; } };
            const wait = (ms) => new Promise(r => setTimeout(r, ms)), out = { pdfs: [] };
            if (typeof layoutOn !== 'undefined' && layoutOn) toggleLayout(false);
            out.load = await step('ouverture', async () => { loadProjectText(txt, f); await wait(800); return shapes.length > 0; });
            out.nShapes = shapes.length; out.nLay = layouts.length;
            out.plan = await step('plan', () => { if (layoutOn) toggleLayout(false); zoomExtents && zoomExtents(); draw(); return true; });
            // coupes : celles du fichier recalculées, puis une coupe et une façade neuves au milieu des bâtiments
            out.sec = await step('coupes', async () => { const L = shapes.filter(s => s.cutDef); out.nSec = L.length; await loadThree(); if (L.length) { secRefreshAll(true); await wait(300); }
                const W = shapes.filter(s => s.wallMat || s.bld), bb = W.length ? getShapesBoundingBox(W) : null; if (!bb) return true;
                const cx = (bb.minX + bb.maxX) / 2, A = { x: bb.minX - mmToWorld(3000), y: (bb.minY + bb.maxY) / 2 }, B = { x: bb.maxX + mmToWorld(3000), y: A.y };
                const D = sectionData(A, B, 1, false); if (!D || !D.loops || !D.loops.length) throw new Error('coupe neuve vide');
                const F = sectionData(A, B, 1, true); if (!F) throw new Error('façade neuve vide'); out.cut = D.loops.length; return cx === cx; });
            // présentations : chacune affichée, contrôle du dossier, PDF
            out.pres = await step('présentations', async () => { if (!layouts.length) return true; if (!layoutOn) toggleLayout(true); const bad = [];
                for (let i = 0; i < layouts.length; i++) { lpSwitch(i); draw(); await wait(30);
                    try { const doc = await lpBuildPDFAsync(); const ab = doc.output('arraybuffer'); if (!ab || ab.byteLength < 800) bad.push(lpName(layoutData, i) + ' : PDF vide');
                        if (pdf) { let s = ''; const u = new Uint8Array(ab); for (let k = 0; k < u.length; k += 0x8000) s += String.fromCharCode.apply(null, u.subarray(k, k + 0x8000)); out.pdfs.push({ name: (i + 1) + '_' + (layoutData.pcCode || lpName(layoutData, i)).replace(/[^\w-]+/g, '_').slice(0, 40), b64: btoa(s) }); } }
                    catch (e) { bad.push(lpName(layoutData, i) + ' : PDF ' + (e && e.message || e)); } busyEnd && busyEnd(); }
                out.dos = layouts.some(L => L.pcCode) ? dosCheck().map(r => r.code + r.st[0]).join(',') : ''; toggleLayout(false); if (bad.length) throw new Error(bad.join(' ; ')); return true; });
            // 3D : la scène se construit, aucune coordonnée invalide
            out.v3 = await step('3D', async () => { await loadThree(); await open3D(); await wait(600); let n = 0, nan = 0; V3.root.traverse(o => { if (!o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return; n++; const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 7) if (!isFinite(a[i])) { nan++; break; } });
                out.n3 = n; out.nan = nan; close3D(); await wait(100); if (!n) throw new Error('scène vide'); if (nan) throw new Error(nan + ' objet(s) avec des coordonnées invalides'); return true; });
            // enregistrer → rouvrir : rien de perdu
            out.rt = await step('enregistrer-rouvrir', async () => { const a = JSON.stringify(projectData()), n1 = shapes.length, l1 = layouts.length, c1 = layers.length; loadProjectText(a, f); await wait(500);
                const b = JSON.stringify(projectData()); if (shapes.length !== n1 || layouts.length !== l1 || layers.length !== c1) throw new Error('perdu : ' + [n1 + '→' + shapes.length, l1 + '→' + layouts.length, c1 + '→' + layers.length].join(' '));
                if (Math.abs(a.length - b.length) > a.length * 0.002) throw new Error('fichier réenregistré différent (' + a.length + ' → ' + b.length + ' caractères)'); return true; });
            window.removeEventListener('error', on); window.removeEventListener('unhandledrejection', on); out.errs = errs.slice(0, 4); return out; }, { txt, f, pdf: !!PDF_OUT });
        if (PDF_OUT) { fs.mkdirSync(PDF_OUT, { recursive: true }); (R.pdfs || []).forEach(p => fs.writeFileSync(path.join(PDF_OUT, f.replace(/\.mmc$/i, '') + '__' + p.name + '.pdf'), Buffer.from(p.b64, 'base64'))); }
        const S = ['load', 'plan', 'pres', 'v3', 'sec', 'rt'], bad = S.filter(k => !R[k] || !R[k].ok), ms = S.map(k => k + ' ' + (R[k] ? R[k].ms : '?') + ' ms').join(', ');
        const lab = f + ' : ouverture, plan, ' + R.nLay + ' présentation(s)' + (R.dos ? ' [' + R.dos + ']' : '') + ', 3D (' + R.n3 + ' objets), coupes (' + (R.nSec || 0) + ' + 1 neuve), enregistrer-rouvrir — ' + ms; process.stdout.write('    · ' + lab + '\n');   /* le détail se lit même quand tout passe */
        t.ok(f + ' : ouverture, plan, ' + R.nLay + ' présentation(s)' + (R.dos ? ' [' + R.dos + ']' : '') + ', 3D (' + R.n3 + ' objets), coupes (' + (R.nSec || 0) + ' + 1 neuve), enregistrer-rouvrir — ' + ms,
            !bad.length && !R.errs.length, bad.map(k => k + ' : ' + (R[k] && R[k].err || 'échec')).concat(R.errs).join(' | '));
    }
} };
