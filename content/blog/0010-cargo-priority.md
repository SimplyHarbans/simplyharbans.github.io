# Would you leave two spaces empty to serve another customer?
Logistics and optimisation
Two loading plans fit the same ship. Changing one business priority changes which cargo stays behind.

The answer I need from the planner is what we’ve promised. Are we trying to carry as much as we can, or get as many complete shipments as possible onto this sailing?

In [Cargo Planner](../../port-call/#dispatch), six shipments need 74 spaces. Gothenburg can load 20 containers and Aarhus can load 30. A shipment must travel together and some customers have agreed to only one pickup port.

## Moving the paper changes who gets on board

Start with the paper shipment. It needs 12 spaces and can leave from either port. If I put it in Gothenburg, the 20 containers of machinery can’t fit. Machinery has no other pickup option.

Move the paper to Aarhus and add 18 containers of glass there. Machinery now fits in Gothenburg. The ship carries 50 containers across three shipments.

Choose **Most shipments**. Paper and timber share Gothenburg. Glass and ceramics share Aarhus. The new plan serves four shipments with 48 containers. Two spaces stay empty. The machinery waits.

## A planner needs to explain a decision

[Give machinery priority](../../port-call/?goal=orders&priority=B2#manifest). Machinery fills Gothenburg. Paper moves to Aarhus, where it joins ceramics and textiles. Glass and timber both have to wait.

The numbers still read **48 containers in four shipments**. Two customers who had space have lost it. Two others can now sail. The paper shipment has a different pickup port. I want the planner to see all five changes before promising space to anyone.

[Compare the five changes](../../port-call/?goal=orders&priority=B2#priority-review). The glass and timber shipments give up 26 spaces. Machinery and textiles take those 26 places. The 12 containers of paper still sail, but the customer has to arrange a different pickup.

The software can find both plans. The planner knows which commitments the team can change. A loading restriction is a different matter. [Close Gothenburg to loading](../../port-call/?goal=orders&incident=withdraw&priority=B2#priority-review) and there is no permitted pickup for the machinery, whatever priority the planner chooses.

## How I checked my optimiser

The [planning code](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/port-call/dispatch.mjs) works through the shipments and remembers the best remaining plan for each combination of free spaces. A small example gives me a useful independent test. Each shipment can be assigned to Gothenburg, Aarhus or the waiting list. Six shipments give 729 possible assignments before applying the restrictions.

The [test](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/dispatch.test.mjs) enumerates those assignments and rejects invalid pickups and overfilled ports. It checks the winning score and the alternatives for priority shipments. That tells me whether the optimiser kept the promise I gave it. Only the planner can tell me whether I chose the right promise.

## Which shipment did we promise to carry?

Try [giving textiles priority](../../port-call/?goal=orders&priority=F6#priority-review) instead. The same cargo sails from the same ports. Even an exact comparison of all six assignments can’t tell me whether the planner asked for machinery or textiles.

I now record the requested shipment with the plan. The [independent Python check](https://github.com/SimplyHarbans/simplyharbans.github.io/tree/main/port-call#check-a-downloaded-plan) can compare it with the original request. If I asked for machinery and received the textiles file, it flags the mismatch even when every assignment is valid.
