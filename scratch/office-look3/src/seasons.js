// Seasons and holidays on the REAL calendar (owner, 2026-12-17: "the seasons and holidays go with real life"). Eastern time,
// the same clock as sky.js. Pure code, no network: the season from the date (meteorological: Dec-Feb winter, Mar-May spring,
// Jun-Aug summer, Sep-Nov autumn), and US holidays on their real days, each with traditions (things to do that give a
// moodlet) and how the world dresses for it (decor keys the homes and streets read).
const TZ = 'America/New_York';
let lastDay = null;   // the day in New York, asked for on every picture: worked out once a minute (it built a calendar each time)
export function etDate(d = new Date()) {
  const min = Math.floor(d / 6e4);
  if (lastDay && lastDay[0] === min) return { ...lastDay[1] };
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(d).map((x) => [x.type, x.value]));
  const r = { y: +p.year, m: +p.month, d: +p.day }; lastDay = [min, r];
  return { ...r };
}
export const SEASONS = {
  winter: { name: 'Winter', icon: '❄️', months: [12, 1, 2], look: { leaves: 0, grass: .55, snowChance: .35 } },
  spring: { name: 'Spring', icon: '🌸', months: [3, 4, 5], look: { leaves: .9, grass: 1, blossom: 1 } },
  summer: { name: 'Summer', icon: '☀️', months: [6, 7, 8], look: { leaves: 1, grass: .9 } },
  autumn: { name: 'Autumn', icon: '🍂', months: [9, 10, 11], look: { leaves: .7, grass: .8, autumn: 1 } },
};
export function seasonOf(m) { for (const [k, s] of Object.entries(SEASONS)) if (s.months.includes(m)) return k; return 'winter'; }

// nth weekday of a month (wd: 0 Sun … 6 Sat; n: 1-5, or -1 = last)
function nth(y, m, wd, n) {
  if (n < 0) { const last = new Date(Date.UTC(y, m, 0)); const back = (last.getUTCDay() - wd + 7) % 7; return last.getUTCDate() - back; }
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); return 1 + ((wd - first + 7) % 7) + (n - 1) * 7;
}
function easter(y) {   // Anonymous Gregorian computus
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return [mo, da];
}
// Each holiday: when (month, day) for a year, how long it lasts, the traditions (label + moodlet) and the decor it puts up.
// decor: 'xmas' (trees, lights, wreaths), 'halloween' (pumpkins, cobwebs), 'hearts', 'flags', 'eggs', 'clover', 'newyear',
// 'kwanzaa', 'turkey'. `lead` = days before when the decor goes up (Christmas from Thanksgiving weekend, like real life).
export function holidaysOf(y) {
  const H = (id, name, icon, m, d, o = {}) => ({ id, name, icon, m, d, days: o.days || 1, lead: o.lead || 0, decor: o.decor || null, traditions: o.traditions || [], off: !!o.off });
  const [em, ed] = easter(y), thx = nth(y, 11, 4, 4);
  return [
    H('newyear', "New Year's Day", '🎆', 1, 1, { decor: 'newyear', off: true, traditions: [['Make a resolution', 'resolution'], ['Sleep in', 'rested']] }),
    H('mlk', 'Martin Luther King Jr. Day', '✊🏾', 1, nth(y, 1, 1, 3), { off: true, traditions: [['Volunteer in the city', 'giving'], ['Read about Dr. King', 'inspired_day']] }),
    H('valentines', "Valentine's Day", '💘', 2, 14, { decor: 'hearts', lead: 3, traditions: [['Give flowers', 'romantic_day'], ['Take someone to dinner', 'romantic_day'], ['Give chocolates', 'romantic_day']] }),
    H('presidents', "Presidents' Day", '🇺🇸', 2, nth(y, 2, 1, 3), { off: true, decor: 'flags' }),
    H('stpatricks', "St. Patrick's Day", '☘️', 3, 17, { decor: 'clover', traditions: [['Wear green', 'festive'], ['Go out for drinks', 'festive']] }),
    H('easter', 'Easter', '🐣', em, ed, { decor: 'eggs', lead: 2, traditions: [['Go to church', 'blessed'], ['Easter egg hunt', 'festive'], ['Family dinner', 'family_day']] }),
    H('mothers', "Mother's Day", '💐', 5, nth(y, 5, 0, 2), { traditions: [['Call or visit your mom', 'family_day'], ['Give her flowers', 'family_day']] }),
    H('memorial', 'Memorial Day', '🇺🇸', 5, nth(y, 5, 1, -1), { off: true, decor: 'flags', traditions: [['Cookout', 'festive']] }),
    H('juneteenth', 'Juneteenth', '✊🏾', 6, 19, { off: true, traditions: [['Cookout with family', 'family_day'], ['Go to the parade', 'festive']] }),
    H('fathers', "Father's Day", '👔', 6, nth(y, 6, 0, 3), { traditions: [['Call or visit your dad', 'family_day']] }),
    H('july4', 'Independence Day', '🎇', 7, 4, { off: true, decor: 'flags', lead: 2, traditions: [['Cookout', 'festive'], ['Watch the fireworks', 'festive']] }),
    H('labor', 'Labor Day', '🛠️', 9, nth(y, 9, 1, 1), { off: true, traditions: [['Cookout', 'festive'], ['Sleep in', 'rested']] }),
    H('halloween', 'Halloween', '🎃', 10, 31, { decor: 'halloween', lead: 14, traditions: [['Wear a costume', 'festive'], ['Trick-or-treat or hand out candy', 'festive'], ['Carve a pumpkin', 'festive'], ['Watch a scary movie', 'festive']] }),
    H('veterans', 'Veterans Day', '🎖️', 11, 11, { decor: 'flags' }),
    H('thanksgiving', 'Thanksgiving', '🦃', 11, thx, { off: true, decor: 'turkey', lead: 2, traditions: [['Cook the big dinner', 'family_day'], ['Say what you are thankful for', 'grateful'], ['Watch the football game', 'festive']] }),
    H('christmaseve', 'Christmas Eve', '🎄', 12, 24, { decor: 'xmas', traditions: [['Wrap presents', 'festive'], ['Open one present early', 'festive']] }),
    // Christmas decor goes up the day after Thanksgiving, like real life
    H('christmas', 'Christmas', '🎁', 12, 25, { decor: 'xmas', off: true, lead: dayNum(y, 12, 25) - dayNum(y, 11, thx + 1), traditions: [['Open presents', 'gifts'], ['Christmas dinner with family', 'family_day'], ['Go to church', 'blessed']] }),
    H('kwanzaa', 'Kwanzaa', '🕯️', 12, 26, { days: 7, decor: 'kwanzaa', traditions: [['Light the kinara', 'family_day'], ['Share a meal', 'family_day']] }),
    H('nye', "New Year's Eve", '🥂', 12, 31, { decor: 'newyear', traditions: [['Count down at midnight', 'festive'], ['Kiss at midnight', 'romantic_day'], ['Go to a party', 'festive']] }),
  ];
}
const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 864e5);
// Everything about a real date: season, today's holiday(s), the decor that's up, the next few holidays.
export function calendarOn(date = new Date()) {
  const t = etDate(date), today = dayNum(t.y, t.m, t.d), season = seasonOf(t.m);
  const all = [t.y - 1, t.y, t.y + 1].flatMap((yy) => holidaysOf(yy).map((h) => {
    const start = dayNum(yy, h.m, h.d); return { ...h, y: yy, start, end: start + h.days - 1 };
  }));
  const now = all.filter((h) => today >= h.start && today <= h.end);
  const decor = [...new Set(all.filter((h) => h.decor && today >= h.start - h.lead && today <= h.end).map((h) => h.decor))];
  const upcoming = all.filter((h) => h.start > today).sort((a, b) => a.start - b.start).slice(0, 6).map((h) => ({ ...h, inDays: h.start - today }));
  return { date: t, season, seasonInfo: SEASONS[season], today: now, decor, upcoming };
}
