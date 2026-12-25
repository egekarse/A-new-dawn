# Launching

Ready: the app, icon, store text, screenshots, privacy text.

Only the owner can do these:

1. **Try it on a real phone.** Do the ten-minute `field-test.md`, then ask a few other people to.
2. **Check the name** in both stores and at TürkPatent. A web search found no app called Karış.
3. **Set the app id.** `com.egekarse.karis` in `app.json` is a suggestion and cannot change after release.
4. **Publish the privacy text** at a web address and add a contact address.
5. **Sign and submit** with your own Google Play and Apple accounts.

## Each later update

Raise `version` in `app.json`, and raise `ios.buildNumber` and `android.versionCode` by one. Both stores refuse an
upload whose number they have seen before. Then build, sign and submit as in step 5. Expo moves to a new SDK about
three times a year: `npx expo install expo@latest --fix`, then every check in the README. One such update a year is
usually enough, because the stores ask for newer Android and iOS versions about once a year.

## Money

Running costs are zero, so any income is income. My suggestion: launch free with everything in it, then add
a one-time unlock (about the price of a cheap tape measure) for more than one home and for sharing the shop
list. No subscription: people need this a few times a year and would resent one. Nothing for payment is built.
