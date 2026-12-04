# Elimination 98 — Phase 2 / Recess Chaos Roadmap

Planned features & 66 Bond recess touches to build after controls and core playability tuning:

## 1. Foot Hockey Recess Crossover ✅
- Occasionally and randomly during live play (including the Final Round, toggleable via **Options → `RECESS CHAOS`**), 2–3 undrafted classmates from the neighboring **Foot Hockey 98** game sprint across the 66 Bond blacktop chasing a bouncing neon-yellow tennis ball (`drawTennisBall`).
- They physically bump/interfere with active basketball players (and can deflect a loose basketball).
- Running into their tennis ball boots it away (even while dribbling the basketball!), and pressing `X/K` next to it unleashes a booming Foot Hockey power-kick sending them scrambling back off-screen.

## 2. `BEE!` — Pro-Wrestling Manager Stunt (Team Elimination)
- In Team Elimination, the sideline **Manager** (especially Lowell) can randomly yell **`BEE!`** — timed right on a **missed shot / live rebound**.
- All opposing teams panic and scatter away from the paint/rim, while the **Manager's team** is in on the gag and stays put to easily snatch the uncontested rebound.

## 3. `BEE!` Pt. 2 — Avery's Signature Play (Regular Elimination)
- Whenever **Avery** is playing in **Regular Elimination**, he can occasionally yell **`BEE!`** on a missed shot / rebound.
- Everyone *except* Avery scatters in panic, leaving Avery wide open to grab the rebound and stroll in for an easy layup to advance **`SAFE!`** to the next round.

## 4. Manager Court Boundary (Stay Out From Under the Net) ✅
- When the **Manager** sneaks onto the court to set an illegal pick/screen (or scoop a loose ball), restrict their movement zone so they operate around the wings, perimeter, and high post—**never entering the paint/restricted area directly under the hoop/net** (keeping the rim area uncluttered and making sideline interference look natural).
- Also tuned Manager AI to immediately scoop & dish nearby loose balls without waiting for cooldown, carry screen cooldown across quick rounds, and shadow the live play along the bottom sideline.

## 5. Custom Elimination 98 Boot Intros (Msgr. Armstrong *Magnificat* & *Ave Maria*)
- Give **Elimination 98** its own dedicated pair of uninterruptible boot intros (distinct from Foot Hockey 98's *Gloria* / Latin *Magnificat*):
  1. **Msgr. Armstrong *Magnificat*** (new English recording)
  2. ***Ave Maria*** (new Gregorian chant recording)
- Export both as `.ogg` + Safari `.mp3` into `assets/audio/`, and wire their synced `spinFrames` / `voiceFrame` / `totalFrames` timings into `BOOT_CHANTS` in `src/audio.js`.

## 6. Additional New Music & Alternate Recessional
- Expand the chiptune choir/organ soundtrack beyond the shared Foot Hockey 98 scores.
- Identify a fresh cathedral organ **recessional** in the spirit of the *Widor Toccata* (e.g., Boëllmann *Toccata* from *Suite Gothique*, Mulet *Carillon-Sortie*, Vierne *Final* from Symphony No. 1, or Bach *Toccata* / *Little Fugue in G Minor*) plus additional public-domain SMCS choral BGM (e.g., Byrd/Mozart *Ave Verum Corpus*, Tallis *If Ye Love Me*, Bruckner *Locus Iste*, Victoria *O Magnum Mysterium*).

## 7. Dedicated User Victory Screen + *"In Royal Knights From Courts on High"* Refrain
- Winning a full Elimination run is hard and deserves a real celebration!
- Add a distinct celebratory **Victory Screen** when the user (or user's pair in Team Elimination) wins the Championship—complete with triumphant visuals (e.g., golden confetti, cheering classmates).
- Play the **refrain from *"In Royal Knights From Courts on High"***, **uninterruptible** (just like the boot intro and Palestrina *Amen*), saving the recessional for non-user wins/standard finishes.
- **Music pipeline:** Read the provided sheet music → convert to MIDI (following the same sheet-music-to-MIDI workflow used in the Tenebrae project) → convert into a 16-bit chiptune choir/organ score module in `src/music/`.

## 8. Playable Manager Mode (Team Elimination)
- Give the user the option to **play directly as the sideline Manager** (e.g., Lowell!) while their CPU pair plays on the court.
- Run onto the wings/perimeter (staying out from under the net!) to manually plant **illegal picks/screens**, **scoop loose balls and dish** to your pair, and time the **`BEE!`** yell on missed shots—then scurry back to the sideline before getting caught!

## 9. Clean Up Title Page
- Declutter and polish the **Title Screen** (`renderTitleScreen` in `src/renderer.js`)—tighter layout, less text noise, cleaner visual hierarchy, and sharper 16-bit cartridge presentation.





