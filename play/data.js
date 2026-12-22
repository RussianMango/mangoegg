// Shop stock, perks and quests. Change numbers here to rebalance.

// Guns. dmg is per bullet before upgrades, interval is seconds between shots,
// pellets is bullets per shot, spread is the fan angle (radians), jitter is random wobble,
// speed and life set range, pierce is how many enemies one bullet can pass through.
export const GUNS = [
  { id: 'stinger', name: 'Stinger pistol', desc: 'Her trusty sidearm. Steady and accurate.', cost: 0, inf: 0,
    dmg: 1, interval: 0.3, pellets: 1, spread: 0, jitter: 0.01, speed: 24, life: 1.0, pierce: 0, look: 'brass' },
  { id: 'scatter', name: 'Scatter-9 shotgun', desc: 'Six pellets at close range. Shreds anything next to you.', cost: 300, inf: 0,
    dmg: 0.75, interval: 0.75, pellets: 6, spread: 0.5, jitter: 0.04, speed: 22, life: 0.38, pierce: 0, look: 'pellet' },
  { id: 'hornet', name: 'Hornet SMG', desc: 'Sprays fast and wild. Great against drone swarms.', cost: 450, inf: 0,
    dmg: 0.5, interval: 0.085, pellets: 1, spread: 0, jitter: 0.09, speed: 26, life: 0.9, pierce: 0, look: 'brass' },
  { id: 'longshot', name: 'Longshot rifle', desc: 'Slow, heavy rounds that punch through three enemies.', cost: 700, inf: 20,
    dmg: 4, interval: 0.8, pellets: 1, spread: 0, jitter: 0, speed: 42, life: 1.0, pierce: 3, look: 'slug' },
  { id: 'ion', name: 'Ion repeater', desc: 'Fires glowing ion bolts that pass through one enemy.', cost: 1200, inf: 40,
    dmg: 1.5, interval: 0.17, pellets: 1, spread: 0, jitter: 0.02, speed: 30, life: 1.0, pierce: 1, look: 'ion' },
  // rare guns: never sold, only dropped by bosses
  { id: 'fist', name: "Warden's Fist", desc: 'A hand cannon torn off a Warden. Huge slugs that smash through 2 enemies.', rare: true, cost: 0, inf: 0,
    dmg: 7, interval: 0.55, pellets: 1, spread: 0, jitter: 0, speed: 34, life: 1.0, pierce: 2, look: 'slug' },
  { id: 'nova', name: 'Nova burst', desc: 'Three ion bolts at once in a tight fan.', rare: true, cost: 0, inf: 0,
    dmg: 1.6, interval: 0.3, pellets: 3, spread: 0.14, jitter: 0.01, speed: 30, life: 1.0, pierce: 1, look: 'ion' },
  { id: 'ripper', name: 'Chain ripper', desc: 'A rotary gun that never stops. Wild, loud, and devastating.', rare: true, cost: 0, inf: 0,
    dmg: 0.6, interval: 0.045, pellets: 1, spread: 0, jitter: 0.11, speed: 28, life: 0.85, pierce: 0, look: 'brass' },
];

// Clothing. Each outfit sets her colours and gives a bonus while worn.
export const OUTFITS = [
  { id: 'street', cw: 'midnight', name: 'Street default', desc: 'Her usual look. No bonus.', cost: 0, inf: 0, accent: 'violet', trim: 'cyan', bonus: {} },
  { id: 'kevlar', cw: 'royal', name: 'Kevlar weave', desc: 'Take 15% less damage.', cost: 250, inf: 0, accent: 'gold', trim: 'white', bonus: { armor: 0.15 } },
  { id: 'ghost', cw: 'ghost', name: 'Ghost runner', desc: 'Move 10% faster and dash 25% more often.', cost: 300, inf: 0, accent: 'cyan', trim: 'white', bonus: { speed: 0.1, dash: 0.25 } },
  { id: 'ember', cw: 'blood', name: 'Ember crew', desc: 'Deal 12% more damage.', cost: 450, inf: 15, accent: 'red', trim: 'gold', bonus: { dmg: 0.12 } },
  { id: 'toxic', cw: 'toxic', name: 'Toxic glow', desc: 'Pull in chips from twice as far, and 10% more chips.', cost: 550, inf: 30, accent: 'lime', trim: 'lime', bonus: { magnet: 1, chips: 0.1 } },
];

// Perks from the vending machine. Bought once, kept for good.
export const PERKS = [
  { id: 'parry', short: 'Parry', name: 'Parry chip', desc: 'Press E just before a shot hits to knock it back at them.', cost: 200 },
  { id: 'wind', short: '2nd wind', name: 'Second wind', desc: 'Once per trip, a hit that would knock you out leaves you on 30% health.', cost: 350 },
  { id: 'leech', short: 'Leech', name: 'Leech code', desc: 'Heal 2 health for every kill.', cost: 300 },
  { id: 'dash', short: 'Fast dash', name: 'Overclocked dash', desc: 'Dash cooldown drops from 0.9 to 0.5 seconds.', cost: 220 },
  { id: 'emp', short: 'EMP', name: 'EMP pulse', desc: 'Press Q to release a pulse that stuns nearby enemies and wipes out their shots. Upgrade it here once you own it.', cost: 450 },
  { id: 'lucky', short: 'Lucky', name: 'Lucky chip', desc: 'Enemies have a 20% chance to drop double chips.', cost: 260 },
  // rare perks: never sold, only dropped by bosses
  { id: 'chain', short: 'Chain reaction', rare: true, name: 'Chain reaction', desc: 'Enemies explode when they die and hurt everything near them.' },
  { id: 'iron', short: 'Iron skin', rare: true, name: 'Iron skin', desc: 'Take 20% less damage.' },
  { id: 'slowmo', short: 'Bullet time', rare: true, name: 'Bullet time', desc: 'A 5-kill combo slows every enemy and shot for 3 seconds.' },
  { id: 'gold', short: 'Golden touch', rare: true, name: 'Golden touch', desc: '50% more chips from everything.' },
];
export const RARES = [...GUNS.filter(g => g.rare).map(g => ({ kind: 'gun', id: g.id, name: g.name })), ...PERKS.filter(k => k.rare).map(k => ({ kind: 'perk', id: k.id, name: k.name }))];
export const COMBO_WINDOW = 0.5;   // seconds between kills to keep a combo going
export const comboMult = n => Math.min(3, 1 + 0.1 * (n - 1)); // x1.1 at 2 kills ... up to x3

// People in the bar and the jobs they offer. Each person offers their jobs in order.
export const NPCS = {
  rook: { name: 'Rook', role: 'Bartender', color: '#ffb45a', hello: "Rook pours something blue. \"You look like trouble. Good. I've got work for trouble.\"" },
  juno: { name: 'Juno', role: 'Fixer', color: '#ff4fa8', hello: "Juno doesn't look up from her phone. \"The drones are bad for business. Fix that and people will know your name.\"" },
  dex: { name: 'Dex', role: 'Netrunner', color: '#3fe6f0', hello: "Dex grins behind a cracked visor. \"Bring me robot parts. Lots of robot parts.\"" },
  ferro: { name: 'Ferro', role: 'Scrap collector', color: '#ff8a3a', faction: 'rust', hello: "Ferro wipes oil off a wrench and hums a hymn. \"Every dead machine still has a song in it, kid. I buy the pieces.\"" },
};
export const QUESTS = [
  { id: 'q_drones', npc: 'juno', name: 'Pest control', desc: 'Destroy 30 ring drones', type: 'kill', kind: 'drone', goal: 30, inf: 10, chips: 150 },
  { id: 'q_boss', npc: 'juno', name: 'Clip the Warden', desc: 'Defeat a boss', type: 'kill', kind: 'boss', goal: 1, inf: 40, chips: 600, needInf: 10 },
  { id: 'q_drones2', npc: 'juno', name: 'Quiet skies', desc: 'Destroy 120 ring drones', type: 'kill', kind: 'drone', goal: 120, inf: 35, chips: 700, needInf: 50 },
  { id: 'q_gunners', npc: 'dex', name: 'Scrap run', desc: 'Destroy 8 gunner robots', type: 'kill', kind: 'gunner', goal: 8, inf: 15, chips: 200 },
  { id: 'q_streak', npc: 'dex', name: 'Clean sweep', desc: 'Clear 3 waves in one trip out', type: 'streak', goal: 3, inf: 25, chips: 350 },
  { id: 'q_gunners2', npc: 'dex', name: 'Spare parts', desc: 'Destroy 40 gunner robots', type: 'kill', kind: 'gunner', goal: 40, inf: 35, chips: 800, needInf: 50 },
  { id: 'q_brutes', npc: 'rook', name: 'Big talk', desc: 'Take down 3 brutes', type: 'kill', kind: 'brute', goal: 3, inf: 20, chips: 300 },
  { id: 'q_flawless', npc: 'rook', name: 'Not a scratch', desc: 'Clear a wave without getting hit', type: 'flawless', goal: 1, inf: 30, chips: 400 },
  { id: 'f_give1', npc: 'ferro', faction: 'rust', name: 'First offering', desc: 'Bring Ferro 15 scrap', type: 'give', goal: 15, inf: 5, chips: 150, rep: 30 },
  { id: 'f_gunners', npc: 'ferro', faction: 'rust', name: 'Copper harvest', desc: 'Destroy 12 gunner robots', type: 'kill', kind: 'gunner', goal: 12, inf: 10, chips: 300, rep: 40 },
  { id: 'f_brutes', npc: 'ferro', faction: 'rust', name: 'Heavy metal', desc: 'Take down 5 brutes', type: 'kill', kind: 'brute', goal: 5, inf: 15, chips: 450, rep: 60 },
  { id: 'f_give2', npc: 'ferro', faction: 'rust', name: 'Choir stock', desc: 'Bring Ferro 50 scrap', type: 'give', goal: 50, inf: 15, chips: 600, rep: 100 },
  { id: 'f_boss', npc: 'ferro', faction: 'rust', name: 'A saint\'s heart', desc: 'Defeat 2 bosses', type: 'kill', kind: 'boss', goal: 2, inf: 30, chips: 1200, rep: 200 },
  { id: 'q_parry', npc: 'rook', name: 'Return to sender', desc: 'Parry 15 shots', type: 'parry', goal: 15, inf: 30, chips: 450, needInf: 30 },
];

// One-off chats with each regular. Picking an answer changes the reply; some answers earn influence.
export const CHATS = {
  rook: { ask: "Rook slides a glass over. \"On the house. So, why does a kid with a nice room go out and shoot robots?\"",
    a: [ { t: "Somebody has to. They're on my street.", r: "\"Ha. Good answer. People like hearing that one.\"", inf: 3 },
         { t: "The chips pay well.", r: "\"Honest, at least. Honest works too.\"", inf: 1 },
         { t: "Mind your own business.", r: "\"Fair. Bartenders hear everything anyway.\"", inf: 0 } ] },
  juno: { ask: "Juno finally looks up. \"Everyone wants something from me. What do you want, Nyx?\"",
    a: [ { t: "A name people remember.", r: "\"Then keep showing up. Names are built one job at a time.\"", inf: 3 },
         { t: "Just the work.", r: "\"Simple. I like simple.\"", inf: 2 },
         { t: "Your phone number.", r: "She laughs, once. \"Cute. Get back to work.\"", inf: 0 } ] },
  dex: { ask: "Dex taps the visor. \"Quick test. A drone hums at you. Shoot it or hack it?\"",
    a: [ { t: "Shoot it. Then hack what's left.", r: "\"Efficient. I'll tell my friends about you.\"", inf: 3 },
         { t: "Hack it, obviously.", r: "\"A woman of culture. Wrong, but cultured.\"", inf: 2 },
         { t: "Run.", r: "\"...You're the one they hired?\"", inf: 0 } ] },
  ferro: { ask: "Ferro squints at you. \"You treat your gear well, or do you burn it out and buy new?\"",
    a: [ { t: "I fix what I've got.", r: "\"That's the Choir's way. You'd fit in.\"", inf: 2, rep: 10 },
         { t: "I buy new.", r: "\"Then you'll be buying from me. Same thing, really.\"", inf: 1 },
         { t: "It's just junk.", r: "\"Junk.\" He hums a little louder. \"We'll see.\"", inf: 0 } ] },
};
// Rumours each regular can share, picked at random.
export const RUMOURS = {
  rook: ["\"The boss machines come every fifth wave. Like clockwork. Nobody knows who winds the clock.\"", "\"Docks are bad at night. Worse in the day, if you can believe it.\"", "\"Someone left a tab open here in 2079. Still waiting on them.\""],
  juno: ["\"The sewer crews stopped going down after the drones learned to swim.\"", "\"There's money in the plaza. Lots of eyes, though.\"", "\"Combos pay. Kill fast and the street pays you double.\""],
  dex: ["\"Brutes have weak cooling. Hit them a lot. That's the whole trick.\"", "\"The rooftops have the best signal in the city. Also the most gunners.\"", "\"I heard Ferro's choir once took apart a whole delivery truck in four minutes. While singing.\""],
  ferro: ["\"Brutes are full of good copper. Drones are mostly air and bad ideas.\"", "\"Bosses carry the best scrap. Bring me a boss's heart and I'll pay like a saint.\"", "\"There are other crews in this city. Not all of them sing.\""],
};

// Factions: groups she can join. Each has ranks earned with reputation, and perks per rank.
// More factions can be added to this list later; the game reads everything from here.
export const FACTIONS = [
  { id: 'rust', name: 'The Rust Choir', leader: 'ferro', color: '#ff8a3a',
    desc: 'Scrappers who strip dead machines for parts and sing while they work.',
    ranks: [
      { name: 'Hanger-on', rep: 0, perk: 'Sell scrap for 10% more.' },
      { name: 'Picker', rep: 60, perk: 'Sell scrap for 20% more.' },
      { name: 'Welder', rep: 160, perk: 'Enemies drop scrap 30% more often.' },
      { name: 'Foreman', rep: 360, perk: 'Gun mods cost 25% less scrap.' },
      { name: 'Cantor', rep: 700, perk: 'Bosses drop twice the scrap.' },
    ] },
];
export const SCRAP_PRICE = 14; // chips per piece, before faction bonuses

// People who wander the night market and the bar. "lines" are said out loud now and then;
// "talk" is a short chat with answers to pick from (a reward is only given the first time).
export const PASSERSBY = {
  market: [
    { id: 'pip', name: 'Pip', speed: 1.5, look: { skin: 0xd8a882, cloth: 0xff8a3a, shirt: 0x22303a, pants: 0x22303a, hair: 0x2a1a12, accent: 0xffd060, hairStyle: 'short', cap: 0xffd060, backpack: 0xff8a3a, build: 'slim', height: 0.93 },
      lines: ['Package for... no, wrong street.', 'Rain again. My shoes are ninety percent puddle.', 'Nine deliveries left. Easy. Totally easy.'],
      talk: { ask: 'Pip skids to a stop. "Hey, you\'re the drone hunter! Spare 10 chips for the tram? I\'ll pay you back. Probably."',
        a: [ { t: 'Here, take 10 chips.', r: '"You\'re a legend! I\'ll tell everyone on my route."', chips: -10, inf: 2 },
             { t: 'Walking is good for you.', r: '"Wow. Okay. Cold, but okay."', inf: 0 },
             { t: 'Sorry, I\'m broke too.', r: '"Same. The city takes everything, huh."', inf: 0 } ] } },
    { id: 'sol', name: 'Old Sol', speed: 0.7, look: { skin: 0x8a5a3e, cloth: 0x3a3448, shirt: 0x5a5060, pants: 0x2a2630, hair: 0xd8d4cc, accent: 0x3fe6f0, hairStyle: 'bald', beard: true, coat: true, hat: 0x2a2632, umbrella: true, glasses: true, build: 'average', height: 0.95 },
      lines: ['Back in my day the rain was just water.', 'Neon gets brighter every year. My eyes don\'t.', 'Hmph. Drones again tonight.'],
      talk: { ask: 'Old Sol leans on his umbrella. "You remind me of my daughter. Always running toward trouble. Want some advice?"',
        a: [ { t: 'Please. I could use it.', r: '"Hit them before they hit you. And eat something warm before you go out."', inf: 2 },
             { t: 'Tell me about the old city.', r: '"There were stars once. Real ones. Now we have billboards." He smiles sadly.', inf: 1 },
             { t: 'Not now, Sol.', r: '"Nobody ever has time for old men. Go on, then."', inf: 0 } ] } },
    { id: 'mina', name: 'Mina', speed: 1.0, look: { skin: 0xe0b896, cloth: 0xff4fa8, shirt: 0xffd8e8, pants: 0x2a1a30, hair: 0x101018, accent: 0xff4fa8, hairStyle: 'buns', apron: 0xf0e8e0, rolled: true, build: 'slim', height: 0.9 },
      lines: ['Noodles! Hot noodles! ...Okay, warm noodles.', 'Who keeps stealing my chopsticks?', 'Best dumplings on the block. Only dumplings on the block.'],
      talk: { ask: 'Mina waves a ladle. "You look hungry. You know eating before a fight makes you tougher, right?"',
        a: [ { t: 'What should I eat?', r: '"Noodles for health, coffee for speed, candy for running away fast. It\'s all in your nightstand, silly."', inf: 1 },
             { t: 'Your noodles smell amazing.', r: '"Finally, someone with taste! I\'ll tell my uncle you said so."', inf: 2 },
             { t: 'I\'m good, thanks.', r: '"Your loss. More for me."', inf: 0 } ] } },
    { id: 'vex', name: 'Vex', speed: 1.2, look: { skin: 0xc89070, cloth: 0x1a1a22, shirt: 0x8cff3a, pants: 0x14141a, hair: 0x8cff3a, accent: 0x8cff3a, hairStyle: 'mohawk', glowHair: true, earring: true, gloves: true, tattoo: true, build: 'average', shoe: 0x3a1010 },
      lines: ['The Choir pays for scrap, you know. Ferro, by the old cart.', 'Somebody\'s gonna get rich off those dead drones. Might as well be me.', 'Nice gun. Shame if someone upgraded it.'],
      talk: { ask: 'Vex sizes you up. "You\'re the one bringing back all that robot junk? You should be selling it to Ferro, not tossing it."',
        a: [ { t: 'What does Ferro do with it?', r: '"Melts it, sells it, sings to it. The Rust Choir is weird, but they pay, and they fix guns."', inf: 1 },
             { t: 'Maybe I\'ll keep it for myself.', r: '"Smart. Scrap makes gun mods. Gun mods make you scary."', inf: 1 },
             { t: 'Mind your own business.', r: '"Touchy. I like it."', inf: 0 } ] } },
    { id: 'theo', name: 'Theo', speed: 1.3, look: { skin: 0xf0c8a8, cloth: 0x2a3a5a, shirt: 0xe8eef8, pants: 0x1e2230, hair: 0x6a4a2a, accent: 0x3fe6f0, hairStyle: 'short', visor: true, scarf: 0x8a2a3a, build: 'average', height: 1.02 },
      lines: ['Seventeen meetings today. Seventeen.', 'My smart umbrella needs an update. Of course it does.', 'Is it Tuesday? It feels like a Tuesday.'] },
    { id: 'lune', name: 'Lune', speed: 0.9, look: { skin: 0xb08060, cloth: 0xa070ff, shirt: 0x2a1a40, pants: 0x241a34, hair: 0xffd8f0, accent: 0xa070ff, hairStyle: 'bob', umbrella: true, coat: true, build: 'slim' },
      lines: ['Is this the famous night market? It looked bigger in the ads.', 'Everything here glows. Even the puddles.', 'I should have brought a better umbrella.'] },
  ],
  bar: [
    { id: 'gus', name: 'Gus', speed: 0.6, look: { skin: 0x9a6a4a, cloth: 0x4a3a2a, shirt: 0xc8b8a0, pants: 0x2a2420, hair: 0x2a2018, accent: 0xffb45a, hairStyle: 'bald', beard: true, moustache: true, build: 'broad', height: 1.0, rolled: true },
      lines: ['One more. Just one.', 'The jukebox only knows four songs. I know all four.', 'Rook waters the drinks. Don\'t tell him I said that.'],
      talk: { ask: 'Gus raises his glass. "To the drone hunter! Want to hear a secret, kid?"',
        a: [ { t: 'Sure, what is it?', r: '"Bosses come every fifth wave. Bring your best gun and a full stomach."', inf: 1 },
             { t: 'Cheers, Gus.', r: '"Cheers! Ha! I like you."', inf: 2 },
             { t: 'You\'ve had enough.', r: '"Everyone says that. Nobody\'s ever been right."', inf: 0 } ] } },
    { id: 'ivy', name: 'Ivy', speed: 0.7, look: { skin: 0xd8a882, cloth: 0x14283a, pants: 0x101820, hair: 0x3fe6f0, accent: 0x3fe6f0, hairStyle: 'long', dress: true, earring: true, build: 'slim', lips: 0x3fa8c0, shoe: 0x0e2838 },
      lines: ['La la laaa... no, that\'s not it.', 'I sing here on Fridays. Every night is Friday here.', 'Rain makes the best acoustics.'] },
  ],
};
