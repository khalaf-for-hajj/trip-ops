// =====================================================================
//  قوالب البطاقات — بهوية حملة الخلف للحج والعمرة
//  مأخوذة من تصاميم الحملة: بطاقة التعليمات، الإعلان العمودي، البرنامج اليومي، الأغلفة، أيقونات القروبات
//  صيغة محتوى البطاقة (سطر لكل عنصر):
//    سطر عادي            ← فقرة (أول فقرة تظهر عنوانًا كبيرًا)
//    > سطر               ← سطر ذهبي تحت العنوان
//    - سطر               ← صندوق مستقل بنقطة ذهبية
//    الوقت | النشاط       ← صف بعمودين
//    *كلمة*              ← تمييز الكلمة بلون الحملة
// =====================================================================

const BRAND = {
  name: 'حملة الخلف للحج والعمرة',
  short: 'حملة الخلف',
  footer: 'إدارة حملة الخلف',
  teal: '#1e7272',
  teal2: '#238b8c',
  poster: '#579d95',
  gold: '#c2922c',
  goldSoft: '#e3c27a',
  grey: '#efefef',
  ink: '#3a4644',
  logo: 'logo.png',
  logoWhite: 'logo-white.png',
  font: 'Tajawal'
};

const CARD_TEMPLATES = [
  { id: 'notice', name: 'بطاقة تعليمات', color: '#1e7272', pill: 'تنويه مهم' },
  { id: 'poster', name: 'إعلان عمودي', color: '#579d95', pill: '' },
  { id: 'program', name: 'البرنامج اليومي', color: '#c2922c' },
  { id: 'cover_alert', name: 'غلاف «تنبيه»', color: '#d32f2f', image: 'templates/cover-alert.jpg' },
  { id: 'cover_clarify', name: 'غلاف «توضيح»', color: '#e0533a', image: 'templates/cover-clarify.jpg' }
];
// القوالب القديمة من النسخة الأولى
const TEMPLATE_ALIAS = { alert: 'notice', announce: 'notice', location: 'notice', tasks: 'notice', welcome: 'notice', hospitality: 'notice', schedule: 'notice' };

const ASSETS = {
  noticeHeader: 'templates/notice-header.jpg',
  noticeSocial: 'templates/notice-social.png',
  noticeBottom: 'templates/notice-bottom.jpg',
  posterHeader: 'templates/poster-header.jpg',
  posterFooter: 'templates/poster-footer.jpg',
  busBase: 'templates/busicon-base.jpg'
};

const _imgCache = {};
function loadImg(src) {
  if (!src) return Promise.resolve(null);
  if (typeof src !== 'string') return Promise.resolve(src);
  if (_imgCache[src]) return _imgCache[src];
  _imgCache[src] = new Promise(res => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
  return _imgCache[src];
}

async function ensureFonts() {
  try {
    await Promise.all([800, 700, 500].map(w => document.fonts.load(`${w} 40px ${BRAND.font}`, 'ابت')));
  } catch (e) { /* خط بديل */ }
}
const fnt = (w, s) => `${w} ${Math.round(s)}px ${BRAND.font}, "Noto Kufi Arabic", Tahoma, sans-serif`;

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function cover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

// ---------- نص غني: *تمييز* ----------
function tokens(text) {
  const out = [];
  String(text).split(/(\*[^*]+\*)/).forEach(part => {
    if (!part) return;
    const hl = /^\*[^*]+\*$/.test(part);
    (hl ? part.slice(1, -1) : part).split(/(\s+)/).forEach(w => { if (w) out.push({ w, hl }); });
  });
  return out;
}
function wrapRich(ctx, text, maxW, font, fontHl) {
  const lines = [];
  let line = [], width = 0;
  for (const t of tokens(text)) {
    ctx.font = t.hl ? fontHl : font;
    const tw = ctx.measureText(t.w).width;
    if (/^\s+$/.test(t.w)) { if (line.length) { line.push({ ...t, tw }); width += tw; } continue; }
    if (width + tw > maxW && line.length) {
      while (line.length && /^\s+$/.test(line[line.length - 1].w)) line.pop();
      lines.push(line); line = []; width = 0;
    }
    line.push({ ...t, tw }); width += tw;
  }
  if (line.length) lines.push(line);
  return lines;
}
// رسم سطر من اليمين لليسار
function drawRichLine(ctx, line, right, y, font, fontHl, color, colorHl, align, boxW) {
  const total = line.reduce((a, t) => a + t.tw, 0);
  let x = align === 'center' ? right - (boxW - total) / 2 : right;
  ctx.textAlign = 'right';
  for (const t of line) {
    ctx.font = t.hl ? fontHl : font;
    ctx.fillStyle = t.hl ? colorHl : color;
    ctx.fillText(t.w, x, y);
    x -= t.tw;
  }
}
function plainWrap(ctx, text, maxW) {
  const out = [];
  String(text || '').split('\n').forEach(par => {
    let line = '';
    par.split(/\s+/).filter(Boolean).forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    });
    if (line) out.push(line);
  });
  return out;
}

// ---------- تحليل المحتوى ----------
function parseContent(lines) {
  const blocks = [];
  let head = null;
  (lines || []).map(l => String(l).trim()).filter(Boolean).forEach(l => {
    if (l.startsWith('>')) { (head || (head = { type: 'head', title: '', subs: [], paras: [] })).subs.push(l.slice(1).trim()); return; }
    if (/^[-•♦💢🔸]/.test(l)) { blocks.push({ type: 'bullet', t: l.replace(/^[-•♦💢🔸]\s*/, '') }); return; }
    if (l.includes('|')) { const [a, ...b] = l.split('|'); const last = blocks[blocks.length - 1];
      const row = { a: a.trim(), b: b.join('|').trim() };
      if (last && last.type === 'rows') last.rows.push(row); else blocks.push({ type: 'rows', rows: [row] }); return; }
    if (!head && !blocks.length) { head = { type: 'head', title: l, subs: [], paras: [] }; return; }
    if (head && !blocks.length) { head.paras.push(l); return; }
    blocks.push({ type: 'para', t: l });
  });
  if (head) blocks.unshift(head);
  return blocks;
}

// =====================================================================
//  ١) بطاقة التعليمات (مثل: تنويه مهم، حرصًا على سلامتكم، أخي المعتمر)
// =====================================================================
async function drawNotice(canvas, card) {
  const W = 1080, M = 48, IW = W - 2 * M;        // البطاقة البيضاء
  const [hdr, social, bottom] = await Promise.all([loadImg(ASSETS.noticeHeader), loadImg(ASSETS.noticeSocial), loadImg(ASSETS.noticeBottom)]);
  const ctx = canvas.getContext('2d');
  const blocks = parseContent(card.lines);
  const pad = 52, BX = M + pad, BW = IW - 2 * pad;  // الإطار الرمادي
  const inner = 36;                                  // حشوة الصناديق
  const hdrH = Math.round(IW * 332 / 820);
  const wantQR = !!(card.qr && card.link);

  const measure = (s) => {
    const items = [];
    let h = 0;
    for (const b of blocks) {
      if (b.type === 'head') {
        const tf = fnt(800, 64 * s), sf = fnt(700, 44 * s), pf = fnt(500, 40 * s), pfh = fnt(800, 40 * s);
        ctx.font = tf; const tl = plainWrap(ctx, b.title, BW - 2 * inner);
        ctx.font = sf; const sl = b.subs.flatMap(x => plainWrap(ctx, x, BW - 2 * inner));
        const pl = b.paras.flatMap(x => wrapRich(ctx, x, BW - 2 * inner, pf, pfh));
        const bh = inner * 2 + tl.length * 64 * s * 1.35 + (sl.length ? 26 * s + sl.length * 44 * s * 1.45 : 0) + (pl.length ? 18 * s + pl.length * 40 * s * 1.6 : 0);
        items.push({ b, tl, sl, pl, h: bh, tf, sf, pf, pfh }); h += bh + 18;
      } else if (b.type === 'rows') {
        const rf = fnt(800, 40 * s), vf = fnt(500, 40 * s);
        const rh = 40 * s * 1.9;
        const bh = inner + b.rows.length * rh + inner / 2;
        items.push({ b, h: bh, rf, vf, rh }); h += bh + 18;
      } else {
        const f = fnt(500, 38 * s), fh = fnt(800, 38 * s);
        const ind = b.type === 'bullet' ? 44 : 0;
        const ls = wrapRich(ctx, b.t, BW - 2 * inner - ind, f, fh);
        const bh = inner * 2 + ls.length * 38 * s * 1.6;
        items.push({ b, ls, h: bh, f, fh, ind }); h += bh + 18;
      }
    }
    if (wantQR) h += 250 + 18;
    return { items, h };
  };

  let s = 1, lay = measure(1);
  const maxContent = 1500;
  while (lay.h > maxContent && s > 0.62) { s -= 0.04; lay = measure(s); }
  const pillH = card.pill ? 84 : 0;
  const contentTop = M + hdrH + 10 + 70 + (pillH ? pillH / 2 : 0);
  const frameTop = M + hdrH + 10 + 70;
  const frameH = (pillH ? pillH / 2 + 24 : 30) + lay.h + 18;
  const socialY = frameTop + frameH + 40;
  const cardBottom = socialY + 70 + 40;
  const H = Math.max(1350, cardBottom + 40 + 192);
  canvas.width = W; canvas.height = H;
  ctx.direction = 'rtl'; ctx.textBaseline = 'middle';

  ctx.fillStyle = BRAND.grey; ctx.fillRect(0, 0, W, H);
  if (bottom) ctx.drawImage(bottom, 0, H - 192, W, 192);
  // البطاقة البيضاء
  ctx.fillStyle = '#fff'; roundRect(ctx, M, M, IW, cardBottom - M, 48); ctx.fill();
  // الترويسة
  ctx.save(); roundRect(ctx, M, M, IW, hdrH + 60, 48); ctx.clip();
  if (hdr) ctx.drawImage(hdr, M, M, IW, hdrH); else { ctx.fillStyle = BRAND.teal; ctx.fillRect(M, M, IW, hdrH); }
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.fillRect(M, M + hdrH, IW, 4);
  ctx.fillStyle = BRAND.gold; ctx.fillRect(M, M + hdrH, IW, 10);
  if (card.tag) { ctx.font = fnt(700, 30); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(card.tag, M + 34, M + hdrH - 34); }
  // الإطار الرمادي
  ctx.fillStyle = BRAND.grey; roundRect(ctx, BX - 32, frameTop, BW + 64, frameH, 34); ctx.fill();
  // الشريط (العنوان)
  if (card.pill) {
    ctx.font = fnt(800, 44);
    const pw = ctx.measureText(card.pill).width + 96;
    ctx.fillStyle = BRAND.teal; roundRect(ctx, BX + BW - pw + 20, frameTop - pillH / 2, pw, pillH, pillH / 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(card.pill, BX + BW - pw / 2 + 20, frameTop + 3);
  }
  // الصناديق
  let y = contentTop + 24;
  const right = BX + BW - inner;
  for (const it of lay.items) {
    ctx.fillStyle = '#fff'; roundRect(ctx, BX, y, BW, it.h, 22); ctx.fill();
    const b = it.b;
    if (b.type === 'head') {
      let yy = y + inner;
      it.tl.forEach(l => { ctx.font = it.tf; ctx.fillStyle = BRAND.teal; ctx.textAlign = 'right'; ctx.fillText(l, right, yy + 64 * s * 0.68); yy += 64 * s * 1.35; });
      if (it.sl.length) {
        yy += 6 * s; ctx.fillStyle = BRAND.gold; ctx.fillRect(right - 110, yy, 110, 4); yy += 20 * s;
        it.sl.forEach(l => { ctx.font = it.sf; ctx.fillStyle = BRAND.gold; ctx.textAlign = 'right'; ctx.fillText(l, right, yy + 44 * s * 0.72); yy += 44 * s * 1.45; });
      }
      if (it.pl.length) { yy += 18 * s; it.pl.forEach(l => { drawRichLine(ctx, l, right, yy + 40 * s * 0.8, it.pf, it.pfh, BRAND.ink, BRAND.teal); yy += 40 * s * 1.6; }); }
    } else if (b.type === 'rows') {
      let yy = y + inner * 0.75;
      b.rows.forEach((r, i) => {
        const cy = yy + it.rh / 2;
        if (i) { ctx.fillStyle = '#e6e6e6'; ctx.fillRect(BX + inner, yy, BW - 2 * inner, 2); }
        ctx.font = it.rf; ctx.fillStyle = BRAND.teal; ctx.textAlign = 'right'; ctx.fillText(r.a, right, cy);
        ctx.font = it.vf; ctx.fillStyle = BRAND.ink; ctx.textAlign = 'left'; ctx.fillText(r.b, BX + inner, cy);
        yy += it.rh;
      });
    } else {
      let yy = y + inner;
      it.ls.forEach((l, i) => {
        const cy = yy + 38 * s * 0.8;
        if (b.type === 'bullet' && i === 0) {
          ctx.fillStyle = BRAND.gold; ctx.save(); ctx.translate(right - 10, cy); ctx.rotate(Math.PI / 4); ctx.fillRect(-8, -8, 16, 16); ctx.restore();
        }
        drawRichLine(ctx, l, right - it.ind, cy, it.f, it.fh, BRAND.ink, BRAND.teal);
        yy += 38 * s * 1.6;
      });
    }
    y += it.h + 18;
  }
  if (wantQR) {
    ctx.fillStyle = '#fff'; roundRect(ctx, BX, y, BW, 250, 22); ctx.fill();
    drawQR(ctx, card.link, BX + 25, y + 25, 200);
    ctx.font = fnt(800, 40); ctx.fillStyle = BRAND.teal; ctx.textAlign = 'right'; ctx.fillText('امسح الرمز', right, y + 95);
    ctx.font = fnt(500, 34); ctx.fillStyle = BRAND.ink; ctx.fillText('لفتح الرابط أو الموقع مباشرة', right, y + 155);
  }
  // سطر التواصل
  if (social) { const sw = 720 * 1.15, sh = 56 * 1.15; ctx.drawImage(social, (W - sw) / 2, socialY, sw, sh); }
  else { ctx.font = fnt(700, 32); ctx.fillStyle = BRAND.teal; ctx.textAlign = 'center'; ctx.fillText('h_alkalaf  |  +966 55 591 5457', W / 2, socialY + 30); }
  return canvas;
}

// =====================================================================
//  ٢) الإعلان العمودي (مثل: مقر سكن الحملة، أوقات الوجبات، المحافظة على التربة)
// =====================================================================
async function drawPoster(canvas, card) {
  const W = 1080, PADX = 70;
  const [hdr, ftr, logoW] = await Promise.all([loadImg(ASSETS.posterHeader), loadImg(ASSETS.posterFooter), loadImg(BRAND.logoWhite)]);
  const photo = await loadImg(card.photo);
  const ctx = canvas.getContext('2d');
  const blocks = parseContent(card.lines);
  const head = blocks[0] && blocks[0].type === 'head' ? blocks.shift() : null;
  const title = card.title || (head && head.title) || '';
  const subs = head ? head.subs : [];
  const paras = head ? head.paras.slice() : [];
  if (card.title && head && head.title) paras.unshift(head.title);
  const CW = W - 2 * PADX;
  const hdrH = Math.round(W * 282 / 900), ftrH = Math.round(W * 195 / 900);
  const wantQR = !!(card.qr && card.link);

  const lay = (s) => {
    const ops = []; let h = 0;
    ctx.font = fnt(800, 84 * s); const tl = plainWrap(ctx, title, CW);
    ops.push({ k: 'title', tl, s }); h += tl.length * 84 * s * 1.3 + 10;
    if (card.pill) { ops.push({ k: 'pill', s }); h += 90 * s; }
    subs.forEach(t => { ctx.font = fnt(700, 48 * s); const l = plainWrap(ctx, t, CW); ops.push({ k: 'sub', l, s }); h += l.length * 48 * s * 1.45; });
    if (photo) { ops.push({ k: 'photo', s }); h += 420 * s + 40; }
    paras.forEach(t => { ctx.font = fnt(500, 42 * s); const l = wrapRich(ctx, t, CW, fnt(500, 42 * s), fnt(800, 42 * s)); ops.push({ k: 'para', l, s }); h += l.length * 42 * s * 1.6 + 8; });
    blocks.forEach(b => {
      if (b.type === 'rows') { const rh = 46 * s * 1.8; ops.push({ k: 'rows', b, rh, s }); h += b.rows.length * rh + 70; }
      else { const f = fnt(500, 42 * s), fh = fnt(800, 42 * s); const l = wrapRich(ctx, (b.t || ''), CW - (b.type === 'bullet' ? 44 : 0), f, fh); ops.push({ k: b.type, l, f, fh, s }); h += l.length * 42 * s * 1.6 + 14; }
    });
    if (wantQR) { ops.push({ k: 'qr' }); h += 270; }
    return { ops, h };
  };
  let s = 1, L = lay(1);
  while (L.h > 1250 && s > 0.6) { s -= 0.04; L = lay(s); }
  const H = Math.max(1600, hdrH + 40 + L.h + 80 + ftrH);
  canvas.width = W; canvas.height = H;
  ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
  ctx.fillStyle = BRAND.poster; ctx.fillRect(0, 0, W, H);
  // زخرفة خفيفة بالشعار
  if (logoW) { ctx.globalAlpha = 0.06; const lw = 900; ctx.drawImage(logoW, W - lw * 0.75, H * 0.35, lw, lw * logoW.height / logoW.width); ctx.globalAlpha = 1; }
  if (hdr) ctx.drawImage(hdr, 0, 0, W, hdrH);
  if (ftr) ctx.drawImage(ftr, 0, H - ftrH, W, ftrH);
  let y = hdrH + 30;
  const R = W - PADX;
  for (const o of L.ops) {
    if (o.k === 'title') { ctx.font = fnt(800, 84 * o.s); ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
      o.tl.forEach(l => { ctx.fillText(l, R, y + 84 * o.s * 0.62); y += 84 * o.s * 1.3; }); y += 10; }
    else if (o.k === 'pill') { ctx.font = fnt(800, 40 * o.s); const pw = ctx.measureText(card.pill).width + 80; const ph = 66 * o.s;
      ctx.fillStyle = BRAND.goldSoft; roundRect(ctx, R - pw, y, pw, ph, ph / 2); ctx.fill();
      ctx.fillStyle = '#4a3a12'; ctx.textAlign = 'center'; ctx.fillText(card.pill, R - pw / 2, y + ph / 2 + 2); y += 90 * o.s; }
    else if (o.k === 'sub') { ctx.font = fnt(700, 48 * o.s); ctx.fillStyle = BRAND.goldSoft; ctx.textAlign = 'right';
      o.l.forEach(l => { ctx.fillText(l, R, y + 48 * o.s * 0.7); y += 48 * o.s * 1.45; }); }
    else if (o.k === 'photo') { const ph = 420 * o.s; y += 10; ctx.fillStyle = '#fff'; roundRect(ctx, PADX - 8, y - 8, CW + 16, ph + 16, 34); ctx.fill();
      ctx.save(); roundRect(ctx, PADX, y, CW, ph, 28); ctx.clip(); cover(ctx, photo, PADX, y, CW, ph); ctx.restore(); y += ph + 30; }
    else if (o.k === 'para') { o.l.forEach(l => { drawRichLine(ctx, l, R, y + 42 * o.s * 0.8, fnt(500, 42 * o.s), fnt(800, 42 * o.s), '#fff', BRAND.goldSoft); y += 42 * o.s * 1.6; }); y += 8; }
    else if (o.k === 'rows') {
      const bh = o.b.rows.length * o.rh + 40; y += 14;
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
      roundRect(ctx, PADX, y, CW, bh, 30); ctx.fill(); ctx.stroke();
      let yy = y + 20;
      o.b.rows.forEach((r, i) => {
        if (i) { ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(PADX + 30, yy, CW - 60, 2); }
        const cy = yy + o.rh / 2;
        ctx.font = fnt(800, 46 * o.s); ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(r.a, R - 34, cy);
        ctx.font = fnt(800, 46 * o.s); ctx.fillStyle = BRAND.goldSoft; ctx.textAlign = 'left'; ctx.fillText(r.b, PADX + 34, cy);
        yy += o.rh;
      });
      y += bh + 30;
    }
    else if (o.k === 'qr') { ctx.fillStyle = 'rgba(255,255,255,.16)'; roundRect(ctx, PADX, y, CW, 250, 30); ctx.fill();
      drawQR(ctx, card.link, PADX + 25, y + 25, 200);
      ctx.font = fnt(800, 40); ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText('امسح الرمز', R - 34, y + 95);
      ctx.font = fnt(500, 34); ctx.fillText('لفتح الرابط أو الموقع مباشرة', R - 34, y + 155); y += 270; }
    else { o.l.forEach((l, i) => { const cy = y + 42 * o.s * 0.8;
        if (o.k === 'bullet' && i === 0) { ctx.fillStyle = BRAND.goldSoft; ctx.save(); ctx.translate(R - 10, cy); ctx.rotate(Math.PI / 4); ctx.fillRect(-8, -8, 16, 16); ctx.restore(); }
        drawRichLine(ctx, l, R - (o.k === 'bullet' ? 44 : 0), cy, o.f, o.fh, '#fff', BRAND.goldSoft); y += 42 * o.s * 1.6; }); y += 14; }
  }
  return canvas;
}

// =====================================================================
//  ٣) البرنامج الديني والثقافي — جدول (الوقت | البرنامج | المنفذ)
//  card.rows = [{time_label,title,detail,executor}] ، card.day ، card.date ، card.audienceLabel
// =====================================================================
async function drawProgram(canvas, card) {
  const W = 1080;
  const [hdr, ftr] = await Promise.all([loadImg(ASSETS.posterHeader), loadImg(ASSETS.posterFooter)]);
  const ctx = canvas.getContext('2d');
  const rows = card.rows && card.rows.length ? card.rows : parseContent(card.lines).flatMap(b => b.type === 'rows' ? b.rows.map(r => ({ time_label: r.a, title: '', detail: r.b, executor: '' })) : []);
  const hdrH = Math.round(W * 282 / 900), ftrH = Math.round(W * 195 / 900);
  const X0 = 50, X1 = W - 50, TW = X1 - X0;
  const cT = 200, cE = 230, cP = TW - cT - cE - 16;
  const lay = s => {
    const out = []; let h = 0;
    rows.forEach(r => {
      ctx.font = fnt(500, 31 * s);
      const txt = (r.title ? r.title + ' | ' : '') + (r.detail || '');
      const pl = plainWrap(ctx, txt, cP - 36);
      ctx.font = fnt(700, 27 * s);
      const el = plainWrap(ctx, r.executor || '-', cE - 24);
      ctx.font = fnt(800, 30 * s);
      const tl = plainWrap(ctx, r.time_label || '', cT - 24);
      const n = Math.max(pl.length, el.length, tl.length);
      const rh = Math.max(84 * s, n * 31 * s * 1.5 + 30);
      out.push({ r, pl, el, tl, rh }); h += rh + 10;
    });
    return { out, h };
  };
  let s = 1, L = lay(1);
  while (L.h > 1500 && s > 0.6) { s -= 0.05; L = lay(s); }
  const top = hdrH + 30;
  const H = Math.max(1600, top + 300 + L.h + 60 + ftrH);
  canvas.width = W; canvas.height = H;
  ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = BRAND.poster; ctx.fillRect(0, 0, W, hdrH);
  if (hdr) ctx.drawImage(hdr, 0, 0, W, hdrH);
  if (ftr) ctx.drawImage(ftr, 0, H - ftrH, W, ftrH);
  // العنوان والأيام
  let y = top;
  ctx.font = fnt(800, 64); ctx.fillStyle = BRAND.teal; ctx.textAlign = 'right';
  ctx.fillText(card.title || 'البرنامج الديني والثقافي', X1, y + 40);
  ctx.font = fnt(700, 34); ctx.fillStyle = BRAND.gold;
  ctx.fillText(card.audienceLabel || '', X1, y + 105);
  const pill = (label, val, x, w, color) => {
    ctx.fillStyle = color; roundRect(ctx, x, y + 150, w, 70, 35); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = fnt(800, 32); ctx.textAlign = 'right'; ctx.fillText(label, x + w - 30, y + 187);
    ctx.font = fnt(500, 32); ctx.textAlign = 'left'; ctx.fillText(val || '', x + 30, y + 187);
  };
  pill('اليوم:', card.day, X0 + TW / 2 + 10, TW / 2 - 10, BRAND.teal2);
  pill('التاريخ:', card.date, X0, TW / 2 - 10, BRAND.gold);
  y += 250;
  // رؤوس الأعمدة
  const heads = [['الوقت', X1 - cT, cT, BRAND.teal2], ['البرنامج', X0 + cE + 8, cP, BRAND.gold], ['المنفذ', X0, cE, BRAND.teal2]];
  heads.forEach(([t, x, w, c]) => { ctx.fillStyle = c; roundRect(ctx, x, y, w, 64, 32); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = fnt(800, 34); ctx.textAlign = 'center'; ctx.fillText(t, x + w / 2, y + 34); });
  y += 80;
  L.out.forEach(o => {
    ctx.fillStyle = '#5fb4ad'; ctx.fillRect(X1 - cT, y, cT, o.rh);
    ctx.fillStyle = '#fbf6e9'; ctx.fillRect(X0 + cE + 8, y, cP, o.rh);
    ctx.fillStyle = '#5fb4ad'; ctx.fillRect(X0, y, cE, o.rh);
    const cy0 = y + o.rh / 2;
    ctx.fillStyle = '#fff'; ctx.font = fnt(800, 30 * s); ctx.textAlign = 'center';
    o.tl.forEach((l, i) => ctx.fillText(l, X1 - cT / 2, cy0 + (i - (o.tl.length - 1) / 2) * 30 * s * 1.5));
    ctx.font = fnt(700, 27 * s);
    o.el.forEach((l, i) => ctx.fillText(l, X0 + cE / 2, cy0 + (i - (o.el.length - 1) / 2) * 27 * s * 1.5));
    o.pl.forEach((l, i) => {
      const yy = cy0 + (i - (o.pl.length - 1) / 2) * 31 * s * 1.5;
      const rx = X0 + cE + 8 + cP - 18;
      if (i === 0 && o.r.title && l.startsWith(o.r.title)) {
        ctx.textAlign = 'right'; ctx.font = fnt(800, 31 * s); ctx.fillStyle = BRAND.gold;
        const t1 = o.r.title + ' | '; ctx.fillText(t1, rx, yy);
        const w1 = ctx.measureText(t1).width;
        ctx.font = fnt(500, 31 * s); ctx.fillStyle = BRAND.ink; ctx.fillText(l.slice(t1.length), rx - w1, yy);
      } else { ctx.textAlign = 'right'; ctx.font = fnt(500, 31 * s); ctx.fillStyle = BRAND.ink; ctx.fillText(l, rx, yy); }
    });
    y += o.rh + 10;
  });
  return canvas;
}

// =====================================================================
//  ٤) الأغلفة الجاهزة (تنبيه / توضيح)
// =====================================================================
async function drawCover(canvas, tpl) {
  const im = await loadImg(tpl.image);
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (im) cover(ctx, im, 0, 0, 1080, 1350); else { ctx.fillStyle = tpl.color; ctx.fillRect(0, 0, 1080, 1350); }
  return canvas;
}

// =====================================================================
//  ٥) أيقونة قروب الحافلة (باص 4 رجال / باص 4 نساء)
// =====================================================================
async function drawBusIcon(canvas, bus, gender) {
  const base = await loadImg(ASSETS.busBase);
  await ensureFonts();
  const N = 1280;
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d');
  ctx.direction = 'rtl';
  if (base) ctx.drawImage(base, 0, 0, N, N); else { ctx.fillStyle = BRAND.poster; ctx.fillRect(0, 0, N, N); }
  const word = gender === 'women' ? 'نساء' : 'رجال';
  const num = String(bus);
  ctx.textBaseline = 'alphabetic';
  ctx.font = fnt(800, 300); const nw = ctx.measureText(num).width;
  ctx.font = fnt(800, 200); const ww = ctx.measureText(word).width;
  const gap = 60, total = nw + gap + ww;
  const right = N / 2 + total / 2, base_y = 735;
  ctx.fillStyle = '#fff'; ctx.font = fnt(800, 300); ctx.textAlign = 'right'; ctx.fillText(num, right, base_y);
  ctx.fillStyle = BRAND.gold; ctx.fillRect(right - nw - gap / 2 - 5, 505, 10, 235);
  ctx.fillStyle = gender === 'women' ? '#ecd59a' : '#fff'; ctx.font = fnt(800, 200); ctx.fillText(word, right - nw - gap, base_y - 25);
  return canvas;
}

// =====================================================================
//  رمز QR
// =====================================================================
function drawQR(ctx, text, x, y, size) {
  if (typeof qrcode !== 'function' || !text) return false;
  try {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), cell = size / (n + 2);
    ctx.fillStyle = '#fff'; roundRect(ctx, x, y, size, size, 16); ctx.fill();
    ctx.fillStyle = '#111';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(x + cell * (c + 1), y + cell * (r + 1), Math.ceil(cell), Math.ceil(cell));
    return true;
  } catch (e) { return false; }
}

// =====================================================================
//  نقطة الدخول
// =====================================================================
async function drawCard(canvas, templateId, card) {
  await ensureFonts();
  const id = TEMPLATE_ALIAS[templateId] || templateId;
  const tpl = CARD_TEMPLATES.find(t => t.id === id) || CARD_TEMPLATES[0];
  if (tpl.image) return drawCover(canvas, tpl);
  if (id === 'poster') return drawPoster(canvas, card);
  if (id === 'program') return drawProgram(canvas, card);
  return drawNotice(canvas, Object.assign({ pill: tpl.pill }, card, { pill: card.pill ?? tpl.pill }));
}
function cardToBlob(canvas, type) {
  return new Promise(res => canvas.toBlob(b => res(b), type || 'image/jpeg', 0.92));
}
