# Manual Verification Checklist (`docs/MANUAL-CHECKS.md`)

These items cannot be fully verified in an automated headless sandbox and require your manual check and decisions on a real device / visual inspection:

- [ ] **Practice at `360px` with Malayalam wrapping:** Open `/practice` on a `360px`-wide phone viewport, verify Malayalam stems and all four options wrap cleanly without horizontal overflow, and confirm the mobile bottom action bar (`Submit Answer` / `Next Question`) never overlaps options, feedback, or source images.
- [ ] **Offline submit, then sync on reconnect:** Load `/practice` online, switch the device/browser offline, submit an answer or report (`#offline-indicator` shows `"Offline mode"`), then reconnect and confirm the queued action flushes automatically.
- [ ] **Read-aloud with a Malayalam voice installed on Android:** Test `"Read aloud"` on `/practice` on an Android device with a `ml-IN` TTS voice installed to verify pronunciation, start/stop toggle, and audio focus.
- [ ] **Cold load under 2 seconds on 4G:** Measure cold page load on a throttled 4G mobile connection against production (`npm run build && npm start`).
- [ ] **Reduced-motion setting on a phone:** Enable *"Remove animations"* / *"Reduce motion"* in mobile OS accessibility settings and verify card entrance, hero float, and success-badge animations stay disabled on `/login` and `/admin`.
- [ ] **`Q002` spelling on `data/pages/page-01.png` (row S. No. 2):** Visually confirm the `Q002` Malayalam text against `data/pages/page-01.png` row 2 and decide whether any further override or flag clearing is needed.
- [ ] **Decisions on the four pending tokens:** Decide on standardization/allowlist handling for `ULIPs`, `GRAs`, `Human Life Value`, and `Contracts of Adhesion`.
- [ ] **Spot-check of the topic tags, especially `"other"` and `"unsure"`:** Review questions tagged `"other"` or `topic_unsure: true` in `/admin` or `/progress` and confirm or retag as needed.

