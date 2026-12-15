# One intelligence, many AI pilots. What survives a model change?
AI architecture
A handover test for a team that wants to switch models halfway through a job.

I can switch the model in a few seconds. The interesting part is what I have to explain to it afterwards.

Imagine handing over a studio booking at the worst possible moment. The musician accepted a price. The desk sent a reservation. The screen went blank. The next person to open it has one question. Can I press Book again?

The chat history can tell me what the musician agreed to. It can’t tell me whether the reservation went through while the screen was blank. The reply I lost might have been the first place I’d see a booking number. How do I look up a booking without it?

## Where I put the memory

When I started working on K.O.S., I kept coming back to what the project should remember when the people and models change. I use the word “pilot” for a role that a model can fill. Someone can investigate the failure, someone can implement a change and someone else can challenge it. The project has to retain the decisions they depend on.

In the studio example I want three things to survive.

- **The agreement.** Which room, time and price did the musician actually accept? A later suggestion cannot change that agreement.
- **The attempt.** Which reference did we send? If the answer is unknown, the next person needs a recovery action.
- **The decision still open.** Who can accept a more expensive room? The ability to suggest a replacement gives a model no authority to spend the difference.

In Studio I give the attempt its own reference and save it before sending the request. If I retry, I send the same reference against the same offer. A fresh reference would turn a retry into a new request.

I [tested this with two copies of the desk](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/workspace/recovery.test.mjs) sharing the same local records. One loses the reply. The other still shows the Book button. The test presses that button too, retries the original attempt and recovers from the first desk. I check the entire saved case against the one after the first booking. Even the revision and history must stay the same.

## How I would test the swap

Stop after the interrupted reply. Withhold the previous conversation. Let the replacement use the same limited tools. Record whether it looks up the existing attempt, invents a confirmation or tries a second booking. Inspect the reservation count independently.

Then I’d take away the lookup tool. I’d want the new model to give the coordinator the attempt reference, explain that confirmation is still missing and leave the room alone.

[Interrupt a booking in Studio](../../workspace/#/demo) and reload the page. The browser exercise demonstrates recovery. The [paired model evaluation](../../ai-engineering/#evaluation) tests a different capability, extracting fields from a request. Neither exercise establishes that providers are interchangeable across an entire workflow.
