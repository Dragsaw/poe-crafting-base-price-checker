# In-game test of the stash search

## Results

The owner ran the test on 2027-01-01 in a stash tab. The facts are in `docs/domain/game-mechanics.md`.

| Text | Seen | Fact |
| --- | --- | --- |
| 1 | Every Emerald lit up, and no Ruby or Sapphire | The groups must all match, and a piece can hold a space (GM-77) |
| 2 | The same items as with text 1: both Emeralds and the Emerald Ring | The exact line did not narrow the search (GM-85). The design uses the plain type word |
| 3 | Only Emeralds with Attack Speed | Ten groups and all 250 characters are read (GM-74, GM-77) |
| 4 | Emeralds with Movement Speed and with Attack Speed | `$` and `^\d.+` work inside a choice (GM-81) |
| 5 | Nothing | A pattern does not reach into the next line (GM-82) |
| Merchant tab, inventory | Not reported in this test. The owner tried both later on the same day, with searches copied from the live page, and both work | GM-84 |

Texts 2 and 4 do not fit together easily. Both stand here as seen, without an explanation.

The owner also decided that the tab holds only jewels. The searches spend no characters on rings or magic items.

## The test

The texts are in [stash-search-test-texts.txt](stash-search-test-texts.txt), one per line, in the order below. Copy each line exactly. The game client must be in English.

**Put these in one stash tab first.** Without them, "nothing lights up" says nothing.

- A rare Emerald with `increased Attack Speed`. Text 3 and text 4 need it.
- A rare Emerald with `increased Movement Speed`, and one with neither of these two modifiers.
- A rare Ruby and a rare Sapphire.
- If you have them: a magic Emerald and an Emerald Ring.

| Text | What it asks | You see | It means |
| --- | --- | --- | --- |
| 1 | Does the type word work together with a second group, and may a piece hold a space? | Every Emerald lights up, and no Ruby or Sapphire | Yes. An Emerald Ring may light up too |
| | | Rubies and Sapphires light up too | The groups do not all have to match. The design fails |
| | | Nothing lights up | Pieces with a space, or the item level line, do not work. Skip texts 2 and 3, which use the same line, and go on with texts 4 and 5 |
| 2 | Can the search ask for the exact line `Emerald`? | Only rare Emeralds light up, with no magic one and no ring | Yes. The design uses this form |
| | | The same items as with text 1 | `^` and `$` are ignored. The design uses the plain word |
| | | Nothing lights up | `^` and `$` do not work here. The design uses the plain word |
| 3 | Does the game read ten groups and all 250 characters? The last group asks for Attack Speed. | Only Emeralds with Attack Speed light up | Yes |
| | | Every Emerald lights up | The game cut the end of the text. The limit is lower than 250 |
| | | Nothing lights up, or the box stays empty | The text is too long or has too many groups. Say which of the two you saw |
| 4 | Do `$` (end of line) and `^\d.+` (line starts with a number) work inside a choice? | Emeralds with Movement Speed and with Attack Speed light up | Both work |
| | | Only the ones with Movement Speed | `^\d.+` does not work. The design drops it |
| | | Nothing lights up | `$` does not work. The design drops both |
| 5 | Can one pattern reach from one line into the next? Read this only if text 4 lit the Attack Speed jewel. | Nothing lights up | No, as expected. The design is right |
| | | Emeralds with two or more modifiers light up | Yes. `^\d.+` is not safe, and the design drops it |

Last, paste text 1 once in a merchant tab and once with the jewels in your inventory. Say where it works (GM-84).

**What was checked before the test.** A script ran the texts on rebuilt item texts, with the modifier wording of `data/catalogue/stats.json` and the layout of a real copied jewel (`packages/advisor/fixtures/magic-jewel.txt`). The results are the ones in the table. This proves the wording. It does not prove how the game searches.
