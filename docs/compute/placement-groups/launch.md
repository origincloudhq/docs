---
id: placement-groups-launch
title: Launch instances into a placement group
description: Launch instances into a spread-hosts placement group with the compute REST API, so that no two of them run on the same host, and handle a launch the zone can't spread.
page_type: task
parent: placement-groups
nav_order: 20
tags: [compute, placement-groups, instances, api]
related: [placement-groups, placement-groups-manage, instances-launch]
last_reviewed: 2026-12-14
---

# Launch instances into a placement group

Name a placement group when you launch an instance, and the zone places the instance on a host that runs no other instance of the group. Do this for instances that must not fail together, such as the members of a cluster.

## Before you begin

- A placement group in the zone you launch in. See [Create and manage placement groups](manage.md).
- Everything a launch needs: an instance type, an image, a key pair and the `compute.instance.create` permission. See [Launch an instance](../instances/launch.md).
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

2. Repeat for each instance of the group. Each one lands on a host that holds no other instance of the group.

3. Read an instance to check its group. Its `placementGroup` field holds the group's full name. The group is fixed for the instance's life.

A `CreateInstance` request takes the same field as `instance.placementGroup`.

## Keep the group in a launch template

Set `placementGroup` in a launch template version's recipe, and every launch from that version joins the group. A template belongs to a project, not a zone, so a launch from it must be in the group's zone. A `placementGroup` in the launch request's `launchTemplateData` replaces the version's for that launch. See [Launch an instance from a launch template](../launch-templates/launch.md).

## How many instances a group holds

A spread-hosts group holds at most one running instance per host. A zone with three hosts that serve the instance type holds at most three instances of a group. The launch of a fourth is refused, never placed beside another instance of the group.

An instance counts against its host while it is placed there, whatever its state. A stopped instance holds no host, and a terminated one never holds one again.

## Stop, start and maintenance

The group's rule holds for the instance's whole life, not only its launch:

- **Start after a stop.** A stopped instance holds no host, so its start places it again, possibly on another host. The zone places it as it placed the launch: on a host that runs no other instance of the group. While it was stopped, other instances of the group may have taken the hosts left, so its start can be refused, as a launch would be.
- **Maintenance moves.** When Origin Cloud empties a host for maintenance, it moves each running instance to another host while it keeps running where it can, and otherwise stops it and starts it there, so the instance restarts. An instance of a group moves only to a host that runs no other instance of the group. When there is no such host, it stays where it is rather than share a host with another instance of the group. If another instance of the group takes the last such host while the instance is moving, the instance stays stopped instead; start it again once a host is free.

## If the launch is refused

- **`INSUFFICIENT_CAPACITY` naming the group**: no host is left that runs no instance of the group and has room for the type. The message reads "no host left that holds no member of placement group …". Terminate an instance of the group, or launch once the zone has more room. A start of a stopped instance of the group is refused the same way, and the instance stays stopped. See [`INSUFFICIENT_CAPACITY`](../../platform/reference/errors.md#insufficient_capacity).
- **`INSUFFICIENT_CAPACITY` without the group**: no host has room for the type at all, as for any launch. See [Launch an instance](../instances/launch.md#if-the-launch-is-refused).
- **`BAD_REQUEST` naming `placementGroup`**: the group isn't in the instance's project and zone, or doesn't exist.

## Related

- [Placement groups](index.md)
- [Create and manage placement groups](manage.md)
- [Launch an instance](../instances/launch.md)
