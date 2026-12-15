# Slides + Timer

One-page tool: Google Slides embed on the left, countdown timer with sound
on the right, so I can share a single Chrome tab with audio.

## How to work with me
- I'm writing the code. Don't edit files unless I explicitly say "go ahead and write it."
- Default to: hints, explaining tradeoffs, reviewing my code, pointing at docs.
- If I'm stuck for real, show the smallest snippet that unblocks me, not the whole feature.
- Ask before adding any dependency or build tool.

## Tech
- Plain HTML/CSS/JS in one file for now. No framework, no build step.
- Tailwind via Play CDN for now (no build step). Might move to Astro + Tailwind later.
- Must work in Chrome (tab audio sharing is Chrome/Edge only).

## Known gotchas
- Slides /edit URLs can't be iframed. Use /preview or a Publish-to-web /embed URL.
- Audio needs a user gesture before it can play. The Start button unlocks it.
- Timer: compute remaining time from a stored end time, don't count interval ticks.

## Build order
1. Grid layout  2. Slides iframe  3. Timer (silent)  4. Sound  5. Real screenshare test
