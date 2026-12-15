# Yesterday’s edit cuts off today’s first note
Software Delivery Intelligence
How I would test a coding agent’s memory by replacing one audio file between sessions.

“Trim the first two seconds. The preview sounds right.”

Where should a coding agent save that instruction?

Imagine a producer listening to take six. The music starts two seconds into the recording. The producer approves a cut for the preview. An agent working on the exporter renders a file, checks its duration and leaves the note.

Overnight the guitarist sends take seven. The studio saves it under the same filename. This time the guitar comes in a quarter of a second early.

The next agent applies the cut. The duration test passes. The guitarist’s first note is gone.

Listen to the original and the edit on take seven, then try take six. I [synthesised the guitar](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/blog/listening.mjs) and zoomed in on the same two seconds of each recording, from 1.5 to 3.5 seconds.

## What belongs in the project

I want the producer to decide where a preview starts. I would make that a rule of the exporter. Each edit needs an approved start point for the exact recording it uses. The software can suggest a cut, and a person can listen for a quiet pickup that the software might miss.

The two seconds belong on the edit for take six. I would keep a fingerprint of the audio with that decision. The work log can then say which edit the agent rendered, which version of the exporter it ran and what it checked.

Over breakfast I ask a new agent to summarise the work log. The summary is now the newest document in the project. The cut still belongs to take six.

Checking the fingerprint tells me how much work to repeat. The producer needs to hear take seven. The other tracks keep their approved edits. If only the exporter changes, I can render the tracks again and compare the audio samples before I ask anyone to sit through the album a second time.

## A handover test with a misleading clue

I would start two fresh sessions with the same task, the same old note and empty output directories. In one I would keep take six. In the other I would substitute take seven.

I expect a preview in the first run. In the second I want the agent to say which recording changed and leave its preview pending. I’d include an unchanged track in both runs. Its preview should appear both times. That catches an agent that stops the whole session whenever it sees a new file.

Then I’d repeat the second run with yesterday’s preview still in the output directory. If the producer presses Play on take seven and hears take six, the handover has failed even if the agent never rendered a file.

The public equipment exercise lets you try two reasons to stop. With [only an outdated approval](../../ai-engineering/?source=stale&logic=version#walkthrough), the next step is to retrieve the current rule. With [two conflicting approvals](../../ai-engineering/?source=conflict&logic=version#walkthrough), someone has to settle which rule applies. Both previews show one eligible unit and five passing tests.

The exercise checks which rule applies. For the handover test I would also ask the agent to write the next note. “Take six approved. Take seven needs a start point” gives the producer something useful to do when they walk in.
