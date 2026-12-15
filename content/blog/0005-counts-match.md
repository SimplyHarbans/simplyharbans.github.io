# The counts match. Whose settings did I just load?
Account mapping
I use a music club’s practice tempos to check whether three musicians got the right accounts.

I’d put a metronome in the sign-in test.

In this fictional music club, each member can save a practice tempo. The drummer, A, likes a slow click at 72 beats a minute. The bass player, B, practises at 96. C plays piano. The club is moving to a new practice app and each musician needs a separate account.

## Read the list in both directions

Open the [synthetic identity exercise](#identity-check). A maps to 1, B maps to 1 and C maps to 3. I have three members, three rows and exactly one answer for each member. Even a check for duplicate rows passes.

Now start with account 1. Whose settings should it load?

The [mapping code](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/6e5943a6fb32cfa4644bbe25c6282b194df92dd8/identity.mjs) marks A and B as **Shared target**. C is **Matched**. There are only two distinct destinations. The result is **Hold batch**.

I’d ask whoever keeps the club register to check both claims to account 1. Keeping the first row would let the order of the file decide who owns the account. I can see that nobody points to account 2. I still need evidence that it belongs to B.

The pianist has to wait too. For three members I’d accept that delay. If I let C through separately, I also have to record that C has moved and make sure the next attempt leaves that account alone.

## What the fourth row tells me

Suppose the register confirms that A owns 1, B owns 2 and C owns 3. Choose **All users map uniquely**, then **A mapping arrives twice**. The fourth row repeats B’s link to 2. Counting that pair once gives the same three matches. Both runs are ready for sign-in tests.

Three musicians and three accounts give me nine possible links. Each can be present or absent. I [tested all 512 combinations](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/identity.test.mjs). Six pass the one-to-one check. Only one of those six agrees with the register.

Give A account 2 and B account 1. The numbers stay unique and the check passes again.

That’s where I’d bring back the metronome. I’d save the two tempos before the move, then sign in separately as A and B in the new app. If the drummer hears 96, I’d check whose profile opened, even if every row says **Matched**.
