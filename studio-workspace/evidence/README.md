# Browser evidence

- [Desktop at 1440 px](./desktop.webp) shows a keyboard-selected Cedar booking and the matching invoice.
- [Phone at 390 px](./phone.webp) shows the invoice copy at NOK 540.01 beside the unchanged NOK 540.00 booking.

Chromium passed the following local checks from the prebuilt Pages files.

| Check | Observed result |
|---|---|
| Keyboard selection in React | Angular received the same booking ID, `f94e4649d1aa4207bc4dfb00ca08f848`, and matched NOK 540.00. |
| Phone and narrow viewport | At 390 and 320 px, the cards stacked, the jump link reached the invoice panel, and the page and frames had no horizontal scrolling. |
| Add NOK 0.01 | Angular flagged the NOK 540.01 invoice copy for review. The booking stayed at NOK 540.00 and the matched amount fell to NOK 0.00. Repeating the action kept the copy at NOK 540.01. **Restore original** matched NOK 540.00 again. |
| Direct Angular keyboard selection | Enter or Space moves visible focus to the comparison heading. The next Tab reaches **Add NOK 0.01**. React retains focus when it sends the selection. The standalone invoice comparison opens ready for keyboard use. |
| Blocking either bundle | The other panel remained usable. Retrying the failed panel restored the current selection. Both standalone entries also worked. |
| Recorded constraints | A Birch proposal at 10:00 showed the occupied-slot warning. No browser changes left the demo. The fixture SHA-256 remained unchanged. |
| Release cases | The introduction links to the case where both records agree at NOK 330.00 despite an approved quote of NOK 540.00. The modified invoice links to the separate [NOK 540.01 case](../../decision-study/?case=invoice). |
| Resource requests | The workspace requested only assets on its own local origin. |

The [browser tests](./recorded-browser.cjs) repeat the invoice change and restoration at 320, 390 and 1440 px and verify that a desk snapshot stays read-only. These checks use desktop Chromium and emulated phone viewports. They do not establish real-device or screen-reader coverage.
