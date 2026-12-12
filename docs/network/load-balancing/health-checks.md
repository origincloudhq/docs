---
id: load-balancing-health-checks
title: Configure health checks
nav_title: Health checks
description: Choose a TCP or HTTP health check for a target group, tune its interval and thresholds, and read why a target is healthy or not.
page_type: task
parent: load-balancing
nav_order: 40
tags: [networking, load-balancing, api]
last_reviewed: 2026-12-10
---

# Configure health checks

A target group's health check decides which targets receive new connections. Each target is checked on the host its instance runs on, from the address `169.254.169.254`. A target that fails the check `unhealthyThreshold` times in a row stops receiving new connections, and one that passes `healthyThreshold` times in a row receives them again.

## Before you begin

- A target group. See [Create an internet-facing network load balancer](create-internet-facing.md#create-the-target-group).
- The `origin` CLI, logged in, for the access token in the examples. See [Use the CLI](../../platform/access/cli.md).
- `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).

## Choose a check

| Check | Passes when | Use for |
|---|---|---|
| `TCP` (default) | A TCP connection to the port is established. | Any TCP service; proves the port is open. |
| `HTTP` | An HTTP `GET` of `path` on the port answers with a status in `expectedStatus`. | Services that can say whether they're ready, such as an endpoint that checks the service's own dependencies. |

A UDP target group is checked over TCP or HTTP as well; there is no UDP check. Give the service a TCP port or an HTTP endpoint that answers while it's healthy, and set the check's `port` to it.

An HTTP check sends `User-Agent: OriginCloud-HealthCheck/1.0`, so you can tell checks apart in your access log. It's plain HTTP, not HTTPS: for a target that serves only TLS, use a TCP check or an HTTP endpoint on another port.

## Settings

| Field | Default | Range |
|---|---|---|
| `protocol` | `TCP` | `TCP`, `HTTP` |
| `port` | The port the target receives traffic on | 1 to 65535 |
| `path` | `/` | HTTP only. Starts with `/`, up to 1024 printable ASCII characters, no spaces |
| `expectedStatus` | `200-399` | HTTP only. One status (`200`) or a range (`200-299`), from 200 to 599 |
| `interval` | `10s` | `10s` or `30s` |
| `timeout` | `5s` | Whole seconds, from 2 seconds to less than `interval` |
| `healthyThreshold` | 3 | 2 to 10 |
| `unhealthyThreshold` | 3 | 2 to 10 |

A failing target stops receiving new connections at most `unhealthyThreshold` × `interval` + `timeout` after it starts failing, 35 seconds with the defaults: its first failing check can come up to one `interval` later, and its last one can take the whole `timeout` before it counts as failed. Its established connections continue. A target that passes again receives new connections at most `healthyThreshold` × `interval` + `timeout` after it recovers, also 35 seconds with the defaults.

A target's `health` in the API shows the change within a few seconds of the host acting on it. Its host doesn't wait for the API: new connections follow the checks, not the `health` you read.

## Change a target group's check

Send the whole check you want: `healthCheck` replaces the check, and every field you leave out takes its default.

```sh
curl -sS -X PATCH \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>?updateMask=healthCheck" \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{
    "healthCheck": {
      "protocol": "HTTP",
      "port": 8080,
      "path": "/healthz",
      "expectedStatus": "200",
      "interval": "10s",
      "timeout": "3s",
      "healthyThreshold": 2,
      "unhealthyThreshold": 3
    }
  }'
```

A value out of its range is refused with `INVALID_ARGUMENT`, naming the field. The new check applies within a few seconds; targets keep their current health until it decides otherwise.

## Read a target's health

List the target group's targets:

```sh
curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>/targets" \
  -H "$(origin id token --as-header --raw)"
```

Each target's `health` has a `state`, a `reason` in words and the `observeTime` of the last check:

| `state` | Meaning |
|---|---|
| `UNUSED` | No listener forwards to the target group, so the target isn't checked. |
| `INITIAL` | The first checks are still running. |
| `HEALTHY` | The target passes its checks and receives new connections. |
| `UNHEALTHY` | The target fails its checks and receives no new connections. |
| `DRAINING` | The instance left the group, for example because its tag was removed; its established connections continue until the deregistration delay ends. |
| `UNAVAILABLE` | The target's health isn't known, for example because its zone has no part of the network load balancer or its host doesn't report. |

## Related

- [How a network load balancer works](how-it-works.md#health-checks)
- [What targets must admit](how-it-works.md#what-targets-must-admit)
- [Troubleshoot network load balancers](troubleshooting.md)
