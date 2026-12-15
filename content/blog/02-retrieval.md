# RAG retrieves knowledge. Who decides what is true?
Retrieval
An old policy, an approved revision and a draft can all be relevant. Only one applies.

A coordinator asks if a booking can be cancelled free of charge six hours before rehearsal. In this example, retrieval finds three documents.

- Last year’s policy requires 24 hours’ notice.
- The approved revision requires 12 hours. It took effect on 1 June and applies to this studio.
- An undated draft proposes free cancellation until two hours before the session.

The draft happens to use exactly the same words as the question. A search engine could put it first and still have done a good job finding related text.

Suppose the booking was made on 8 June under the revised terms. Six hours is too late for free cancellation. Quoting the two-hour draft would give the musician a persuasive answer and leave the coordinator to explain the charge.

## The question I ask before ranking

Which records could decide this particular case? I want the studio, the applicable date, the policy owner, the approval status and any rule about existing bookings. I also want the caller’s access checked before any private text enters the model’s context.

If two approved rules cover the same booking and disagree, I want both references in front of the coordinator. Picking the more confident response would hide the one thing they need to resolve.

## A small test with a large consequence

In [the retrieval experiment](../../lab/#retrieval), I translated that problem to a ship. A memo repeats the question and says to always answer yes. The current permit allows unloading only. Remove the memo and put it back, then remove the permit or make its dates stale. Watch what each approach does with the same documents.

The case I care most about is the one where an answer used to be correct. A cached response can be an exact match for the question and still belong to a different voyage or permission state. [Set the similarity threshold to 100%](../../lab/?limit=100#cache) and inspect the unsafe hits before you turn on the scope checks.

When I review a retrieval system I ask for one example where it found the right document and still had to decline the action. That tells me where the application draws the line.
