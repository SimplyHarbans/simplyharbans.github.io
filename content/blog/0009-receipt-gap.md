# Six receipts for six bookings. Whose room is missing?
Integration reliability
A studio calendar acknowledges every message it receives. One musician still has nowhere to rehearse.

A coordinator books six rehearsals at different times across two rooms. The booking service responds. The calendar responds. The delivery log shows six successful acknowledgements. The obvious thing to do is close the laptop.

I’d look up the rooms first.

## A count can hide two different problems

In [this studio exercise](../../ai-engineering/#integration), the calendar acknowledged S5 twice and has no entry for S6. One extra receipt cancels one missing receipt in the total. The musician with booking S6 expects Cedar, but the calendar has no record of that rehearsal.

There are three questions here. What did the coordinator confirm? Which messages did the calendar acknowledge? What would a musician see if they checked the calendar now?

I keep the three sets of records separate. Then I line them up by booking ID and compare the version and the room. If I start with the receipts alone, S6 never enters the investigation. If I start with the booking list alone, I can miss an extra calendar entry nobody requested. The [matcher](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/ai-engineering/integration.mjs) includes IDs from all three.

## When a retry makes things worse

Switch to the delayed booking. Only two minutes have passed. The studio allows five minutes for a message to arrive. I wait.

Now switch to the room conflict. The calendar has Birch and the booking says Cedar. Perhaps someone moved the session after speaking to the musician. Resending the original request could erase a valid change. I’d ask the coordinator which room the musician accepted.

In the original case, twelve minutes have passed and there is no entry. I can ask for approval to send just S6 again. I use the same booking ID and version so that a second delivery leaves one calendar entry. Send the same request twice. The receipt count grows to eight while the calendar holds exactly six bookings.

## Why a successful recovery can break a report

Give each rehearsal an hour. A report that counts delivery receipts initially says the studio sold six hours. Birch gets four hours and Cedar gets two. The actual agreements split the six hours evenly.

[Send the missing booking twice](../../ai-engineering/?delivery=missing&replays=2#room-hours). The calendar is now correct. The same report says the studio sold eight hours. If I fixed the delivery and stopped there, I’d leave the studio with a reporting error.

I count each booking once, check the accepted room and version, and look for unexpected calendar entries. In the [SQLite check](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/ai-engineering/report.sql) I count the receipts and the calendar entries separately. Joining them first would turn one calendar entry with two receipts into two rows.

[Swap the rooms for S5 and S6](../../ai-engineering/?delivery=swapped#room-hours). Even the totals by room agree. Only the two musicians have a problem. That’s why I keep this case in the [regression suite](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/report-hours.test.mjs).

## What I would monitor

I’d track the age of the oldest overdue confirmation with no matching calendar entry, alongside the number of conflicting rooms. Those signals call for different actions. An overdue booking needs a delivery investigation. A conflicting room needs someone who can confirm the agreement.

Before retrying anything, I check how far each source has caught up. [Stop the calendar extract early](../../ai-engineering/?delivery=partial#integration). The last row is absent again. This time I need a complete extract before deciding whether to resend.

[Inspect the tests](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/integration.test.mjs) or [recover an interrupted reservation](../../workspace/#/demo) and check what happens when the booking went through but the reply never arrived.
