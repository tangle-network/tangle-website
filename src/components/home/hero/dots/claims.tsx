import { choose, fract, hash, stream, weigh } from '../kit';
import { V, steps, type Run } from '../run';
import { dots } from './Dots';
import { N, tally, type Mark } from './kit';

/* Every case is invented. A case carries one trap: the fact that fools a reader who only skims. The trap is in the case's own line,
   and the version of the fleet that learns to look for it is the one that gets the case right. */
const lines = [
  '[Case reader] Reads the complaint and guesses.', 'Reads the whole file, not the summary.', 'Gives a reason with every number.', '[Deadline counter] Checks every filing date.', 'Reads handwriting in the medical records.',
  'Adds more past cases to the prompt.', 'Splits the fault between both sides.', '[Policy reader] Reads the policy limit before the injury.', '-Trusts the demand letter.', 'Finds releases signed in the first week.',
  'Compares scans from before and after.', '[Defense agent] Argues the other side of every case.', 'Prices future care line by line.', 'Averages five answers.', 'Asks why treatment stopped.',
  'Looks for a second defendant.', '-Skips the second reader.', '[County verdicts] Looks up what juries there award.', 'Checks whether the expert was struck.', 'Reads exhibits, not only pleadings.',
  'Finds the arbitration clause.', 'Adds the fees a statute awards.', 'Asks what each side would settle for.', 'Watches the whole video, not the clip.', 'Counts the class from payroll.',
  '[Deletion check] Notices what was erased.', 'Reads tax returns for lost earnings.', '-Rounds to the nearest past case.', 'Reads testimony in the witness’s language.', 'Separates two accidents in one file.',
  'Reads the judge’s earlier rulings.', 'Quotes the page behind every number.', 'Flags a file with pages missing.', 'Reads every offer, not the last one.', 'Tells a cap from a deductible.',
  'Rereads the fifty worst practice cases.', 'Checks dates against the postmark.', 'Two reviewers must agree.', 'Says when a file is too thin.', '[Debate] Argues both sides before it answers.',
];

type Trap = 'plain' | 'late' | 'fault' | 'limit' | 'release' | 'prior' | 'gap' | 'video' | 'county' | 'struck' | 'arb' | 'scan' | 'second' | 'care' | 'pay' | 'fees' | 'class' | 'wiped' | 'tongue' | 'miss';
/** How common a trap is, which way it fools the fleet (1 is too much), how far it moves what was paid, and the versions that catch it. */
const traps: Record<Trap, { w: number; way: 1 | -1 | 0; by: [number, number]; at: number[] }> = {
  plain: { w: 21, way: 0, by: [.8, 1.25], at: [1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 6, 12, 14, 20] },
  late: { w: 9, way: 1, by: [0, 0], at: [4, 4, 4, 4, 4, 4, 37] },
  fault: { w: 7, way: 1, by: [.35, .65], at: [7, 7, 7, 12] },
  limit: { w: 10, way: 1, by: [1, 1], at: [8, 8, 8, 8, 8, 8, 35] },
  release: { w: 3, way: 1, by: [0, 0], at: [10] },
  prior: { w: 5, way: 1, by: [.2, .45], at: [11, 11, 11, 30] },
  gap: { w: 4, way: 1, by: [.2, .5], at: [15, 15, 15, 12] },
  video: { w: 3, way: 1, by: [.08, .3], at: [24, 24, 20] },
  county: { w: 8, way: 0, by: [.4, 2.4], at: [18, 18, 18, 18, 31, 23] },
  struck: { w: 4, way: 1, by: [0, 0], at: [19, 19, 12, 12] },
  arb: { w: 4, way: 1, by: [.08, .3], at: [21, 21, 21, 34] },
  scan: { w: 5, way: 0, by: [.4, 2.4], at: [5, 5, 5, 33, 32] },
  second: { w: 6, way: -1, by: [1.8, 4], at: [16, 16, 16, 16, 20] },
  care: { w: 5, way: -1, by: [1.6, 3], at: [13, 13, 13, 36] },
  pay: { w: 3, way: -1, by: [1.4, 2.4], at: [27, 27, 14] },
  fees: { w: 4, way: -1, by: [1.8, 3.4], at: [22, 22, 3] },
  class: { w: 3, way: -1, by: [2, 4.5], at: [25] },
  wiped: { w: 5, way: -1, by: [1.6, 3], at: [26, 26, 26, 26, 38] },
  tongue: { w: 1.6, way: 0, by: [.5, 2], at: [29] },
  miss: { w: 11, way: 0, by: [1, 1], at: [99] },
};

/* `0,3|text` keeps a detail to the incidents it fits. $A is an age, $C a head count, $L a policy limit. */
interface Kind { w: number; miss: 'body' | 'job' | 'trade' | 'home'; what: [string, number][]; why: Partial<Record<Trap, string[]>> }
const county = ['Four juries in five there side with the defense', 'Tried where juries pay double the state median', 'No big verdict there in ten years', 'Moved to federal court, six jurors'];
const tongue = ['The one eyewitness testified in Vietnamese', 'The key statement was given in Portuguese', 'The best witness testified in Spanish'];
const more = ['Two more operations are scheduled', 'The joint will need replacing by 60'];
const kinds: Kind[] = [
  { w: 15, miss: 'body', what: [['Driver, $A, rear-ended, two-level neck fusion', 420e3], ['Rear-ended in traffic at $A, sore neck', 26e3], ['Driver, $A, hit by a left-turning van, broken pelvis', 460e3], ['Sideswiped on the highway at $A, torn shoulder', 98e3], ['Pushed into the car ahead, herniated disc at $A', 170e3], ['Teacher, $A, broadsided by a pickup, lasting headaches', 230e3], ['Rideshare driver, $A, hit in an intersection, knee rebuilt', 190e3]], why: {
    plain: ['Fault admitted', 'Two witnesses, one story', 'Each side’s own expert agreed', 'Both doctors agreed'],
    limit: ['The other driver carried $L and nothing else', 'One policy, $L limit, no umbrella', 'The insurer tendered its whole $L'],
    fault: ['Phone records had the plaintiff texting', 'Both drivers told police they were at fault', 'The plaintiff’s brake lights were out'],
    prior: ['The injury is on a scan from years earlier', 'An earlier claim, same injury, two states away'],
    gap: ['No treatment for five months after the first visit', 'The first doctor’s visit came 47 days later'],
    video: ['A camera caught the plaintiff carrying a couch upstairs', 'Vacation photos show waterskiing that August', '0,1,4|The dashcam shows a hard stop for nobody'],
    release: ['A $1,500 release was signed in the first week', 'The insurer’s check was cashed, marked full and final'],
    second: ['The other driver was on a delivery shift', 'The other car’s brakes were serviced that morning'],
    care: ['0|The surgeon expects a second fusion within ten years', '2,3,6|' + more[1], '2,3,4,6|' + more[0]], pay: ['Self-employed, with two good years on the tax returns'],
    late: ['Filed eleven days too late', 'City driver, and nobody sent notice'],
    scan: ['A nurse’s note puts the pain before the crash', 'The surgery consult is sideways on page 212'], county, tongue } },
  { w: 8, miss: 'body', what: [['Pedestrian, $A, hit in a crosswalk, both legs broken', 720e3], ['Cyclist, $A, hit by an opening car door, broken collarbone', 74e3], ['Motorcyclist, $A, cut off at a merge, knee rebuilt', 260e3], ['Jogger, $A, clipped by a mirror, broken wrist', 41e3], ['Crossing guard, $A, hit at a school, hip replaced', 540e3]], why: {
    plain: ['The driver stayed and admitted it', 'A bus camera caught all of it', 'The insurer accepted fault in writing'],
    limit: ['The driver carried $L and nothing else', 'One $L policy, already offered'],
    fault: ['0,1,3|Dark clothes, no light, two drinks', 'A witness says they stepped out early', '0,3|The signal had just changed', '1,2|Riding on the shoulder to pass'],
    prior: ['The same bone broke two years earlier'], gap: ['Four physical therapy visits, then nothing'], release: ['Signed the insurer’s form from a hospital bed'],
    second: ['The driver was delivering for a restaurant', 'The signal had been reported broken twice'], care: more, pay: ['A second job, paid in cash'],
    late: ['0,3,4|City bus. Notice came on day 94 of 90', 'Filed Monday. Time ran out on Friday'], video: ['The longer clip shows the light was green'], wiped: ['0,3|The bus company recorded over the footage', 'The driver’s phone was wiped that night'], county, tongue } },
  { w: 7, miss: 'body', what: [['Tractor-trailer drifted into a stopped car, driver, $A, paralyzed', 5.2e6], ['Truck jackknifed on ice, two cars crushed', 1.6e6], ['Box truck backed over a flagger’s foot', 360e3], ['Unsecured load through a windshield, eye lost at $A', 1.3e6]], why: {
    plain: ['The driver failed the drug test', 'The carrier admitted fault'],
    second: ['The broker had hired a carrier with a suspended permit', '0,1,3|The trailer belonged to a second company'],
    wiped: ['The truck’s data was erased after the hold letter', 'Three weeks of logbooks are missing'],
    care: ['0|The life-care plan runs 31 years', '0|Home nursing alone is priced for life', '2,3|Two more operations are scheduled'], pay: ['0,2|Two years short of a union pension'],
    limit: ['The carrier had $L and no assets'], fault: ['0|The car had stopped in a live lane', '1|The two cars had already collided', '2|He had stepped out of the marked zone', '3|She was following at two car lengths'], struck: ['The only crash expert was struck'], late: ['Filed in the right state one month too late'], county, scan: ['The driver’s handwritten log shows 16 hours awake'], tongue } },
  { w: 15, miss: 'body', what: [['Slipped on a wet supermarket floor at $A, broken wrist', 54e3], ['Tenant, $A, fell on unlit stairs, broken hip', 210e3], ['Tripped on a raised sidewalk slab at $A, broken elbow', 46e3], ['Deck rail gave way, tenant, $A, crushed a vertebra', 440e3], ['Slipped on ice outside a clinic at $A, torn knee', 62e3], ['Shelf of paint cans fell on a shopper, $A, concussion', 52e3], ['Hotel guest, $A, scalded in the shower', 130e3]], why: {
    plain: ['The manager had logged the hazard that morning', 'An employee saw it and said nothing', 'Three complaints were on file'],
    late: ['2,4|City property, and no notice within 90 days', '1,3|They sued the wrong landlord until time ran out', 'Filed eleven days late'],
    fault: ['0|She had walked past the warning cone twice', 'She was looking at her phone', '1,3|He had reported it, and used it anyway'], video: ['0|The full video shows her testing the spill', '1,2,4|A camera has him hiking three weeks later'],
    second: ['0,1,2,3,6|A second company was paid to maintain it', '4|The plow contractor carried its own policy'], prior: ['1,4|The same joint was replaced the year before', '0,2,3|The same bone broke the year before'],
    gap: ['No doctor until a lawyer suggested one'], wiped: ['0,5|The store saved only the seconds after the fall', 'The camera was wiped on day 30', '1,3,6|The repair log skips that month'],
    struck: ['0,2,4|The judge called it open and obvious', '0|The flooring expert was struck', '1,3,6|The building-code expert was struck'], limit: ['The owner carried one $L policy'], release: ['0,5|A release was signed for a gift card'], scan: ['The incident report is handwritten, and names the hazard'], county, tongue } },
  { w: 11, miss: 'body', what: [['Fracture missed on an X-ray, wrist fused at $A', 280e3], ['Stroke at $A, sent home as a migraine', 2.1e6], ['Cancer on a scan, not reported for 14 months', 1.7e6], ['Sponge left inside after surgery at $A', 240e3], ['Delayed delivery, child needs lifelong care', 6.5e6], ['Nerve cut during a routine hernia repair at $A', 310e3], ['Patient, $A, given another patient’s dose', 390e3]], why: {
    plain: ['The hospital apologized in writing', 'Both experts blamed the same shift'],
    struck: ['The only causation expert was struck', 'The expert had not practiced in nine years'], late: ['0,2|The clock ran from the scan, not the diagnosis', 'No expert affidavit came with the complaint', 'The wrong hospital was named until time ran out'],
    care: ['1,4|The life-care plan runs 31 years', '1,4|A feeding tube for life', '0,3,5|Two more operations are scheduled'], scan: ['The key order is in a resident’s handwriting', 'A smudged fax on page 212 times the call'],
    limit: ['State law caps pain and suffering at $L'], arb: ['An arbitration form was signed at intake'], prior: ['5|The nerve damage is in the record before surgery', '0,1,2|The complaint is in a chart from last year'], wiped: ['The chart was edited two days after the complaint'], second: ['0,2|The radiologist worked for an outside group', '1,3,4,5,6|The nurse worked for a staffing agency'], county, tongue } },
  { w: 12, miss: 'body', what: [['Roofer, $A, fell from an unguarded edge', 880e3], ['Machinist, $A, lost two fingers in an unguarded press', 480e3], ['Painter, $A, fell from a scaffold, shattered heel', 510e3], ['Forklift ran over a temp worker’s ankle at $A', 140e3], ['Welder, $A, burned by a line nobody had purged', 620e3], ['Electrician, $A, shocked on a circuit marked dead', 730e3]], why: {
    plain: ['The safety inspector had cited it twice', 'The foreman admitted it'],
    second: ['The site owner had taken over safety', '0,2|The crane came from a second contractor', '3|The temp agency had its own coverage'],
    pay: ['Two years short of a union pension', 'Tax returns show overtime every week'], fault: ['0,2|His harness was in the truck', 'He had skipped the safety briefing'], release: ['A settlement check from the comp carrier was cashed'],
    scan: ['A handwritten note warned of it that morning'], wiped: ['1|The guard was back on the press by morning', 'The safety log skips that week'], struck: ['The safety expert was struck'], prior: ['3|Same ankle, same employer, 2019', '0,1,2|The same injury is in an earlier comp claim'], late: ['0,2,4,5|A public school site, and no notice was sent', 'Filed in the wrong court until time ran out'], care: ['4,5|Two more skin grafts are planned', '1,2,3|' + more[0]], tongue, county } },
  { w: 9, miss: 'job', what: [['Warehouse crew of $C, unpaid for security lines', 760e3], ['$C cooks on salary, working 70-hour weeks', 190e3], ['$C drivers paid as contractors', 1.1e6], ['Managers kept the tip pool, $C servers', 210e3]], why: {
    plain: ['0,1|The time clock proved it', 'Payroll conceded the first year'],
    class: ['Payroll shows five times as many people', '0,1|Two sister sites used the same time clock', '3|Two sister restaurants pooled tips the same way'], fees: ['The statute doubles the wages and adds the lawyers', 'Willful, so a third year counts'],
    arb: ['Every worker had signed a class waiver', '2|The app’s terms sent every driver to arbitration'], late: ['The last of the unpaid weeks was already too old'], wiped: ['0,1|The time records were edited after hours', '2,3|The managers’ group chat was deleted'], tongue, county } },
  { w: 8, miss: 'job', what: [['Technician, $A, fired after reporting a gas leak', 260e3], ['Passed over at $A, after telling HR she was pregnant', 150e3], ['Sales director dropped a week before a bonus vested', 320e3], ['Nurse, $A, fired for refusing a sixth double shift', 130e3], ['Accountant, $A, demoted for questioning an invoice', 210e3]], why: {
    plain: ['The manager put the reason in an email', 'Each side’s own expert agreed'], fees: ['The statute adds the lawyer’s fees', 'The company pays for both sides'], arb: ['Page 9 of the offer sends it to arbitration'],
    wiped: ['The messages were deleted that afternoon', 'The laptop was wiped and reissued the same week'], late: ['The agency charge came twelve days late'], pay: ['2|A second bonus would have vested that spring'], release: ['A severance release was signed for two weeks’ pay'], limit: ['The statute caps it at $L'], county } },
  { w: 7, miss: 'body', what: [['Space heater set a bedroom on fire, burns at $A', 230e3], ['Ladder rung sheared under a painter, $A', 350e3], ['Pressure cooker lid blew off, arms burned at $A', 180e3], ['E-bike battery caught fire while charging', 410e3]], why: {
    plain: ['The model had already been recalled'], struck: ['The engineer never tested the part, and was struck', '0,3|The burn-pattern expert was struck'], late: ['0,1,2|Twelve years old, and the law stops at ten', 'Time ran out while they looked for the maker'],
    second: ['The importer had 60 complaints on file', '3|The battery came from a second maker'], wiped: ['The maker lost the failed part'], fault: ['1|He was standing on the top step', '3|The charger was from another brand', '2|The valve had been taped down', '0|It was plugged into two extension cords'], limit: ['The seller had a single $L policy'], care: ['0,2,3|Three more grafts, then years of therapy', '1|' + more[0]], scan: ['A handwritten service tag shows the wrong part'], county } },
  { w: 8, miss: 'home', what: [['Hail damage to a church roof', 72e3], ['Burst pipe flooded three floors', 290e3], ['Kitchen fire, smoke damage disputed', 125e3], ['Storm surge denied as flood', 170e3], ['Warehouse roof collapsed under snow', 640e3]], why: {
    plain: ['0|The adjuster missed a slope and said so', 'Both adjusters measured the same damage'], limit: ['Code upgrades were capped at $L'], struck: ['0,3,4|The weather expert was struck'], late: ['Suit had to be filed within a year'],
    fees: ['The insurer sat on it. The statute adds fees'], wiped: ['The first adjuster’s report was never produced'], second: ['1|The plumber’s insurer paid too', '4|The roofer’s insurer paid too'], prior: ['0,1|The same stains are in the listing photos'], arb: ['The policy sends the price to three appraisers'], scan: ['The handwritten claim diary admits coverage'], video: ['0|Drone footage shows most slopes unmarked'], county } },
  { w: 9, miss: 'trade', what: [['Supplier shipped late, buyer lost the season', 760e3], ['Software project abandoned at 80 percent', 1e6], ['Salesman left with the client list', 380e3], ['Contractor walked off a school job', 840e3], ['Broker never paid on a building sale', 230e3], ['Franchisee closed after the territory was sold twice', 520e3]], why: {
    plain: ['The invoices matched', 'The other side admitted it in an email'], limit: ['The contract caps damages at $L'], arb: ['Clause 14 sends it to an arbitrator'], fees: ['The loser pays both sides’ lawyers'], late: ['0,1,3,4,5|Notice came two days late'],
    wiped: ['2|His phone was reset the night he quit', '1,3|The project chat was deleted', '0,4,5|The emails produced stop three weeks short'], fault: ['0,1,3|Half the delay was the buyer’s own'], struck: ['The lost-profits expert was struck'], second: ['The parent company had signed too'], scan: ['0|A margin note moves the delivery date', 'A handwritten addendum changes the price'], video: ['3|The site camera shows the crew working all month'], release: ['The last invoice was marked settled in full'], county } },
];
/* What no file shows. The fleet still gets these wrong at version 40. */
const ends: [string, number][] = [['The defendant went bankrupt during jury selection', 0], ['Reversed two years later over one jury instruction', 0], ['The judge cut the verdict to a third', .33], ['The jury liked the defendant', .12]];
const missed: Record<Kind['miss'], [string, number][]> = {
  body: [['The records clerk changed her story on the stand', 5], ['Three more victims came forward', 5], ['The jury saw him laugh in his deposition', 4], ['Settled at midnight to keep a name out', 4], ['The insurer let a demand expire', 6], ['The doctor who treated the plaintiff refused to testify', .25], ['The plaintiff took the first offer and moved abroad', .15], ['The plaintiff fired two lawyers and lost alone', 0], ...ends],
  job: [['A second whistleblower came forward mid-trial', 5], ['The founder admitted it under cross-examination', 4], ['The missing emails turned up on the last day', 4], ['Everyone was rehired the week before trial', .1], ...ends],
  trade: [['The missing emails turned up on the last day', 5], ['The founder admitted it under cross-examination', 4], ['The owners were brothers, and settled at a funeral', .2], ['The two sides merged before trial', .05], ...ends],
  home: [['The adjuster testified against his own company', 5], ['A former claims manager produced a quota memo', 6], ['The insurer paid it all the day before a hearing', 2.6], ...ends],
};
/** Written by hand: the case the replay follows, then the misses a reader meets first. */
const hand: { line: string; paid: number; said: number; at: number }[] = [
  { line: 'Truck jackknifed on ice. The broker had hired a carrier with a suspended permit.', paid: 2.4e6, said: 310e3, at: 16 },
  { line: 'Church roof, hail. The adjuster turned out to be the pastor’s cousin.', paid: 0, said: 88e3, at: 99 },
  { line: 'Fell from a loading dock. A bookkeeper told the jury why the cameras were wiped.', paid: 2.15e6, said: 140e3, at: 99 },
  { line: 'Dog bite, eleven stitches. The owner offered to put the dog down, and the family settled for the bills.', paid: 4100, said: 62e3, at: 99 },
  { line: 'Stroke sent home as a migraine. The nurse who had warned the doctor kept her own diary.', paid: 7.8e6, said: 1.4e6, at: 99 },
  { line: 'Two partners, one bakery. They settled at their mother’s funeral.', paid: 15e3, said: 420e3, at: 99 },
  { line: 'Broken wrist at a trampoline park. The jury liked the teenager who ran it.', paid: 0, said: 95e3, at: 99 },
];

const caps = [25e3, 50e3, 100e3, 250e3, 300e3, 500e3, 1e6, 2e6, 5e6];
const neat = (n: number) => { if (n <= 0) return 0; const p = 10 ** (Math.floor(Math.log10(n)) - (n < 1e5 ? 2 : 1)); return Math.round(n / p) * p; };
const money = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toLocaleString('en-US', { maximumFractionDigits: n >= 1e7 ? 0 : 1 })}m` : `$${Math.round(n).toLocaleString('en-US')}`);

interface Case { line: string; paid: number; at: number; way: 1 | -1; far: number; worth: number; said?: number }
const make = (i: number): Case => {
  const r = stream(i + 11), kind = pickKind(r()), k = Math.floor(r() * kind.what.length), [what, usual] = kind.what[k];
  const fits = (t: Trap) => (kind.why[t] ?? []).filter((x) => !/^[\d,]+\|/.test(x) || x.split('|')[0].split(',').includes(String(k))).map((x) => x.replace(/^[\d,]+\|/, ''));
  const can = Object.fromEntries((Object.keys(traps) as Trap[]).filter((t) => t === 'miss' || fits(t).length).map((t) => [t, traps[t].w])) as Partial<Record<Trap, number>>;
  const key = weigh(r(), can), trap = traps[key], base = usual * Math.exp((r() + r() + r() - 1.5) * .95), [gone, by] = choose(r(), missed[kind.miss]), why = key === 'miss' ? gone : choose(r(), fits(key));
  const age = /pension/.test(why) ? 58 + Math.floor(r() * 5) : /by 60/.test(why) ? 27 + Math.floor(r() * 14) : /pregnant/.test(what) ? 26 + Math.floor(r() * 14) : 21 + Math.floor(r() * 46);
  let line = `${what}. ${why}.`.replace('$A', String(age)).replace('$C', String(12 + Math.floor(r() * r() * 380)));
  if (key === 'miss') return { line, paid: neat(base * by), at: 99, way: by < 1 ? 1 : -1, far: r(), worth: base };
  let paid = base * (trap.by[0] + (trap.by[1] - trap.by[0]) * r()), worth = base;
  if (key === 'county') paid = base * (/defense|not returned|federal/.test(why) ? .3 + r() * .25 : 1.9 + r() * .7);
  if (key === 'limit') { const cap = [...caps].reverse().find((c) => c <= base * .8) ?? caps[0]; paid = cap; worth = Math.max(base, cap * 1.6); line = line.replace('$L', money(cap)); }
  return { line, paid: neat(paid), at: choose(r(), trap.at), way: trap.way || (key === 'plain' ? (r() < .5 ? 1 : -1) : paid < worth ? 1 : -1), far: r(), worth };
};
const total = kinds.reduce((a, k) => a + k.w, 0);
function pickKind(r: number) { let left = r * total; return kinds.find((k) => (left -= k.w) <= 0) ?? kinds[0]; }

const cases: Case[] = Array.from({ length: N - hand.length }, (_, i) => make(i));
// Misses are drawn last, so they stay visible.
cases.sort((a, b) => (a.at === 99 ? 1 : 0) - (b.at === 99 ? 1 : 0));
hand.forEach((h) => cases.push({ line: h.line, paid: h.paid, at: h.at, way: h.said > h.paid ? 1 : -1, far: .8, worth: h.said, said: h.said }));
const FOLLOW = N - hand.length, LAST = FOLLOW + 1;

const loses: Record<number, [number, 1 | -1 | 0]> = { 9: [.42, 1], 17: [.55, 0], 28: [.3, 0] };
const broke = (i: number, v: number) => { const l = loses[v]; return l ? i !== FOLLOW && hash(i * 41 + v) < l[0] : v < V && hash(i * 57 + v) < .012; };
const mark = (i: number, v: number): Mark => (cases[i].at <= v && !broke(i, v) ? 2 : 1);
const { share } = tally((i, v) => mark(i, v) === 2), pct = (v: number) => Math.round(share[v] / N * 100);

const far = (i: number, v: number) => { const c = cases[i], drift = hash(i * 13 + Math.floor((v + 7 * hash(i)) / 5)) - .5; const f = Math.abs(c.far * (1 - .3 * v / V) + drift * .22); return f > 1 ? 2 - f : f; };
const wayAt = (i: number, v: number) => { const l = loses[v]; return l && cases[i].at <= v ? l[1] || (hash(i * 3 + v) < .5 ? 1 : -1) : cases[i].way; };
const said = (i: number, v: number) => {
  const c = cases[i], m = mark(i, v);
  if (m === 2) return c.paid && neat(c.paid * (1 + (hash(i * 5 + 1) - .5) * .44));
  if (c.said && v >= V) return c.said;
  const f = far(i, v);
  if (!c.paid) return neat(c.worth * (.3 + f));
  return neat(wayAt(i, v) > 0 ? c.paid * (1.3 + f * f * 11) : c.paid / (1.3 + f * f * 11));
};

/* Left to right is what a case paid; the line across the middle is where the fleet said the same.
   A right answer packs onto the line in its own column. A wrong one floats as far off as it was wrong. */
const LOW = 3.55, HIGH = 7.25, LOST = .115, REST = .165;
const ticks = [[LOST / 2, '$0'], ...[1e4, 1e5, 1e6, 1e7].filter((_, k) => k % 2).map((n) => [REST + (1 - REST) * (Math.log10(n) - LOW) / (HIGH - LOW), money(n)])] as [number, string][];
const lost = cases.map((_, i) => i).filter((i) => !cases[i].paid).sort((a, b) => hash(a * 3) - hash(b * 3)), rest = cases.map((_, i) => i).filter((i) => cases[i].paid).sort((a, b) => cases[a].paid + hash(a) * .5 - cases[b].paid - hash(b) * .5);
const spread = rest.map((i) => Math.min(1, Math.max(0, (Math.log10(cases[i].paid) + (hash(i * 7) - .5) * .03 - LOW) / (HIGH - LOW))));
let plan: { key: string; col: Int32Array; at: number[]; list: number[]; r: number } | null = null;
function columns(w: number) {
  const pitch = w > 500 ? w / 172 : w / 122, step = pitch * .866, key = String(w); if (plan?.key === key) return plan;
  const col = new Int32Array(N), at: number[] = [];
  // Round the outline a little: each column takes its share of the smoothed curve, in order of what was paid.
  const fill = (list: number[], x0: number, x1: number, tall: (u: number) => number) => {
    const n = Math.floor((x1 - x0) / step), h = Array.from({ length: n }, (_, k) => tall((k + .5) / n)), sum = h.reduce((a, b) => a + b, 0); let c = 0, room = 0, k = 0; const base = at.length;
    h.forEach((_, j) => at.push(x0 + (j + .5) * step)); for (const i of list) { while (k >= Math.round(room + h[c] / sum * list.length) && c < n - 1) { room += h[c] / sum * list.length; c++; } col[i] = base + c; k++; }
  };
  fill(lost, 0, w * LOST, (u) => Math.sqrt(Math.max(.02, 1 - (2 * u - 1) ** 2)));
  const bins = new Float64Array(200); spread.forEach((s) => bins[Math.min(199, Math.floor(s * 200))]++);
  fill(rest, w * REST, w, (u) => { let a = .001, b = 0; for (let k = 0; k < 200; k++) { const g = Math.exp(-(((k + .5) / 200 - u) ** 2) / (2 * .02 ** 2)); a += g; b += g * bins[k]; } return b / a + .05; });
  const list = cases.map((_, i) => i).sort((a, b) => cases[a].at - cases[b].at || hash(a) - hash(b));
  return plan = { key, col, at, list, r: pitch * .405 };
}

// Spread the misses evenly on each side, so the cloud reads as a cloud and not as clumps.
for (const way of [1, -1]) [...lost, ...rest].filter((i) => cases[i].way === way && !cases[i].said).forEach((i, k) => { cases[i].far = fract(k * .61803398875); });


const run: Run = {
  goal: 'What will each\nof these cases pay?', range: [0, 100],
  target: { at: 70, label: 'An experienced underwriter, 70%', beaten: 'Better than an experienced underwriter' },
  steps: steps(lines, (v) => share[v] / N * 100),
  gain: (v, was) => { const n = share[v] - share[was]; return `${n.toLocaleString('en-US')} more right.`; },
  facts: (v) => [{ name: 'Currently within\n25% of the result', value: String(pct(v)), unit: '%', note: `from ${pct(1)}%` }, { name: 'Cases it never\npracticed on', value: N.toLocaleString('en-US'), note: 'all invented' }],
  read(i, v) {
    const c = cases[i]; if (!c) return null; const good = mark(i, v) === 2;
    return { label: good ? 'Right.' : v === V ? 'Still missed.' : 'Missed.', text: c.line, facts: [{ name: 'Fleet’s estimate', value: money(said(i, v)) }, { name: 'Actual result', value: money(c.paid) }], tone: good ? 'good' : 'bad' };
  },
  last: LAST,
};

const View = dots({
  label: `${N.toLocaleString('en-US')} invented past cases.`,
  moved: (i, v) => v > 1 && mark(i, v) !== mark(i, v - 1),
  place(v, w, h, aim) {
    const { col, at, list, r } = columns(w), pitch = r / .405, n = new Int32Array(at.length), mid = h / 2;
    for (const i of list) { const c = col[i]; aim.x[i] = at[c]; aim.mark[i] = mark(i, v); aim.out[i] = 0; if (aim.mark[i] !== 2) continue; const k = n[c]++, up = Math.ceil(k / 2) * (k % 2 ? 1 : -1); aim.y[i] = mid + (up + (c % 2 ? .25 : -.25)) * pitch; }
    const half = Array.from(n, (_, c) => { let m = 0; for (let k = -5; k <= 5; k++) m = Math.max(m, (n[c + k] ?? 0) * (1 - Math.abs(k) * .06)); return m * pitch / 2 + pitch * 1.6; });
    for (let i = 0; i < N; i++) if (aim.mark[i] !== 2) { const c = col[i], room = mid - half[c] - r - (cases[i].paid ? 9 : w > 500 ? 30 : 24); aim.x[i] = at[c] + (hash(i * 9) - .5) * pitch * 2; aim.y[i] = mid - wayAt(i, v) * (half[c] + far(i, v) * room); }
    aim.r = r;
  },
  Over: ({ w, h }) => <>
    <p className="dots-side" data-top>Estimate too high</p><p className="dots-side">Estimate too low</p>
    <ol className="dots-ticks" aria-hidden="true">{ticks.map(([x, name]) => <li key={name} style={{ left: x * w, top: h }}>{name}</li>)}</ol>
  </>,
});

export default { run, View };
