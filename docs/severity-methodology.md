# Severity methodology

**Version 0.2.1. Approved 2026-12-31 and used by the rules in `src/core/rules`.**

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
4. **It is connected.** It is in the same clause, in a section the clause refers
   to, or in a separate clause that names what it limits. The last case is used
   only for opting out of arbitration.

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

## Starting levels

This table lists every rule. A test fails if it differs from
`src/core/rules/rules.ts`.

| Category             | Finding                                      | Start  | Raised because                                                                                                     | Lowered because                                                                                              |
| -------------------- | -------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| privacy              | Sells personal data                          | high   | nothing                                                                                                            | the clause gives you a way to opt out of the sale                                                            |
| privacy              | Shares personal data with others             | medium | it covers sensitive information                                                                                    | the clause gives you a way to opt out of this sharing                                                        |
| privacy              | Keeps data after you leave                   | low    | it is permanent or has no end date; it covers sensitive information                                                | nothing                                                                                                      |
| financial            | Can change the price                         | medium | it can happen without notice                                                                                       | your old price applies until you agree to the new one                                                        |
| financial            | Can charge extra fees or penalties           | medium | the amount is not stated                                                                                           | the amount is capped                                                                                         |
| auto-renewal         | Renews and charges automatically             | medium | the renewal price can be different; you must cancel more than a week ahead                                         | you can get a refund after a renewal you did not want                                                        |
| cancellation-refunds | Payments are not refunded                    | medium | it applies even if the company ends the service                                                                    | there is a stated refund window                                                                              |
| content-licence      | Wide licence to use your content             | medium | it is permanent or has no end date                                                                                 | the licence ends when you delete the content; you can opt out in your settings                               |
| content-licence      | Licence to run the service with your content | low    | it is permanent or has no end date                                                                                 | nothing                                                                                                      |
| liability            | Limits what the company owes you             | medium | the most you could recover is very small; it covers almost every kind of loss or claim                             | nothing                                                                                                      |
| liability            | You cover the company's losses               | high   | nothing                                                                                                            | it is limited to your own breach                                                                             |
| dispute-resolution   | Gives up court or a jury                     | high   | nothing                                                                                                            | you can opt out within a stated time; a separate clause lets you opt out of arbitration within a stated time |
| dispute-resolution   | Bans joining group claims                    | high   | nothing                                                                                                            | you can opt out within a stated time                                                                         |
| dispute-resolution   | Limits where or when you can sue             | medium | nothing                                                                                                            | you can use a court where you live                                                                           |
| termination          | Can suspend or close your account            | medium | it can be used at any time or for any reason; it can happen without notice; it is left to the company's discretion | you can appeal within a stated time                                                                          |
| unilateral-changes   | Can change the agreement                     | medium | it can be used at any time or for any reason; it can happen without notice; it is left to the company's discretion | the old terms apply until you agree to new ones                                                              |
| consumer-rights      | Asks you to give up legal rights             | high   | nothing                                                                                                            | nothing                                                                                                      |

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

| Version | Date       | Change                                                                                                                |
| ------- | ---------- | --------------------------------------------------------------------------------------------------------------------- |
| 0.1.0   | 2026-12-31 | First approved version                                                                                                |
| 0.2.0   | 2026-12-31 | An arbitration opt-out in a separate clause can lower the arbitration rating. It does not lower a class action waiver |
| 0.2.1   | 2027-01-01 | German wording for the same findings, levels and reasons. Ratings of English text don't change                        |
