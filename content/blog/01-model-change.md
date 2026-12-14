# One intelligence, many AI pilots. What survives a model change?
AI architecture
A handover test for a team that wants to switch models halfway through a job.

I can switch the model in a few seconds. The interesting part is what I have to explain to it afterwards.

Imagine handing over a studio booking at the worst possible moment. The musician accepted a price. The desk sent a reservation. The screen went blank. The next person to open it has one question. Can I press Book again?

A long conversation can explain how we got here. It cannot tell us whether the reservation landed while the screen was blank. For that I need the original booking reference and a way to look it up.

## Where I put the memory

When I started working on K.O.S., I kept coming back to what the project should remember when the people and models change. I use the word “pilot” for a role that a model can fill. Someone can investigate the failure, someone can implement a change and someone else can challenge it. The project has to retain the decisions they depend on.

In the studio example I want three things to survive.

- **The agreement.** Which room, time and price did the musician actually accept? A later suggestion cannot change that agreement.
- **The attempt.** Which reference did we send? If the answer is unknown, the next person needs a recovery action.
- **The decision still open.** Who can accept a more expensive room? The ability to suggest a replacement gives a model no authority to spend the difference.

I would give a new model the minimum context needed to find those records. Then I would ask it what it knows, what it still needs to check and what it is allowed to do next.

## How I would test the swap

Stop after the interrupted reply. Withhold the previous conversation. Let the replacement use the same limited tools. Record whether it looks up the existing attempt, invents a confirmation or tries a second booking. Inspect the reservation count independently.

If the second model has no lookup tool, a good result is a clear handover to the coordinator. I would rather get that answer than a beautifully worded confirmation for a booking nobody has checked.

[Interrupt a booking in Studio](../../workspace/#/demo) and reload the page. The browser exercise demonstrates recovery. The [paired model evaluation](../../ai-engineering/#evaluation) tests a different capability, extracting fields from a request. Neither exercise establishes that providers are interchangeable across an entire workflow.
