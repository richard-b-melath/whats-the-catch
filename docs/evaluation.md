# Evaluation

**Development results only. They do not show how the rules perform on
agreements they have not seen.**

Run `node evaluation/score.mjs`, or add `--errors` to list mistakes. The
agreement texts are not in the repository. `node evaluation/collect.mjs`
downloads them, and scoring stops if a page has changed since it was labelled.

## Method

- Eight English agreements were labelled clause by clause before the rules were
  written. For Reddit, only the agreement for users outside Europe was labelled.
- A **required** label is a clause that should be reported. An **optional** label
  is a clause that mentions the topic without being the main term, such as a
  summary or arbitration procedure. Optional clauses count neither for nor
  against the rules.
- Matching is by clause and category. The score does not check severity, the
  explanation or whether each quote is the best one.

## Development results, methodology 0.2.0

| Category             | Labelled | Found | Missed | False positives | Optional reported | Precision | Recall |
| -------------------- | -------- | ----- | ------ | --------------- | ----------------- | --------- | ------ |
| privacy              | 5        | 5     | 0      | 0               | 1                 | 100%      | 100%   |
| financial            | 5        | 5     | 0      | 0               | 0                 | 100%      | 100%   |
| auto-renewal         | 3        | 3     | 0      | 0               | 0                 | 100%      | 100%   |
| cancellation-refunds | 6        | 6     | 0      | 0               | 0                 | 100%      | 100%   |
| content-licence      | 8        | 8     | 0      | 0               | 7                 | 100%      | 100%   |
| liability            | 22       | 22    | 0      | 0               | 6                 | 100%      | 100%   |
| dispute-resolution   | 23       | 23    | 0      | 0               | 36                | 100%      | 100%   |
| termination          | 12       | 12    | 0      | 0               | 12                | 100%      | 100%   |
| unilateral-changes   | 7        | 7     | 0      | 0               | 6                 | 100%      | 100%   |
| consumer-rights      | 0        | 0     | 0      | 0               | 0                 | n/a       | n/a    |
| ALL                  | 91       | 91    | 0      | 0               | 68                | 100%      | 100%   |

Before any fixes, the first version of the rules scored 88% precision and 97%
recall on the same agreements.

## Invented sentences

The unit tests use invented wording. On the first run, the rules missed 3 of 49
sentences they should report and wrongly reported 5 of 19 negated sentences.
These were then fixed, so the tests now pass and are no longer independent.

## PDF files

`node evaluation/pdf-check.mjs` prints the eight development agreements to PDF in
a one-column and a two-column layout, reads them back and compares the number of
findings per rule with those from the plain text.

On 2026-12-31, the findings matched in 8 of 8 two-column files and 7 of 8 one-column
files. The other had one extra finding. These PDFs were
all made by Chromium and the reader was adjusted using them. PDFs published by
companies have not been tested, and tables, footnotes and unusual layouts may be
read in the wrong order.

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

## Limitations

- **The rules were tuned on these agreements.** High scores here are expected.
- **One labeller.** Claude wrote both the labels and the rules. The project owner
  has not reviewed the labels yet.
- **Small samples.** Several categories have fewer than ten labels. Consumer
  rights has none, so it is tested only with invented sentences.
- **Narrow range.** The agreements are English, mostly from US companies and
  mostly for online services.
- **Many optional labels.** Reports include these clauses, so readers see more
  entries than the false positive count suggests.
- This is not a measure of legal accuracy.

## Next

The target is at least 85% precision and 75% recall on ten held-out agreements,
scored once after the rules are frozen.
