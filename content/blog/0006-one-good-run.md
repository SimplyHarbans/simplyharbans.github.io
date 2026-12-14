# Would this test catch me putting the bug back?
Regression testing
One forecast gives the right answer with either rule. Moving a single message shows which rule I can trust.

Sometimes the most useful thing I can do with a fix is take it out again. If the test stays green, I want to know what it actually checked.

Take the two pieces of equipment in the synthetic forecast exercise. A planner can promise a unit once it has passed inspection and has no active hold.

Unit A comes back and passes inspection. For unit B, version 1 records its return, version 2 clears it and version 3 puts it on hold. I write down A as the only unit I’d promise.

Try the [ordered run](../../ai-engineering/?events=ordered&logic=arrival#walkthrough). I’ve switched off the version check by choosing **Last arrival wins**. Each message replaces the previous answer for that unit.

The forecast says one unit. Open **Forecast accuracy** and it confirms A. My test passes.

## Why the screen still says Hold release

Open **See the five regression cases**. Only 3 of 5 pass. **Late clearance** and **Replayed clearance** both put B back on the list. In the ordered example, the newest update for each unit also arrived last. Either rule would have passed my test.

[Move B’s clearance behind its hold](../../ai-engineering/?events=delayed&logic=arrival#walkthrough). All five messages are still there. B’s three arrive in the order 1, 3, 2. The older clearance overwrites the hold. The forecast offers A and B, and the first check to stop the release is now **Forecast accuracy**.

I could shuffle all five messages. Swapping just those two makes it easier to see why B slipped through.

## Run that exact input again

[Keep the delay and switch to the highest version per unit](../../ai-engineering/?events=delayed&logic=version#walkthrough). B’s hold at 3 survives the arrival of 2. A is the only unit left. All five cases pass. With the other settings unchanged, the exercise says **Expand canary**, a go-ahead to try the change with a larger group.

I need a reliable sequence of versions for each unit. The exercise also requires a complete history. [Leave out B’s version 2](../../ai-engineering/?events=gap&logic=version#walkthrough) and all five tests still pass. The forecast now reads **Unknown**. The planner has to wait while I check the missing record.

I’d keep the ordered and delayed runs side by side in the review. Take out the version check and only the delayed forecast goes wrong. Now I can show exactly what the extra test buys me.
