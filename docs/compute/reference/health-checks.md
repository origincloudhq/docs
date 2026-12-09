---
id: reference-health-checks
title: Health check reference
nav_title: Health checks
description: Every field of a health check you define on an instance, its default and allowed values, the states it reports, its quota, its history metrics and its billing.
page_type: reference
parent: reference
nav_order: 40
tags: [reference, compute, instances, api]
related: [instances-service-health-checks, instances-health-checks]
last_reviewed: 2026-12-09
---

# Health check reference

This page lists every field and value of the `HealthCheck` resource: a check you define on an instance that probes a TCP or HTTP service on one of the instance's IPv4 addresses. To create, change or delete one, see [Define a health check for a service on an instance](../instances/service-health-checks.md). The platform's own checks of an instance are a different thing; see [Instance health checks](../instances/health-checks.md).

## Name

A health check is a child of its instance:

```text
projects/<project-id>/zones/<zone>/instances/<instance-id>/healthChecks/<health-check-id>
```

Its full name is `//compute.origincloudapis.eu/` followed by that `name`. The full name is what its [history](#history-metrics) and its [billing](#billing) are recorded under.

## Fields

| Field | What it is | Default | Allowed |
|---|---|---|---|
| `protocol` | `TCP` succeeds when a connection to the port is established. `HTTP` succeeds when a `GET` of `path` answers with a status in `expectedStatus`. | `TCP` | `TCP`, `HTTP` |
| `ipv4Address` | The address probed. | Required | An IPv4 address of one of the instance's network interfaces |
| `port` | The port probed. | Required | 1 to 65535 |
| `path` | The path an HTTP probe requests. | `/` | Starts with `/`, at most 1024 characters of printable ASCII without spaces. HTTP only |
| `expectedStatus` | The statuses that count as healthy, one (`200`) or a range (`200-299`). | `200-399` | 200 to 599. HTTP only |
| `interval` | How often the service is probed. It's also the check's [interval class](#interval-classes). | `30s` | `10s` or `30s` |
| `timeout` | How long a probe waits for its answer. | `5s` | Whole seconds, from `2s` to below `interval` |
| `healthyThreshold` | Probes in a row that have to succeed before the check is healthy. | 3 | 2 to 10 |
| `unhealthyThreshold` | Probes in a row that have to fail before the check is unhealthy. | 3 | 2 to 10 |
| `state` | Output only. See [States](#states). | – | – |
| `stateChangeTime` | Output only. When the check came to its current `state`. | – | – |

An HTTP probe sends `GET <path> HTTP/1.1` with the `Host` header set to the target address (and its port unless it's 80), `User-Agent: OriginCloud-HealthCheck/1.0` and `Connection: close`. A refused or reset connection, a timeout, an unreachable address and a status outside `expectedStatus` each count as a failed probe.

UDP, HTTPS and IPv6 checks aren't offered. A check can't probe anything but its own instance.

## Interval classes

| `interval` | Default `timeout` | Default thresholds | A failure shows after, with the defaults | Product key |
|---|---|---|---|---|
| `10s` | `5s` | 3 healthy, 3 unhealthy | about 30 seconds | `health_check.interval_10s` |
| `30s` | `5s` | 3 healthy, 3 unhealthy | about 90 seconds | `health_check.interval_30s` |

No other interval is accepted, and nothing below 10 seconds. A single lost probe never changes a check's state with thresholds of 2 or more.

## States

| `state` | What it means |
|---|---|
| `HEALTHY` | The service passed `healthyThreshold` probes in a row. |
| `UNHEALTHY` | The service failed `unhealthyThreshold` probes in a row. |
| `NO_DATA` | No current result: the check is still deciding after it was created, changed or its instance started; the instance isn't running; or no result has reached the platform for a while. |

Each result holds for the check's interval plus 60 seconds. A result that isn't renewed in that time lapses, and the check reads `NO_DATA`, never its last state. A stopped instance's checks read `NO_DATA`, not `UNHEALTHY`.

The instance shows the same states in `health.healthChecks`, beside the platform's `health.checks`. Your checks never change the instance's `health.availability`.

## Probes

| Property | Value |
|---|---|
| Source address | `169.254.169.254`, the [metadata service](metadata-service.md)'s address, for every instance |
| Sent from | The machine your instance runs on, over the instance's own network interface |
| Security groups and network ACLs | Don't apply to probes, in either direction |
| What the guest needs | A route to `169.254.169.254` on the interface that holds `ipv4Address`, which the instance gets over DHCP from first boot. See [Guest environment](../instances/guest-environment.md#network-configuration) |

A check that passes says the service answers probes from `169.254.169.254`. It says nothing about whether a security group or network ACL admits your real clients.

## Errors

| Code | When |
|---|---|
| [`BAD_REQUEST`](../../platform/reference/errors.md#bad_request) | A field is outside its allowed values, or `ipv4Address` isn't an IPv4 address of the instance. The message names the field. |
| [`BAD_REQUEST`](../../platform/reference/errors.md#bad_request) naming `quota` | A create on an instance that already holds its [quota](#quota) of health checks. |
| [`CONFLICT`](../../platform/reference/errors.md#conflict) | A create or change on an instance that is `SHUTTING_DOWN` or `TERMINATED`. |
| [`NOT_FOUND`](../../platform/reference/errors.md#not_found) | No health check, or no instance, by that name. |
| [`FORBIDDEN`](../../platform/reference/errors.md#forbidden) | You lack the `compute.health_check.*` permission the method needs. See [Compute permissions](../../iam/permissions.md#computehealth_check). |

A create, and a change to the `10s` interval, are also checked against your project's billing standing, like any other billable resource, and can be refused with [`PAYMENT_METHOD_REQUIRED`](../../platform/reference/errors.md#payment_method_required) or [`LEGAL_ACCEPTANCE_REQUIRED`](../../platform/reference/errors.md#legal_acceptance_required).

## Quota

An instance holds at most **5** health checks. Support can raise the limit for your organization, up to **10** per instance. See [Limits](../../platform/reference/limits.md#compute).

## History metrics

| Metric | What it counts |
|---|---|
| `compute.origincloudapis.eu/health_check/healthy_seconds` | Seconds the check was `HEALTHY` |
| `compute.origincloudapis.eu/health_check/unhealthy_seconds` | Seconds the check was `UNHEALTHY` |

Each series is labelled `resource` with the check's full name and kept for 90 days. Query them with Observability's `QueryTimeSeries`. See [Read a check's history](../instances/service-health-checks.md#read-a-checks-history) and [Metrics reference](../../observability/reference/metrics.md#computeorigincloudapiseuhealth_checkhealthy_seconds).

## Billing

| Product key | Billed |
|---|---|
| `health_check.interval_10s` | Per check-hour, by the second, while the check exists on a running instance with a 10-second interval |
| `health_check.interval_30s` | Per check-hour, by the second, while the check exists on a running instance with a 30-second interval |

The prices are on the [price list](../../pricing/reference/price-list-api.md#health_check). A load balancer's target-group checks aren't billed per check. A check's history metrics aren't billed as ingested samples.

## Related

- [Define a health check for a service on an instance](../instances/service-health-checks.md)
- [Instance health checks](../instances/health-checks.md): the platform's own checks
- [Instance metadata service](metadata-service.md)
