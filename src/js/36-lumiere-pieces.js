        // ═══ Lumière naturelle dans les pièces : ciel vu par les baies, soleil direct, rebonds sur les parois (pièce vide, toute blanche) ═══
        // Chaque pièce devient une boîte : sol, plafond, murs découpés en petits carreaux, baies (fenêtres, baies libres) posées sur les murs.
        // 1) ce que chaque carreau reçoit directement par les baies (ciel, sol et obstacles du dehors, soleil) — les rayons sortants suivent la maquette 3D (tableaux, menuiseries, débords, voisins, relief) ;
        // 2) les rebonds : chaque carreau renvoie 80 % de ce qu'il reçoit vers les autres (radiosité, résolue d'un coup) ;
        // 3) au plan de travail (85 cm) : facteur de lumière du jour (ciel couvert normalisé) et autonomie en lumière naturelle (part des heures de jour à 300 lux ou plus).
        // ce qui laisse entrer le jour : fenêtres (ouvrantes ou châssis fixes), baies libres, portes vitrées
        const lumOpLights = (o) => !o.kind || o.kind === 'fen' || o.kind === 'baie' || (o.kind === 'porte' && !!o.vit);
        const LUM = { tau: 0.7, rho: 0.8, rhoWin: 0.08, rhoExt: 0.2, clair: 0.6, lux: 300, NB: 20 };
        // point dans une zone (anneaux en [x, y], trous compris)
        function lumPip(x, y, R) { let c = false; for (const L of R) for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[i], b = L[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
        // deux points se voient-ils sans sortir de la pièce (pièces en L) ?
        function lumSees(R, ax, ay, bx, by) { for (const t of [0.2, 0.4, 0.6, 0.8]) if (!lumPip(ax + (bx - ax) * t, ay + (by - ay) * t, R)) return false; return true; }
        function lumConvex(R) { if (R.length !== 1) return false; const L = R[0], n = L.length; let s = 0; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n], c = L[(i + 2) % n], x = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(x) < 1e-9) continue; if (!s) s = Math.sign(x); else if (Math.sign(x) !== s) return false; } return true; }
        // résolution de A·x = b pour plusieurs b (décomposition LU, pivot partiel) ; A carrée n×n (Float64Array, par lignes)
        function lumLU(A, n) { const p = new Int32Array(n); for (let i = 0; i < n; i++) p[i] = i;
            for (let k = 0; k < n; k++) { let m = k, mv = Math.abs(A[k * n + k]); for (let i = k + 1; i < n; i++) { const v = Math.abs(A[i * n + k]); if (v > mv) { mv = v; m = i; } }
                if (m !== k) { for (let j = 0; j < n; j++) { const t = A[k * n + j]; A[k * n + j] = A[m * n + j]; A[m * n + j] = t; } const t = p[k]; p[k] = p[m]; p[m] = t; }
                const d = A[k * n + k] || 1e-12; for (let i = k + 1; i < n; i++) { const f = A[i * n + k] / d; if (!f) continue; A[i * n + k] = f; for (let j = k + 1; j < n; j++) A[i * n + j] -= f * A[k * n + j]; } }
            return (b) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) { let s = b[p[i]]; for (let j = 0; j < i; j++) s -= A[i * n + j] * x[j]; x[i] = s; } for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let j = i + 1; j < n; j++) s -= A[i * n + j] * x[j]; x[i] = s / (A[i * n + i] || 1e-12); } return x; }; }
        // éclairements extérieurs (lux) selon la hauteur du soleil : ciel clair (soleil direct normal, ciel diffus horizontal), ciel couvert (global horizontal)
        function lumOut(sinEl) { const el = Math.asin(Math.max(1e-3, sinEl)) * 180 / Math.PI, m = 1 / (sinEl + 0.50572 * Math.pow(el + 6.07995, -1.6364));
            return { dn: 110000 * Math.exp(-0.21 * m), dh: 800 + 15500 * Math.sqrt(Math.max(0, sinEl)), ov: 300 + 21000 * Math.max(0, sinEl) }; }
        // la pièce mise en boîte : carreaux (sol, plafond, murs), points du plan de travail, baies
        function lumBox(Rm, H, P3, ops) { const ring3 = Rm.poly.map(L => L.map(q => { const p = P3(q.x, q.y, 0); return [p[0], p[1]]; })), z0 = P3(0, 0, Rm.z)[2], conv = lumConvex(ring3);
            const pt = [], nm = [], ar = [], rh = [], kd = [];   // carreaux : position, normale, aire, réflexion, sorte (f sol, c plafond, w mur, v vitrage)
            const add = (p, n, a, r, k) => { pt.push(p); nm.push(n); ar.push(a); rh.push(r); kd.push(k); };
            const G = solAnGrid(Rm.poly, 0.6, 110), cell = Rm.area / Math.max(1, G.pts.length);
            G.pts.forEach(q => { const p = P3(q.x, q.y, Rm.z); add([p[0], p[1], z0 + 0.02], [0, 0, 1], cell, LUM.rho, 'f'); add([p[0], p[1], z0 + H - 0.02], [0, 0, -1], cell, LUM.rho, 'c'); });
            // baies : une ouverture (fenêtre, baie libre) dont les deux bouts sont à moins de 60 cm d'un bord de la pièce, parallèle à lui
            const per = ring3.reduce((a, L) => a + L.reduce((s, q, i) => s + Math.hypot(L[(i + 1) % L.length][0] - q[0], L[(i + 1) % L.length][1] - q[1]), 0), 0), sw = Math.max(0.45, Math.sqrt(per * H / 280)), W = [];
            ring3.forEach(L => L.forEach((A, i) => { const B = L[(i + 1) % L.length], len = Math.hypot(B[0] - A[0], B[1] - A[1]); if (len < 0.05) return; const e = [(B[0] - A[0]) / len, (B[1] - A[1]) / len]; let nI = [-e[1], e[0]];
                const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2; if (!lumPip(mx + nI[0] * 0.05, my + nI[1] * 0.05, ring3)) nI = [e[1], -e[0]];
                const wins = []; ops.forEach(o => { const da = (o.a[0] - A[0]) * nI[0] + (o.a[1] - A[1]) * nI[1], db = (o.b[0] - A[0]) * nI[0] + (o.b[1] - A[1]) * nI[1]; if (Math.abs(da) > 0.6 || Math.abs(db) > 0.6) return;
                    const ta = (o.a[0] - A[0]) * e[0] + (o.a[1] - A[1]) * e[1], tb = (o.b[0] - A[0]) * e[0] + (o.b[1] - A[1]) * e[1], t0 = Math.max(0, Math.min(ta, tb)), t1 = Math.min(len, Math.max(ta, tb)); if (t1 - t0 < 0.1) return;
                    const zb = z0 + o.sill, hh = Math.min(o.h, H - o.sill); if (hh < 0.1) return; const w = { O: [A[0] + e[0] * t0, A[1] + e[1] * t0], u: e, w: t1 - t0, zb, hh, nO: [-nI[0], -nI[1]], nI, tau: o.tau, t0, t1 }; wins.push(w); W.push(w); });
                const ns = Math.max(1, Math.round(len / sw)), nv = Math.max(1, Math.round(H / sw)), a = len / ns * H / nv;
                for (let s = 0; s < ns; s++) for (let v = 0; v < nv; v++) { const t = len * (s + 0.5) / ns, z = H * (v + 0.5) / nv, glass = wins.some(w => t > w.t0 && t < w.t1 && z0 + z > w.zb && z0 + z < w.zb + w.hh);
                    add([A[0] + e[0] * t + nI[0] * 0.02, A[1] + e[1] * t + nI[1] * 0.02, z0 + z], [nI[0], nI[1], 0], a, glass ? LUM.rhoWin : LUM.rho, glass ? 'v' : 'w'); } }));
            // plan de travail
            const GW = solAnGrid(Rm.poly, 0.5, 150), wp = GW.pts.map(q => { const p = P3(q.x, q.y, Rm.z); return [p[0], p[1], z0 + 0.85]; });
            return { ring3, conv, z0, H, pt, nm, ar, rh, kd, W, wp, wpW: GW.pts, st: GW.st }; }
        // ce que voit chaque baie, direction par direction (ciel ou non), depuis 9 points de la baie : les rayons partent de la pièce et traversent le trou
        function lumWinVis(SC, w) { const NB = LUM.NB, vis = new Uint8Array(9 * NB * NB), O = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 };
            for (let ia = 0; ia < 3; ia++) for (let ib = 0; ib < 3; ib++) { const a = w.w * (ia * 0.33 + 0.17), b = w.hh * (ib * 0.33 + 0.17); O.x = w.O[0] + w.u[0] * a + w.nI[0] * 0.03; O.y = w.O[1] + w.u[1] * a + w.nI[1] * 0.03; O.z = w.zb + b;
                for (let i = 0; i < NB; i++) { const ph = -Math.PI / 2 + (i + 0.5) * Math.PI / NB; for (let j = NB >> 1; j < NB; j++) { const al = -Math.PI / 2 + (j + 0.5) * Math.PI / NB, ca = Math.cos(al);
                    d.x = ca * (Math.cos(ph) * w.nO[0] + Math.sin(ph) * w.u[0]); d.y = ca * (Math.cos(ph) * w.nO[1] + Math.sin(ph) * w.u[1]); d.z = Math.sin(al); if (!solBlocked(SC, O, d)) vis[((ia * 3 + ib) * NB + i) * NB + j] = 1; } } }
            w.vis = vis; }
        // lumière directe du ciel (couvert, éclairement horizontal extérieur = 1) et du dehors réfléchi (luminance 1) reçue en P (normale N) par les baies
        function lumDirect(B, P, N) { const NB = LUM.NB, Lz = 9 / (7 * Math.PI); let es = 0, eg = 0;
            for (const w of B.W) { if (!B.conv && !lumSees(B.ring3, P[0], P[1], w.O[0] + w.u[0] * w.w / 2 + w.nI[0] * 0.03, w.O[1] + w.u[1] * w.w / 2 + w.nI[1] * 0.03)) continue;
                const nu = Math.max(1, Math.min(8, Math.ceil(w.w / 0.3))), nv = Math.max(1, Math.min(8, Math.ceil(w.hh / 0.3))), dA = w.w * w.hh / (nu * nv);
                for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = w.w * (i + 0.5) / nu, b = w.hh * (j + 0.5) / nv, qx = w.O[0] + w.u[0] * a, qy = w.O[1] + w.u[1] * a, qz = w.zb + b;
                    let vx = qx - P[0], vy = qy - P[1], vz = qz - P[2]; const r2 = vx * vx + vy * vy + vz * vz, r = Math.sqrt(r2) || 1e-9; vx /= r; vy /= r; vz /= r;
                    const cp = N[0] * vx + N[1] * vy + N[2] * vz, cw = w.nO[0] * vx + w.nO[1] * vy; if (cp <= 1e-3 || cw <= 1e-3) continue; const dw = dA * cw / (r2 + dA / Math.PI);
                    const ph = Math.atan2(w.u[0] * vx + w.u[1] * vy, cw), al = Math.asin(Math.max(-1, Math.min(1, vz))), ip = Math.max(0, Math.min(NB - 1, Math.floor((ph + Math.PI / 2) / Math.PI * NB))), ja = Math.max(0, Math.min(NB - 1, Math.floor((al + Math.PI / 2) / Math.PI * NB)));
                    const sp = (a < w.w * 0.33 ? 0 : a < w.w * 0.67 ? 1 : 2) * 3 + (b < w.hh * 0.33 ? 0 : b < w.hh * 0.67 ? 1 : 2), v = vz > 0 ? w.vis[(sp * NB + ip) * NB + ja] : 0;
                    if (v) es += w.tau * Lz * (1 + 2 * vz) / 3 * cp * dw; else eg += w.tau * cp * dw; } }
            return [es, eg]; }
        // facteurs de forme : part de la lumière renvoyée par le carreau k qui arrive en j (normale Nj)
        function lumFF(B, Pj, Nj, k) { const P = B.pt[k], Nk = B.nm[k]; let vx = P[0] - Pj[0], vy = P[1] - Pj[1], vz = P[2] - Pj[2]; const r2 = vx * vx + vy * vy + vz * vz; if (r2 < 1e-8) return 0; const r = Math.sqrt(r2); vx /= r; vy /= r; vz /= r;
            const cj = Nj[0] * vx + Nj[1] * vy + Nj[2] * vz, ck = -(Nk[0] * vx + Nk[1] * vy + Nk[2] * vz); if (cj <= 0 || ck <= 0) return 0; if (!B.conv && !lumSees(B.ring3, Pj[0], Pj[1], P[0], P[1])) return 0; return cj * ck * B.ar[k] / (Math.PI * r2 + B.ar[k]); }
        // une pièce : facteur de lumière du jour et autonomie par point du plan de travail, heures où le soleil entre ; suns = soleils de l'année (avec poids en jours)
        async function lumRoomStudy(SC, B, suns, tick) { const n = B.pt.length, m = B.wp.length, up = [0, 0, 1], h = SOLAN_STEP / 60;
            B.W.forEach(w => lumWinVis(SC, w)); await tick(0.15);
            // lumière directe (ciel, dehors) sur les carreaux et le plan de travail
            const e0s = new Float64Array(n), e0g = new Float64Array(n), ws = new Float64Array(m), wg = new Float64Array(m);
            for (let k = 0; k < n; k++) { const [s, g] = lumDirect(B, B.pt[k], B.nm[k]); e0s[k] = s; e0g[k] = g; } for (let j = 0; j < m; j++) { const [s, g] = lumDirect(B, B.wp[j], up); ws[j] = s; wg[j] = g; } await tick(0.3);
            // rebonds : E = E0 + F·ρ·E ; au plan de travail Ewp = E0wp + Fwp·ρ·E. On résout R = Fwp·ρ·(I − Fρ)⁻¹ une fois pour toutes (Rᵗ = (I − Fρ)⁻ᵗ·(ρ·Fwpᵗ)).
            const F = new Float64Array(n * n); for (let j = 0; j < n; j++) { let s = 0; for (let k = 0; k < n; k++) if (k !== j) { const f = lumFF(B, B.pt[j], B.nm[j], k); F[j * n + k] = f; s += f; } if (s > 0.98) for (let k = 0; k < n; k++) F[j * n + k] *= 0.98 / s; }
            const T = new Float64Array(n * n); for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) T[k * n + j] = (j === k ? 1 : 0) - F[j * n + k] * B.rh[k];   // T = (I − Fρ)ᵗ
            await tick(0.45); const solve = lumLU(T, n); await tick(0.6);
            const R = new Float64Array(m * n), col = new Float64Array(n); for (let j = 0; j < m; j++) { let s = 0; for (let k = 0; k < n; k++) { const f = lumFF(B, B.wp[j], up, k); col[k] = f * B.rh[k]; s += f; } if (s > 0.98) for (let k = 0; k < n; k++) col[k] *= 0.98 / s; const x = solve(col); R.set(x, j * n); if (j % 20 === 19) await tick(0.6 + 0.15 * j / m); }
            const mul = (e0, j) => { let s = 0; for (let k = 0; k < n; k++) s += R[j * n + k] * e0[k]; return s; };
            const DFs = new Float64Array(m), Dg = new Float64Array(m); for (let j = 0; j < m; j++) { DFs[j] = ws[j] + mul(e0s, j); Dg[j] = wg[j] + mul(e0g, j); }
            // soleil direct, position par position : un carreau est au soleil si le rayon vers le soleil passe par une baie et n'est arrêté par rien dehors
            const lit = (P, N, d) => { const c = N[0] * d.x + N[1] * d.y + N[2] * d.z; if (c <= 0) return 0;
                for (const w of B.W) { const dn = w.nO[0] * d.x + w.nO[1] * d.y; if (dn <= 1e-4) continue; const t = ((w.O[0] - P[0]) * w.nO[0] + (w.O[1] - P[1]) * w.nO[1]) / dn; if (t <= 0) continue;
                    const hx = P[0] + d.x * t, hy = P[1] + d.y * t, hz = P[2] + d.z * t, a = (hx - w.O[0]) * w.u[0] + (hy - w.O[1]) * w.u[1], b = hz - w.zb; if (a < 0 || a > w.w || b < 0 || b > w.hh) continue;
                    if (!B.conv && !lumSees(B.ring3, P[0], P[1], hx - w.nO[0] * 0.03, hy - w.nO[1] * 0.03)) continue; if (!solBlocked(SC, { x: hx - w.nO[0] * 0.03, y: hy - w.nO[1] * 0.03, z: hz }, d)) return w.tau * c; } return 0; };
            const aut = new Float64Array(m); let tot = 0, sunIn = 0, di = 0; const nd = suns.reduce((a, S) => a + S.dirs.length, 0), es = new Float64Array(m);
            for (const S of suns) for (const d of S.dirs) { const hw = S.w * h, X = lumOut(d.z); tot += hw; const sp = []; for (let k = 0; k < n; k++) { const v = lit(B.pt[k], B.nm[k], d); if (v) sp.push(k, v); }
                let any = false; for (let j = 0; j < m; j++) { let e = lit(B.wp[j], up, d); if (e) any = true; for (let q = 0; q < sp.length; q += 2) e += R[j * n + sp[q]] * sp[q + 1]; es[j] = e; } if (any) sunIn += hw;
                for (let j = 0; j < m; j++) { const ecl = DFs[j] * X.dh + Dg[j] * LUM.rhoExt * (X.dh + X.dn * d.z) / Math.PI + X.dn * es[j], eov = DFs[j] * X.ov + Dg[j] * LUM.rhoExt * X.ov / Math.PI;
                    aut[j] += hw * (LUM.clair * (ecl >= LUM.lux ? 1 : 0) + (1 - LUM.clair) * (eov >= LUM.lux ? 1 : 0)); }
                if (++di % 12 === 0) await tick(0.75 + 0.25 * di / nd); }
            const cells = B.wpW.map((q, j) => ({ x: q.x, y: q.y, df: 100 * (DFs[j] + Dg[j] * LUM.rhoExt / Math.PI), aut: tot ? 100 * aut[j] / tot : 0 }));
            const avg = (k) => cells.length ? cells.reduce((s, c) => s + c[k], 0) / cells.length : 0;
            return { cells, st: B.st, df: avg('df'), aut: avg('aut'), y: sunIn, wins: B.W.length }; }
        // toutes les pièces : ouvertures du niveau, boîte, étude ; prog(f) peut tout arrêter en renvoyant false
        async function lumRooms(SC, rooms, P3, suns, prog) { const out = []; let t0 = performance.now();
            for (let i = 0; i < rooms.length; i++) { const Rm = rooms[i], L = (Rm.bld.lvls || []).find(x => x.id === Rm.lvl), Ws = shapes.filter(x => x.type === 'hatch' && x.wallMat && (x.lvl || 'rdc') === Rm.lvl);
                const Hh = (L && L.h) || (Ws.length ? Math.max(...Ws.map(x => x.wz ? x.wz.t - x.wz.b : 0)) : 0) || 2500;
                const ops = []; Ws.forEach(x => (x.openings || []).forEach(o => { if (!lumOpLights(o)) return; const a = P3(o.a.x, o.a.y, 0), b = P3(o.b.x, o.b.y, 0); ops.push({ a: [a[0], a[1]], b: [b[0], b[1]], sill: (o.sill || 0) / 1000, h: (o.h || 1250) / 1000, tau: o.kind === 'baie' ? 1 : LUM.tau }); }));
                const B = lumBox(Rm, Hh / 1000, P3, ops), tick = async (f) => { if (performance.now() - t0 > 100) { t0 = performance.now(); if (prog && prog((i + f) / rooms.length) === false) throw new Error('calcul interrompu'); await new Promise(r => setTimeout(r, 0)); } };
                out.push(await lumRoomStudy(SC, B, suns, tick)); }
            return out; }
