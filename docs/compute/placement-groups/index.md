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

> **Not yet available:** launching an instance into a placement group. Today you can create, view, tag and delete groups. Until launches can name a group, the platform places each instance on its own, and two instances can land on the same host.

The following diagram shows what a spread-hosts group will guarantee once instances can be launched into it.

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

**Name and tags**  
The platform assigns a group's id. Give it a name with the `origin:name` tag. Tags are the only thing about a group you can change. See [Tags](../../platform/tags.md).

## What you can do

- [Create and manage placement groups](manage.md): create, list, read, change tags and delete, with the compute REST API

A project that still holds a placement group can't be deleted. Delete its groups first.

## Related

- [When the machine under an instance fails](../instances/host-failure.md)
- [Launch an instance](../instances/launch.md)
