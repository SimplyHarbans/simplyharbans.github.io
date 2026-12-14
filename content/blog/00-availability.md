# The unit came back. Can I promise it to a customer?
Software Delivery Intelligence
A planner’s question about timing becomes a data contract, an event-ordering test and a reason to stop a rollout.

If I tell a planner that two units are available, they may make two promises. Finding out tomorrow that one of those units needed maintenance makes today’s answer expensive.

In my equipment management work I challenged a forecasting rule that could make equipment count too early. I took the timing and eligibility questions back to the people who owned them. I built [a small public exercise](../../ai-engineering/#walkthrough) with fictional rules and messages to show how I would test a decision like that. The numbers and event sequence below belong to the exercise.

## First agree on what the number means

I would put a returned unit in front of a planner and ask which action they can take. Can they include it in a forecast? Can they promise it to a customer? If those answers differ, we need two quantities. One field called available would hide the distinction.

For this example, only an inspected unit without an active hold can be promised. An incomplete history means we need to reconcile the record. Returning zero would make missing evidence look like a real shortage.

## The order on the wire changes the answer

Unit A passes inspection. Unit B has three events. Version 1 records its return. Version 2 clears it. Version 3 puts it on hold.

Deliver the messages for B in the order 1, 3, 2. An update that simply overwrites the previous row now says B is clear. The build can pass an ordinary happy-path test while the planner sees twice the available inventory.

[Replay the late message](../../ai-engineering/?events=delayed&logic=arrival#walkthrough). Then apply the version check. I keep the highest version for each unit and reject conflicting payloads with the same key. That relies on a specific contract. There must be an authoritative sequence for each unit. If two producers each generate their own numbers, I need an ownership decision before I can compare them.

## What I would ask an agent to do

I would give a builder the approved rule, a failing event sequence and permission to patch the forecast. A reviewer should derive expected outcomes from the rule. Copying expected values from the implementation would let both sides agree on the same mistake.

In the [public tests](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/decision.test.mjs), I permute all five events and repeat each event in turn. I also check missing versions and conflicting duplicates. These cases exercise a complete, bounded window. A streaming deployment would need durable deduplication, a policy for late events and a reconciliation path back to the source.

## The last check belongs to the planner

I want the service’s latency and the number of false promises side by side. A fast answer can be wrong. [Try a canary with one incorrect result](../../ai-engineering/?logic=version&release=drift#walkthrough). The running version matches the approved build. I would still pause expansion and reconcile that unit.

The next conversation would be about the people doing the work. How often did they have to override the forecast? How long did a reconciliation take? I would measure those before and after a pilot, and ask planners to explain a sample of overrides. That is how I would decide which part of the system deserves the next week of engineering.
