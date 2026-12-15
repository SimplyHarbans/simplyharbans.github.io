# The unit came back. Can I promise it to a customer?
Software Delivery Intelligence
An old clearance arrives after a maintenance hold. I can offer two units or one, depending on which update I trust.

If I tell a planner that two units are available, they may make two promises. Finding out tomorrow that one of those units needed maintenance makes today’s answer expensive.

I built [a small exercise](../../ai-engineering/#walkthrough) to answer that question. The depot, inspection rules, events and rollout thresholds are fictional. You can change one assumption at a time and follow the effect all the way to a release decision.

## First agree on what the number means

I would put a returned unit in front of a planner and ask which action they can take. Can they include it in a forecast? Can they promise it to a customer? If those answers differ, we need two quantities. One field called available would hide the distinction.

For this example, only an inspected unit without an active hold can be promised. An incomplete history means we need to reconcile the record. Returning zero would make missing evidence look like a real shortage.

## The order on the wire changes the answer

Unit A passes inspection. Unit B has three events. Version 1 records its return. Version 2 clears it. Version 3 puts it on hold.

Deliver the messages for B in the order 1, 3, 2. If each message overwrites the previous row, B is clear again. The planner now sees twice the inventory I can promise.

[Replay the late message](../../ai-engineering/?events=delayed&logic=arrival#walkthrough). Then choose **Highest version per unit**. B stays on hold. That works because one source assigns the sequence for each unit. If two systems could each issue a different version 3 for B, I’d have to resolve who owns that decision.

There’s a second question I can’t answer from the messages alone. How would I know if the last one never arrived? In this exercise the source tells me to expect two events for A and three for B. I check every version up to those limits. [Leave out B’s clearance](../../ai-engineering/?events=gap&logic=version#walkthrough) and the forecast reads **Unknown** until I can account for the gap.

## What I would ask an agent to do

I would give a builder the approved rule, a failing event sequence and permission to patch the forecast. A reviewer should derive expected outcomes from the rule. Copying expected values from the implementation would let both sides agree on the same mistake.

In the [public tests](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/decision.test.mjs), I try all 120 orders of the five events. I run each order five more times, replaying a different message at the end. All 720 runs must return A alone. I also check that a missing version or two different answers for the same version stop the calculation. A streaming deployment would need durable deduplication, a policy for late events and a reconciliation path back to the source.

## The last check belongs to the planner

I want the service’s latency and the number of false promises side by side. A fast answer can be wrong. [Try a canary with one incorrect result](../../ai-engineering/?logic=version&release=drift#walkthrough). The running version matches the approved build. I would still pause expansion and reconcile that unit.

I’d ask a planner to walk me through the last promise they overrode. Did they already know about a hold the service hadn’t received? Or did the service have the hold and ignore it? I’d take the first problem to the team publishing the events. For the second, I’d keep the exact sequence that fooled the forecast as a regression test.
