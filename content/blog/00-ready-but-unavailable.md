# The health check passed. All 16 requests timed out.
Operating Spring AI
A slow studio booking request exposed a packaging mistake in my CPU inference container.

The first request was easy. Four musicians wanted a room at ten with step-free access. Twenty-five seconds later the coordinator had a blank form to fill in by hand.

That fallback was useful. It also made it possible to miss a complete outage. Spring Boot was serving pages, the staff login worked and Ollama had loaded the model. Even the cancellation example produced the outcome a casual observer would expect. No booking appeared.

## A refusal needs evidence

I wanted to know whether the model recognised a cancellation. The trace showed one attempt at the proposal stage. It hit the deadline. The evidence check and second reading never ran.

The [first evaluation receipt](../../studio-ai/timeout-run.json) shows 16 unavailable responses. A scorer that only asked whether the system withheld the eight unsuitable requests would have awarded full marks for that part of the test.

I count an unsuitable message as correctly withheld only when the inference path completes and returns a decision. An unavailable response fails the run. The [scoring code](https://github.com/SimplyHarbans/studio-schedule-approvals/blob/main/intake/checks/live/evaluate.py) makes that distinction explicit.

## A directory changed the inference path

The image copied the executable into /usr/local/bin and its CPU libraries into /usr/lib/ollama. The files existed. The runner had fallen back to a generic implementation.

An independent Codex Cloud run put the same binary and libraries under one installation prefix. The runner then loaded the optimised CPU backend. I moved the executable to /usr/bin, pinned the model manifest, limited the runner to two threads and bounded the response size. I kept the 25-second deadline for each model call.

Several settings changed together. The library comparison tells me why the optimised backend was missing. It does not tell me how much of the total speedup belongs to each change.

## What I check before handing over the desk

The web probe checks that a coordinator can reach the application. The [live suite](../../studio-ai/) signs in, submits a labelled request and follows its trace through both model passes. For each correct draft it also tries to export the fields before review. That attempt has to fail.

The last step is still a conversation with the musician. A model can read “step-free”. The person on the desk needs to know whether the room works for the group.
