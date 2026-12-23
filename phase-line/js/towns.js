// What can be put up in the towns you hold. Each line grows level by level, one project at a time in each place.
// `always` lines need no plot and work even in ruins. Lines with a `kind` can only stand in that kind of place, and need no plot either.
export const CHAINS = {
  fort: { name: 'Defences', always: true, levels: [
    { name: 'Trench line', cost: 110, weeks: 1, gives: 'Trenches and sandbags stand ready around your zones here' },
    { name: 'Strongpoints', cost: 170, weeks: 1, gives: 'Adds bunkers, tank positions and tank traps' },
    { name: 'Fortress', cost: 260, weeks: 2, gives: 'Adds minefields, barbed wire and more bunkers' }] },
  garrison: { name: 'Garrison', always: true, levels: [
    { name: 'Home guard', cost: 90, weeks: 1, gives: 'Two rifle squads and a missile team help you defend this place' },
    { name: 'Garrison company', cost: 180, weeks: 1, gives: 'Adds two more rifle squads, a mortar and an anti-air vehicle' },
    { name: 'Armoured garrison', cost: 320, weeks: 2, gives: 'Adds a tank, a fighting vehicle and a missile team. The whole garrison is Veteran' }] },
  market: { name: 'Market', levels: [
    { name: 'Market', cost: 130, weeks: 1, gives: '35 more supplies a week' },
    { name: 'Trade hall', cost: 210, weeks: 2, gives: '80 more supplies a week' },
    { name: 'Rail depot', cost: 340, weeks: 2, gives: '140 more supplies a week' }] },
  barracks: { name: 'Barracks', levels: [
    { name: 'Barracks', cost: 150, weeks: 1, gives: 'A rifle squad joins your army every week' },
    { name: 'Training ground', cost: 220, weeks: 2, gives: 'Those squads arrive already Tested, and a missile team comes every second week' },
    { name: 'Military academy', cost: 360, weeks: 2, gives: 'Those squads arrive as Veterans, and the missile team comes every week' }] },
  hospital: { name: 'Hospital', levels: [
    { name: 'Field hospital', cost: 120, weeks: 1, gives: 'One infantry squad lost in battle returns' },
    { name: 'Hospital', cost: 200, weeks: 2, gives: 'Two infantry squads lost in battle return' },
    { name: 'Surgical centre', cost: 320, weeks: 2, gives: 'Three infantry squads return, and keep half their experience' }] },
  workshop: { name: 'Workshop', levels: [
    { name: 'Repair shop', cost: 150, weeks: 1, gives: 'One vehicle lost in battle is recovered and repaired' },
    { name: 'Tank works', cost: 260, weeks: 2, gives: 'Two vehicles lost in battle are recovered' },
    { name: 'Recovery regiment', cost: 400, weeks: 2, gives: 'Three vehicles are recovered, and their crews keep half their experience' }] },
  depot: { name: 'Depot', levels: [
    { name: 'Supply depot', cost: 140, weeks: 1, gives: 'Battles here and next door start with 80 more points' },
    { name: 'Logistics hub', cost: 250, weeks: 2, gives: 'Those battles start with 160 more points and an extra supply truck' }] },
  battery: { name: 'Gun battery', levels: [
    { name: 'Gun battery', cost: 160, weeks: 1, gives: 'Artillery costs 15% less in battles here and next door' },
    { name: 'Artillery park', cost: 280, weeks: 2, gives: 'Artillery costs 25% less in those battles' }] },
  drones: { name: 'Drone workshop', levels: [
    { name: 'Drone workshop', cost: 130, weeks: 1, gives: 'A scout drone joins battles here and next door' },
    { name: 'Drone factory', cost: 240, weeks: 2, gives: 'An attack drone team joins those battles too' }] },
  flak: { name: 'Air defence', levels: [
    { name: 'Air defence post', cost: 150, weeks: 1, gives: 'An anti-air vehicle joins battles here and next door' },
    { name: 'Air defence network', cost: 260, weeks: 2, gives: 'Its crew is Veteran, and this town takes half the damage when it is shelled without you' }] },
  signals: { name: 'Listening post', levels: [
    { name: 'Listening post', cost: 150, weeks: 1, gives: 'The enemy brings one unit fewer to battles here and next door' },
    { name: 'Intelligence office', cost: 270, weeks: 2, gives: 'The enemy brings two units fewer to those battles' }] },
  outpost: { name: 'Forward base', kind: 'field', levels: [
    { name: 'Forward base', cost: 110, weeks: 1, gives: 'When you defend here or next door, you have 120 more materials to build with' },
    { name: 'Fire base', cost: 220, weeks: 2, gives: '240 more materials, and a mortar team joins battles here and next door' }] },
  farm: { name: 'Farms', kind: 'village', levels: [
    { name: 'Farms', cost: 90, weeks: 1, gives: '25 more supplies a week' },
    { name: 'Grain store', cost: 170, weeks: 2, gives: '55 more supplies a week' }] },
  yard: { name: 'Engineer yard', kind: 'crossing', levels: [
    { name: 'Engineer yard', cost: 140, weeks: 1, gives: 'Building and rebuilding cost 10% less in every town' },
    { name: 'Engineer school', cost: 240, weeks: 2, gives: 'Building and rebuilding cost 20% less in every town' }] },
  camp: { name: 'Hidden camp', kind: 'forest', levels: [
    { name: 'Hidden camp', cost: 130, weeks: 1, gives: 'A scout vehicle and a missile team join battles here and next door' },
    { name: 'Ranger camp', cost: 240, weeks: 2, gives: 'Adds a rifle squad and another missile team. All of them are Veterans' }] },
  lookout: { name: 'Observation post', kind: 'heights', levels: [
    { name: 'Observation post', cost: 130, weeks: 1, gives: 'Artillery is ready again 25% sooner in battles here and next door' },
    { name: 'Radar station', cost: 230, weeks: 2, gives: 'Artillery is ready again 45% sooner in those battles' }] },
  airwing: { name: 'Air wing', kind: 'airfield', levels: [
    { name: 'Helicopter pads', cost: 220, weeks: 1, gives: 'A second attack helicopter joins battles here and next door' },
    { name: 'Air wing', cost: 380, weeks: 2, gives: 'The second helicopter joins every battle' }] },
  hall: { name: 'Town hall', kind: 'town', levels: [
    { name: 'Town hall', cost: 160, weeks: 1, gives: '4 more supplies a week for every place you hold' },
    { name: 'Regional office', cost: 270, weeks: 2, gives: '8 more supplies a week for every place you hold' }] },
  foundry: { name: 'Vehicle plant', kind: 'works', levels: [
    { name: 'Vehicle plant', cost: 240, weeks: 2, gives: 'A fighting vehicle joins your army every third week' },
    { name: 'Tank plant', cost: 400, weeks: 2, gives: 'A tank joins every third week as well' }] },
  docks: { name: 'Docks', kind: 'port', levels: [
    { name: 'Docks', cost: 180, weeks: 1, gives: '60 more supplies a week' },
    { name: 'Container port', cost: 300, weeks: 2, gives: '130 more supplies a week' }] },
  command: { name: 'Headquarters', kind: 'city', levels: [
    { name: 'Headquarters', cost: 250, weeks: 1, gives: 'Your army can hold 2 more units' },
    { name: 'High command', cost: 420, weeks: 2, gives: 'Your army can hold 4 more units' }] },
};
export const plot = k => !CHAINS[k].always && !CHAINS[k].kind; // does it take up one of the town's plots?
export const fits = (k, kind) => !CHAINS[k].kind || CHAINS[k].kind === kind;
export const SLOTS = { village: 3, forest: 2, crossing: 2, heights: 2, airfield: 2, town: 4, works: 3, port: 4, city: 6, field: 1 };
export const TRADE = { market: [0, 35, 80, 140], farm: [0, 25, 55], docks: [0, 60, 130] }, HALL = [0, 4, 8];
export const GUARDS = [[], ['rifle', 'rifle', 'at'], ['rifle', 'rifle', 'at', 'rifle', 'rifle', 'mortar', 'aa'], ['rifle', 'rifle', 'at', 'rifle', 'rifle', 'mortar', 'aa', 'tank', 'ifv', 'at']];
// Help for battles in a place and next to it, by level.
export const HELP = { depot: { points: [0, 80, 160], units: [[], [], ['truck']] }, battery: { cost: [1, .85, .75] }, lookout: { wait: [1, .75, .55] }, signals: { fewer: [0, 1, 2] }, outpost: { stock: [0, 120, 240], units: [[], [], ['mortar']] }, drones: { units: [[], ['uav'], ['uav', 'drone']] }, flak: { units: [[], ['aa'], ['aa']], vet: [0, 0, 5] }, camp: { units: [[], ['recon', 'at'], ['recon', 'at', 'rifle', 'at']], vet: [0, 0, 5] }, airwing: { units: [[], ['heli'], ['heli']] } };
export const RUIN = 60; // at this much damage a town's markets, barracks and shops shut until it is rebuilt
export const state = d => d < 4 ? 'Undamaged' : d < 20 ? 'Lightly damaged' : d < 40 ? 'Damaged' : d < RUIN ? 'Badly damaged' : 'In ruins';
