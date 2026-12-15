---
id: load-balancing-monitor
title: Monitor a network load balancer
nav_title: Monitor
description: Read a network load balancer's connections, bytes, refused connections and targets' health over time, per load balancer, listener, target group or target.
page_type: task
parent: load-balancing
nav_order: 70
tags: [networking, load-balancing, observability, metrics, api]
last_reviewed: 2026-12-15
---

# Monitor a network load balancer

The platform counts what each network load balancer does: the connections it places on each target, the bytes each way, the connections it couldn't place, and each target's health. You read these counters with the Observability metrics API, for the network load balancer as a whole, one listener, one target group or one target. They cost nothing extra: they're included in the network load balancer's hourly price.

## How the counters add up

The platform counts each target's traffic through each listener separately. When you ask for a listener, a target group or the network load balancer, it adds up the counts of the targets under it. So the counts of a group's targets add up to the group's count, and the counts of a network load balancer's listeners add up to its own.

```mermaid
flowchart LR
  accTitle: How a network load balancer's counters add up
  accDescr: Each target's traffic through each listener is counted on its own. A listener's count is the sum over the targets it forwards to. A target's count is the sum over the listeners that forward to it. A target group's count is the sum over its targets, and the network load balancer's the sum over its listeners. A listener's refused connections count for the listener and the network load balancer only.
  c1["Target A via listener 443"] --> tA[Target A]
  c2["Target B via listener 443"] --> tB[Target B]
  c1 --> l443[Listener 443]
  c2 --> l443
  r["Refused on listener 443"] --> l443
  tA --> tg[Target group]
  tB --> tg
  l443 --> lb[Network load balancer]
```

A connection is counted once, where a target receives it. A refused connection has no target, so it counts for its listener and the network load balancer, never for a target group or a target. A target's health is the same for every listener, so it counts for the target and its target group only.

## The metrics

Each metric is named by the resource it describes: `network.origincloudapis.eu/network_load_balancer/…` for the load balancer's traffic, `network.origincloudapis.eu/target/…` for a target's health. A metric is also asked for on the related resources the table lists.

| Metric | Unit | `RATE` reads as, in its unit | Ask for it on |
|---|---|---|---|
| `network.origincloudapis.eu/network_load_balancer/new_connections` | `connections` | `connections/s`: new connections per second. | Network load balancer, listener, target group, target |
| `network.origincloudapis.eu/network_load_balancer/connection_seconds` | `seconds` | `connections`: the average number of connections open at once. | Network load balancer, listener, target group, target |
| `network.origincloudapis.eu/network_load_balancer/received_bytes` | `bytes` | `bytes/s`: bytes per second from clients to targets. | Network load balancer, listener, target group, target |
| `network.origincloudapis.eu/network_load_balancer/transmitted_bytes` | `bytes` | `bytes/s`: bytes per second from targets to clients. | Network load balancer, listener, target group, target |
| `network.origincloudapis.eu/network_load_balancer/refused_connections` | `connections` | `connections/s`: new connections per second that no healthy target could take. | Network load balancer, listener |
| `network.origincloudapis.eu/target/healthy_seconds` | `seconds` | `targets`: the average number of healthy targets. On a target group, how many of its targets were healthy; on a single target, from `0` to `1`, the share of the period it was healthy. | Target group, target |
| `network.origincloudapis.eu/target/unhealthy_seconds` | `seconds` | `targets`: the same, for unhealthy. | Target group, target |

A metric asked for on a resource it isn't listed for is refused with `INVALID_ARGUMENT`. Each metric is described in the [Metrics reference](../../observability/reference/metrics.md#networkorigincloudapiseunetwork_load_balancernew_connections).

A draining target's connections and bytes keep counting until its deregistration delay ends. Its health counts for neither health metric while it drains, nor while its health is still being decided.

## Before you begin

- A network load balancer with a listener and a target group. See [Create an internet-facing network load balancer](create-internet-facing.md).
- `observability.metric.get` on the resource you ask for, such as the Viewer role on the project. See [Roles](../../iam/roles.md).
- The full name of that resource: `//network.origincloudapis.eu/` followed by its `name`.

| Resource | Full name |
|---|---|
| Network load balancer | `//network.origincloudapis.eu/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>` |
| Listener | `//network.origincloudapis.eu/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>/listeners/<listener-id>` |
| Target group | `//network.origincloudapis.eu/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>` |
| Target | `//network.origincloudapis.eu/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>/targets/<target-id>` |

## Query a metric

Send a `GET` request to the `timeSeries:query` method of the project that holds the network load balancer. This example asks for the network load balancer's new connections per second, in 5-minute periods, over an hour:

```sh
curl -sS -G \
  "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:query" \
  -H "$(origin id token --as-header --raw)" \
  --data-urlencode "resources=//network.origincloudapis.eu/projects/<project-id>/regions/eu-central1/networkLoadBalancers/<network-load-balancer-id>" \
  --data-urlencode "metrics=network.origincloudapis.eu/network_load_balancer/new_connections" \
  --data-urlencode "startTime=2026-12-09T10:00:00Z" \
  --data-urlencode "endTime=2026-12-09T11:00:00Z" \
  --data-urlencode "period=300s" \
  --data-urlencode "statistic=RATE"
```

The response has one series per resource and metric, each point the `RATE` over the period that ends at its `endTime`. Every field is described in [Query metrics](../../observability/query-metrics.md).

## Recipes

**Connection rate.** Ask the network load balancer for `network.origincloudapis.eu/network_load_balancer/new_connections` with `RATE`, as above. With `INCREASE`, each point is the number of new connections in the period. For one port, ask its listener instead.

**Spread across targets.** List the target group's targets with `ListTargets` (`GET https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>/targets`), then ask for `network.origincloudapis.eu/network_load_balancer/new_connections` or `network.origincloudapis.eu/network_load_balancer/connection_seconds` with `RATE` in one query naming the target group and each of its targets in `resources`, up to 20 in all. The response has one series per resource, in the order you named them, and the targets' values add up to the target group's. A target far below the others may be failing its health check or have joined the group recently.

**Healthy targets.** Ask the target group for `network.origincloudapis.eu/target/healthy_seconds` with `RATE`: each point is the average number of healthy targets in the period, such as `2` with two healthy targets and `1.5` when one of them was unhealthy for half the period. Ask for `network.origincloudapis.eu/target/unhealthy_seconds` beside it. For one target, the `RATE` is the share of the period it was healthy, from `0` to `1`; name the target group and its targets together in `resources` to see which target was unhealthy when.

**Refused connections.** Ask the network load balancer, or a listener, for `network.origincloudapis.eu/network_load_balancer/refused_connections` with `INCREASE`. A non-zero point means clients connected while no target of the listener's target group was healthy. Compare it with the target group's healthy targets over the same window, in the same query: name the listener and the target group in `resources`, and ask for `network.origincloudapis.eu/network_load_balancer/refused_connections` and `network.origincloudapis.eu/target/healthy_seconds`. Each metric is answered for the resource it applies to. Use one statistic for both, `RATE` or `INCREASE`. See [Troubleshoot network load balancers](troubleshooting.md).

## Related

- [Metrics reference](../../observability/reference/metrics.md)
- [Configure health checks](health-checks.md)
- [How a network load balancer works](how-it-works.md)
