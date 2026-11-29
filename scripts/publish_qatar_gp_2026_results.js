/**
 * publish_qatar_gp_2026_results.js — GP Qatar (Lusail), 29/11/2026 (round 23).
 *
 * Griglia ufficiale FIA (grandepremio, gpfans, crash.net): qualifiche con
 *   CAMARA -3 (impeding BOR in Q2: 15° → 18°) e PER -5 (da Las Vegas, gia' ultimo).
 * Arrivo: classifica finale (planetf1, gpblog, scuderiafans, thebiglead), coincide con
 *   la grafica TV al giro 51/57. Ritirati: ALO, STR, LIN. Nessuna penalita' post-gara trovata.
 * DOTD: voto fan mostrato in TV e indicato dal SuperAdmin: ANT 19% +3, PIA 16% +2, VER 15% +1.
 *
 * SOSTITUZIONE: la riga OCO porta il risultato di Rafael Camara (18 → P16).
 */
require('dotenv').config({ path: '.env.local', quiet: true });
const { createClient } = require('@supabase/supabase-js');
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const DRY = process.argv.includes('--dry');

const RACE_ID = '76b9944c-95c5-41f9-833e-e2c126eb50b7'; // GP Qatar

const DOTD = ['ANT', 'PIA', 'VER'];

// [griglia, arrivo, dnf]
const RESULTS = {
  ANT: [2, 1, false], RUS: [1, 2, false], PIA: [4, 3, false], VER: [6, 4, false],
  NOR: [3, 5, false], HAM: [9, 6, false], LEC: [7, 7, false], HAD: [5, 8, false],
  LAW: [10, 9, false], BOR: [13, 10, false], BEA: [11, 11, false], HUL: [15, 12, false],
  COL: [14, 13, false], GAS: [12, 14, false], SAI: [16, 15, false],
  OCO: [18, 16, false], // = Camara (sostituto di Ocon)
  ALB: [17, 17, false], PER: [22, 18, false], BOT: [21, 19, false],
  ALO: [19, null, true], STR: [20, null, true], LIN: [8, null, true],
};

async function main() {
  const { data: pilots, error } = await sb.from('pilots').select('id, abbreviation, owner_team_id');
  if (error) throw error;
  const byAbbr = Object.fromEntries(pilots.map(p => [p.abbreviation, p]));
  for (const a of Object.keys(RESULTS)) if (!byAbbr[a]) throw new Error(`Pilota mancante: ${a}`);
  if (Object.keys(RESULTS).length !== 22) throw new Error('Servono 22 righe');
  const fin = Object.values(RESULTS).filter(r => r[1]).map(r => r[1]);
  if (new Set(fin).size !== fin.length) throw new Error('Arrivi duplicati');
  if (new Set(Object.values(RESULTS).map(r => r[0])).size !== 22) throw new Error('Griglia duplicata');
  const { data: lu } = await sb.from('lineups').select('team_id, pilot_id, teams:team_id(name)').eq('race_id', RACE_ID);
  const owner = Object.fromEntries(pilots.map(p => [p.id, p.owner_team_id]));
  const bad = lu.filter(l => owner[l.pilot_id] !== l.team_id);
  if (bad.length) throw new Error(`Formazioni con piloti non in rosa: ${bad.map(b => b.teams.name).join(', ')}`);
  console.log(`✓ Validazione OK: 22 righe, ${lu.length} righe formazione coerenti`);
  const rows = Object.entries(RESULTS).map(([a, [g, pos, dnf]]) => ({
    race_id: RACE_ID, pilot_id: byAbbr[a].id, grid_position: g, position: pos,
    dotd_rank: DOTD.includes(a) ? DOTD.indexOf(a) + 1 : null, dnf }));
  if (DRY) { console.log('(--dry: nessuna scrittura)'); return; }
  const { error: eDel } = await sb.from('race_results').delete().eq('race_id', RACE_ID);
  if (eDel) throw eDel;
  const { error: eIns } = await sb.from('race_results').insert(rows);
  if (eIns) throw eIns;
  console.log(`✓ race_results GP Qatar inseriti: ${rows.length} righe (DOTD: ${DOTD.join(', ')})`);
}
main().catch(e => { console.error('ERRORE:', e.message || e); process.exit(1); });
