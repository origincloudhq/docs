---
id: reference-errors
title: DNS errors
description: The errors the DNS API and the origin dns commands answer with - bad requests, used-up quotas, conflicts, missing resources, missing billing and retryable unavailability.
page_type: reference
parent: reference
nav_order: 40
tags: [dns, errors, reference]
last_reviewed: 2026-12-02
---

# DNS errors

The DNS API answers with the platform's error codes, and an `origin dns` command that fails prints the code with the API's message and exits with `1`, such as `error: CONFLICT: zone hz-Oqu2Vgc2nt6 still holds 4 record set(s); delete them first`. With `-o json`, it prints the failure envelope, whose `reason` is the code. This page lists what causes each code in DNS. For how errors are returned and what every code means, see [Error codes](../../platform/reference/errors.md).

| Code | Retry? | Caused by |
|---|---|---|
| [`BAD_REQUEST`](#bad_request) | No | A value the API doesn't take |
| [`QUOTA_EXCEEDED`](#quota_exceeded) | No | A used-up quota |
| [`CONFLICT`](#conflict) | No | Something already there, or still there |
| [`NOT_FOUND`](#not_found) | No | A zone, record set or attachment that doesn't exist |
| [`PAYMENT_METHOD_REQUIRED`](#payment_method_required) | No | A project without valid billing |
| [`LEGAL_ACCEPTANCE_REQUIRED`](#legal_acceptance_required) | No | A billing account that hasn't accepted the legal documents in force |
| [`SERVICE_UNAVAILABLE`](#service_unavailable) | Yes | A dependency that didn't answer in time |

## BAD_REQUEST

- **Creating a hosted zone:** a domain the platform keeps for itself, a private zone named `internal` or below it, or a public domain with one label or longer than 235 characters.
- **Verifying a hosted zone:** the zone is private; it has no challenge.
- **Creating or changing a record set:** a name outside the zone, a `*` that isn't the whole leftmost label, a value its type doesn't take, a TTL outside 30 seconds to 7 days, an `AAAA` alias, an alias to a Floating IP or a network load balancer outside the zone's project, or an alias to a network load balancer in a private zone.
- **Attaching a zone:** the zone is public, or the VPC isn't in the zone's project. The message is the same whichever project the VPC is in.

## QUOTA_EXCEEDED

- **Creating a hosted zone:** the hosted zone quota of the project or organization is used up.
- **Creating a record set:** the record set quota of the project or organization is used up.

Delete zones or record sets you no longer need, or ask for a higher quota; see [DNS limits](limits.md).

## CONFLICT

- **Creating a record set:** the zone already holds a record set of that name and type, or a `CNAME` would share its name with another record set.
- **Attaching a zone:** the VPC already carries an attached zone of the same domain.
- **Deleting a hosted zone:** it still holds record sets or, for a private zone, VPC attachments. Delete them first; see [Delete a hosted zone](../hosted-zones/delete.md).

In a batch change, a change is refused as its own call would refuse it, but the zone is checked as the whole batch leaves it.

## NOT_FOUND

- The zone, record set or attachment doesn't exist, or isn't in the project you named.
- **Verifying a hosted zone:** the pending zone's verification window ended, and it was deleted.

A delete repeated with the same request id (`--request-id`, `requestId`) within a day succeeds as the first did, instead of answering `NOT_FOUND`.

## PAYMENT_METHOD_REQUIRED

**Creating a hosted zone** while the project has no valid billing. See [Add a payment method](../../platform/billing/payment-method.md).

## LEGAL_ACCEPTANCE_REQUIRED

**Creating a hosted zone** while the project's billing account hasn't accepted a version of the legal documents that is in force. See [Legal documents and acceptance](../../platform/billing/legal-documents.md#while-a-requirement-blocks).

## SERVICE_UNAVAILABLE

Send the request again after a short wait, with increasing waits between attempts.

- **Verifying a hosted zone:** the domain's DNS didn't answer in time.
- **Creating an alias record set:** the Floating IP or network load balancer was created moments ago.
- **Attaching a zone:** the VPC was created moments ago.

## Related

- [Error codes](../../platform/reference/errors.md)
- [Troubleshoot DNS](../troubleshooting/index.md)
