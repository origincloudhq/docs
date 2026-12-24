---
id: instances-service-health-checks
title: Define a health check for a service on an instance
nav_title: Service health checks
description: Create, list, change and delete health checks that probe a TCP or HTTP service on one of an instance's own IPv4 addresses, with the defaults, limits and quota they have.
page_type: task
parent: instances
nav_order: 35
tags: [compute, instances, cli]
related: [reference-health-checks, instances-health-checks, instances-terminate]
last_reviewed: 2026-12-24
---

# Define a health check for a service on an instance

A health check says how to probe a service that runs on your instance: a TCP port that accepts connections, or an HTTP path that answers with a status you expect. It belongs to one instance and probes one of that instance's own IPv4 addresses. It's a resource of its own, a child of the instance:

```text
projects/<project-id>/zones/<zone>/instances/<instance-id>/healthChecks/<health-check-id>
```

The platform's own checks of an instance are a different thing. They report whether the platform keeps the instance reachable, and you don't define them. See [Instance health checks](health-checks.md).

The machine your instance runs on probes its checks while the instance runs, and reports each check's `state`. See [How probes reach your instance](#how-probes-reach-your-instance) and [Read a check's state](#read-a-checks-state). Every field, default and limit is on the [Health check reference](../reference/health-checks.md).

## How probes reach your instance

The following diagram shows the path a probe takes.

```mermaid
flowchart LR
  accTitle: Path of a health check probe
  accDescr: The machine the instance runs on probes the instance from 169.254.169.254 over the instance's own network interface. Security groups and network ACLs sit on the path of client traffic only. The instance's own firewall sees both.
  machine["Machine the instance runs on<br/>source 169.254.169.254"] -->|probe| fw
  client["Your clients"] --> sg["Security groups<br/>network ACLs"] --> fw
  subgraph instance["Your instance"]
    fw["Guest firewall"] --> svc["Your service"]
  end
```

- **Probes come from `169.254.169.254`.** It's the same address for every instance, the address of the [metadata service](../reference/metadata-service.md). To let probes in, allow that one address in the instance's own firewall. To refuse them, block it there.
- **Security groups and network ACLs don't apply to probes.** The machine your instance runs on sends them over the instance's own network interface, as it answers metadata and DNS. You don't need a security group rule for them, and a rule can't block them.
- **A passing check doesn't mean your clients are admitted.** A check can be `HEALTHY` while a security group or network ACL still drops the traffic of your real clients. Check those rules separately. See [Security groups](../../network/traffic-control/security-groups.md).
- **The instance needs a route to `169.254.169.254`.** It gets one over DHCP from first boot, on the interface itself. If you configure the interface's network statically, or replace the image's network configuration, keep a route to `169.254.169.254` on the interface that holds the checked address. See [Guest environment](guest-environment.md#network-configuration).

## Before you begin

- An instance that isn't being terminated, and one of its private IPv4 addresses. Read it from the instance's `networkInterfaceAttachments`.
- The `compute.health_check.create` permission on the instance. The Owner role holds it; Viewer holds only `get` and `list`. See [Compute permissions](../../iam/permissions.md#computehealth_check).
- The `origin` CLI, version 5.0.0 or later, logged in, with a default project and zone. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region).
- The service listening on the address you check, and the instance's own firewall letting in `169.254.169.254` on its port.

## Create a health check

Give the address and port to probe. Every other option takes its default: without `--protocol`, the check is a `TCP` one. This one requests a path over HTTP:

```sh
origin compute create-health-check --instance <instance-id> \
  --ipv4-address <instance-ipv4-address> --port 8080 \
  --protocol HTTP --path /healthz
```

The output is the health check, every default filled in. The last segment of its `name` is its ID, which the commands below take. A check runs every 30 seconds unless you set `--interval 10s`, which detects a failure sooner and costs more. For every field, its default and allowed values, see [Fields](../reference/health-checks.md#fields); for every option, see [`create-health-check`](../reference/cli.md#create-health-check).

A create is refused with `BAD_REQUEST`, naming the field, when a value is outside what that field allows, or when `ipv4Address` isn't an IPv4 address of the instance. An instance holds at most 5 health checks, or up to 10 when support has raised the limit for your organization; one more is refused with `BAD_REQUEST` naming `quota`. See [Errors](../reference/health-checks.md#errors) and [Quota](../reference/health-checks.md#quota).

A create on an instance that is `SHUTTING_DOWN` or `TERMINATED` is refused with `CONFLICT`.

## List and read health checks

List an instance's health checks, oldest first. Name the instance's zone: a list doesn't use your default zone.

```sh
origin compute list-health-checks --instance <instance-id> --zone <zone>
```

Read one by its ID:

```sh
origin compute get-health-check --instance <instance-id> --health-check <health-check-id>
```

### Read a check's state

Each health check carries its `state` (`HEALTHY`, `UNHEALTHY` or `NO_DATA`) and `stateChangeTime`, when it came to that state. See [States](../reference/health-checks.md#states).

`NO_DATA` never means the service is down: a stopped instance's checks are `NO_DATA`, not `UNHEALTHY`. A result holds for about the check's interval plus a minute; after that the check is `NO_DATA` until the next result arrives.

The instance shows the same states in its `health.healthChecks`, beside the platform's own `health.checks`. Your checks never change the instance's `health.availability`.

### Read a check's history

A check's state over time is kept as two metrics, the seconds it was `HEALTHY` and the seconds it was `UNHEALTHY`, for 90 days. Query them with `origin observability query-time-series`, naming the check by its full name, `//compute.origincloudapis.eu/` followed by its `name`. With `--statistic RATE`, each data point is the share of its period the check was in that state, from `0` to `1`:

```sh
origin observability query-time-series \
  --resource "//compute.origincloudapis.eu/projects/<project-id>/zones/<zone>/instances/<instance-id>/healthChecks/<health-check-id>" \
  --metric compute.origincloudapis.eu/health_check/healthy_seconds \
  --metric compute.origincloudapis.eu/health_check/unhealthy_seconds \
  --since 1h --period 5m --statistic RATE
```

For the REST API's `QueryTimeSeries`, see [Query metrics](../../observability/query-metrics.md#query-metrics-with-the-rest-api).

What a period shows when it had `NO_DATA`:

- **Both values below `1` together:** for part of the period the check was probed but had no current result, for example while it was still deciding. A period with both at `0` had no result at all.
- **No data point:** no machine probed the check, for example while the instance was stopped.

A check's last state is never carried into a period without data. See [Metrics reference](../../observability/reference/metrics.md#computeorigincloudapiseuhealth_checkhealthy_seconds).

## Change a health check

Give the options to change; the others stay as they are.

```sh
origin compute update-health-check --instance <instance-id> --health-check <health-check-id> \
  --interval 10s
```

To set the path or the expected status back to its default, give `--path ""` or `--expected-status ""`; for a threshold, give `0`. For the others, give the default value itself: `--interval 30s`, `--timeout 5s` or `--protocol TCP`. Changing `--protocol` alone resets the path and the expected status to their defaults. A changed `--ipv4-address` is checked against the instance's addresses again.

## Delete a health check

A deleted health check can't be restored, so the command asks for `--yes`:

```sh
origin compute delete-health-check --instance <instance-id> --health-check <health-check-id> --yes
```

You don't need to delete an instance's health checks before you terminate it. They're deleted with the instance when it reaches `TERMINATED`.

## What a health check costs

A health check is billed per hour, by the second, for the time it exists while its instance is running. Its interval sets the price: a check every 10 seconds costs more than one every 30 seconds. While the instance is stopped, its checks aren't probed and cost nothing. When you change a check's interval, the other interval's price applies from that moment. The prices are on the [price list](../../pricing/reference/price-list-api.md#health_check), under the `health_check` family.

The health checks of a load balancer's target groups aren't billed per check: the load balancer's price includes them.

A check's [history](#read-a-checks-history) is included in its price, and a target-group check's in the load balancer's. Its two series aren't billed as ingested samples (`observability_ingested_sample`), and you can read them for as long as the platform keeps metrics. Each query of them is still an observability API request (`observability_api_request`).

## Use the REST API

In the REST API, a health check is a child of its instance, at `https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/healthChecks`. `POST` there creates one and `GET` lists them; `GET`, `PATCH` and `DELETE` of `/v1beta1/<name>` read, change and delete one. For example, to create the check above:

```sh
curl -sS -X POST \
  https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/healthChecks \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{"ipv4Address": "<instance-ipv4-address>", "port": 8080, "protocol": "HTTP", "path": "/healthz"}'
```

A `PATCH` names the fields it changes in `updateMask`, such as `?updateMask=interval`. A field you name and leave out of the body goes back to its default. See [Use the REST APIs](../../platform/access/api.md).

## Related

- [Health check reference](../reference/health-checks.md): every field, state, limit, metric and product key
- [Instance health checks](health-checks.md): the platform's own checks of an instance
- [Query metrics](../../observability/query-metrics.md): the query a check's history is read with
- [Security groups](../../network/traffic-control/security-groups.md): they don't apply to probes, and a passing check doesn't mean they admit your clients
- [Terminate an instance](terminate.md)
