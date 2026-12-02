// ===== BIBBAG Rechenkern (deterministisch, ohne KI) =====
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
function tierFor(tiers, qty, key) {
  let hit = null;
  for (const t of [...tiers].sort((a, b) => a.from - b.from)) if (qty >= t.from) hit = t;
  return hit ? Number(hit[key]) : (tiers.length ? Number([...tiers].sort((a, b) => a.from - b.from)[0][key]) : 0);
}
function calc(cfg, costs, inp) {
  const res = { errors: [], warnings: [], lines: [] };
  const p = cfg.products.find(x => x.sku === inp.sku && x.active);
  const c = cfg.countries.find(x => x.code === inp.country);
  const qty = Number(inp.qty);
  if (!p) res.errors.push('product');
  if (!c) res.errors.push('country');
  if (!Number.isInteger(qty) || qty <= 0) res.errors.push('qty');
  else if (qty < cfg.qtyMin) res.errors.push('qtyMin');
  else if (qty > cfg.qtyMax) res.errors.push('qtyMax');
  const cols = inp.print ? Number(inp.colors) : 0;
  const pos = inp.print ? Number(inp.positions) : 0;
  if (inp.print && (!Number.isInteger(cols) || cols < 1 || cols > cfg.maxColors)) res.errors.push('colors');
  if (inp.print && (!Number.isInteger(pos) || pos < 1 || pos > cfg.maxPositions)) res.errors.push('positions');
  const extra = Math.max(0, Math.min(Number(inp.extraDisc) || 0, cfg.maxExtraDisc));
  if ((Number(inp.extraDisc) || 0) > cfg.maxExtraDisc) res.warnings.push('extraCapped');
  if (res.errors.length) return res;

  const rate = Number(c.rate) || 1;
  const tierDisc = tierFor(cfg.bagTiers, qty, 'disc');
  const disc = tierDisc + extra;
  const unitEUR = r2(p.listNet * (1 - disc / 100));
  const printUnitEUR = inp.print ? r2(tierFor(cfg.printTiers, qty, 'price') * cols * pos) : 0;
  const setups = cols * pos;
  const cartons = Math.ceil(qty / p.perCarton);
  const pallets = Math.ceil(cartons / p.cartonsPerPallet);
  if (qty % p.perCarton) res.warnings.push('cartonRound');

  // Zeilen in Anzeigewährung: Stückpreis erst umrechnen und auf Rappen/Cent runden, dann × Menge
  const L = (key, q, unitE) => { const unit = r2(unitE * rate); res.lines.push({ key, qty: q, unit, total: r2(unit * q), unitEUR: unitE }); };
  L('bags', qty, unitEUR);
  if (inp.print) { L('print', qty, printUnitEUR); L('setup', setups, Number(cfg.setupPrice)); }
  L('transport', pallets, Number(c.pallet));

  const net = r2(res.lines.reduce((s, l) => s + l.total, 0));
  const rc = !!(c.rc && inp.vatId && String(inp.vatId).trim());
  const vatRate = rc ? 0 : Number(c.vat);
  const vat = r2(net * vatRate / 100);
  Object.assign(res, { currency: c.currency, rate, listNet: p.listNet, tierDisc, extraDisc: extra, disc, unitEUR,
    cartons, pallets, suggestedQty: cartons * p.perCarton, net, vatRate, vat, gross: r2(net + vat), reverseCharge: rc });

  // Intern: Marge immer in EUR
  if (costs && costs.products && costs.products[p.sku] != null) {
    const revEUR = r2(res.lines.reduce((s, l) => s + r2(l.unitEUR * l.qty), 0));
    const k = {
      bags: r2(qty * costs.products[p.sku]),
      print: inp.print ? r2(qty * cols * pos * costs.printCost) : 0,
      setup: inp.print ? r2(setups * costs.setupCost) : 0,
      transport: r2(pallets * ((costs.palletCost || {})[c.code] ?? 0)),
    };
    k.total = r2(k.bags + k.print + k.setup + k.transport);
    res.internal = { revEUR, costs: k, margin: r2(revEUR - k.total), marginPct: revEUR ? r2((revEUR - k.total) / revEUR * 100) : 0 };
    if (res.internal.marginPct < cfg.minMarginPct) res.warnings.push('lowMargin');
  }
  return res;
}
