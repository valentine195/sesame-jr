# Editor polish — 2026-11-10

New program is visible in the header beside My programs, and uses the same creation path as the gallery. Current unsaved edits must save successfully before a new program opens. Save failures leave the current adventure open and offer retry; the action lock prevents concurrent creation requests. A live announcement confirms the blank program is ready.

The empty workspace points to the header action. The narrow header puts its labeled actions on a second row rather than shrinking touch targets or hiding labels. New and library icons use matching SVG strokes. The robot is positioned higher to separate its feet from the simulator message, and the wordmark tracking uses a proportional value.

The earlier critique of src/App.tsx is stale after the intervening simplification, recovery and block-controls changes. The latest-snapshot helper returned no current backlog, so this pass independently reviewed the current editor. No new critique score or child-usability result is claimed.

Checks cover desktop Chromium, emulated iPad touch and desktop WebKit; creation, prior-program recovery, failed-save retry, and 1024×768, 768×1024 and 390×844 layouts. Real iPad and child testing remain outstanding. Physical robot execution remains unavailable.

Final verification: production build passed; 67 browser checks passed, with two non-iPad synthesized-touch cases intentionally skipped. The source detector reported no findings.
