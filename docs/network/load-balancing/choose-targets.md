---
id: load-balancing-choose-targets
title: Choose targets by tags
nav_title: Targets
description: Choose a target group's targets with a tag selector, check which instances joined, take an instance out of service without cutting its connections, and replace instances one at a time.
page_type: task
parent: load-balancing
nav_order: 30
tags: [networking, load-balancing, api]
last_reviewed: 2026-12-10
---

# Choose targets by tags

A target group chooses its targets by tags. Its `targetSelector` is a set of instance tags, and every instance that carries all of them is a target. You don't register targets: tag an instance to add it, and remove the tag to take it out so its open connections can finish.

## Before you begin

- A target group with a `targetSelector`. See [Create an internet-facing network load balancer](create-internet-facing.md#create-the-target-group).
- The `origin` CLI, logged in, for the access token in the examples. See [Use the CLI](../../platform/access/cli.md).
- `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).

## Who is a target

The selector is a map of instance tag keys to values, 1 to 10 pairs, each checked like a tag. An instance is a target when all of these hold:

- It is in the target group's project.
- It carries every pair of the selector as an instance tag. Keys and values match exactly and are case-sensitive; there are no patterns.
- It has a network interface attached in the target group's VPC. If it has several interfaces in that VPC, its boot interface, the one with the lowest device index, is the target.

The instance's state doesn't matter. A `STOPPED` instance stays a target and its health shows `UNHEALTHY` or `UNAVAILABLE`, so stopping an instance doesn't drain it. Take it out first, as [below](#take-an-instance-out-of-service).

Every target receives traffic on the target group's `port`. The network service recomputes the targets every few seconds, so a newly tagged instance joins, and an untagged one leaves, within seconds. A target keeps its id for as long as the same interface stays a target.

> **Warning:** Anyone who can tag instances in the project, with `compute.instance.update`, can make an instance a target of the group, and so send it the network load balancer's traffic. Grant tagging only to principals you trust with that traffic, and choose selector keys that are reserved for this purpose, such as `lb:web`.

## Add an instance

1. Tag the instance with every pair of the group's selector. The update replaces all of the instance's tags, so send the ones it has too. Here the selector is `{"lb:web": "true"}`:

   ```sh
   curl -sS -X PATCH \
     "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>?updateMask=tags" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{"tags": {"origin:name": "web-1", "lb:web": "true"}}'
   ```

   With the CLI, `origin compute update-instance --instance <instance-id> --tag origin:name=web-1 --tag lb:web=true` does the same.

2. List the group's targets. The instance is there within a few seconds, with its `instance` and `networkInterface`:

   ```sh
   curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>/targets" \
     -H "$(origin id token --as-header --raw)"
   ```

   A new target receives connections once it passes its health check the healthy threshold's number of times in a row, at most `healthyThreshold` × `interval` + `timeout`, 35 seconds with the defaults. See [Configure health checks](health-checks.md#settings). It receives connections only from the network load balancer's part in its own zone; in a zone without a part, its health is `UNAVAILABLE`.

An instance launched from a launch template whose tags include the selector's pairs joins on its own. See [Create a launch template](../../compute/launch-templates/create.md).

A target group has at most 100 targets by default. Instances beyond the limit aren't added until there is room; nothing is refused.

## Take an instance out of service

1. Remove the selected tag from the instance, or change its value. Send the instance's other tags again:

   ```sh
   curl -sS -X PATCH \
     "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>?updateMask=tags" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{"tags": {"origin:name": "web-1"}}'
   ```

   The target stops receiving new connections within seconds: the network service notices the change, and the hosts stop sending new connections within about 5 seconds after that. Its established connections continue, and its health shows `DRAINING`, until the target group's deregistration delay ends; then they are closed.

2. Wait for the deregistration delay, 300 seconds unless you changed it, before you stop, replace or delete the instance.

An instance leaves in the same way, with the same draining, when the selector changes so it no longer matches, when its interface is detached or moved out of the VPC, and when it is deleted or terminated. In the last cases you can't wait first, so take an instance out before you do them.

Draining applies while a listener forwards to the group. A delay of `0s` drains nothing: the target's connections close at once.

## Change the selector

Change which instances are targets with `updateMask=targetSelector`. The new selector replaces the old one, and can't be empty:

```sh
curl -sS -X PATCH \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>?updateMask=targetSelector" \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{"targetSelector": {"lb:web": "blue"}}'
```

Instances that match the new selector join, and the ones that no longer match drain out, within seconds. This needs `network.target_group.update`.

## Change the deregistration delay

Set the delay to how long your longest connections should be allowed to finish, from 0 to 3600 seconds. With `0s`, a target that leaves has its connections closed at once.

```sh
curl -sS -X PATCH \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>?updateMask=deregistrationDelay" \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{"deregistrationDelay": "60s"}'
```

The new delay applies to targets that leave from then on.

## Replace instances one at a time

To update the instances behind a network load balancer without an interruption:

1. Launch a new instance with the selector's tags.
2. Wait until its target is `HEALTHY`.
3. Remove the tag from an old instance, wait for the deregistration delay, then terminate it.
4. Repeat for each old instance.

Keep at least one healthy target in every zone of the network load balancer while you do this; a zone without one is left out of the DNS name until a target there is healthy again, and if no zone has one, the name answers with every zone's address and connections time out.

To send all new connections to another set of instances at once, tag them for a second target group of the same protocol, and point the listener at it. The old group's targets aren't drained by this, so prefer the steps above for long-lived connections:

```sh
curl -sS -X PATCH \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>/listeners/<listener-id>?updateMask=targetGroup" \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{"targetGroup": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/targetGroups/<new-target-group-id>"}'
```

## Related

- [How a network load balancer works](how-it-works.md#target-groups-and-targets)
- [Configure health checks](health-checks.md)
- [Network load balancer reference](reference.md)
- [Tags](../../platform/tags.md)
