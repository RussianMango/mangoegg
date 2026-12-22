# Phase Line

A 3D real-time strategy war game in the browser. Push the front line; your strength drains when the enemy holds more ground.

- `npm start`, then open http://localhost:8080
- `npm test` runs the rules and computer-against-computer battles without graphics

## Online play

The host gets a six-letter code and an invite link. PeerJS's free public server introduces the players, then their browsers connect directly to each other. When a network blocks that for about six seconds, `js/relay.js` carries that pair's messages through a free public MQTT service instead (EMQX, or HiveMQ as a backup), encrypted with a key made from the game code. Those services are meant for prototypes and promise no uptime; a busy game should move to its own relay. Nothing needs hosting beyond these files. After a battle the group stays connected: the host can fight again or return everyone to the lobby, and if the host leaves a friend takes over. In a campaign, friends watch the host's map live, and each player's name shows on the place they have picked.

## How it plays

- **Campaign**: capture towns one by one, with a story, a few choices and two ways to win. Survivors carry over, and progress is kept in the browser.
- **Damage stays**: ruins, craters, felled trees, wrecks and trenches are still there when you come back, until you pay to rebuild the place.
- **Towns**: spend supplies on defences, garrisons, markets, barracks, hospitals and workshops. Work takes weeks; End week passes one.
- **Defending**: the enemy waits while you build and place your squads, until you press Start the battle.
- **Cover**: units in trees, bushes and houses are hidden until they fire from one spot for about 20 seconds, or an enemy walks right up.
- **Building**: near a supply truck, build trenches, sandbags, bunkers, tank positions, tank traps, minefields and barbed wire from its load.
- **Riding**: infantry ride in fighting vehicles, trucks, tanks and transport helicopters, and jump off under fire.

| File | What it does |
| --- | --- |
| `js/data.js` | Every role, weapon and balance number |
| `js/nations.js` | The six armies and their real equipment |
| `js/net.js` | Online co-op: the host runs the battle, friends send orders |
| `js/places.js` | The 13 battlefields and how they connect |
| `js/campaign.js`, `js/theatre.js` | The campaign rules, and the campaign map screen |
| `js/towns.js`, `js/forts.js` | What towns can build, and how defences are laid out |
| `js/story.js`, `js/portraits.js` | The story, its choices, and the faces |
| `js/scars.js` | The damage record that is saved and sent to friends |
| `js/relay.js` | The encrypted way round when a network blocks direct play |
| `js/peer.js`, `lib/` | Direct online play on ordinary websites, through PeerJS |
| `js/map.js` | Builds a battlefield's ground, roads, houses and cover |
| `js/sim.js`, `js/path.js` | The battle rules and pathfinding, no graphics |
| `js/ai.js` | The computer commander |
| `js/models.js`, `js/world.js`, `js/units.js`, `js/fx.js` | Models, landscape, units, effects |
| `js/works.js` | Trenches, sandbags, bunkers and other things you build |
| `js/ruin.js` | Craters, broken houses, felled trees, blood |
| `js/atmos.js` | Horizon fires, mist, ash, birds |
| `js/hud.js`, `js/flags.js`, `js/main.js` | Command screen, flags, input and camera |
| `js/synth.js`, `js/audio.js` | Builds every sound from noise, then places it in the world |
