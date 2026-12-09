        // MISE EN PAGE — PDF : contexte de dessin vectoriel (PdfCtx), PDF de la feuille (vectoriel ou image), impression
        // PDF de la feuille : rendu raster haute définition (≈ 160 dpi, 110 dpi en A1/A0)
        // ---- PDF VECTORIEL : un faux « contexte de dessin » qui écrit directement dans le PDF (traits, textes, images) au lieu de pixels ;
        // les mêmes fonctions de dessin servent à l'écran et au PDF. Unités du dessin : px de la feuille (k par mm) → mm du PDF.
        function pdfColor(css) { const s = String(css || '').trim().toLowerCase(); let m;
            if (!s || s === 'transparent' || s === 'none') return { r: 0, g: 0, b: 0, a: 0 };
            const N = { white: '#ffffff', black: '#000000', red: '#ff0000', blue: '#0000ff', green: '#008000', gray: '#808080', grey: '#808080', yellow: '#ffff00', orange: '#ffa500' }; const t = N[s] || s;
            if ((m = /^#([0-9a-f]{3,8})$/.exec(t))) { let h = m[1]; if (h.length <= 4) h = h.split('').map(c => c + c).join(''); return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 }; }
            if ((m = /^rgba?\(([^)]+)\)$/.exec(t))) { const v = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat); return { r: v[0] || 0, g: v[1] || 0, b: v[2] || 0, a: v.length > 3 ? (String(m[1]).includes('%') && v[3] > 1 ? v[3] / 100 : v[3]) : 1 }; }
            if ((m = /^hsla?\(([^)]+)\)$/.exec(t))) { const v = m[1].split(/[\s,\/%]+/).filter(Boolean).map(parseFloat), h = (v[0] % 360) / 360, sa = v[1] / 100, l = v[2] / 100, q = l < .5 ? l * (1 + sa) : l + sa - l * sa, p = 2 * l - q, f = (x) => { x = (x + 1) % 1; return x < 1 / 6 ? p + (q - p) * 6 * x : x < .5 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p; }; return { r: f(h + 1 / 3) * 255, g: f(h) * 255, b: f(h - 1 / 3) * 255, a: v.length > 3 ? v[3] : 1 }; }
            return { r: 0, g: 0, b: 0, a: 1 }; }
        class PdfCtx {
            constructor(doc, k, bw) { this.doc = doc; this.k = k; this.bw = !!bw; this.__pdf = true; this.canvas = { width: 1e6, height: 1e6 }; this._st = []; this._p = []; this._gs = {};
                this.s = { m: [1, 0, 0, 1, 0, 0], lineWidth: 1, strokeStyle: '#000', fillStyle: '#000', globalAlpha: 1, dash: [], dashOffset: 0, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', lineCap: 'butt', lineJoin: 'miter' };
                this._mc = document.createElement('canvas').getContext('2d'); }
            // état
            get lineWidth() { return this.s.lineWidth; } set lineWidth(v) { if (v > 0) this.s.lineWidth = +v; }
            get strokeStyle() { return this.s.strokeStyle; } set strokeStyle(v) { this.s.strokeStyle = v; }
            get fillStyle() { return this.s.fillStyle; } set fillStyle(v) { this.s.fillStyle = v; }
            get globalAlpha() { return this.s.globalAlpha; } set globalAlpha(v) { this.s.globalAlpha = Math.max(0, Math.min(1, +v)); }
            get font() { return this.s.font; } set font(v) { this.s.font = v; }
            get textAlign() { return this.s.textAlign; } set textAlign(v) { this.s.textAlign = v; }
            get textBaseline() { return this.s.textBaseline; } set textBaseline(v) { this.s.textBaseline = v; }
            get lineCap() { return this.s.lineCap; } set lineCap(v) { this.s.lineCap = v; }
            get lineJoin() { return this.s.lineJoin; } set lineJoin(v) { this.s.lineJoin = v; }
            get lineDashOffset() { return this.s.dashOffset; } set lineDashOffset(v) { this.s.dashOffset = +v || 0; }
            set globalCompositeOperation(v) {} get globalCompositeOperation() { return 'source-over'; }
            set shadowColor(v) {} set shadowBlur(v) {} set shadowOffsetX(v) {} set shadowOffsetY(v) {} set imageSmoothingEnabled(v) {} set miterLimit(v) {} set filter(v) {}
            setLineDash(a) { this.s.dash = (a || []).map(Number); } getLineDash() { return this.s.dash.slice(); }
            save() { this._st.push(Object.assign({}, this.s, { m: this.s.m.slice(), dash: this.s.dash.slice() })); this.doc.saveGraphicsState(); }
            restore() { if (!this._st.length) return; this.s = this._st.pop(); this.doc.restoreGraphicsState(); }
            // transformations
            _mul(n) { const [a, b, c, d, e, f] = this.s.m; this.s.m = [a * n[0] + c * n[1], b * n[0] + d * n[1], a * n[2] + c * n[3], b * n[2] + d * n[3], a * n[4] + c * n[5] + e, b * n[4] + d * n[5] + f]; }
            transform(a, b, c, d, e, f) { this._mul([a, b, c, d, e, f]); } setTransform(a, b, c, d, e, f) { if (typeof a === 'object' && a) { this.s.m = [a.a, a.b, a.c, a.d, a.e, a.f]; return; } this.s.m = [a, b, c, d, e, f]; } resetTransform() { this.s.m = [1, 0, 0, 1, 0, 0]; }
            translate(x, y) { this._mul([1, 0, 0, 1, x, y]); } scale(x, y) { this._mul([x, 0, 0, y, 0, 0]); } rotate(r) { const c = Math.cos(r), s = Math.sin(r); this._mul([c, s, -s, c, 0, 0]); }
            getTransform() { const [a, b, c, d, e, f] = this.s.m; return new DOMMatrix([a, b, c, d, e, f]); }
            _t(x, y) { const m = this.s.m; return [(m[0] * x + m[2] * y + m[4]) / this.k, (m[1] * x + m[3] * y + m[5]) / this.k]; }
            _sc() { const m = this.s.m; return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) / this.k; }
            // chemin (gardé en mm de la feuille, transformation appliquée au fil de l'eau comme le fait un vrai canvas)
            beginPath() { this._p = []; } closePath() { this._p.push(['z']); }
            moveTo(x, y) { this._p.push(['m', ...this._t(x, y)]); this._cur = [x, y]; this._start = [x, y]; } lineTo(x, y) { if (!this._p.length) return this.moveTo(x, y); this._p.push(['l', ...this._t(x, y)]); this._cur = [x, y]; }
            bezierCurveTo(a, b, c, d, x, y) { if (!this._p.length) this.moveTo(a, b); this._p.push(['c', ...this._t(a, b), ...this._t(c, d), ...this._t(x, y)]); this._cur = [x, y]; }
            quadraticCurveTo(qx, qy, x, y) { const [x0, y0] = this._cur || [qx, qy]; this.bezierCurveTo(x0 + 2 / 3 * (qx - x0), y0 + 2 / 3 * (qy - y0), x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), x, y); }
            ellipse(cx, cy, rx, ry, rot, a0, a1, ccw) { let sw = a1 - a0; if (!ccw && sw < 0) sw = sw % (2 * Math.PI) + 2 * Math.PI; if (ccw && sw > 0) sw = sw % (2 * Math.PI) - 2 * Math.PI; if (!ccw && a1 - a0 >= 2 * Math.PI) sw = 2 * Math.PI; if (ccw && a0 - a1 >= 2 * Math.PI) sw = -2 * Math.PI;
                const n = Math.max(1, Math.ceil(Math.abs(sw) / (Math.PI / 2))), d = sw / n, cr = Math.cos(rot || 0), sr = Math.sin(rot || 0), P = (t) => { const x = rx * Math.cos(t), y = ry * Math.sin(t); return [cx + x * cr - y * sr, cy + x * sr + y * cr]; }, D = (t) => { const x = -rx * Math.sin(t), y = ry * Math.cos(t); return [x * cr - y * sr, x * sr + y * cr]; };
                const p0 = P(a0); if (this._p.length) this.lineTo(p0[0], p0[1]); else this.moveTo(p0[0], p0[1]); const al = 4 / 3 * Math.tan(d / 4);
                for (let i = 0; i < n; i++) { const t0 = a0 + i * d, t1 = t0 + d, q0 = P(t0), q1 = P(t1), d0 = D(t0), d1 = D(t1); this.bezierCurveTo(q0[0] + al * d0[0], q0[1] + al * d0[1], q1[0] - al * d1[0], q1[1] - al * d1[1], q1[0], q1[1]); } }
            arc(cx, cy, r, a0, a1, ccw) { this.ellipse(cx, cy, r, r, 0, a0, a1, ccw); }
            arcTo(x1, y1, x2, y2, r) { const [x0, y0] = this._cur || [x1, y1], v1 = [x0 - x1, y0 - y1], v2 = [x2 - x1, y2 - y1], l1 = Math.hypot(...v1), l2 = Math.hypot(...v2); if (!r || !l1 || !l2) return this.lineTo(x1, y1);
                const u1 = [v1[0] / l1, v1[1] / l1], u2 = [v2[0] / l2, v2[1] / l2], th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))), t = r / Math.tan(th / 2); if (!isFinite(t)) return this.lineTo(x1, y1);
                const p1 = [x1 + u1[0] * t, y1 + u1[1] * t], p2 = [x1 + u2[0] * t, y1 + u2[1] * t], bis = [u1[0] + u2[0], u1[1] + u2[1]], bl = Math.hypot(...bis), dc = r / Math.sin(th / 2), c = [x1 + bis[0] / bl * dc, y1 + bis[1] / bl * dc];
                const a0 = Math.atan2(p1[1] - c[1], p1[0] - c[0]), a1 = Math.atan2(p2[1] - c[1], p2[0] - c[0]), cross = u1[0] * u2[1] - u1[1] * u2[0]; this.lineTo(p1[0], p1[1]); this.arc(c[0], c[1], r, a0, a1, cross > 0); }
            rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
            roundRect(x, y, w, h, r) { r = Math.min(Array.isArray(r) ? r[0] || 0 : r || 0, Math.abs(w) / 2, Math.abs(h) / 2); if (!r) return this.rect(x, y, w, h); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); }
            _emit(P) { const d = this.doc; let any = false; for (const o of P) { if (o[0] === 'm') { d.moveTo(o[1], o[2]); any = true; } else if (o[0] === 'l') d.lineTo(o[1], o[2]); else if (o[0] === 'c') d.curveTo(o[1], o[2], o[3], o[4], o[5], o[6]); else if (o[0] === 'z') d.close(); } return any; }
            _gray(c, line) { if (!this.bw) return c; const v = line ? Math.min(c.r, c.g, c.b) : 0.3 * c.r + 0.59 * c.g + 0.11 * c.b, g = line && v > 235 ? 255 : line ? Math.round(v * 0.25) : Math.round(v); return { r: g, g: g, b: g, a: c.a }; }
            _alpha(a) { a = Math.round(a * 100) / 100; if (a >= 1) a = 1; const key = String(a); if (!this._gs[key]) this._gs[key] = new this.doc.GState({ opacity: a, 'stroke-opacity': a }); this.doc.setGState(this._gs[key]); }
            _style(st) { if (st && typeof st === 'object') return st.__c ? pdfColor(st.__c) : { r: 200, g: 200, b: 200, a: 1 }; return pdfColor(st); }
            _pathOf(p) { if (p && p.__ops) { const keep = this._p; this._p = []; p.__ops(this); const r = this._p; this._p = keep; return r; } return p ? [] : this._p; }
            stroke(p) { const P = this._pathOf(p); if (!P.length) return; const c = this._gray(this._style(this.s.strokeStyle), true), a = c.a * this.s.globalAlpha; if (a <= 0.003) return; const d = this.doc, sc = this._sc();
                d.setDrawColor(Math.round(c.r), Math.round(c.g), Math.round(c.b)); d.setLineWidth(Math.max(0.02, this.s.lineWidth * sc)); this._alpha(a);
                d.setLineDashPattern(this.s.dash.length ? this.s.dash.map(v => Math.max(0.01, v * sc)) : [], (this.s.dashOffset || 0) * sc);
                try { d.setLineCap(this.s.lineCap === 'round' ? 'round' : this.s.lineCap === 'square' ? 'square' : 'butt'); d.setLineJoin(this.s.lineJoin === 'round' ? 'round' : this.s.lineJoin === 'bevel' ? 'bevel' : 'miter'); } catch (e) {}
                if (this._emit(P)) d.stroke(); }
            fill(p, rule) { if (typeof p === 'string') { rule = p; p = null; } const P = this._pathOf(p); if (!P.length) return; const c = this._gray(this._style(this.s.fillStyle), false), a = c.a * this.s.globalAlpha; if (a <= 0.003) return; const d = this.doc;
                d.setFillColor(Math.round(c.r), Math.round(c.g), Math.round(c.b)); this._alpha(a); if (this._emit(P)) { if (rule === 'evenodd' && d.fillEvenOdd) d.fillEvenOdd(); else d.fill(); } }
            clip(p, rule) { if (typeof p === 'string') { rule = p; p = null; } const P = this._pathOf(p); if (!P.length) return; const d = this.doc;
                // boîte de la découpe (mm de feuille) : une image n'est écrite que sur cette partie
                let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; P.forEach(e => { for (let i = 1; i + 1 < e.length; i += 2) { const x = e[i], y = e[i + 1]; if (typeof x !== 'number' || typeof y !== 'number') continue; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
                if (x1 >= x0) { const c = this.s.cb; this.s.cb = c ? [Math.max(c[0], x0), Math.max(c[1], y0), Math.min(c[2], x1), Math.min(c[3], y1)] : [x0, y0, x1, y1]; } if (this._emit(P)) { if (rule === 'evenodd' && d.clipEvenOdd) d.clipEvenOdd(); else d.clip(); d.discardPath(); } }
            fillRect(x, y, w, h) { const keep = this._p; this._p = []; this.rect(x, y, w, h); this.fill(); this._p = keep; }
            strokeRect(x, y, w, h) { const keep = this._p; this._p = []; this.rect(x, y, w, h); this.stroke(); this._p = keep; }
            clearRect(x, y, w, h) { const f = this.s.fillStyle, a = this.s.globalAlpha; this.s.fillStyle = '#fff'; this.s.globalAlpha = 1; this.fillRect(x, y, w, h); this.s.fillStyle = f; this.s.globalAlpha = a; }
            isPointInPath() { return false; } isPointInStroke() { return false; }
            createLinearGradient() { const g = { __c: null, addColorStop(o, c) { if (g.__c === null) g.__c = c; } }; return g; } createRadialGradient() { return this.createLinearGradient(); } createPattern() { return { __c: '#c8c8c8' }; }
            getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h }; } putImageData() {}
            // textes
            /* largeur d'un texte mesurée avec la police du PDF elle-même (et non celle de l'écran) : les mots se placent là où le PDF les écrit — plus de blancs ni de débords */
            _pdfTxt(t) { return String(t == null ? '' : t).replace(/²/g, '2').replace(/³/g, '3').replace(/[→⟶]/g, '->').replace(/[←]/g, '<-').replace(/[≈]/g, '~').replace(/[✓✔]/g, 'v').replace(/[^\x20-\x7e -ÿŒœŠšŸŽžƒˆ˜–—‘’‚“”„†‡•…‰‹›€™′″²³]/g, ''); }
            _pdfFont() { const fs = String(this.s.font || ''), bold = /bold|[6-9]00/.test(fs), it = /italic|oblique/.test(fs), fam = /courier|monospace/i.test(fs) ? 'courier' : /times|georgia|(^|[\s,"])serif/i.test(fs) && !/sans-serif[^,]*$/i.test(fs.split(',')[0]) ? 'times' : 'helvetica';
                const m = this.s.m, sx = Math.hypot(m[0], m[1]) || 1; this.doc.setFont(fam, bold && it ? 'bolditalic' : bold ? 'bold' : it ? 'italic' : 'normal'); this.doc.setFontSize(this._fontPx() * sx / this.k / 0.3528); return sx; }
            measureText(t) { try { const txt = this._pdfTxt(t); if (txt && this.doc && this.doc.getTextWidth) { const sx = this._pdfFont(); return { width: this.doc.getTextWidth(txt) * this.k / sx }; } } catch (e) {} this._mc.font = this.s.font; return this._mc.measureText(t); }
            _fontPx() { const m = /([\d.]+)px/.exec(this.s.font || ''); return m ? +m[1] : 10; }
            fillText(t, x, y, maxW) { t = String(t == null ? '' : t); if (!t.trim()) return; const d = this.doc, c = this._gray(this._style(this.s.fillStyle), true), a = c.a * this.s.globalAlpha; if (a <= 0.003) return;
                const txt = this._pdfTxt(t);   /* m² et m³ : les polices du PDF n'ont pas l'exposant, il s'écrit m2 / m3 */
                if (!txt.trim()) return; const m = this.s.m, sx = Math.hypot(m[0], m[1]), px = this._fontPx(); let mm = px * sx / this.k; const bold = /bold|[6-9]00/.test(this.s.font || ''), it = /italic|oblique/.test(this.s.font || '');
                let w = this.measureText(t).width; if (maxW > 0 && w > maxW) { mm *= maxW / w; w = maxW; }
                const fs = String(this.s.font || ''), fam = /courier|monospace/i.test(fs) ? 'courier' : /times|georgia|(^|[\s,"])serif/i.test(fs) && !/sans-serif[^,]*$/i.test(fs.split(',')[0]) ? 'times' : 'helvetica'; d.setFont(fam, bold && it ? 'bolditalic' : bold ? 'bold' : it ? 'italic' : 'normal'); d.setFontSize(mm / 0.3528); d.setTextColor(Math.round(c.r), Math.round(c.g), Math.round(c.b)); this._alpha(a);
                const al = this.s.textAlign, dx = al === 'center' ? -w / 2 : al === 'right' || al === 'end' ? -w : 0, bl = this.s.textBaseline, dy = bl === 'middle' ? px * 0.35 : bl === 'top' || bl === 'hanging' ? px * 0.78 : bl === 'bottom' || bl === 'ideographic' ? -px * 0.22 : 0;
                const [X, Y] = this._t(x + dx, y + dy), ang = -Math.atan2(m[1], m[0]) * 180 / Math.PI, ww = w * sx / this.k, tw = d.getTextWidth(txt), hs = tw > 0 ? Math.min(100, Math.max(50, 100 * ww / tw)) : 100;
                d.text(txt, X, Y, { angle: Math.abs(ang) > 0.01 ? ang : 0, horizontalScale: Math.abs(hs - 100) > 3 ? hs / 100 : undefined }); }
            strokeText() {}
            // images (fonds de plan, vues 3D, logos) : une image nette au bon endroit, tournée si besoin
            drawImage(img, ...a) { let sx = 0, sy = 0, sw, sh, dx, dy, dw, dh; const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height; if (!iw || !ih) return;
                if (a.length === 2) { [dx, dy] = a; dw = iw; dh = ih; sw = iw; sh = ih; } else if (a.length === 4) { [dx, dy, dw, dh] = a; sw = iw; sh = ih; } else { [sx, sy, sw, sh, dx, dy, dw, dh] = a; }
                let c0 = this._t(dx, dy), c1 = this._t(dx + dw, dy), c3 = this._t(dx, dy + dh), wmm = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]), hmm = Math.hypot(c3[0] - c0[0], c3[1] - c0[1]); if (wmm < 0.05 || hmm < 0.05) return;
                // image droite : seule la partie dans la découpe (une fenêtre de mise en page) est gardée — un fond de plan entier pesait des dizaines de Mo
                const cb = this.s.cb, straight = Math.abs(c1[1] - c0[1]) < 1e-6 && Math.abs(c3[0] - c0[0]) < 1e-6 && c1[0] > c0[0] && c3[1] > c0[1];
                if (cb) {   // coins de la découpe ramenés dans l'image (droite ou tournée) : on n'en garde que la partie utile
                    const ex = [c1[0] - c0[0], c1[1] - c0[1]], ey = [c3[0] - c0[0], c3[1] - c0[1]], det = ex[0] * ey[1] - ex[1] * ey[0]; if (Math.abs(det) < 1e-12) return;
                    let fa0 = 1, fa1 = 0, fb0 = 1, fb1 = 0; [[cb[0], cb[1]], [cb[2], cb[1]], [cb[2], cb[3]], [cb[0], cb[3]]].forEach(([X, Y]) => { const px = X - c0[0], py = Y - c0[1], u = (px * ey[1] - py * ey[0]) / det, v = (ex[0] * py - ex[1] * px) / det; fa0 = Math.min(fa0, u); fa1 = Math.max(fa1, u); fb0 = Math.min(fb0, v); fb1 = Math.max(fb1, v); });
                    fa0 = Math.max(0, fa0); fb0 = Math.max(0, fb0); fa1 = Math.min(1, fa1); fb1 = Math.min(1, fb1); if (fa1 - fa0 <= 1e-6 || fb1 - fb0 <= 1e-6) return;
                    if (fa0 > 0 || fb0 > 0 || fa1 < 1 || fb1 < 1) { sx += sw * fa0; sy += sh * fb0; sw *= fa1 - fa0; sh *= fb1 - fb0; const P0 = [c0[0] + ex[0] * fa0 + ey[0] * fb0, c0[1] + ex[1] * fa0 + ey[1] * fb0];
                        c1 = [P0[0] + ex[0] * (fa1 - fa0), P0[1] + ex[1] * (fa1 - fa0)]; c3 = [P0[0] + ey[0] * (fb1 - fb0), P0[1] + ey[1] * (fb1 - fb0)]; c0 = P0; wmm = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]); hmm = Math.hypot(c3[0] - c0[0], c3[1] - c0[1]);
                        dx = 0; dy = 0; dw = 1; dh = 1; } }
                const res = Math.min(12, this.k * 1.3, Math.max(3, Math.sqrt(4e7 / (wmm * hmm)))), cw = Math.max(1, Math.min(Math.round(wmm * res), sw * 2)), ch = Math.max(1, Math.min(Math.round(hmm * res), sh * 2)), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
                const g = cv.getContext('2d'); try { g.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch); } catch (e) { return; }
                if (this.bw) { const D = g.getImageData(0, 0, cw, ch), q = D.data; for (let i = 0; i < q.length; i += 4) { const v = 0.3 * q[i] + 0.59 * q[i + 1] + 0.11 * q[i + 2]; q[i] = q[i + 1] = q[i + 2] = v; } g.putImageData(D, 0, 0); }
                let alpha = false; try { const D = g.getImageData(0, 0, Math.min(cw, 64), Math.min(ch, 64)).data; for (let i = 3; i < D.length; i += 4) if (D[i] < 250) { alpha = true; break; } } catch (e) {}
                const ang = Math.atan2(c1[1] - c0[1], c1[0] - c0[0]) * 180 / Math.PI; this._alpha(this.s.globalAlpha);
                if (alpha && straight) { const w2 = document.createElement('canvas'); w2.width = cw; w2.height = ch; const g3 = w2.getContext('2d'); g3.fillStyle = '#fff'; g3.fillRect(0, 0, cw, ch); g3.drawImage(cv, 0, 0); g.clearRect(0, 0, cw, ch); g.drawImage(w2, 0, 0); alpha = false; }   // sur fond blanc : JPEG, bien plus léger
                const data = alpha ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.88), fmt = alpha ? 'PNG' : 'JPEG';
                if (Math.abs(ang) < 0.01) this.doc.addImage(data, fmt, c0[0], c0[1], wmm, hmm, undefined, 'FAST');
                else { const c2 = [c1[0] + c3[0] - c0[0], c1[1] + c3[1] - c0[1]], X = [c0[0], c1[0], c2[0], c3[0]], Y = [c0[1], c1[1], c2[1], c3[1]], bx = Math.min(...X), by = Math.min(...Y), bw = Math.max(...X) - bx, bh = Math.max(...Y) - by, rs = Math.min(12, this.k * 1.3, Math.max(3, Math.sqrt(4e7 / (bw * bh)))), cv2 = document.createElement('canvas');   // tournée : remise dans un cadre droit (coins transparents)
                    cv2.width = Math.max(1, Math.round(bw * rs)); cv2.height = Math.max(1, Math.round(bh * rs)); const g2 = cv2.getContext('2d'); g2.setTransform((c1[0] - c0[0]) / cw * rs, (c1[1] - c0[1]) / cw * rs, (c3[0] - c0[0]) / ch * rs, (c3[1] - c0[1]) / ch * rs, (c0[0] - bx) * rs, (c0[1] - by) * rs); g2.drawImage(cv, 0, 0);
                    if (cb) { const w3 = document.createElement('canvas'); w3.width = cv2.width; w3.height = cv2.height; const g4 = w3.getContext('2d'); g4.fillStyle = '#fff'; g4.fillRect(0, 0, w3.width, w3.height); g4.drawImage(cv2, 0, 0); this.doc.addImage(w3.toDataURL('image/jpeg', 0.88), 'JPEG', bx, by, bw, bh, undefined, 'FAST'); }   // dans une fenêtre : sur fond blanc, en JPEG
                    else this.doc.addImage(cv2.toDataURL('image/png'), 'PNG', bx, by, bw, bh, undefined, 'FAST'); } }
        }
        const lpDpi = () => { const P = lpPage(); return P.W * P.H > 420 * 600 ? 110 : 160; };
        // le PDF de la feuille : vectoriel (traits et textes nets à toutes les échelles, épaisseurs exactes en mm) ou image ; couleur ou noir et blanc
        function lpBuildPDF(opt) { opt = Object.assign({ vec: printSettings.lpVec !== false, bw: !!printSettings.bw }, opt || {});
            const P = lpPage(), dpi = lpDpi(), k = dpi / 25.4, { jsPDF } = window.jspdf, oriO = layoutData.orient === 'landscape' ? 'landscape' : 'portrait', doc = opt.doc || new jsPDF({ orientation: oriO, unit: 'mm', format: layoutData.paper.toLowerCase(), compress: opt.compress !== false });
            if (opt.doc) doc.addPage(layoutData.paper.toLowerCase(), oriO);
            const keepCam = { x: camera.x, y: camera.y, zoom: camera.zoom }, keepX = vecExact;
            if (opt.vec) { const c = new PdfCtx(doc, k, opt.bw); try { vecExact = true; lpDrawSheet(c, 0, 0, k, true); } finally { vecExact = keepX; camera.x = keepCam.x; camera.y = keepCam.y; camera.zoom = keepCam.zoom; } return doc; }
            const cv = document.createElement('canvas'); cv.width = Math.round(P.W * k); cv.height = Math.round(P.H * k);
            const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
            try { lpDrawSheet(c, 0, 0, k, true); } finally { camera.x = keepCam.x; camera.y = keepCam.y; camera.zoom = keepCam.zoom; }
            if (opt.bw) canvasToBW(cv);
            doc.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, P.W, P.H, undefined, 'FAST'); return doc; }
        // noir et blanc : les traits et textes de couleur deviennent noirs (la couleur la plus sombre du pixel), les aplats clairs restent clairs
        function canvasToBW(cv) { const g = cv.getContext('2d'), D = g.getImageData(0, 0, cv.width, cv.height), q = D.data; for (let i = 0; i < q.length; i += 4) { const m = Math.min(q[i], q[i + 1], q[i + 2]), l = 0.3 * q[i] + 0.59 * q[i + 1] + 0.11 * q[i + 2], v = Math.min(l, m < 200 ? m * 0.5 : m); q[i] = q[i + 1] = q[i + 2] = v; } g.putImageData(D, 0, 0); }
        // même PDF que lpBuildPDF, fenêtre par fenêtre avec la barre de progression (une mise en page chargée peut demander du temps)
        async function lpBuildPDFAsync(opt) { opt = Object.assign({ vec: printSettings.lpVec !== false, bw: !!printSettings.bw }, opt || {});
            const P = lpPage(), dpi = lpDpi(), k = dpi / 25.4, { jsPDF } = window.jspdf, oriO = layoutData.orient === 'landscape' ? 'landscape' : 'portrait', doc = opt.doc || new jsPDF({ orientation: oriO, unit: 'mm', format: layoutData.paper.toLowerCase(), compress: opt.compress !== false });
            if (opt.doc) doc.addPage(layoutData.paper.toLowerCase(), oriO);   /* recueil : une page de plus, au format de cette feuille */
            const pre = opt.pre || '';
            const keepCam = { x: camera.x, y: camera.y, zoom: camera.zoom }, keepX = vecExact, V = layoutData.vps, N = V.length + 3; let c, cv = null;
            const nm = (v) => v.title || (lpIsSit(v) ? 'situation' : lpFlat(v) ? 'image' : v.v3 ? 'vue 3D' : 'plan au ' + lpScaleTxt(v.scale));
            try { await busyStep(pre + 'Impression : préparation de la feuille', 1, N); await sitReadyAll(8000);   /* cartes de situation chargées */
                if (opt.vec) { c = new PdfCtx(doc, k, opt.bw); vecExact = true; } else { cv = document.createElement('canvas'); cv.width = Math.round(P.W * k); cv.height = Math.round(P.H * k); c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); }
                lpSheetStart(c, 0, 0, k);
                for (let i = 0; i < V.length; i++) { await busyStep(pre + 'Impression : fenêtre ' + (i + 1) + ' sur ' + V.length + ' (' + nm(V[i]) + ')', i + 2, N); lpSheetVp(c, V[i], 0, 0, k, true); }
                await busyStep(pre + 'Impression : cartouche, textes de la feuille', N - 1, N); lpSheetEnd(c, 0, 0, k, true);
                if (cv) { await busyStep(pre + 'Impression : image de la feuille', N, N); if (opt.bw) canvasToBW(cv); doc.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, P.W, P.H, undefined, 'FAST'); }
                else await busyStep(pre + 'Impression : écriture du PDF', N, N);
            } finally { vecExact = keepX; camera.x = keepCam.x; camera.y = keepCam.y; camera.zoom = keepCam.zoom; }
            return doc; }
        // toutes les présentations du projet dans un seul PDF (une page par feuille, chacune à son format et avec son cartouche), dans l'ordre des onglets
        async function lpPrintAllPDF() {
            if (!window.jspdf) { mcAlert('jsPDF indisponible (connexion ?).'); return; } if (!layouts.length) return;
            const keep = layoutIdx, n = layouts.length; let doc = null, pages = 0;
            try { for (let i = 0; i < n; i++) { lpSwitch(i); draw(); await new Promise(r => setTimeout(r, 30)); doc = await lpBuildPDFAsync({ doc, pre: 'Feuille ' + (i + 1) + ' / ' + n + ' (' + lpName(layoutData, i) + ') — ' }); pages++; } }
            catch (e) { console.error(e); busyEnd(); try { lpSwitch(keep); } catch (e2) {} draw(); updateCommandMessageText('MISE EN PAGE : le recueil PDF n\'a pas pu être produit (' + (e && e.message || e) + ').'); mcAlert('Le recueil PDF n\'a pas pu être produit :\n' + (e && e.message || e)); return; }
            lpSwitch(keep); const base = (fileName ? baseName(fileName) : 'plan') + '_recueil';
            try { await busyStep('Impression : enregistrement du recueil', 1, 1); doc.save(base + '.pdf'); } finally { busyEnd(); }
            updateCommandMessageText('MISE EN PAGE : ' + base + '.pdf produit, ' + pages + ' feuille(s) dans l\'ordre des onglets, chacune à son format.'); draw(); }
        async function lpPrintPDF() {
            if (!window.jspdf) { mcAlert('jsPDF indisponible (connexion ?).'); return; }
            if (!layoutData.vps.length && !(await mcConfirm('La feuille n\'a aucune fenêtre. Produire quand même le PDF ?'))) return;
            let doc; try { doc = await lpBuildPDFAsync(); } catch (e) { console.error(e); busyEnd(); updateCommandMessageText('MISE EN PAGE : le PDF n\'a pas pu être produit (' + (e && e.message || e) + ').'); mcAlert('Le PDF de la mise en page n\'a pas pu être produit :\n' + (e && e.message || e)); draw(); return; }
            try { await busyStep('Impression : enregistrement du fichier', 1, 1); } catch (e) {} const base = (fileName ? baseName(fileName) : 'plan') + '_' + (lpName(layoutData, layoutIdx).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'presentation'), vec = printSettings.lpVec !== false;
            try { doc.save(base + '.pdf'); } finally { busyEnd(); } updateCommandMessageText('MISE EN PAGE : ' + base + '.pdf produit (' + layoutData.paper + ' ' + (layoutData.orient === 'landscape' ? 'paysage' : 'portrait') + ', ' + layoutData.vps.length + ' fenêtre(s), ' + (vec ? 'vectoriel' : lpDpi() + ' dpi') + (printSettings.bw ? ', noir et blanc' : '') + ').');
            draw();
        }
