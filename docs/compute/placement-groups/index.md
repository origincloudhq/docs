---
id: placement-groups
title: Placement groups
description: A placement group tells the platform how the instances in it relate to each other. Learn what a spread-hosts group is and what you can do with one today.
page_type: overview
parent: home
nav_order: 47
tags: [overview, compute, placement-groups]
last_reviewed: 2026-12-13
---

# Placement groups

A placement group is a resource in a project and a zone that says how the instances in it are placed relative to each other. Its strategy is the rule. A group spreads instances over the zone's physical hosts, so the failure of one host stops at most one of them.

You name the group when you launch an instance. The zone then places the instance on a host that runs no other instance of the group, or refuses the launch. It never places it beside another instance of the group. The rule holds when a stopped instance is started again and when Origin Cloud moves an instance off a host for maintenance. See [Stop, start and maintenance](launch.md#stop-start-and-maintenance).

The following diagram shows a spread-hosts group with three instances.

```mermaid
flowchart TB
  accTitle: A spread-hosts placement group
  accDescr: Three instances of one spread-hosts group run on three different hosts of a zone, so losing any one host stops only one of them.
  subgraph zone[Zone]
    subgraph h1[Host 1]
      a[Instance A]
    end
    subgraph h2[Host 2]
      b[Instance B]
    end
    subgraph h3[Host 3]
      c[Instance C]
    end
  end
  g[Placement group, SPREAD_HOSTS] -.-> a
  g -.-> b
  g -.-> c
```

## Key concepts

**Strategy**  
The rule a group places its instances by. You choose it when you create the group and can't change it afterwards. The one strategy is `SPREAD_HOSTS`: no two instances of the group on the same host.

**Zone**  
A placement group belongs to one zone of a project, as an instance does. Its name is `projects/<project-id>/zones/<zone>/placementGroups/<placement-group-id>`, and only instances in that zone can be placed by it.

**Members and the size of a group**  
An instance launched into a group is a member of it for the instance's life. A spread-hosts group holds at most one placed member per host, so it holds at most as many as the zone has hosts for the instance type. In a zone with three such hosts, the fourth launch into a group is refused with `INSUFFICIENT_CAPACITY`, naming the group.

**Name and tags**  
The platform assigns a group's id. Give it a name with the `origin:name` tag. Tags are the only thing about a group you can change. See [Tags](../../platform/tags.md).

## What you can do

- [Create and manage placement groups](manage.md): create, list, read, change tags and delete, with the compute REST API
- [Launch instances into a placement group](launch.md): spread instances over the zone's hosts, from a request or a launch template

A group with a member that isn't terminated can't be deleted. A project that still holds a placement group can't be deleted. Delete its groups first.

## Related

- [When the machine under an instance fails](../instances/host-failure.md)
- [Launch an instance](../instances/launch.md)
