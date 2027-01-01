---
id: billing
title: Billing
description: Billing accounts hold your billing details and payment method, and every project is charged to one. Learn how billing accounts, payment methods, invoices and spend limits fit together.
page_type: overview
parent: home
nav_order: 40
tags: [billing, overview]
last_reviewed: 2027-01-01
---

# Billing

Your organization pays for what its projects use through billing accounts. A billing account holds the details invoices are issued to and, for card payment, a verified payment method. Every project is charged to exactly one billing account, and one billing account can pay for many projects.

The following diagram shows how projects, billing accounts and invoices relate.

```mermaid
flowchart LR
  accTitle: Billing accounts and projects
  accDescr: Each project is charged to one billing account of its organization. A billing account holds billing details and a payment method, and receives the invoices for the usage of its projects.
  p1[Project] -->|charged to| ba[Billing account]
  p2[Project] -->|charged to| ba
  ba --- det[Billing details]
  ba --- pm[Payment method]
  ba --> inv[Invoices]
```

## Key concepts

**Billing account**  
What projects are charged to. Every organization starts with one, named `default`, and every new project is linked to it. You can create more and switch a project to another one. See [Manage projects](../organizations/projects.md#change-a-projects-billing-account).

**Billing details**  
The postal address, invoice email, contact person and VAT identification number that invoices are issued to. See [Billing details](#billing-details).

**Payment method**  
A card on file with the payment provider. Creating billable resources needs a verified payment method on the project's billing account, unless billing is arranged with Origin Cloud directly. See [Add a payment method](payment-method.md).

**Billing roles**  
Access to billing accounts comes from dedicated roles, not from the Owner role. See [Billing access](billing-access.md).

**Invoices**  
Issued per billing account and calendar month, and emailed to the invoice email address with a usage statement attached. The usage statement lists the month's usage by project and product. If credits paid part of the month, the usage statement lists each credit used and the net total after credits, which the invoice charges and computes tax on.

**Credits**  
An amount in EUR, net, that Origin Cloud grants a billing account for a set period, for example for a partner or a promotion. At the end of each month, the month's usage is paid from the account's credits before it is invoiced, starting with the credit that expires first. What a credit doesn't pay carries over to the next month until it expires; then the rest lapses. Usage beyond the credits is invoiced as usual. Usage and cost figures and the spend limit show cost before credits. A billing account with credits still needs a payment method. Read each credit's remaining balance and expiry with `ListCredits`. Its invoice email address and the organisation's owners are emailed when a credit is granted, nearly used, used up and about to expire. See [Credits](credits.md).

**Spend limit**  
An amount per calendar month that triggers email alerts when the month's spend crosses the thresholds you set, such as 80 % and 100 %. A spend limit only alerts; it doesn't stop or refuse anything. Set, change or remove it in the [REST API](rest-api.md) with `UpdateSpendLimit`, and read it with `GetSpendLimit`.

**Legal documents**  
The Terms of Service, Data Processing Agreement, Service Level Agreement and Acceptable Use Policy a billing account accepts, in fixed versions. See [Legal documents and acceptance](legal-documents.md).

**Usage and cost**  
What a project or the whole organization has used and what it costs, by hour or by day. Read it in the [REST API](rest-api.md) with `QueryProjectCost` and `QueryOrganizationCost`. Prices come from the [price list](../../pricing/index.md).

## Billing details

Billing details are stored on the billing account. `CreateOrganization` takes no billing details, so a new organization's default billing account has none. To set or change them, call `UpdateBillingAccount` in the [billing REST API](rest-api.md). Only the fields named in `updateMask` are replaced, and the account must have complete billing details afterwards.

The same rules apply when you create a billing account with `CreateBillingAccount`: the invoice email must be a valid email address, the country must be an EU member state given as its ISO code, and every country except `DE` needs a VAT identification number. `ListBillingCountries` lists the accepted countries and which need a VAT identification number.

To rename a billing account, call `UpdateBillingAccount` with the new `displayName` and `updateMask=displayName`. This works without billing details too. The name appears in spend limit alert emails and can't be empty.

## What you can do

- [Add a payment method](payment-method.md)
- [Give someone access to billing](billing-access.md)
- [Read your credits and what is left of them](credits.md#read-your-credits)
- [Charge a project to another billing account](../organizations/projects.md#change-a-projects-billing-account)

Billing accounts, payment methods, credits, spend limits and cost reports are available through the [billing REST API](rest-api.md). The `origin` CLI has commands for them too; see [`origin billing`](../reference/cli.md#origin-billing).

## Related

- [Pricing](../../pricing/index.md)
- [Organizations and projects](../organizations/index.md)
- [`PAYMENT_METHOD_REQUIRED`](../reference/errors.md#payment_method_required)
- [`LEGAL_ACCEPTANCE_REQUIRED`](../reference/errors.md#legal_acceptance_required)
