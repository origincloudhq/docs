---
id: instances-service-health-checks
title: Define a health check for a service on an instance
nav_title: Service health checks
description: Create, list, change and delete health checks that probe a TCP or HTTP service on one of an instance's own IPv4 addresses, with the defaults, limits and quota they have.
page_type: task
parent: instances
nav_order: 35
tags: [compute, instances, api]
related: [instances-health-checks, instances-terminate]
last_reviewed: 2026-12-03
---

# Define a health check for a service on an instance

A health check says how to probe a service that runs on your instance: a TCP port that accepts connections, or an HTTP path that answers with a status you expect. It belongs to one instance and probes one of that instance's own IPv4 addresses. It's a resource of its own, a child of the instance:

```text
projects/<project-id>/zones/<zone>/instances/<instance-id>/healthChecks/<health-check-id>
```

The platform's own checks of an instance are a different thing. They report whether the platform keeps the instance reachable, and you don't define them. See [Instance health checks](health-checks.md).

Your instance's host probes its checks while the instance runs, from `169.254.169.254`, and reports each check's `state`. See [Read a check's state](#read-a-checks-state).

## Before you begin

- An instance that isn't being terminated, and one of its private IPv4 addresses. Read it from the instance's `networkInterfaceAttachments`.
- The `compute.health_check.create` permission on the instance. The Owner role holds it; Viewer holds only `get` and `list`. See [Compute permissions](../../iam/permissions.md#computehealth_check).
- An `origin` CLI login, for the token in the commands below. The CLI has no health check commands yet; call the API.

## Create a health check

Send the address and port to probe. Every other field takes its default.

```sh
curl -sS -X POST \
  https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/healthChecks \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{"ipv4Address": "<instance-ipv4-address>", "port": 8080, "protocol": "HTTP", "path": "/healthz"}'
```

The response is the health check, every default filled in, with its `name`.

| Field | What it is | Default | Allowed |
|---|---|---|---|
| `protocol` | `TCP` succeeds when a connection to the port is established. `HTTP` succeeds when a `GET` of `path` answers with a status in `expectedStatus`. | `TCP` | `TCP`, `HTTP` |
| `ipv4Address` | The address probed. | Required | An IPv4 address of one of the instance's network interfaces |
| `port` | The port probed. | Required | 1 to 65535 |
| `path` | The path an HTTP probe requests. | `/` | Starts with `/`, at most 1024 characters of printable ASCII without spaces. HTTP only |
| `expectedStatus` | The statuses that count as healthy, one (`200`) or a range (`200-299`). | `200-399` | 200 to 599. HTTP only |
| `interval` | How often the service is probed. The shorter interval detects a failure sooner. | `30s` | `10s` or `30s` |
| `timeout` | How long a probe waits for its answer. | `5s` | Whole seconds, from `2s` to below `interval` |
| `healthyThreshold` | Probes in a row that have to succeed before the check is healthy. | 3 | 2 to 10 |
| `unhealthyThreshold` | Probes in a row that have to fail before the check is unhealthy. | 3 | 2 to 10 |

A create is refused with `BAD_REQUEST`, naming the field, when:

- `ipv4Address` isn't an address of the instance, or is an IPv6 address.
- `protocol` is anything but `TCP` or `HTTP`. UDP and HTTPS checks aren't offered.
- `interval` is anything but 10 or 30 seconds.
- `path` or `expectedStatus` is set on a TCP check.
- The instance already holds its quota of health checks. The refusal names `quota`. See [Limits](../../platform/reference/limits.md#compute).

A create on an instance that is `SHUTTING_DOWN` or `TERMINATED` is refused with `CONFLICT`.

## List and read health checks

```sh
curl -sS \
  https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/healthChecks \
  -H "$(origin id token --as-header --raw)"
```

The list is oldest first. Read one by its name with a `GET` of `/v1beta1/<name>`.

### Read a check's state

Each health check carries its `state` and `stateChangeTime`, when it came to that state:

| `state` | What it means |
|---|---|
| `HEALTHY` | The service passed `healthyThreshold` probes in a row. |
| `UNHEALTHY` | The service failed `unhealthyThreshold` probes in a row. |
| `NO_DATA` | No current result. The check hasn't decided yet since it was created, changed or the instance started; the instance isn't running; or no result has reached the platform for a while. |

`NO_DATA` never means the service is down: a stopped instance's checks are `NO_DATA`, not `UNHEALTHY`. A result holds for about the check's interval plus a minute; after that the check is `NO_DATA` until the next result arrives.

The instance shows the same states in its `health.healthChecks`, beside the platform's own `health.checks`. Your checks never change the instance's `health.availability`.

### Read a check's history

A check's state over time is kept as two metrics, the seconds it was `HEALTHY` and the seconds it was `UNHEALTHY`, for 90 days. Query them with Observability's `QueryTimeSeries`, naming the check by its full name, `//compute.origincloudapis.eu/` followed by its `name`. With `statistic=RATE`, each data point is the share of its period the check was in that state, from `0` to `1`:

```sh
curl -sS -G \
  "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:query" \
  -H "$(origin id token --as-header --raw)" \
  --data-urlencode "resource=//compute.origincloudapis.eu/<name>" \
  --data-urlencode "metrics=oc_compute_health_check_healthy_seconds_total" \
  --data-urlencode "metrics=oc_compute_health_check_unhealthy_seconds_total" \
  --data-urlencode "startTime=2026-12-03T10:00:00Z" \
  --data-urlencode "endTime=2026-12-03T11:00:00Z" \
  --data-urlencode "period=300s" \
  --data-urlencode "statistic=RATE"
```

What a period shows when it had `NO_DATA`:

- **Both values below `1` together:** for part of the period the check was probed but had no current result, for example while it was still deciding. A period with both at `0` had no result at all.
- **No data point:** no machine probed the check, for example while the instance was stopped.

A check's last state is never carried into a period without data. See [Metrics reference](../../observability/reference/metrics.md#oc_compute_health_check_healthy_seconds_total).

## Change a health check

Send the fields to change and name them in `updateMask`. A field you name and leave out goes back to its default. Changing `protocol` alone resets `path` and `expectedStatus` to their defaults.

```sh
curl -sS -X PATCH \
  "https://compute.origincloudapis.eu/v1beta1/<name>?updateMask=interval" \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{"interval": "10s"}'
```

A changed `ipv4Address` is checked against the instance's addresses again.

## Delete a health check

```sh
curl -sS -X DELETE \
  https://compute.origincloudapis.eu/v1beta1/<name> \
  -H "$(origin id token --as-header --raw)"
```

You don't need to delete an instance's health checks before you terminate it. They're deleted with the instance when it reaches `TERMINATED`.

## What a health check costs

A health check is billed per hour, by the second, for the time it exists while its instance is running. Its interval sets the price: a check every 10 seconds costs more than one every 30 seconds. While the instance is stopped, its checks aren't probed and cost nothing. When you change a check's interval, the other interval's price applies from that moment. The prices are on the [price list](../../pricing/reference/price-list-api.md#health_check), under the `health_check` family.

The health checks of a load balancer's target groups aren't billed per check: the load balancer's price includes them.

A check's [history](#read-a-checks-history) is included in its price, and a target-group check's in the load balancer's. Its two series aren't billed as ingested samples (`observability_ingested_sample`), and you can read them for as long as the platform keeps metrics. Each query of them is still an observability API request (`observability_api_request`).

## Related

- [Instance health checks](health-checks.md): the platform's own checks of an instance
- [Query metrics](../../observability/query-metrics.md): the query a check's history is read with
- [Security groups](../../network/traffic-control/security-groups.md): probes come from the instance's machine, so security groups don't apply to them; refuse them in the guest's firewall
- [Terminate an instance](terminate.md)
