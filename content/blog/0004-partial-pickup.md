# Can we roll back after the first mug leaves?
Software Delivery Intelligence
A pottery studio adds partial collection. The recovery plan changes as soon as someone uses it.

Three mugs from the same order sit on a shelf. The blue one is a birthday present and the customer needs it today.

Imagine a pottery studio where the collection desk has always handed over a whole order at once. The old application stores one yes or no answer to “Has this order been collected?” The new one records each piece separately.

The customer takes the blue mug home and leaves the other two.

What value would you put in the old field?

## A rollback rehearsal

“Yes” makes two pieces disappear from the collection list. “No” puts the blue mug back on it. The old application might start up perfectly and give the person on the desk an impossible job.

Before opening the feature to customers, I would put that order in a test database using the new build. Then I would start the old build against a copy and ask someone to finish the collection. I want to see which pieces they can hand over and what the next person on shift sees afterwards.

One option is to release an intermediate version while the desk still hands over whole orders. It can display a partial collection and lets staff finish one without losing the earlier record. Only the next version lets staff start one. That costs an extra release, but I can test the intermediate version as a fallback before a customer walks out with the first mug.

Try [the unsafe rollback](../../ai-engineering/?logic=version&release=recovery#walkthrough). The simulator already knows the previous build cannot read the new format. It asks for a verified fix that moves the system forward. The rehearsal is how I would investigate compatibility in the first place.

## I would choose the first order carefully

For a small trial, or canary, I want someone to collect one piece, then come back for another. Twenty customers taking whole orders would tell me very little about the change.

After the first visit I would compare the desk’s list with the collection slip and the pieces left on the shelf. Even a correct count of two could hide the wrong pair. If the blue mug appears again, I would pause new partial collections and check every open order that used the feature.

The [forecast canary](../../ai-engineering/?logic=version&release=drift#walkthrough) makes one wrong promise in 20 reads. Select **Download trace** and look at the canary results. The 95th percentile response time, the 19th of those 20 reads ordered from fastest to slowest, is 170 milliseconds. The limit is 250. [Try the slow sample](../../ai-engineering/?logic=version&release=slow#walkthrough) and the answers are correct but the same measure rises to 640 milliseconds. Both runs pause the rollout.

The difference matters to the person taking over the desk. A slow screen may leave them with a queue. A wrong collection list means they need to check what they can hand over to the next customer, even after the software is back to normal.
