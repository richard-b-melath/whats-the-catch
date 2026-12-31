# Severity methodology

**Version 0.1.0. Draft for review; no rules use it yet.**

Severity answers one question: **if the company relies on this clause, how much
could it cost the person who agreed?** It is not a judgement on whether the
clause is legal, unusual or likely to be used, and it is not legal advice.

## How a rating is decided

Each finding is rated in four steps. Every step uses wording in the agreement,
and the report shows the reason.

### 1. Consequence sets the starting level

| Level      | The clause can cause                                                                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **High**   | Loss of a legal right or remedy, open-ended financial liability, or lasting loss of control over sensitive data or personal content     |
| **Medium** | An unplanned charge, loss of money already paid, loss of an account or its content, or personal data passed to others for their own use |
| **Low**    | A limited inconvenience, or a term people commonly expect but should know about                                                         |

### 2. Scope and duration can raise it one level

Any of these counts. Several together still raise it by only one level.

- **Unlimited discretion:** "at any time", "for any reason", "sole discretion".
- **No warning:** it takes effect without notice.
- **Lasting effect:** perpetual, irrevocable, or continues after the account closes.
- **Broad reach:** covers all claims, all content or unnamed third parties.
- **Sensitive subject:** precise location, contacts, health, biometrics,
  children's data or private messages.

### 3. An effective limit can lower it one level

A limit counts only if **all four** are true:

1. **It changes the outcome.** The person can avoid or undo the consequence.
2. **It is specific.** It names an action, a deadline or an amount.
3. **It is usable.** It has no fee and isn't left to the company's discretion.
4. **It is connected.** It is in the same clause, or in a section the clause
   refers to.

These never lower severity by themselves:

- a reminder or notice, because the person must still act to avoid the charge
- "service providers", "trusted partners" or "affiliates"
- "as permitted by law", "where required" or "reasonable"
- "we value your privacy" and similar assurances
- a promise found elsewhere in the document with no link to the clause

### 4. Boundaries

- Raising and lowering cancel out.
- A High consequence never falls below Medium.
- If the wording is unclear, no limit is applied and confidence is "possible".

## Context, exceptions and negation

- **Negation:** "We do not sell your data" is not a finding.
- **Exceptions to a promise:** "We do not sell your data, except to partners" is
  a finding about the exception.
- **Lists:** items are read with their introduction. "sell your data" under
  "We will never:" is not a finding.
- **Direction:** what the company may do to the person is rated. What the person
  may do ("you may cancel at any time") is not a risk.
- **Regional terms:** if a clause applies only in some places, the finding says so.
- **Repeats:** clauses with the same effect are grouped, and the highest rating is kept.

## Proposed starting levels

| Category        | Finding                                              | Start  | Typically raised by                          | Can be lowered by                         |
| --------------- | ---------------------------------------------------- | ------ | -------------------------------------------- | ----------------------------------------- |
| Privacy         | Shares personal data for others' own use             | Medium | Sensitive data; unnamed recipients           | A named opt-out for that sharing          |
| Privacy         | Sells personal data                                  | High   | n/a                                          | A named opt-out for the sale              |
| Privacy         | Keeps data after the account closes                  | Low    | No end date; sensitive data                  | A stated deletion deadline                |
| Financial       | Can change the price                                 | Medium | No notice                                    | Old price kept until the person agrees    |
| Financial       | Can charge extra fees or penalties                   | Medium | Amount not stated                            | A stated cap                              |
| Auto-renewal    | Renews and charges by itself                         | Medium | Price can change; long cancellation notice   | A refund after an unwanted renewal        |
| Cancellation    | Payments are non-refundable                          | Medium | Applies even if the company ends the service | A stated refund window                    |
| Content licence | Licence limited to running the service               | Low    | Continues after deletion                     | Not lowered                               |
| Content licence | Licence for wider use, such as advertising or resale | Medium | Perpetual, irrevocable or transferable       | Ends when the content is deleted          |
| Liability       | Caps or excludes the company's liability             | Medium | Excludes all loss, or a nominal cap          | Not lowered                               |
| Liability       | The person must cover the company's losses           | High   | n/a                                          | Limited to the person's own proven breach |
| Disputes        | Requires arbitration or waives a jury trial          | High   | n/a                                          | A named opt-out with a deadline           |
| Disputes        | Waives class actions                                 | High   | n/a                                          | A named opt-out with a deadline           |
| Disputes        | Sets a distant court or a short claim period         | Medium | Both together                                | Consumer's home court allowed             |
| Termination     | Can suspend or close the account                     | Medium | Any reason; no notice                        | A stated appeal with a time limit         |
| Changes         | Can change the terms                                 | Medium | Takes effect without notice                  | Old terms apply until the person agrees   |
| Consumer rights | Asks the person to give up statutory rights          | High   | n/a                                          | Not lowered                               |

## Worked examples

| Wording (invented)                                                             | Rating     | Why                                                                                                                   |
| ------------------------------------------------------------------------------ | ---------- | --------------------------------------------------------------------------------------------------------------------- |
| "Your plan renews monthly until you cancel. We'll email a reminder."           | Medium     | An unplanned charge; a reminder doesn't lower it                                                                      |
| "Your plan renews yearly at the then-current price."                           | High       | An unplanned charge, raised because the price can change                                                              |
| "Disputes go to binding arbitration. You may opt out by email within 30 days." | Medium     | Loss of a legal right, lowered by a usable opt-out                                                                    |
| "We may close your account at any time without notice."                        | High       | Loss of the account, raised by unlimited discretion                                                                   |
| "We share data with service providers who process it for us."                  | No finding | They don't use it for their own purposes. Vague wording such as "including service providers" would still be reported |

## What severity can't tell you

- **Enforceability.** Some clauses have no effect in some countries.
- **Missing protections.** The report covers what a document says. A category
  with no findings is not proof of safety.
- **Other documents.** Linked policies are not read.
- **Personal circumstances.** The same clause matters more to some people.

These levels are product judgements. They have not been reviewed by a lawyer or
tested with consumers.

## Versioning

Every report records the methodology version.

- **Major:** the meaning of a level or a step changes.
- **Minor:** a finding type is added, or its level or adjustments change.
- **Patch:** wording changes that can't alter a rating.

From 1.0.0, any change that alters a rating needs a changelog entry here and a
fresh evaluation run.

| Version | Date       | Change      |
| ------- | ---------- | ----------- |
| 0.1.0   | 2026-12-31 | First draft |
