# v8-9 UI / CONTROL POLISH

## HUD
- Always-visible right-side developer-style button stack was replaced with a compact menu drawer.
- Character HUD was reduced, quest tracker moved to a conventional right-side layout, and chat defaults to compact mode.
- Boss HP only appears when a field boss is actually nearby; dungeon/raid bosses remain visible.
- Skill slots are smaller and cooldown state is shown as an overlay.

## Motion
- Server simulation remains authoritative at 30Hz.
- Snapshot delivery increased from 10Hz to 20Hz.
- Player/monster drawing interpolates toward snapshots instead of snapping directly to every network update.
- Camera follows the smoothed player position.

## Archer usability
- Basic arrows use a forward-cone soft target assist on the server.
- Single-target ranged skills receive tighter aim assist; multi-hit arrows receive wider aim assist.
- Arrow collision corridors and practical ranges were increased.
- Ranger trap placement can softly bias toward a target in front.
- Client shows a subtle target reticle and arrow VFX travels visibly toward the impact direction.

The assist never chooses enemies behind the player, so facing still matters.
