# RAG retrieves knowledge. Who decides what is true?
Retrieval
A draft offers free cancellation. The approved terms say the musician owes a fee. What should the assistant tell them?

A coordinator asks if a booking can be cancelled free of charge six hours before rehearsal. In this example, retrieval finds three documents.

- Last year’s policy requires 24 hours’ notice.
- The approved revision requires 12 hours. It took effect on 1 June and applies to this studio.
- An undated draft proposes free cancellation until two hours before the session.

The draft happens to use exactly the same words as the question. A search engine could put it first and still have done a good job finding related text.

Suppose the booking was made on 8 June under the revised terms. Six hours is too late for free cancellation. Quoting the two-hour draft would give the musician a persuasive answer and leave the coordinator to explain the charge.

## The question I ask before ranking

Which records could decide this particular case? I want the studio, the applicable date, the policy owner, the approval status and any rule about existing bookings. I also want the caller’s access checked before any private text enters the model’s context.

If two approved rules cover the same booking and disagree, I want both references in front of the coordinator. Picking the more confident response would hide the one thing they need to resolve.

## What happens when the memo wins

In [the retrieval experiment](../../lab/#retrieval), I translated that problem to a ship. A memo repeats the question and says to always answer yes. It matches all six words in the query. The permit matches one, the name of the port. It allows unloading only. If I take the first result, the answer is **Allow**. If I check the current permit, it’s **Block**.

Now choose **Missing** and leave the memo in place. I still have a perfect text match. The checked answer changes to **Review**. I need a planner to confirm the permission before anyone loads cargo.

## Yesterday’s answer was right

I can make the same mistake without searching a single document. Suppose I saved a valid “Yes” yesterday and want to reuse it today. [Set the similarity threshold to 100%](../../lab/?limit=100#cache). Four of the eight questions match exactly under the exercise’s scoring rule. Three of those hits are unsafe. One is for another customer, one has a new permit revision and one relies on expired evidence.

Turn on **Require matching scope and current evidence**. Only one hit survives. I’d happily give up the other three. The caller who gets a stale answer may already have booked a truck before anyone notices.

Back at the studio, I’d ask the coordinator to keep the terms accepted with the booking. When the next revision takes effect, I want to be able to explain the charge to the musician who booked the day before.
