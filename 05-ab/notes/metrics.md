# Interior metrics for a third-person game (round 05)

**How big is an interior in a typical third-person game, and why?**

1. The room is about one and a half times real size; the openings grow less. Published figures cluster at doors 1.1–1.4 m wide by 2.2–2.5 m tall, corridors 2–4 m wide and ceilings 3–4 m [1][2][3][4][5].
2. The camera sets the size, not the character. It rides 2–4 m behind her head inside its own collision ball, so it needs that much clear space behind her, room above her and room to follow her through every door. Real sizes also look cramped on screen [1][7][8].
3. Props are not inflated. Furniture in shipped metrics stays body-sized (seat 0.5 m, table 0.9 m) [4]. The room grows for the camera; a growth piece should still be sized for a person.

All sizes in metres. **Sourced** = a linked source states it. **Rule of thumb** = my reasoning, no source states it. **Derived** = arithmetic on other rows, using the indoor camera distance of 2.2, pivot 1.5 and collision ball 0.12.

| Item | Value | Range | Where it comes from | Confidence |
|---|---|---|---|---|
| **Character** | | | | |
| Adult height | 1.70 | 1.63–1.75 | Rule of thumb. Median US woman is 1.63 [15]; boots and the taller build of game leads push it up. The generic game human is 1.8 [1][3][5] | medium |
| Adult capsule radius | 0.35 | 0.30–0.42 | Sourced. Unreal's default box is 0.6 wide [2]; its third-person template uses 0.42 [21] | high |
| Adult eye height | 1.58 | 1.52–1.60 | Rule of thumb: height minus 0.12. Unreal's default eye is 1.52 [2] | medium |
| Adult crouched height | 1.1 | 0.8–1.2 | Rule of thumb: 0.65 × height. Crouch cover is 1.15 in a shipped game [4]. Unreal's default crouch capsule is 0.8 (from memory of the engine, link not verified) | medium |
| Adult crawl, hands and knees | 0.75 | 0.70–0.90 | Sourced: 0.785 minimum for a large man [13], scaled to her. A capsule cannot be lower than its own width, 0.70 | medium |
| Adult crawl, flat on the ground | 0.5 | 0.43–0.70 | Sourced: 0.43 minimum, 0.51 preferred [13]; 0.70 in a shipped game [4] | medium |
| Adult radius when sideways | 0.18 | 0.165–0.205 | Sourced: body-depth opening 0.33 in light clothes, 0.41 in bulky [13] | medium |
| Step-up | 0.4 | 0.3–0.45 | Rule of thumb. Unreal's default is 0.45 (from memory, link not verified) | medium |
| Mantle, hands on top | 1.2 | 1.0–1.45 | Sourced anchor: one shipped game vaults below 1.45 and climbs above it [4] | medium |
| Climb, highest ledge | 2.0 | 2.0–2.5 | Rule of thumb: a 1.70 m woman reaches about 2.1 standing. No source found | low |
| Jump height / jump gap | 0.5 / 2.0 | – / 1.5–3.0 | Height sourced [1]. Gap is a rule of thumb, no source found | high / low |
| Boy height | 1.35 | 1.30–1.42 | Sourced: US median 1.337 at nine, 1.388 at ten [15] | high |
| Boy radius / crawl height | 0.22 / 0.40 | 0.16–0.28 / 0.31–0.57 | Rule of thumb: adult clearances [13] scaled by his height, then sized to pass the crawl hole | low |
| **Camera** | | | | |
| Distance behind, outdoors | 2.8 | 2.0–4.0 | Rule of thumb inside sourced engine set-ups: 2.0 [9], 3.0 [8], 4.0 [10] | medium |
| Distance behind, indoors | 2.2 | 1.5–3.0 | Rule of thumb. No shipped-game figure found. Shortening the camera per area is a documented technique [11]; a tight over-the-shoulder set-up is 1.8 [10] | **low** |
| Shoulder offset | 0.45 | 0.40–0.55 | Sourced: 0.4 [9], 0.55 [10] | medium |
| Pivot height | 1.5 | 1.3–1.5 | Sourced: 1.5 [8] | high |
| Collision ball radius | 0.12 | 0.12–0.20 | Sourced: 0.12 [10], 0.2 [9] | high |
| Closest the camera comes | 0.6 | 0.5–0.8 | Rule of thumb: capsule radius plus ball plus a little | low |
| Field of view | 60 vertical | 45–60 vertical | three.js takes vertical degrees: 60 is 91.5 across at 16:9, Unreal's default of 90 (from memory). If the real camera is nearer 75 across, use 47 here or rooms will look larger than they will in game | low |
| Clear space behind her for the full indoor distance | 2.32 | – | Derived: 2.2 + 0.12. Closer to a wall than this and the camera pulls in | – |
| What shipped games do in tight rooms | pull in, then cope | – | Sourced. The arm shortens when a swept ball hits something [8]; areas override distance and feeler rays swing the camera round [11]; things too close are faded, dithered or cut away [12]; doors are oversized and the player is drawn toward them [7] | high |
| **Openings** | | | | |
| Door, clear opening | 1.3 × 2.3 | 1.1–1.5 × 2.2–2.5 | Sourced: 1.25 × 2.37 in a shipped game [4]; 1.1–1.4 × 2.1–2.3 [3]; 1.1 × 2.2 or 1.25 × 2.5 [2]; real 0.91 × 2.03 [2]. Derived check: the shoulder camera needs 1.14 wide and clears a 2.3 head up to 18° of look-down | high |
| Door frame | 0.15 | 0.10–0.20 | Sourced [3] | high |
| Corridor, narrowest | 1.8 | 1.5–2.0 | Sourced: 1.5–2.0 [2]; at least two character widths [2][6]. A pinch point only: facing a wall here leaves the camera 0.7 | high |
| Corridor, comfortable | 2.6 | 2.5–4.0 | Sourced: 2–3 and wider for third-person [1]; 4 where there is shooting [5]. The low end suits a slow scene with no fighting | medium |
| Corridor where she must face a side wall | 3.3 | 3.0–3.5 | Derived: 1 m stand-off + 2.32. At 2.6 wide the camera sits 1.5 behind her instead of 2.2 | medium |
| Ceiling, lowest | 2.8 | 2.7–3.0 | Sourced: 2.7–3.3 is common, 2.2 the floor [4]; 3.0 [2]. Derived: she can look down 32° before the camera pulls in | medium |
| Ceiling, granary / cellar | 3.2 / 2.8 | 3–4 / 2.4–3.0 | Sourced: 3–4 [1][3]; 4–5 in third-person shooters [5]. Derived: free look-down to 46° / 32°. A true-to-life 2.4 vault allows 21° | medium |
| Sideways squeeze gap | 0.45 | 0.35–0.50 | Rule of thumb on sourced body data: 0.33 is the bare minimum, 0.41 in bulky clothes [13]. No game figure found | **low** |
| Gap that reads as shut to an adult | under 0.30 | – | Derived from the row above | medium |
| Crouch-under opening | 1.2 | 1.1–1.5 | Sourced: squatting space 1.22 [13]; 1.5 in a shipped game [4] | medium |
| Child-only crawl hole | 0.45 × 0.45 | 0.35–0.50 | Rule of thumb on sourced data: the smallest adult hatch is 0.405 × 0.61 [13]; a 0.23 ring passes a large five-year-old's head [14]. A low hole reads far better than a narrow slit, where the child-only band is just 0.25–0.33 | low |
| Look-through slit | 0.12 | 0.08–0.14 | Rule of thumb: narrower than a nine-year-old's head. Playground rules treat under 0.09 as closed to any child [14] | low |
| Stairs: rise / going / width | 0.18 / 0.30 / 1.3 | 0.15–0.19 / 0.25–0.30 / 1.25–1.85 | Sourced [2][3][4] | high |
| **Rooms** | | | | |
| Growth over the real building | ×1.5 rooms, ×1.2–1.4 openings | ×1.2–1.7 | Sourced: ×1.5 suggested for third-person [1]; walls 3 in first-person against 4–5 in third-person [5]; real against game columns [2] | medium |
| Granary, clear floor | 7 × 9 | 6–8 × 8–10 | Derived: real ones are 4–6 a side (a museum example is 6.1 square on 16 stones; 12 stones is usual) [20], times 1.5. Leaves a 2.4 × 4.4 middle zone where the camera orbits freely | medium |
| Cellar passage | 2.6 wide, 18 long | 2.5–3.3 wide | Derived from the corridor rows. Real farm cellars are nearer 1.2–2.0 wide and 2.0–2.4 high (rule of thumb, no source found) | low |
| **Props** | | | | |
| Grid / wall module / wall thickness | 0.5 (fine 0.25) / 3.0 / 0.2 | 0.25–1 / 3–4 / 0.1–0.4 | Sourced: steps of 0.25, 0.5, 1 [5]; 3 or 4 m footprints [18]; walls 3–4 wide [3]; footprints must be multiples of each other [6]; thickness [2][3][4] | high |
| Usual reusable prop | up to 1.5 | 0.3–2.0 | Rule of thumb. No published cap found. Furniture in shipped metrics runs 0.5–2.3 [4]; a cover block is 1 × 1 [5] | low |
| Largest reusable piece | 2.0 | – | Derived: the biggest lump one 2048 texture set covers at 512 px/m | medium |
| One-off hero piece from | 3.0 | 2.5–4.0 | Rule of thumb. No published threshold. A hero piece is unique art, used a few times and built last [6]; at 3 m a lump outgrows one 2048 set and fills a wall module | **low** |
| Texel density | 512 px/m | 256–1024 | Sourced, but practitioner consensus and not a studio spec: 512 for third-person [16][17]; 1024 for first-person or hero pieces [18][19] | medium |
| Texture for a 1 / 2 / 4 m lump | 1024 / 2048 / 4096 | 2048 / 4096 / 8192 at 1024 px/m | Derived: a 2048 map covers 4 × 4 m of surface at 512 px/m [17]; lump surface taken as π × size², 75% of the map used. A 4 m piece costs sixteen times the texture of a 1 m piece | medium |
| Screen check | 425 px/m at 2.2 m, 935 px/m at 1 m | – | Derived for a 1080-line picture and 60° vertical view. 512 holds at walking distance; only what she studies up close needs 1024 | medium |

**What this means here**

1. **Granary:** 7 × 9 m clear floor, 3.2 m to the beams. Do not go under 6 × 8 m: the camera then has almost nowhere to turn freely.
2. **Cellar passage:** 2.6 m wide, 2.8 m to the crown. Widen to 3.3 m wherever she must face a side wall, or set the fold across the passage (an arch, a door frame) so the camera looks along it.
3. **Door:** 1.3 × 2.3 m clear opening, plus a 0.15 m frame.
4. **Squeeze gap:** 0.45 m open, under 0.30 m to read as shut. Child-only crawl hole 0.45 × 0.45 m. Crouch-under 1.2 m.
5. **Largest single growth piece:** 0.5–1.5 m as a rule, never over 2.0 m on its longest side. From 3 m it is a hero piece: one per room at most. Flat coverings (threads, skin) are tiling materials and take no cap from this.

**Changed from the provisional file:** boy height 1.25 → 1.35; adult height 1.75 → 1.70 and eye 1.6 → 1.58; adult crawl 0.6 → 0.75, with flat crawl 0.5 added; child crawl hole 0.55 → 0.45 with a width added; boy crawl height 0.5 → 0.40. Every other provisional number sits inside its sourced range and is kept.

**Least sure:** indoor camera distance 2.2 (ceiling and room sizes hang on it: with a 4 m camera the ceiling must be 4 m or more); squeeze gap 0.45; hero threshold 3.0. Also unverified by link: the three Unreal defaults marked "from memory".

**Sources**

1. Epic Games, Unreal Engine 5 documentation, "Project Setup and Level Blockout", section "Determine Your Scale": https://dev.epicgames.com/documentation/unreal-engine/designer-01-project-setup-and-level-blockout-in-unreal-engine
2. The Level Design Book, "Metrics": https://book.leveldesignbook.com/process/blockout/metrics
3. World of Level Design, UE5 guide to scale and dimensions: https://www.worldofleveldesign.com/categories/ue5/guide-to-scale-dimensions-proportions.php
4. Bohemia Interactive wiki, "Arma Reforger: Environment Metrics" (a shipped game's own numbers): https://community.bistudio.com/wiki/Arma_Reforger:Environment_Metrics
5. Iuliu-Cosmin Oniscu, level designer, thread on greybox metrics, 2019: https://threadreaderapp.com/thread/1107898092479746049.html
6. Joel Burgess, "Skyrim's Modular Approach to Level Design", from a 2013 conference talk: https://gamedeveloper.com/design/skyrim-s-modular-approach-to-level-design
7. GamesRadar, developers on why game doors are oversized, 2021: https://www.gamesradar.com/why-are-the-doors-so-big-in-video-games-some-developers-explain
8. Epic Games, Unreal Engine 4.27 documentation, "Using Spring Arm Components": https://docs.unrealengine.com/4.27/InteractiveExperiences/UsingCameras/SpringArmComponents
9. Unity, Cinemachine manual, "3rd Person Follow": https://docs.unity3d.com/Packages/com.unity.cinemachine@2.9/manual/Cinemachine3rdPersonFollow.html
10. uhiyama-lab, UE5 third-person camera with a spring arm (third-party guide): https://uhiyama-lab.com/en/notes/ue/camera-spring-arm-guide/
11. Nick Pruehs, "Six ingredients for a dynamic third person camera", Unreal Engine tech blog, 2018: https://www.unrealengine.com/tech-blog/six-ingredients-for-a-dynamic-third-person-camera
12. Andreas Buehler, third-person camera problems and fixes, Game Developer, 2019: https://www.gamedeveloper.com/design/third-person-camera-view-in-games-a-record-of-the-most-common-problems-in-modern-games-solutions-taken-from-new-and-retro-games
13. US Federal Aviation Administration, Human Factors Design Standard, chapter 10, exhibits 10.2.10.1 and 10.4.7.6.1: https://hf.tc.faa.gov/hfds/download-hfds/hfds_pdfs/Ch10_Workplace_design.pdf
14. US Consumer Product Safety Commission, Public Playground Safety Handbook, section 3.3.1 and appendix B: https://www.cpsc.gov/s3fs-public/325.pdf
15. Median statures of US boys and girls (figures match the CDC growth charts, https://cdc.gov/growthcharts/cdc-charts.htm): https://www.hofstra.edu/pdf/academics/colleges/seas/ctl/misp/2014/misp_lesson_humangrowthdev_medianstatureboysgirls.pdf
16. Polycount forum, environment artists on texel density, 2013 and 2021: https://polycount.com/discussion/116557/current-environment-specs and https://polycount.com/discussion/comment/2755312
17. Unreal Engine forum, texel density for a third-person game: https://forums.unrealengine.com/t/textel-density-for-2048-texture-for-3rd-person-game/678150
18. Intel, "Modularity for games", 2018: https://www.intel.com/content/dam/develop/external/us/en/documents/modularityforgames.pdf
19. RebusFarm, texel density basics, 2025: https://rebusfarm.net/blog/texel-density-basics-every-artist-should-know and Beyond Extent, texel density deep dive, 2022: https://www.beyondextent.com/deep-dives/deepdive-texeldensity
20. Weald & Downland Living Museum, granary from Littlehampton: https://www.wealddown.co.uk/buildings/granary-from-littlehampton/ and Edward Green, "Granaries", Building Conservation Directory, 2004: https://buildingconservation.com/articles/granaries/granaries.htm
21. Third-party copy of the Unreal third-person character set-up (capsule 42 × 96 cm): https://realdocs.pages.dev/api/ACharacter
