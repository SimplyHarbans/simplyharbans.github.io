# Can a second agent find the missing wheel?
Software Delivery Intelligence
A bicycle repair ticket gives a reviewer a way to challenge a patch before anyone sends a collection notice.

A customer drops off two wheels for repair. The shop promises to send a text when both are ready to collect.

Suppose the agent writing the change counts completed scans. It has a sensible precaution against duplicates. Every scan has a unique number, and the system counts each number once.

The agent shows me three tests. Scan the front wheel alone and the ticket stays open. Scan both wheels and it closes. Deliver the message from the first scan twice and the ticket stays open.

## Give the reviewer the intake ticket

Before showing a second agent the patch, I would give it the shop’s rule, a copy of the intake ticket and a description of how the scanners work. I want it to come up with two different scans that should leave the ticket open.

At the repair stand a mechanic scans the front wheel. That is scan 81. At the rack another mechanic scans the same wheel. That is scan 82. The rear wheel is still on the bench.

Replaying scan 81 tests whether the system can receive the same message twice. Scan 82 tests whether the system can recognise the same wheel twice.

Now the reviewer needs the patch. I want it to run that example and show me the outgoing message queue. With the proposed change, there is a collection notice waiting to go out.

Before accepting a fix, I’d try one more pair. Scan the front wheel and the rear wheel from somebody else’s ticket. Now even a count of distinct wheels gives me two.

I would compare the wheel IDs on the intake ticket with the ones marked complete. Back at the rack after scans 81 and 82, I’d add a third scan for the correct rear wheel and check for exactly one notice. That last step catches a tempting fix. If the code requires exactly two scans and two distinct wheels, the ticket now stays open forever.

## Who can send the text?

I would let the builder change the ticket code and give the reviewer a test queue to inspect. Neither needs credentials for the live messaging service. The review tool should check who submitted the patch before it accepts a sign-off. If both agents use the same account, the tool has no way to tell them apart.

Try [letting the builder approve its own patch](../../ai-engineering/?tool=self&logic=version#walkthrough) in the forecast exercise. Then [give it a production write](../../ai-engineering/?tool=write&logic=version#walkthrough). Both runs stop at Tool scope. Open that check to see why the remedies differ.

The exercise checks a list of permitted actions. It cannot tell me whether a reviewer did any useful thinking. For that I would put the original counting mistake back in the patch and see whether the reviewer’s test catches scan 82.
