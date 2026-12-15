# Which build printed seat A12?
Software Delivery Intelligence
How I would trace a change from a pair of test tickets to the worker that made a customer’s PDF.

Two people turn up with tickets for A12. One has a seat downstairs. The other booked AA12 in the balcony. The booking screen shows both seats correctly.

In this fictional ticket office, a background worker makes the PDFs. It only allows one letter for the row.

Suppose build 42 fixes that mistake. A reviewer prints A12 and AA12 side by side and checks them against the seating plan. I approve 42. Just before release, someone adjusts the font to make room for a longer venue name. The pipeline offers me build 43.

## The font is part of the test

I would hold 43. A test that extracts the text from a PDF could still find both letters even if the second one disappears under the seat number when printed. The change touches the very thing the reviewer had to see.

I would keep the original test bookings, print the tickets again with 43 and get fresh approval for that build. If the font change can wait and 42 meets the release requirements, I can ship the copy of 42 we already tested. That option disappears if every deployment rebuilds whatever happens to be on the branch.

[Try a patch after review](../../ai-engineering/?logic=version&release=patch#walkthrough). The five tests pass. The reviewed and proposed builds differ, so the simulator holds the release. In [a separate run without human approval](../../ai-engineering/?logic=version&release=approval#walkthrough), the builds match and the release still waits for a decision.

## Follow one ticket through the queue

Take a different path. We release 42 unchanged and a fresh ticket still says A12. I can refresh the booking screen all afternoon and learn very little about the worker that made the PDF.

I would follow the ticket’s job number to the worker that picked it up. I want a record of the input seat, the fingerprint of the software that ran and the file it produced. If the job carried AA12 and ran on 41, I need to find out why that worker was still taking jobs. If the job already said A12, I would check how the booking became a print request.

What if 42 produced a perfectly legible AA12? I’d compare the file that left the worker with the one the customer downloaded. A link serving yesterday’s PDF would survive another release of the printer.

[Simulate the wrong running build](../../ai-engineering/?logic=version&release=runtime#walkthrough) and select **Download trace**. In the evidence, the reviewed and proposed versions end in 42. The observed version ends in 41. The decision changes to **Verify deployment**. The canary has no result yet.

Anyone can reproduce that trace from the same settings. For the ticket office, I would tie approval to the fingerprint of the tested package and collect the running version independently. The job history would also let me find the other balcony tickets that worker printed and get corrected copies to the people who need them.
