---
id: placement-groups-launch
title: Launch instances into a placement group
description: Launch instances into a spread-hosts placement group with the compute REST API, so that they run on different hosts wherever the zone has room, and learn when two of them share one.
page_type: task
parent: placement-groups
nav_order: 20
tags: [compute, placement-groups, instances, api]
related: [placement-groups, placement-groups-manage, instances-launch]
last_reviewed: 2026-12-26
---

# Launch instances into a placement group

Name a placement group when you launch an instance, and the zone places the instance on a host that runs no other instance of the group, if one has room. Do this for instances that shouldn't fail together, such as the members of a cluster.

## Before you begin

- A placement group in the zone you launch in. See [Create and manage placement groups](manage.md).
- Everything a launch needs: an instance type, an image, a key pair and the `compute.instance.launch` permission. See [Launch an instance](../instances/launch.md).
- An access token for the REST API, such as `origin id token --raw`. See [Use the API](../../platform/access/api.md).

## Launch an instance into a group

1. Add the group's full name as `placementGroup` to the recipe you launch:

   ```sh
   curl -s -X POST \
     "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances:launch" \
     -H "Authorization: Bearer $(origin id token --raw)" \
     -H "Content-Type: application/json" \
     -d '{
       "launchTemplateData": {
         "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
         "imageFamily": "//compute.origincloudapis.eu/imageFamilies/<family>",
         "keyPair": "//compute.origincloudapis.eu/projects/<project-id>/keyPairs/<key-pair-id>",
         "tags": {"origin:name": "db-1"},
         "placementGroup": "//compute.origincloudapis.eu/projects/<project-id>/zones/<zone>/placementGroups/<placement-group-id>"
       }
     }'
   ```

   The group must be in the instance's project and zone. A group of another project or zone is refused with `BAD_REQUEST` naming `launchTemplateData.placementGroup`, and so is one that doesn't exist.

2. Repeat for each instance of the group. Each one lands on a host that holds no other instance of the group, as long as one has room.

3. Read an instance to check its group. Its `placementGroup` field holds the group's full name. The group is fixed for the instance's life.

A `CreateInstance` request takes the same field as `instance.placementGroup`.

## Keep the group in a launch template

Set `placementGroup` in a launch template version's recipe, and every launch from that version joins the group. A template belongs to a project, not a zone, so a launch from it must be in the group's zone. A `placementGroup` in the launch request's `launchTemplateData` replaces the version's for that launch. See [Launch an instance from a launch template](../launch-templates/launch.md).

## When instances of a group share a host

The zone looks at the hosts with room for the instance and picks one that runs the fewest other instances of the group. Two instances of the group share a host only when every host without one is full or out of service. In a zone with three hosts that serve the instance type, the fourth instance of a group always shares one.

They don't have to stay together: see [How instances are moved apart again](#how-instances-are-moved-apart-again).

A launch isn't refused because of the group, and the instance doesn't show that it shares a host. If your workload needs a majority of its members to survive, plan for the failure of a host that carries two of them.

An instance counts against its host while it is placed there, whatever its state. A stopped instance holds no host, and a terminated one never holds one again.

## Stop, start and maintenance

The group places the instance for its whole life, not only at its launch:

- **Start after a stop.** A stopped instance holds no host, so its start places it again, possibly on another host. The zone places it as it placed the launch: away from the group's other instances if a host allows it. While it was stopped, others of the group may have taken the hosts left, so it can come back beside one of them.
- **Maintenance moves.** When Origin Cloud empties a host for maintenance, it moves each running instance to another host while it keeps running where it can, and otherwise stops it and starts it there, so the instance restarts. An instance of a group moves to a host that runs no other instance of the group if one has room, and otherwise beside another. So during maintenance two instances of a group can share a host.

## How instances are moved apart again

Every few minutes, Origin Cloud looks for running instances of a group that share a host. If a host without an instance of the group has room, it moves one of them there, normally the one created last. This happens after maintenance, for example, once the emptied host is back in service.

The move is a live migration: the instance keeps running and isn't restarted. Its memory is copied to the other host, and the guest pauses only briefly at the end. In the API it stays `RUNNING`, with the same volumes, interface and addresses. If the move fails, the instance keeps running where it is, and Origin Cloud may try again later.

Instances are moved one at a time in a zone, and not while a host is being emptied for maintenance, so a group can take a while to spread out again. Two instances stay together when:

- no host without an instance of the group has room
- neither of them can move while it runs, for example because each has a local disk; Origin Cloud never restarts an instance to spread a group

A stopped instance isn't moved. Its next start places it.

## If the launch is refused

- **`INSUFFICIENT_CAPACITY`**: no host has room for the type at all, as for any launch. The group is never the reason. See [Launch an instance](../instances/launch.md#if-the-launch-is-refused).
- **`BAD_REQUEST` naming `placementGroup`**: the group isn't in the instance's project and zone, or doesn't exist.

## Related

- [Placement groups](index.md)
- [Create and manage placement groups](manage.md)
- [Launch an instance](../instances/launch.md)
