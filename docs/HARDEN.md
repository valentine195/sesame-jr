# Recovery and accessibility hardening — 2026-11-10

## Recovering a creation

Delete now moves a program to persistent server-side Trash. The gallery shows **Undo deletion** for the most recent deletion and a **Trash** view with **Restore** on each deleted program. Undo has no countdown. Closing or reloading a browser does not discard Trash, and the same server makes it available to the iPad and Mac.

Restoration preserves the program ID, schema version, creation timestamp and every block ID, parameter and Repeat child. Its modification timestamp is refreshed. This build provides no permanent-deletion or automatic-expiry action.

The existing SQLite database receives a separate `deleted_programs` table; the version 1 program format is unchanged. Moving to Trash and restoring use transactions. Repeated delete/restore requests do not create extra rows, stale saves cannot silently resurrect a trashed program, and restoring never overwrites an active program with the same ID. Deleted programs cannot execute until restored.

The gallery serializes mutations and disables duplicate submissions while an operation is pending. A deletion flushes the current program's pending edits before moving it to Trash. Failed deletion leaves the program visible; failed restoration retains recovery controls. Errors and Try again appear in the gallery rather than behind its dialog.

## Reading and navigating programs

Each block's accessible name includes its action, duration/emotion/repeat count, position in its sequence, and the containing Repeat's position when applicable. The fixed Start remains separate. Parameter and execution changes have live announcements.

Category tabs support Left/Right, Home and End. More summaries participate in modal focus handling; hidden actions in closed menus do not. Escape closes an open menu first, then the surrounding settings or dialog. Closing block settings returns focus to the selected block; deleting a block offers focus on Undo. Dialog backgrounds are inert while the dialog is open. Gallery and parent dialogs contain their own live status region; Stop appears inside the dialog while a program is running. A skip link goes directly to the program workspace, and Stop remains available during execution.

## Other recovery paths

Initial program-loading failures provide a working retry. Requests have bounded waits and explanatory local-server failure messages. Empty libraries and empty Trash explain the next action. Program names use automatic text direction and gallery text wraps without widening the page. High-contrast styling retains selected-state cues.

The approved language, safety limits and simulator semantics remain intact. Physical execution is still unavailable; no firmware completion, watchdog or lateral gait support is claimed.

## Verification and limits

Automated checks cover durable Trash across server restarts, exact restoration, stale saves, idempotent recovery, missing programs, an all-Trash database, screen-reader strings and request timeout/format handling. Browser checks exercise Undo, restoration after reload, failed deletion/restoration and retry, keyboard focus, Repeat announcements, initial-load retry, rapid duplicate input, long multilingual names and an empty library, alongside the existing editor and simulator flows.

Evidence comes from desktop Chromium, an emulated iPad touch browser, desktop WebKit and native browser accessibility-tree inspection. It is not an actual iPad/Safari, physical robot or VoiceOver/NVDA acceptance test. Gesture behavior is unchanged by this pass; physical multi-touch interruption remains untested. UI labels remain English; preserving multilingual program names is not a claim of a translated or fully RTL interface.

Final verification: 22 logic/API/client tests passed. All 18 existing editor browser scenarios passed in the regression run; the final focused pass passed 24 recovery/accessibility scenarios across Chromium, iPad emulation and WebKit. TypeScript checks and the production build passed. The final Impeccable source scan returned zero findings.
