# Phase Line

A 3D real-time strategy war game in the browser. Push the front line, storm the enemy's base, and hold your own: losing it is the only way to lose.

- `npm start`, then open http://localhost:8080
- `npm test` runs the rules and computer-against-computer battles without graphics

## Online play

The host gets a six-letter code and an invite link. PeerJS's free public server introduces the players, then their browsers connect directly to each other. When a network blocks that for about six seconds, `js/relay.js` carries that pair's messages through a free public MQTT service instead (EMQX, or HiveMQ as a backup), encrypted with a key made from the game code. Those services are meant for prototypes and promise no uptime; a busy game should move to its own relay. Nothing needs hosting beyond these files. After a battle the group stays connected: the host can fight again or return everyone to the lobby, and if the host leaves a friend takes over. In a campaign, friends watch the host's map live, and each player's name shows on the place they have picked.

## How it plays

- **Infantry weapons:** every rifle, squad machine gun and rocket launcher in `js/nations.js` has its own sound, from its calibre, barrel length, rate of fire, muzzle brake or suppressor. Machine guns fire bursts of varying length with tracers in step, and a squad with few men left sounds like it. Figures in `js/guns.js`.
- **Explosions and artillery:** every blast is worked out from the weight and kind of its charge in `js/blasts.js`: grenades, rockets, attack drones, 81 mm and 120 mm mortars, 152 mm and 155 mm shells, Grad and MLRS rockets, mines, burning fuel and exploding ammunition. Shells are heard being fired far behind the lines and again on their way in, and throw up dirt, splintered wood, rubble or water. The simulation's `boom` event names the cause and the army
- **Vehicle sounds:** every engine is worked out from its cylinders, revs, gears and exhaust, with tracks or tyres under it, and every rotor from its blades and speed. Guns sound by calibre and real rate of fire, and tracers leave in step with them. A damaged engine misfires. `js/engines.js` and `js/guns.js` hold the figures; `js/baker.js` makes the sounds for the two armies on a separate thread as a battle opens. No recordings are used for these.
- **Falling back:** a unit that breaks makes for the best cover close by, out of the enemy's sight, shoots back from there and answers orders again once it is steady. A squad that stays put gets back to 60% strength; a supply truck, a held zone or the base does the rest. The rules are in `js/drills.js`, the figures in `RULES.rally`.
- **Bases:** each side's base has two guard towers, a missile post, bunkers, trenches, earth banks, sandbags, tank traps and wire, laid out the same for both sides. Attackers inside the headquarters ring wear it down while they outnumber the defenders there; at zero the battle is over. It recovers when they are gone, and lost posts and walls are replaced after 20 quiet seconds. Anything that returns is repaired, rearmed and mended about twice as fast as beside a truck. In a campaign defence the enemy's attack can also burn out, which wins the battle for you. The rules are in `js/base.js`, the look in `js/bases.js`.
- **Flags:** both headquarters fly their army's flag, with one for each other nation playing in co-op. Every zone has a pole, and the flag on it climbs as the zone is taken.
- **Campaign**: capture towns one by one, with a story, a few choices and two ways to win. Survivors carry over, and progress is kept in the browser.
- **Damage stays**: ruins, craters, felled trees, wrecks and trenches are still there when you come back, until you pay to rebuild the place.
- **Towns**: spend supplies on 21 kinds of building, each with two or three levels. Work takes weeks; End week passes one. Every kind of place also has one special building of its own, such as docks, an air wing or a headquarters.
- **Neighbours help**: depots, gun batteries, drone workshops, air defence and listening posts help in battles in their own town and the places next door.
- **Open country**: six battlefields lie between the towns, with fields, woods and long trench lines. Some are already full of craters.
- **Defending**: the enemy waits while you build and place your squads, until you press Start the battle.
- **Squad drills**: on both sides, men get down or run clear when shells fall, shoot at incoming attack drones or duck under trees, and throw grenades at enemies in cover.
- **Storm** (N): infantry run at a trench or house without stopping, clear it and hold it. Pin the defenders with fire first. Vehicles hang back and shoot.
- **The computer** remembers where it saw you, pins you with some squads while others go round the side, lies in wait in houses and woods, pulls a squad back before it is lost, calls off attacks that keep failing, and storms trenches with one group firing while another goes in.
- **First person**: with infantry picked, `P` or Take control puts the player in one soldier's boots (`js/first.js`). The squad's position follows him and the others fight beside him. The player's own game works out what his rounds strike, and the host checks range, rate of fire and ammunition before anyone is hurt (`js/lead.js`, numbers in `RULES.lead`). If he falls, the player is the next man.
- **Leading on foot**: `F` points all other units at a place (`point` in `js/lead.js`), `T` calls artillery where the player looks, `N` moves on to another squad, and a player whose squad is wiped out takes over the nearest one. Rifle, machine gun and launcher each handle differently (`FEEL` in `js/first.js`).
- **Helpers**: while a player is in first person, the computer commander runs the rest of that player's units and spends that player's points on reinforcements, but not on artillery (`js/aide.js`). Orders already given are finished first, and units told to hold fire stay put.
- **Gunfights**: squads under fire advance in rushes, one team running while the other shoots, and take cover by themselves. One squad harasses, two pin, three break. Fire from the side cuts through cover (`js/squad.js`, numbers in `RULES.fight`). `js/men.js` gives every soldier his own place and cover on screen.
- **Cover**: units in trees, bushes and houses are hidden until they fire from one spot for about 20 seconds, or an enemy walks right up.
- **Trenches and bunkers**: most shells hit the earth instead of the men, and shelling alone always leaves about a quarter of a squad alive. It still pins them down, so storm in behind it.
- **Building**: near a supply truck, build trenches, sandbags, bunkers, tank positions, tank traps, minefields and barbed wire from its load.
- **Soldiers**: Russian infantry wear Ratnik kit in EMR, Ukrainian infantry wear MM-14 pixel with high-cut helmets, headsets and plate carriers, and carry AK-74s and CZ Bren 2s, and Canadian infantry wear CADPAT (MT) with Caiman helmets and tactical vests, and carry green C7A2s, some with a grenade launcher. Polish infantry wear wz. 93 Pantera with HP-05 helmets and carry Grot rifles. American infantry wear OCP with IHPS helmets and carry M4A1s and M7s. The NATO battlegroup is German-led: Flecktarn, G36 and G95A1 rifles. Kazakh infantry wear the single MultiCam field uniform introduced after the decree of December 2023, and carry AK-74Ms. The patterns are drawn by the shader. Men near the camera get the detailed model (`KITS` in `js/models.js`), everyone else a light one. Give a nation a `kit` in `js/nations.js` to do the same for it.
- **Voices**: Every army shouts and talks in its own language (Canadians in both English and French, the NATO battlegroup in German with two English speakers, the Kazakhs in Kazakh with one Russian speaker): contact, shelling, drones, wounded men, charges, answers to orders, conversations when it is quiet, and radio traffic. `js/voices.js` decides who speaks; `tools/voices.py` holds every line with its translation and records them into `sound/`. The speech was made with Piper voices whose recordings are in the public domain (denis and dmitri, mykyta and tetiana, joe, bryce, norman, john and kristin, mc_speech and gosia, thorsten), except the French: that voice is [UPMC Pierre](https://github.com/marytts/upmc-pierre-data), recorded by Pierre Chauvin, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), changed in pitch and tone, and the French recordings in `sound/canada.mp3` are under the same licence, and the Kazakh: that voice was trained on [KazakhTTS2](https://github.com/IS2AI/Kazakh_TTS) by ISSAI, Nazarbayev University, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed in pitch and tone. It can be switched off under Sound or Settings.
- **Supply**: units that are not firing recover health and ammunition at base, near a parked supply truck, or at half that speed inside a zone their side holds with no enemy in it.
- **Vehicles**: every army's vehicles, helicopters and drones are modelled on the real ones, with their own paint and markings (`js/vehicles.js`). Each has a lighter copy that is drawn when the camera is far away.
- **Damage and wrecks**: shells leave marks where they land. Tracks, engines and guns get knocked out until the crew repairs them. Each type of vehicle has its own way of ending (`js/wrecks.js`, chances in `COOK` and `VENTS` in `js/data.js`).
- **Day and night**: a campaign turn is a week. You choose the hour your attack goes in, the enemy's is announced with a day and an hour, and the moon changes from week to week. One second of battle is one minute of the day. Night shortens sight, less so for units with good thermal sights, and firing gives a unit away (`js/daylight.js`).
- **Anti-drone guns**: two posts at each main base shoot down every attack drone that comes within 88 m of its headquarters (`dome` in `js/base.js`).
- **Flares**: an artillery call for the night. One hangs under its parachute for 40 seconds and lights a wide circle; everyone in it can be seen from as far as by day, by both sides.
- **Tracers**: only tracer rounds glow, about one in five from a machine gun, green from Russian guns and red from the others. The rest show where they strike.
- **Riding**: infantry ride in fighting vehicles, trucks, tanks and transport helicopters, and jump off under fire.
- **Mobile mode**: Settings on the main menu. Phones start with it on. One bar of four buttons, sheets that slide up, and touch controls: tap to pick, tap to order, hold and drag to pick a group.

| File | What it does |
| --- | --- |
| `js/phone.js`, `css/phone.css` | Mobile mode: the phone screens and touch controls |
| `js/data.js` | Every role, weapon and balance number |
| `js/nations.js` | The seven armies and their real equipment |
| `js/net.js` | Online co-op: the host runs the battle, friends send orders |
| `js/places.js` | The 19 battlefields and how they connect |
| `js/campaign.js`, `js/theatre.js` | The campaign rules, and the campaign map screen |
| `js/towns.js`, `js/forts.js` | What towns can build, and how defences are laid out |
| `js/story.js`, `js/portraits.js` | The story, its choices, and the faces |
| `js/scars.js` | The damage record that is saved and sent to friends |
| `js/relay.js` | The encrypted way round when a network blocks direct play |
| `js/peer.js`, `lib/` | Direct online play on ordinary websites, through PeerJS |
| `js/map.js` | Builds a battlefield's ground, roads, houses and cover |
| `js/sim.js`, `js/path.js` | The battle rules and pathfinding, no graphics |
| `js/drills.js` | What squads do by themselves: shelling, drones, clearing trenches |
| `js/first.js`, `js/lead.js` | First person: the soldier's view, controls and rounds, and the rules for leading a squad |
| `js/squad.js`, `js/men.js` | What a squad does in a gunfight, and what each man in it does |
| `js/ai.js`, `js/tactics.js` | The computer commander, and how it moves and storms |
| `js/models.js`, `js/world.js`, `js/units.js`, `js/fx.js` | Models, landscape, units, effects |
| `js/works.js` | Trenches, sandbags, bunkers and other things you build |
| `js/ruin.js` | Craters, broken houses, felled trees, blood |
| `js/atmos.js` | Horizon fires, mist, ash, birds |
| `js/hud.js`, `js/flags.js`, `js/main.js` | Command screen, flags, input and camera |
| `js/synth.js`, `js/audio.js` | Builds every sound from noise, then places it in the world |
