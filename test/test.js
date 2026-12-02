// Testwerte für Kosten stammen aus seed/costs.example.json (fiktiv). Echte Kosten: seed/costs.json + REAL_COSTS=1 (Margen-Sollwerte dann anpassen).
const fs = require('fs'), path = require('path');
eval(fs.readFileSync(path.join(__dirname, '../src/calc.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '../src/config.js'), 'utf8') + ';global.calc=calc;global.DEFAULT_CFG=DEFAULT_CFG;');
const real = path.join(__dirname, '../seed/costs.json'); const costs = JSON.parse(fs.readFileSync(fs.existsSync(real) && process.env.REAL_COSTS ? real : path.join(__dirname, '../seed/costs.example.json'), 'utf8'));
let fail = 0;
const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fail++; console.log(ok ? 'OK ' : 'FAIL', n, a, ok ? '' : '!= ' + b); };
// Kapitel 11, korrigiert auf Netto-Basis: 1000 × 4everyone, 2 Farben, 1 Position, DE
let r = calc(DEFAULT_CFG, costs, { sku: 'BB02M', qty: 1000, print: true, colors: 2, positions: 1, country: 'DE' });
eq('Stückpreis', r.lines[0].unit, 29.38); eq('Taschen', r.lines[0].total, 29380);
eq('Druck', r.lines[1].total, 500); eq('Schablonen', r.lines[2].total, 100);
eq('Paletten', r.pallets, 5); eq('Transport', r.lines[3].total, 800);
eq('Netto', r.net, 30780); eq('MwSt', r.vat, 5848.2); eq('Brutto', r.gross, 36628.2);
eq('Kosten', r.internal.costs.total, 10980); eq('Marge', r.internal.margin, 19800); eq('Marge %', r.internal.marginPct, 64.33);
// Grenzfälle Paletten
for (const [q, pal] of [[100, 1], [216, 1], [217, 2], [10000, 47]]) eq('Paletten ' + q, calc(DEFAULT_CFG, costs, { sku: 'BB08', qty: q, country: 'DE' }).pallets, pal);
eq('<100', calc(DEFAULT_CFG, costs, { sku: 'BB08', qty: 99, country: 'DE' }).errors, ['qtyMin']);
eq('>10000', calc(DEFAULT_CFG, costs, { sku: 'BB08', qty: 10001, country: 'DE' }).errors, ['qtyMax']);
// AT mit UID -> Reverse Charge
eq('AT RC', calc(DEFAULT_CFG, costs, { sku: 'BB08', qty: 500, country: 'AT', vatId: 'ATU123' }).vat, 0);
// CH in CHF
r = calc(DEFAULT_CFG, costs, { sku: 'BB02M', qty: 1000, print: true, colors: 2, positions: 1, country: 'CH' });
eq('CH Stück CHF', r.lines[0].unit, 27.62); eq('CH Währung', r.currency, 'CHF'); console.log('CH netto', r.net, 'brutto', r.gross);
// Sonderrabatt gedeckelt
r = calc(DEFAULT_CFG, costs, { sku: 'BB02M', qty: 1000, country: 'DE', extraDisc: 15 }); eq('Deckel', r.lines[0].disc, 40);
// Mischbestellung: 500 × 4everyone + 500 × 4beginners, Staffel nach Gesamtmenge (1000 -> 30 %), 1 Farbe, DE
r = calc(DEFAULT_CFG, costs, { items: [{ sku: 'BB02M', color: 'schwarz', qty: 500 }, { sku: 'BB08', color: 'grau', qty: 500 }], print: true, colors: 1, positions: 1, country: 'DE' });
eq('Mix Rabatt', r.lines.map(l => l.disc).slice(0, 2), [30, 30]); eq('Mix 4everyone', r.lines[0].total, 14690); eq('Mix 4beginners', r.lines[1].total, 11750);
eq('Mix Druck', r.lines[2].total, 250); eq('Mix Schablone', r.lines[3].total, 50); eq('Mix Kartons', r.cartons, 56); eq('Mix Paletten', r.pallets, 5); eq('Mix Netto', r.net, 27540);
// Staffel je Position
r = calc({ ...DEFAULT_CFG, tierBasis: 'position' }, costs, { items: [{ sku: 'BB02M', qty: 500 }, { sku: 'BB08', qty: 500 }], country: 'DE' });
eq('Staffel je Position', r.lines[0].disc, 25);
// Mindestmenge gilt für das ganze Angebot
eq('Min gesamt', calc(DEFAULT_CFG, costs, { items: [{ sku: 'BB02M', qty: 60 }, { sku: 'BB08', qty: 60 }], country: 'DE' }).errors, []);
eq('Leere Menge', calc(DEFAULT_CFG, costs, { items: [{ sku: 'BB02M', qty: '' }], country: 'DE' }).errors, ['qty']);
process.exit(fail ? 1 : 0);
