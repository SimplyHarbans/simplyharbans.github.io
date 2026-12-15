# The health check passed. All 16 requests timed out
Operating Spring AI
A slow studio booking request exposed a packaging mistake in my CPU inference container.

The first message in my test asked for a room for four musicians at ten with step-free access. Twenty-five seconds later I had no draft. A coordinator would have to enter every field by hand.

That fallback was useful. It also made it possible to miss a complete outage. Spring Boot was serving pages, the staff login worked and Ollama had loaded the model. Even the cancellation example produced the outcome a casual observer would expect. No draft appeared.

## A refusal needs evidence

I wanted to know whether the model recognised a cancellation. The [recorded cancellation](../../studio-ai/?case=original-07&run=timeout-run#traces) showed one attempt at the proposal stage. It hit the deadline. The evidence check and second reading never ran.

The [first evaluation receipt](../../studio-ai/timeout-run.json) shows 16 unavailable responses. A scorer that only asked whether the system withheld the eight unsuitable requests would have awarded full marks for that part of the test.

Select **Revised review** on that same cancellation. The proposer now withholds the draft. The screen stays empty in both runs. Only one of them evaluated the request.

I count an unsuitable message as correctly withheld only when the inference path completes and returns a decision. An unavailable response fails the run. The [scoring code](https://github.com/SimplyHarbans/studio-schedule-approvals/blob/main/intake/checks/live/evaluate.py) makes that distinction explicit.

## A directory changed the inference path

The image copied the executable into /usr/local/bin and its CPU libraries into /usr/lib/ollama. The files existed. The runner had fallen back to a generic implementation.

An independent Codex Cloud run put the same binary and libraries under one installation prefix. The runner then loaded the optimised CPU backend. I moved the executable to /usr/bin, pinned the model manifest, limited the runner to two threads and bounded the response size. I kept the 25-second deadline for each model call.

Several settings changed together. The library comparison tells me why the optimised backend was missing. It does not tell me how much of the total speedup belongs to each change.

## An available model can still miss the booking

The [first working run](../../studio-ai/first-review.json) returned four correct drafts from eight clear requests. In three misses the second reading disagreed with a proposal that had already passed the source checks.

I changed only the review prompt. I made it explicit that a short note or a polite question can be a booking request. The [next run](../../studio-ai/live-evaluation.json) recovered two cases. Compare the [Norwegian room request](../../studio-ai/?case=probe-02&run=first-review#traces) across the two reviews. The first reading and evidence check pass both times. The reviewer’s decision changes.

Both runs made 23 model calls and withheld all eight unsuitable requests. With six correct drafts, I averaged 3.83 calls per correct draft, down from 5.75. The slowest request took 16.55 seconds, up from 15.32 seconds in the first working run.

I’d keep manual entry available. Two Norwegian requests still needed it. I used the misses in this set to write the new prompt, so I’d ask someone else to write fresh requests before expanding the trial.

## What I check before handing over the desk

The web probe checks that a coordinator can reach the application. The [live suite](https://github.com/SimplyHarbans/studio-schedule-approvals/blob/a5491790261cbd87bd3800b5dc809aecf729aeb0/intake/checks/live/evaluate.py) signs in, submits a labelled request and follows its trace through both model passes. For each correct draft it also tries to export the fields before review. That attempt has to fail.

The last step is still a conversation with the musician. A model can read “step-free”. The person on the desk needs to know whether the room works for the group.
