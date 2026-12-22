// What can be put up in the towns you hold. Each line grows level by level, one project at a time in each place.
export const CHAINS = {
  fort: { name: 'Defences', always: true, levels: [
    { name: 'Trench line', cost: 110, weeks: 1, gives: 'Trenches and sandbags stand ready around your zones here' },
    { name: 'Strongpoints', cost: 170, weeks: 1, gives: 'Adds bunkers, tank positions and tank traps' },
    { name: 'Fortress', cost: 260, weeks: 2, gives: 'Adds minefields, barbed wire and more bunkers' }] },
  garrison: { name: 'Garrison', always: true, levels: [
    { name: 'Home guard', cost: 90, weeks: 1, gives: 'Two rifle squads and a missile team help you defend this place' },
    { name: 'Garrison company', cost: 180, weeks: 1, gives: 'Adds two more rifle squads, a mortar and an anti-air vehicle' }] },
  market: { name: 'Market', levels: [
    { name: 'Market', cost: 130, weeks: 1, gives: '35 more supplies a week' },
    { name: 'Trade hall', cost: 210, weeks: 2, gives: '80 more supplies a week' }] },
  barracks: { name: 'Barracks', levels: [
    { name: 'Barracks', cost: 150, weeks: 1, gives: 'A rifle squad joins your army every week' },
    { name: 'Training ground', cost: 220, weeks: 2, gives: 'Those squads arrive already Tested, and a missile team comes every second week' }] },
  hospital: { name: 'Hospital', levels: [
    { name: 'Field hospital', cost: 120, weeks: 1, gives: 'One infantry squad lost in battle returns' },
    { name: 'Hospital', cost: 200, weeks: 2, gives: 'Two infantry squads lost in battle return' }] },
  workshop: { name: 'Workshop', levels: [
    { name: 'Repair shop', cost: 150, weeks: 1, gives: 'One vehicle lost in battle is recovered and repaired' },
    { name: 'Tank works', cost: 260, weeks: 2, gives: 'Two vehicles lost in battle are recovered' }] },
};
export const SLOTS = { village: 2, forest: 1, crossing: 1, heights: 1, airfield: 1, town: 3, works: 2, port: 3, city: 4 };
export const TRADE = [0, 35, 80], GUARDS = [[], ['rifle', 'rifle', 'at'], ['rifle', 'rifle', 'at', 'rifle', 'rifle', 'mortar', 'aa']];
export const RUIN = 60; // at this much damage a town's markets, barracks and shops shut until it is rebuilt
export const state = d => d < 4 ? 'Undamaged' : d < 20 ? 'Lightly damaged' : d < 40 ? 'Damaged' : d < RUIN ? 'Badly damaged' : 'In ruins';
