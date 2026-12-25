# Why Karış

Researched on 24 December 2026 from public web pages and app store listings. The stores' own search was
not reachable from the build machine, so the check for similar apps is good but not complete.

## Candidates

Scores are my judgement, 1 to 5.

| Idea | Need | Open field | Tonight | Running cost | Verdict |
| --- | --- | --- | --- | --- | --- |
| **Measure with your hand, with honest ranges, and check the fit** | 4 | 4 | 5 | none | Chosen |
| Learns how long supplies last from when you open them | 2 | 3 | 5 | none | Several new apps, no sign that people want it |
| One page for the doctor, in your own words | 4 | 2 | 4 | none | Real need, crowded with symptom trackers |
| List of what others owe you: refunds, replies | 2 | 2 | 5 | none | Pending, awaitr and others exist |
| Dishes that finish together | 3 | 1 | 5 | none | KitchenCadence, CookSync, SyncedTimers, ReadyAt |

## What I found, including against the idea

- **"Will it fit" on its own is taken.** [Will It Fit: Furniture & Ruler](https://thomasgorisse.github.io/willitfit/)
  already checks doors, stairs, lift and hallway in order, free and offline.
  [Smart Moving](https://apps.apple.com/us/app/id1666262699) does it with a subscription. So the fit check
  is not the pitch.
- **Measuring with your body is almost empty.** The one app found was
  [Body Ruler](https://apps.apple.com/us/app/body-ruler/id1537118452), last updated in 2020, with no fit
  check and no error range described.
- **No app was found that puts a range on the number, learns from a tape, or answers "too close to call".**
  That combination is the product.
- **Camera measuring is not dependable.** One [summary](https://devrives.com/en/blog/measure-app-accuracy/)
  reports phones missing a 1 m length by 6 to 25 cm in a 2022 test (older phones, second-hand source).
- **The pain is real.** Complaints on Şikayetvar include a
  [sofa that did not fit the lift and was not taken up](https://www.sikayetvar.com/vivense/teslimat-ekibi-asansore-sigmadigini-soyleyerek-cozum-ve-iade-sunmadi).
  In New York, taking a sofa apart to get it in
  [started at $250](https://www.brickunderground.com/blog/2012/11/ny_couch_doctor_specializing_in_furnishing_that_just_doesnt_fit.md) in 2012.
- **Walking is repeatable.** Step length varies by [about 2%](https://pmc.ncbi.nlm.nih.gov/articles/PMC3756042)
  within a session, but [about 5% between sessions months apart](https://files.eric.ed.gov/fulltext/EJ722374.pdf).
  That is why the app never claims to know a step better than 2%.
- **Nobody seems to have published how repeatable a hand span is.** The app starts from 3.5% and then
  measures the person instead.

## The biggest risk

That a hand is too rough to be useful. In a simulation of people with ordinary bad habits, about 4 in 5
answers are clear once the hand is set on paper (3 in 5 before that), and a "fits" is wrong less than 1% of the
time. It is still a simulation. The cheapest real test is `field-test.md`: ten minutes with a door, a table and a tape.

The second risk is that people need this rarely. What brings them back is that the app already knows their
home: count a length in a shop and see at once how it compares with the kitchen gap or the old table. Loose
lengths, the shopping list and the screen ruler help too. Whether that is enough is a question for real use.
