// The story of the campaign: who speaks, what is said when, and the choices that change something. Every place and person is invented.
export const CAST = {
  dal: { name: 'Colonel Irena Dal', role: 'Your chief of staff' }, lesh: { name: 'Marko Lesh', role: 'Mayor of Lipova' },
  voss: { name: 'Sergeant Nela Voss', role: 'First rifle platoon' }, sarn: { name: 'General Viktor Sarn', role: 'Enemy commander' },
};
export const CHAPTERS = [null, 'The near bank', 'Across the river', 'The market towns', 'Winter ground', 'The capital'];
// What your staff say about a place before you attack it.
export const BRIEF = {
  lipova: ['lesh', 'That is my village. I know every cellar in it. Please bring it back.'],
  stavny: ['lesh', 'The stream is shallow all year. Children wade it. So will their tanks.'],
  stonebridge: ['dal', 'There are two fords as well as the bridge. Everyone always looks at the bridge.'],
  blackpines: ['voss', 'No room for tanks in there. Give me rifles and let me get close.'],
  kestrel: ['dal', 'It is flat, open concrete. Smoke first, then move. Take it and we have helicopters.'],
  dovhe: ['voss', 'One street with a ridge on each side. Take the ridges and the street is ours.'],
  halyn: ['lesh', 'People still live there. They will be in the cellars, waiting for the noise to stop.'],
  quarry: ['dal', 'The quarry had blasting powder for forty years of work. Our scouts say the store is empty.'],
  brodna: ['dal', 'Two bridges and a wide river. I would rather cross at night, but Sarn never sleeps either.'],
  zavodsk: ['voss', 'Furnaces, pipes, dark halls. It will be close work the whole way through.'],
  karsa: ['dal', 'Sarn was born in Karsa. He walled it himself. Expect him to have thought of everything.'],
  selin: ['dal', 'The harbour lock at Selin holds back the whole upper river. Take it whole if you can.'],
  poplar: ['voss', 'Tree lines every hundred metres. Go from one to the next and never stop in the wheat.'],
  sunfields: ['lesh', 'My father grew sunflowers there. In August you could lose a tractor in them.'],
  ashwood: ['voss', 'I spent a winter in that wood. Watch the trench corners, and keep your grenades dry.'],
  longtrench: ['dal', 'Two armies stopped here and dug. Guns first, then smoke, then go all at once.'],
  cinder: ['dal', 'From the slag heaps you can see both banks of the stream. So can they.'],
  whitefield: ['voss', 'Snow, wind and nowhere to hide but the tree lines. After this there is only the city.'],
  varosk: ['dal', 'This is the last one. Every road in the valley ends at that square.'],
};
const S = {
  open: { title: 'The near bank', lines: [
    ['dal', 'Commander. Three winters ago they took this valley in nine days. Two villages are left, and you are standing in one.'],
    ['lesh', 'I taught school here before I was mayor. Half my old pupils are in your rifle squads. The other half are north of the river.'],
    ['dal', 'Varosk is the capital, and it is a long way up that map. We go town by town. Whatever we break on the way, we will have to live with.']] },
  resume: { title: 'New orders', lines: [
    ['dal', 'Commander, some things have changed. The towns you fight over now stay broken until you rebuild them.'],
    ['lesh', 'And I have builders. Pick any place you hold and tell me what it needs: walls, a market, a barracks.']] },
  ch2: { title: 'Across the river', lines: [
    ['sarn', 'To whoever commands on the south bank. My name is Sarn. I built most of the bridges you are about to fight over.'],
    ['sarn', 'I know what each one can carry, and I know how each one falls. Go home.'],
    ['dal', 'He was an engineer before all this. A good one. Do not answer him.']] },
  ch3: { title: 'The market towns', lines: [
    ['dal', 'We are in the towns now. They will start hitting back at what we hold, so do not leave a place empty and hope.'],
    ['voss', 'My lot dig quicker than they march, Commander. Just give us the week.']] },
  ch4: { title: 'Winter ground', lines: [
    ['sarn', 'You have come further than I planned for. That was my mistake, and I am correcting it.'],
    ['dal', 'Powder gone from the quarry, pumps gone from the ironworks. He is building something, and it is not a wall.']] },
  ch5: { title: 'The capital', lines: [
    ['dal', 'Varosk is in reach. I have waited three winters to say that out loud.'],
    ['lesh', 'My wife is in that city. I have not asked you for anything for myself until now. Be quick, and be careful.']] },
  threat: { title: 'They are coming', lines: [
    ['dal', 'They are gathering for an attack. We have this week before it lands, so use it.'],
    ['dal', 'Build defences or a garrison there now and they will be ready in time. Or hit the place they are gathering, and there will be no attack.'],
    ['voss', 'If you stand and fight, you get time to set up first. Trenches, mines, wire, whatever you like. Nobody moves until you say so.']] },
  fallen: { title: 'A town lost', lines: [
    ['lesh', 'They burned the market on the way in. Nothing we built is left.'],
    ['dal', 'Then we take it back and build it again. That is the job.']] },
  rebuilt: { title: 'New roofs', lines: [
    ['lesh', 'It is finished. There is glass in the windows. Somebody has already complained about the paint.'],
    ['voss', 'First normal thing I have heard in a year.']] },
  stonebridge: { title: 'Stonebridge', lines: [
    ['voss', 'Bridge is ours and it is still standing. There are names scratched into the wall on the south side. Hundreds of them.'],
    ['dal', 'People who crossed on the last night. I was here. I will tell you about it another time.']] },
  blackpines: { title: 'Black Pines', lines: [
    ['voss', 'We found a school bus in the trees. Empty, thank God. Seats taken out and used for beds.'],
    ['dal', 'People hid in there for two winters. Some may still be about. Tell your squads to call out before they shoot.']] },
  kestrel: { title: 'Kestrel Field', lines: [
    ['dal', 'The runway is usable. A helicopter crew has already landed, and they want to know who is in charge.'],
    ['voss', 'I told them it was me. You may want to correct that.']] },
  dovhe: { title: 'Dovhe', lines: [
    ['voss', 'An old man gave us a bag of apples and then asked if we were staying this time.'],
    ['lesh', 'What did you tell him?'], ['voss', 'I said I would ask the Commander.']] },
  halyn: { title: 'Halyn', lines: [
    ['lesh', 'They came up out of the cellars when it went quiet. Four hundred people. I had stopped hoping for forty.'],
    ['dal', 'Sarn kept lists. Everyone who can work a pump or a drill was sent north to Zavodsk.']] },
  quarry: { title: 'Red Quarry', lines: [
    ['voss', 'The powder store is swept clean. The log says eleven truckloads, all signed for by Sarn.'],
    ['dal', 'That is far more than he needs to blow a bridge.']] },
  brodna: { title: 'Brodna', lines: [
    ['dal', 'I owe you the truth about Stonebridge. Three winters ago I had orders to blow it. There were people still crossing, so I waited.'],
    ['dal', 'They got over, and an hour later so did his tanks. That is how the valley fell in nine days.'],
    ['voss', 'My mother was on that bridge, Colonel. So was I.']] },
  zavodsk: { title: 'Zavodsk', lines: [
    ['voss', 'We opened the casting hall. The missing workers from Halyn were locked inside. They were making housings, big ones, for charges.'],
    ['dal', 'Delivered where?'], ['voss', 'Port Selin. The harbour lock.'],
    ['dal', 'If that lock goes, the river takes everything below it. Halyn, Stonebridge, Lipova. He means to drown the valley.']] },
  karsa: { title: 'Karsa', lines: [
    ['dal', 'This was his office. The drawings are all here: bridges, schools, a hospital he never got to build.'],
    ['dal', 'And one of the lock at Selin, with eleven crosses on it. He has marked the date, too. It is soon.']] },
  selin: { title: 'Port Selin', lines: [
    ['voss', 'We cut the last wire ourselves. Eleven charges, all live. The men guarding them had already put their rifles down.'],
    ['lesh', 'Those men had families in Halyn. You do not flood your own kitchen.'],
    ['sarn', 'So you found it. Then there is only the city left, and we can both stop pretending.']] },
  won: { title: 'Varosk', lines: [
    ['voss', 'Government Square is clear. He was in the drawing office on the top floor. He asked if the bridges were still up.'],
    ['dal', 'The lock is safe because you went to Selin first. He pressed the switch when we reached the stairs, and nothing happened.'],
    ['lesh', 'I found her, Commander. She was running a school in a cellar. She says we are late.'],
    ['dal', 'It is over. Now comes the longer job.']] },
  wonflood: { title: 'Varosk', lines: [
    ['voss', 'Government Square is clear. We were on the stairs when we heard it, all the way from Selin. Like a door closing.'],
    ['dal', 'He blew the lock. The low towns had an hour. Your people got most of them onto the ridges.'],
    ['lesh', 'I found her, Commander. She is alive. I do not know yet what is left of my village.'],
    ['dal', 'The war is over and the valley is under water. We will rebuild it. We have had practice.']] },
  lost: { title: 'Nothing left to hold', lines: [
    ['lesh', 'They are ringing the bell in Lipova. It means everybody out, by the south road.'],
    ['dal', 'I held a bridge open once so people could cross. I will do it again. Go, Commander.']] },
  // ---- choices
  refugees: { title: 'On the road', lines: [
    ['lesh', 'Two hundred people have walked down from the north overnight. They need roofs and food. It will cost 60 supplies.'],
    ['voss', 'A few of them can shoot. They have asked to.']], ask: [
    { say: 'Take them in', note: 'Costs 60 supplies. A rifle squad of volunteers joins you.', can: c => c.supplies >= 60, act: c => { c.supplies -= 60; c.army.push(['rifle', 0]); } },
    { say: 'Send them south', note: 'Costs nothing.', act: () => {} }] },
  grain: { title: 'The grain store', lines: [
    ['dal', 'They left a full grain store behind when they pulled out. It would keep the army moving for weeks.'],
    ['lesh', 'It was taken from the farms here. Give it back, and these people will stand in a trench for you.']], ask: [
    { say: 'Feed the army', note: 'You gain 120 supplies.', act: c => { c.supplies += 120; } },
    { say: 'Give it back', note: 'A home guard forms in every town you hold that has no garrison, up to three.', act: (c, held) => { let n = 3; for (const id of held) { const t = c.town[id] ??= { up: {} }; if (n && !t.up.garrison) { t.up.garrison = 1; n--; } } } }] },
  deserters: { title: 'White flag', lines: [
    ['voss', 'Six of their engineers walked in with their hands up. They have a map of Sarn\u2019s next line, with every gun marked on it.'],
    ['dal', 'It may be real. They also brought two good missile launchers, and those certainly are.']], ask: [
    { say: 'Use the map', note: 'The next place you attack has two fewer enemy units.', act: c => { c.edge = 2; } },
    { say: 'Take the launchers', note: 'A missile team joins your army.', act: c => { c.army.push(['at', 0]); } }] },
  truce: { title: 'An offer', lines: [
    ['sarn', 'Commander. Three weeks without shelling. You bury your dead and mend your roofs, and I do the same. Then we carry on.'],
    ['dal', 'He keeps his word. He will also use every day of it.'], ['voss', 'My squads would rather keep moving. But they would take the sleep.']], ask: [
    { say: 'Accept', note: 'No enemy attacks for three weeks, but their garrisons grow stronger.', act: c => { c.truce = 3; c.threat = null; c.guard = false; c.idle = (c.idle || 0) + 2; } },
    { say: 'Refuse', note: 'Your whole army gains experience.', act: c => { for (const u of c.army) u[1] += 1; } }] },
};
export const SCENES = S;
// Voices on the radio during a battle. Picked by where, whether you are defending, and what has just happened.
const RADIO = {
  attack: [['voss', 'Moving up. Keep the big guns talking while we cross the open.'], ['voss', 'First platoon ready. Say the word.'], ['dal', 'Take the nearest zone first and dig in. Then go on.'], ['voss', 'I can see roofs. Heading in.']],
  setup: [['dal', 'They are not here yet. Put your trenches where the roads come in, and keep something back.']],
  hold: [['voss', 'Here they come. Nobody fires until you can count the wheels.'], ['voss', 'Movement to the north. A lot of it.'], ['dal', 'You only have to hold. Every minute costs them more than it costs you.']],
  winning: [['dal', 'Their lines are thinning. Keep the pressure on.'], ['voss', 'They are starting to leave things behind. That is a good sign.'], ['sarn', 'All units, hold your positions. That is an order, not a request.']],
  losing: [['voss', 'We are getting thin over here, Commander.'], ['dal', 'If you have anything in reserve, now is the time.'], ['sarn', 'You can still leave. I would not stop you.']],
};
export const radio = (moment, n) => { const L = RADIO[moment], [who, text] = L[n % L.length]; return `${CAST[who].name.split(' ').pop()}: ${text}`; };
