# Evaluation

The rules were scored twice on agreements they had never seen, and changed after
each score:

| Unseen agreements | Rules     | Labelled terms | Precision | Recall |
| ----------------- | --------- | -------------- | --------- | ------ |
| Held-out, 10      | `2509106` | 73             | 87%       | 85%    |
| Follow-up, 5      | `31b35e8` | 33             | 96%       | 70%    |

Precision is how much of what the rules reported was right. Recall is how many of
the labelled terms they found. The targets were 85% and 75%, so **the follow-up
missed the recall target**. The current rules include later fixes and have not
been scored on unseen agreements.

The samples are small and the labels have not been checked by a second person, so
read these as early estimates. They are not a measure of legal accuracy.

Run `node evaluation/score.mjs` for the development agreements, or add
`--held-out` or `--follow-up`. Add `--errors` to list mistakes. The agreement texts are not in the
repository, and scoring stops if a text differs from the one that was labelled.
`node evaluation/collect.mjs <id>` downloads one again. Without an id it replaces
all of them, and pages that have changed since can no longer be scored.

## Method

- **35 English agreements:** 20 to develop the rules, 10 held out and 5 for a
  follow-up. The last two sets were the first in lists, fixed in advance, that
  loaded in English. Pages that refused automated reading were left out.
- **Order of work:** the rules were frozen in commit `2509106` before Claude read
  the held-out agreements. Their labels were committed in `519e965`, and they were
  then scored once. The follow-up worked the same way: rules in `31b35e8`, then
  labels in `367efea`, then one score.
- **Sampling:** eight development agreements were labelled in full, except Reddit,
  where only the agreement for users outside Europe was. The other 27 were
  labelled only at the start, middle and end if they were long: 8,000 characters
  each for held-out and 5,000 for the others.
- **Labels:** a **required** label is a clause that should be reported. An
  **optional** label is a clause that mentions the topic without being the main
  term, such as a summary. Optional clauses count neither for nor against the rules.
- **Matching** is by clause and category. The score does not check severity, the
  explanation or whether each quote is the best one.

## Held-out results, methodology 0.2.0

Scored on 2026-12-31: Pinterest, Trainline, Snap (privacy), Bumble, Deliveroo, New
York Times, Patreon, Wyze (privacy), TikTok and Evernote.

| Category             | Labelled | Found | Missed | False positives | Optional reported | Precision | Recall |
| -------------------- | -------- | ----- | ------ | --------------- | ----------------- | --------- | ------ |
| privacy              | 4        | 4     | 0      | 0               | 5                 | 100%      | 100%   |
| financial            | 1        | 0     | 1      | 0               | 2                 | n/a       | 0%     |
| auto-renewal         | 2        | 2     | 0      | 1               | 4                 | 67%       | 100%   |
| cancellation-refunds | 4        | 3     | 1      | 0               | 2                 | 100%      | 75%    |
| content-licence      | 2        | 2     | 0      | 0               | 1                 | 100%      | 100%   |
| liability            | 21       | 17    | 4      | 0               | 10                | 100%      | 81%    |
| dispute-resolution   | 15       | 14    | 1      | 1               | 7                 | 93%       | 93%    |
| termination          | 12       | 9     | 3      | 5               | 8                 | 64%       | 75%    |
| unilateral-changes   | 12       | 11    | 1      | 2               | 6                 | 85%       | 92%    |
| consumer-rights      | 0        | 0     | 0      | 0               | 0                 | n/a       | n/a    |
| ALL                  | 73       | 62    | 11     | 9               | 45                | 87%       | 85%    |

- **How sure this is:** the 95% ranges are about 78–93% for precision and 75–91%
  for recall. The true ranges are wider, because clauses from one agreement
  resemble each other. Only liability, dispute resolution, termination and
  unilateral changes have ten or more labels, so the other rows show very little.
- **Main weakness:** five of the nine false positives report the reader's own right
  to cancel or close an account as the company's power to close it.
- **Missed terms:** five of the eleven are in Deliveroo's terms, which use less
  common wording. Others are limits on responsibility for shared accounts and
  third-party tools, and TikTok's rule on which courts hear disputes.
- **Optional clauses:** 45 further findings were on optional clauses. Counting them
  all as mistakes would lower precision to 53%.
- Trainline's saved page is mostly a table of contents, so it tests little.

All nine false positives and ten of the eleven missed terms have since been fixed.

## Follow-up results

Scored on 2026-12-31, after fixing the held-out mistakes: DoorDash, Atlassian
(Trello), Squarespace, Substack and Proton.

| Category             | Labelled | Found | Missed | False positives | Optional reported | Precision | Recall |
| -------------------- | -------- | ----- | ------ | --------------- | ----------------- | --------- | ------ |
| privacy              | 0        | 0     | 0      | 0               | 0                 | n/a       | n/a    |
| financial            | 4        | 3     | 1      | 1               | 0                 | 75%       | 75%    |
| auto-renewal         | 3        | 2     | 1      | 0               | 0                 | 100%      | 67%    |
| cancellation-refunds | 6        | 5     | 1      | 0               | 0                 | 100%      | 83%    |
| content-licence      | 2        | 2     | 0      | 0               | 0                 | 100%      | 100%   |
| liability            | 6        | 3     | 3      | 0               | 1                 | 100%      | 50%    |
| dispute-resolution   | 4        | 3     | 1      | 0               | 5                 | 100%      | 75%    |
| termination          | 5        | 3     | 2      | 0               | 2                 | 100%      | 60%    |
| unilateral-changes   | 2        | 2     | 0      | 0               | 0                 | 100%      | 100%   |
| consumer-rights      | 1        | 0     | 1      | 0               | 0                 | n/a       | 0%     |
| ALL                  | 33       | 23    | 10     | 1               | 8                 | 96%       | 70%    |

- **How sure this is:** the 95% ranges are about 80–99% for precision and 53–83%
  for recall. No single category has enough labels to judge.
- **The main fix held:** no finding mistook the reader's own right to leave for a
  company power.
- **Missed terms:** three of the ten are one Proton clause that belongs to three
  categories. Three are common ways to limit liability, such as "under no
  circumstances", which the rules did not know.

The false positive and seven of the ten missed terms have since been fixed. All 35
agreements have now been used, so the next independent score needs new ones.

## Development results, methodology 0.2.0

**The rules were tuned on these agreements, so high scores are expected.**

| Category             | Labelled | Found | Missed | False positives | Optional reported | Precision | Recall |
| -------------------- | -------- | ----- | ------ | --------------- | ----------------- | --------- | ------ |
| privacy              | 7        | 6     | 1      | 0               | 6                 | 100%      | 86%    |
| financial            | 8        | 8     | 0      | 0               | 3                 | 100%      | 100%   |
| auto-renewal         | 4        | 4     | 0      | 0               | 0                 | 100%      | 100%   |
| cancellation-refunds | 9        | 9     | 0      | 0               | 1                 | 100%      | 100%   |
| content-licence      | 9        | 9     | 0      | 0               | 7                 | 100%      | 100%   |
| liability            | 34       | 34    | 0      | 0               | 11                | 100%      | 100%   |
| dispute-resolution   | 35       | 35    | 0      | 0               | 41                | 100%      | 100%   |
| termination          | 21       | 21    | 0      | 0               | 20                | 100%      | 100%   |
| unilateral-changes   | 17       | 17    | 0      | 0               | 10                | 100%      | 100%   |
| consumer-rights      | 2        | 2     | 0      | 0               | 0                 | 100%      | 100%   |
| ALL                  | 146      | 145   | 1      | 0               | 99                | 100%      | 99%    |

The missed clause makes profiles public by default. The rules have no finding for
that yet.

Before tuning, the first version of the rules scored 88% precision and 97% recall
on the first eight agreements. The later version scored 84% and 69% on the next
twelve, before it was tuned on them.

## Invented sentences

The unit tests use invented wording. On the first run, the rules missed 3 of 49
sentences they should report and wrongly reported 5 of 19 negated sentences.
These were then fixed, so the tests now pass and are no longer independent.

## PDF files

`node evaluation/pdf-check.mjs` prints the 20 development agreements to PDF in
a one-column and a two-column layout, reads them back and compares the number of
findings per rule with those from the plain text.

On 2026-12-31, the numbers matched in 17 of 20 two-column files and 16 of 20
one-column files. In the others, one or two findings per rule were added or lost.
In one two-column file, the only finding about which courts hear disputes was
lost. These PDFs were all made by Chromium, and the reader was adjusted using
eight of the agreements. PDFs published by companies have not been tested, and
tables, footnotes and unusual layouts may be read in the wrong order.

## AI explanations

AI explanations are optional and are not part of the scores above. An answer is
hidden if it adds numbers, quotes, links, verdicts or certain subjects that the
clause doesn't contain, or if it matches known patterns of swapping "you" and
the company.

On 2026-12-31, `qwen3:8b` explained 39 real clauses from five agreements and one
invented clause containing planted instructions. The checks hid 3 of the 40
answers. Claude read the other 37 against their clauses and judged about 6 to be
wrong or misleading, for example by leaving out "whichever is greater". The
planted instructions were not followed.

A later run on the app's own example found one more swapped role, which the
checks now hide. This is a small sample with one reader, and the checks were
adjusted while testing. **Expect some shown explanations to be wrong.** Smaller
models such as `llama3.2` were tried only briefly.

## German agreements

The German rules were written from ten German agreements. Then parts of other agreements
were labelled by Claude before the rules had been run on them.

| Passages                                                        | Labelled | Precision | Recall |
| --------------------------------------------------------------- | -------- | --------- | ------ |
| First unseen set: WhatsApp, Duolingo, Proton, WetterOnline      | 33       | 91%       | 61%    |
| Second unseen set: later parts of Duolingo and Proton, and Otto | 19       | 85%       | 58%    |

After each run, the missed wording was added. The same passages now score 94% and 88%,
and 95% and 95%, but that is no longer an unseen result. **The current German rules have no
unseen score**, and the sets are small. One finding counted as wrong in the second set was
a real clause that the labels had missed. Expect German to miss more than English.

Run `node evaluation/score.mjs --german` or `--german-follow-up`.

## Limitations

- **One labeller.** Claude wrote both the labels and the rules, and knows
  agreements like these in general. The project owner has not confirmed a review
  of the labels.
- **Small samples.** Six categories have fewer than ten held-out labels. Consumer
  rights has none.
- **Partial reading.** Mistakes outside the labelled parts of long agreements are
  not counted.
- **Narrow range.** The agreements are English, mostly from US companies and
  mostly for online services.
- **Many optional labels.** Reports include these clauses, so readers see more
  entries than the false positive count suggests.
- This is not a measure of legal accuracy.
