# The model changes. The project keeps delivering
Software delivery
How I would judge a handover when an invoice and a register agree on the wrong price.

Two green checks on a screen can make me more suspicious than one red one. It depends on whether they got their answers from the same place.

A band accepts a replacement room at NOK 540. The studio register still says NOK 330. The invoice copies the register. A comparison between those two records passes. If the coordinator sends that invoice, the studio will undercharge by NOK 210.

If I ask a second agent to read the same two records, I can easily end up with three opinions and one source.

## Give the reviewer a way to disagree

I built a separate [Python case checker](https://github.com/SimplyHarbans/timbre-acceptance/tree/3a0ddaf4552f820bcaa41f482f4176347c78068a/workspace-review) for the rehearsal workflow. It owns a small tariff table. Cedar costs NOK 270 per hour. For two hours it expects NOK 540. It checks the selected room, the accepted quote, the booking and the recorded decisions before accepting closure.

There is a cost to carrying a second tariff table. When prices change, I have to decide which version applies and update the reference deliberately. For this synthetic exercise the tariff is fixed. In an operating studio I would need dated terms and a way to honour agreements made under the previous price.

## How much review time would a better model have to save?

If I were comparing two agents, I would count how many cases reached a correct, independently checked outcome on the first attempt. I would also keep the cases sent back, the staff minutes spent fixing them and the ones that never closed.

Take a fictional trial costing NOK 100 in inference and NOK 400 in staff time. Ten drafts might make the model look cheap. If only five cases pass review, I spent NOK 100 per accepted case. If I double inference spending to NOK 200 and still get five accepted cases, staff costs have to fall below NOK 300 for the switch to save money.

I’d bring the five unfinished cases to the review. If they all need a musician to approve a different price, paying for faster inference won’t get those replies any sooner.

## Try to fool the checker

[Run the Studio rehearsal](../../workspace/#/demo), interrupt the reply and enter NOK 330 in both billing records. The desk holds the invoice. Correct it, close the case and export it.

I also [saved a browser export and a repeatable check](https://github.com/SimplyHarbans/simplyharbans.github.io/tree/main/workspace/evidence/acceptance). The original passes. In a copy, the test changes the register, invoice and even the approved amount in the billing section to NOK 330. The three figures still agree. The checker holds the case. The booking still says NOK 540, and the checker gets the same price by multiplying the hourly rate by two.

That tells me whether the records agree with the terms I gave the checker. A file on its own cannot prove who approved it or whether a real payment took place.
