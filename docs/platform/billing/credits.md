---
id: billing-credits
title: Credits
description: How credits Origin Cloud grants a billing account pay its monthly usage before it is invoiced, in which order, and how to read what is left of each.
page_type: concept
parent: billing
nav_order: 27
tags: [billing, credits]
last_reviewed: 2026-12-19
---

# Credits

A credit is an amount in EUR that Origin Cloud grants a billing account for a set period, for example for a partner, a promotion or as goodwill. Your usage is paid from it before it is invoiced. Origin Cloud grants and revokes credits; you can't create or change them yourself.

Every credit has:

- **An amount**, net of VAT.
- **A validity**, from `startTime` until `expireTime`. Every credit expires.
- **A display name**, such as `Partner credit`, which the usage statement shows.

A credit pays for the usage of every project charged to its billing account.

A credit never replaces a payment method. A billing account with credits still needs a verified payment method, or billing arranged with Origin Cloud directly, before its projects can create billable resources. See [Add a payment method](payment-method.md).

## How a month is paid

At the end of each calendar month, the month's usage, net of VAT, is paid from the billing account's credits:

1. The credits that are valid in the month take part. A credit is valid in a month if its validity overlaps the month, even partly.
2. The credit that expires first is used first. When it is used up, the next one takes over.
3. A month's credits never pay more than its usage. What a credit doesn't pay carries over to the next month.
4. What the credits don't cover is invoiced as usual.

The following diagram shows how one month is paid.

```mermaid
flowchart TD
  accTitle: How a month's usage is paid from credits
  accDescr: At month end, the month's net usage is paid from the valid credits, the one that expires first used first. What the credits don't cover is invoiced, and tax is computed on it. What a credit doesn't pay carries over to the next month until it expires.
  usage[Month's usage, net] --> first[Credit that expires first]
  first -->|used up, usage left| next[Next credit]
  first -->|usage covered| rest[Rest of the credit carries over]
  next --> invoice[Usage the credits don't cover is invoiced]
  invoice --> tax[VAT computed on the invoiced amount]
```

Credits are a discount on the net amount: VAT is charged only on what is left after them. The usage statement lists each credit used and the net total after credits.

What a credit hasn't paid when it expires lapses. It isn't paid out and doesn't move to another credit.

Cost reports (`QueryProjectCost`, `QueryOrganizationCost`, `QueryBillingAccountCost`) and the [spend limit](index.md#key-concepts) show cost before credits.

## States

A credit is in one of these states:

| State | Means |
|---|---|
| `SCHEDULED` | Its validity hasn't started yet. |
| `ACTIVE` | It is valid and has an amount left. |
| `USED_UP` | The closed months have used all of it. |
| `EXPIRED` | Its validity ended. What was left of it lapsed. |
| `REVOKED` | Origin Cloud revoked it. It pays no month after the one it was revoked in; what it already paid stays paid. |

```mermaid
stateDiagram-v2
  accTitle: Credit states
  accDescr: A credit is scheduled until its validity starts, then active. An active credit becomes used up when nothing is left, or expired when its validity ends. Origin Cloud can revoke a credit in any state.
  [*] --> SCHEDULED
  SCHEDULED --> ACTIVE: validity starts
  ACTIVE --> USED_UP: nothing left
  ACTIVE --> EXPIRED: validity ends
  SCHEDULED --> REVOKED: revoked
  ACTIVE --> REVOKED: revoked
```

## Read your credits

Call `ListCredits` in the [billing REST API](rest-api.md) on a billing account, or `GetCredit` for one credit. Both need a billing role: `admin.credit.list` and `admin.credit.get` are in the Billing Account Administrator, User and Viewer roles, not in the Owner role. See [Billing access](billing-access.md).

```http
GET https://billing.origincloudapis.eu/v1beta1/organizations/<org-id>/billingAccounts/<billing-account-id>/credits
```

Each credit in the answer has, among its fields (illustrative values):

```json
{
  "name": "organizations/<org-id>/billingAccounts/<billing-account-id>/credits/<credit-id>",
  "displayName": "Partner credit",
  "amount": "250.00",
  "usedAmount": "42.50",
  "remainingAmount": "207.50",
  "startTime": "2027-01-01T00:00:00Z",
  "expireTime": "2027-04-01T00:00:00Z",
  "state": "ACTIVE"
}
```

`usedAmount` and `remainingAmount` count the closed months only. The current month's usage is taken from your credits when the month ends, so these amounts change once a month, shortly after it ends. Usage that arrives late for a closed month can change them again.

## Emails about your credits

Origin Cloud emails the billing account's invoice email address and the organization's owners about each credit:

| Email | Sent when |
|---|---|
| Credit granted | Origin Cloud grants the credit. It names the amount and the validity. |
| 80 % used | 80 % or more of the credit is used, but not all of it. |
| Used up | All of the credit is used. If a credit goes from under 80 % to used up at once, only this email is sent. |
| Expiring soon | 14 days before the credit expires, with the amount left. Not sent for a credit that is used up, or one granted with less than 14 days to go. |

Each email is sent at most once per credit. A revoked or expired credit sends no more emails.

The emails count the current month's usage so far, so they tell you a credit is running out while it does. `usedAmount` and `remainingAmount` in `ListCredits` change only when the month ends. Until then, you can get the 80 % or used-up email while `ListCredits` still shows an amount left; at the end of the month, `ListCredits` catches up.

## Related

- [Billing](index.md)
- [Billing REST API](rest-api.md)
- [Billing access](billing-access.md)
- [Add a payment method](payment-method.md)
