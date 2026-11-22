/**
 * publish_lasvegas_gp_2026_results.js — GP Las Vegas, 21/11/2026 (round 22).
 *
 * Griglia ufficiale dopo le penalita' PU (formula1.com "official grid", gpfans, crash.net):
 *   ANT -5 (pole in qualifica → P6), PIA -10, SAI -10, STR -10, BEA -35 (ultimo).
 * Arrivo: classifica ufficiale formula1.com dopo le penalita' post-gara
 *   (HAD +10s safety car → scende 15° dietro LAW; LEC +10s collisione resta 10°; HAM +10s resta 7°).
 *   ALO ritirato all'ultimo giro (49/50) ma CLASSIFICATO 19° → conta come arrivato (precedente ALB Singapore).
 *   Ritirati: PER, LIN. ALB non partito (DNS = 0 pt).
 * DOTD (formula1.com): VER 26.7% +3, PIA 19.6% +2, ANT 8.2% +1.
 *
 * SOSTITUZIONE: Ocon fuori per il resto della stagione, al suo posto Rafael Camara (non nel
 * roster): la riga OCO porta il risultato di Camara (15 → P16).
 */
require('dotenv').config({ path: '.env.local', quiet: true });
const { createClient } = require('@supabase/supabase-js');
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const DRY = process.argv.includes('--dry');

const RACE_ID = '42419428-1a18-4d70-9dea-a1ab57fc4e55'; // GP Las Vegas

const DOTD = ['VER', 'PIA', 'ANT'];

// [griglia, arrivo, dnf]
const RESULTS = {
  VER: [1, 1, false], NOR: [3, 2, false], PIA: [17, 3, false], ANT: [6, 4, false],
  GAS: [8, 5, false], COL: [9, 6, false], HAM: [11, 7, false], SAI: [20, 8, false],
  RUS: [2, 9, false], LEC: [10, 10, false], HUL: [12, 11, false], BOR: [13, 12, false],
  BEA: [22, 13, false], LAW: [7, 14, false], HAD: [4, 15, false],
  OCO: [15, 16, false], // = Camara (sostituto di Ocon)
  STR: [21, 17, false], BOT: [19, 18, false], ALO: [18, 19, false],
  PER: [16, null, true], LIN: [5, null, true], ALB: [14, null, true], // ALB DNS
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
  console.log(`✓ race_results GP Las Vegas inseriti: ${rows.length} righe (DOTD: ${DOTD.join(', ')})`);
}
main().catch(e => { console.error('ERRORE:', e.message || e); process.exit(1); });
