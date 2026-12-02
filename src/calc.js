// ===== BIBBAG Rechenkern (deterministisch, ohne KI) =====
// Eingabe: { items:[{sku,color,qty}], print, colors, positions, country, vatId, extraDisc }
// Mengenstaffel: cfg.tierBasis = 'total' (Gesamtmenge aller Positionen, Standard) oder 'position'
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
function tierFor(tiers, qty, key) {
  const s = [...tiers].sort((a, b) => a.from - b.from);
  let hit = s[0] || null;
  for (const t of s) if (qty >= t.from) hit = t;
  return hit ? Number(hit[key]) : 0;
}
function calc(cfg, costs, inp) {
  const res = { errors: [], warnings: [], lines: [], cartonHints: [] };
  const items = Array.isArray(inp.items) ? inp.items : [{ sku: inp.sku, color: inp.color, qty: inp.qty }];
  const c = cfg.countries.find(x => x.code === inp.country);
  const prods = items.map(it => cfg.products.find(x => x.sku === it.sku && x.active));
  const qtys = items.map(it => Number(it.qty));
  if (!items.length || prods.some(p => !p)) res.errors.push('product');
  if (!c) res.errors.push('country');
  if (qtys.some(q => !Number.isInteger(q) || q <= 0)) res.errors.push('qty');
  const total = qtys.reduce((s, q) => s + (Number.isFinite(q) ? q : 0), 0);
  if (!res.errors.includes('qty')) {
    if (total < cfg.qtyMin) res.errors.push('qtyMin');
    else if (total > cfg.qtyMax) res.errors.push('qtyMax');
  }
  const cols = inp.print ? Number(inp.colors) : 0;
  const pos = inp.print ? Number(inp.positions) : 0;
  if (inp.print && (!Number.isInteger(cols) || cols < 1 || cols > cfg.maxColors)) res.errors.push('colors');
  if (inp.print && (!Number.isInteger(pos) || pos < 1 || pos > cfg.maxPositions)) res.errors.push('positions');
  const extra = Math.max(0, Math.min(Number(inp.extraDisc) || 0, cfg.maxExtraDisc));
  if ((Number(inp.extraDisc) || 0) > cfg.maxExtraDisc) res.warnings.push('extraCapped');
  res.totalQty = total;
  if (res.errors.length) return res;

  const rate = Number(c.rate) || 1;
  const byPos = cfg.tierBasis === 'position';
  const L = (o, unitE) => { const unit = r2(unitE * rate); res.lines.push({ ...o, unit, total: r2(unit * o.qty), unitEUR: unitE }); };

  let cartons = 0, palletUse = 0;
  items.forEach((it, i) => {
    const p = prods[i], q = qtys[i];
    const tierDisc = tierFor(cfg.bagTiers, byPos ? q : total, 'disc');
    const disc = tierDisc + extra;
    L({ key: 'bags', qty: q, sku: p.sku, name: p.name, color: it.color, disc, tierDisc }, r2(p.listNet * (1 - disc / 100)));
    const ca = Math.ceil(q / p.perCarton);
    cartons += ca; palletUse += ca / p.cartonsPerPallet;
    if (q % p.perCarton) res.cartonHints.push({ i, name: p.name, perCarton: p.perCarton, suggested: ca * p.perCarton });
  });
  if (res.cartonHints.length) res.warnings.push('cartonRound');
  const pallets = Math.ceil(palletUse - 1e-9);
  const setups = cols * pos;
  if (inp.print) {
    L({ key: 'print', qty: total, colors: cols, positions: pos }, r2(tierFor(cfg.printTiers, total, 'price') * cols * pos));
    L({ key: 'setup', qty: setups }, Number(cfg.setupPrice));
  }
  L({ key: 'transport', qty: pallets, cartons }, Number(c.pallet));

  const net = r2(res.lines.reduce((s, l) => s + l.total, 0));
  const rc = !!(c.rc && inp.vatId && String(inp.vatId).trim());
  const vatRate = rc ? 0 : Number(c.vat);
  const vat = r2(net * vatRate / 100);
  Object.assign(res, { currency: c.currency, rate, extraDisc: extra, cartons, pallets, net, vatRate, vat,
    gross: r2(net + vat), reverseCharge: rc, tierQty: byPos ? null : total });

  // Intern: Marge immer in EUR; nur wenn für alle Modelle Kosten vorliegen
  if (costs && costs.products && prods.every(p => costs.products[p.sku] != null)) {
    const revEUR = r2(res.lines.reduce((s, l) => s + r2(l.unitEUR * l.qty), 0));
    const k = {
      bags: r2(items.reduce((s, it, i) => s + qtys[i] * costs.products[prods[i].sku], 0)),
      print: inp.print ? r2(total * cols * pos * costs.printCost) : 0,
      setup: inp.print ? r2(setups * costs.setupCost) : 0,
      transport: r2(pallets * ((costs.palletCost || {})[c.code] ?? 0)),
    };
    k.total = r2(k.bags + k.print + k.setup + k.transport);
    res.internal = { revEUR, costs: k, margin: r2(revEUR - k.total), marginPct: revEUR ? r2((revEUR - k.total) / revEUR * 100) : 0 };
    if (res.internal.marginPct < cfg.minMarginPct) res.warnings.push('lowMargin');
  }
  return res;
}
