/* Massage & Wellness wing booths (Not Everything Matters mall, Dec 1 2026). Nothing is filled in: every booth shows
   "Wellness booth N · <kind> · available" and the open-booth "NEXT EVENT" sign until Bryan adds a real practitioner here.
   Only add what a real tenant approved. `event` (one line) or `events` (a list) also feed the UPCOMING EVENTS board over
   the wing's front desk, which rotates through every booth's events ("Your event here" when there are none).
   Example (do not uncomment with made-up names):
     window.DESKS_MALL_BOOTHS["wellness-1"] = { name: "Their business name", event: "Their next class · day and time" };
   Messages left at a booth with no owner go to the mall office (Bryan's lead inbox in Office Admin). */
window.DESKS_MALL_BOOTHS = window.DESKS_MALL_BOOTHS || {};
