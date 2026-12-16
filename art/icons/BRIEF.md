# Icon set for "루돌프의 반란" (browser game) — image generation task

Generate 11 game UI icons with your image generation tool (imagegen). Do NOT edit any code or any file outside `art/icons/raw/`.

## The game
Rudolph the reindeer smashes Santa's automated gift factory. The 3D world is built from small toy blocks / voxels: grey machines with red or green tops and glowing yellow windows, red gift boxes with gold ribbons, a brown blocky reindeer with a glowing red nose, on a dark navy background (#1b2440).

## Style (same for all 11, so they read as one set)
- Toy-block 3D look: each object is built from small cubes (like LEGO/voxel toys), soft studio lighting, slight 3/4 top view, chunky and cute.
- One object per icon, centered, filling ~85% of the square.
- Transparent background (PNG with alpha). No shadows on the ground plane, no scene, no frame.
- Must stay readable at 24-30 px: bold silhouette, high contrast, few colours. A thin dark outline (#1f2a33) around the silhouette is welcome.
- NO text, letters, numbers, emoji or watermark in the image.
- Square, at least 512x512.

## The 11 icons (file name → subject)
1. `gear.png` — a silver-grey toy-block gear / cog (in-game currency).
2. `star.png` — a shiny gold 5-point star made of blocks (in-game currency).
3. `bomb.png` — "gift bomb": a red gift box with a gold ribbon bow and a short lit fuse sparking on top.
4. `rudolph.png` — head of a brown blocky reindeer, tan antlers, big glowing red nose, cheeky smile.
5. `machine.png` — a small grey factory machine: red block top, a round dial, a glowing yellow window, a short chimney (used as the "zone" label).
6. `crack.png` — a grey stone/metal block with a big jagged crack and a couple of small fragments breaking off ("destruction %").
7. `laser.png` — a glowing red round nose firing a bright red laser beam to the right.
8. `cane.png` — a red-and-white striped candy cane (J shape), slightly tilted, with motion swoosh suggesting a boomerang.
9. `ornament.png` — a red Christmas ornament ball with a gold band and a silver cap, small sparkle.
10. `trophy.png` — a gold trophy cup with two handles on a brown base.
11. `pause.png` — a pause symbol: two thick vertical white/silver block bars.

## Deliverable
- Save the 11 PNGs to `art/icons/raw/` with exactly those file names (transparent background).
- If your tool cannot produce real transparency, use a flat pure magenta (#ff00ff) background and say so in your report; the integrator will key it out.
- Make one more file `art/icons/raw/contact-sheet.png` showing all 11 side by side if your tool makes that easy (optional).
- In your final report: list each file with its pixel size and whether the background is truly transparent, and anything you could not do.
