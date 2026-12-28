---
id: instances
title: Instances
description: An instance is a virtual machine on Origin Cloud. Find its lifecycle, types, health checks, failure behavior and the tasks to launch and manage one.
page_type: overview
parent: home
nav_order: 10
tags: [overview, compute, instances]
last_reviewed: 2026-12-26
---

# Instances

An instance is a virtual machine. It boots from an image, runs with the vCPU and memory of its instance type, and keeps its identity, addresses and volumes for its whole life, across stops and starts. You decide when it runs. The platform reports both what was asked for or confirmed (`state`) and what it can observe (`health`).

The following diagram shows the main path through an instance's life.

```mermaid
stateDiagram-v2
  accTitle: Instance lifecycle overview
  accDescr: A launched instance starts INITIALIZING, moves through PENDING to RUNNING, can be stopped and started again, and ends TERMINATED after SHUTTING_DOWN.
  [*] --> INITIALIZING: launch
  INITIALIZING --> PENDING
  PENDING --> RUNNING
  RUNNING --> STOPPING: stop
  STOPPING --> STOPPED
  STOPPED --> PENDING: start
  RUNNING --> SHUTTING_DOWN: terminate
  STOPPED --> SHUTTING_DOWN: terminate
  SHUTTING_DOWN --> TERMINATED
  TERMINATED --> [*]
```

The full set of eight statuses, including `FAILED`, is on [Instance lifecycle](lifecycle.md).

## Key concepts

**Lifecycle**  
The eight statuses an instance moves through, which ones resolve on their own, and which ones you're billed for. See [Instance lifecycle](lifecycle.md).

**Instance type**  
The size of an instance: its vCPU count and memory, from a catalog of types. See [Instance types](instance-types.md).


**Health checks**  
What the platform observes about a running instance, separate from its status, and whether a problem is the platform's or yours. See [Instance health checks](health-checks.md).

**Service health checks**  
Checks you define on an instance, each probing a TCP or HTTP service on one of its IPv4 addresses. See [Define a health check for a service on an instance](service-health-checks.md).

**Machine failure**  
What happens to an instance when the physical machine under it fails or is taken out of service. See [When the machine under an instance fails](host-failure.md).

**Guest environment**  
What the platform sets up inside the guest: the login user, time synchronization and machine identity. See [Guest environment](guest-environment.md).

## What you can do

- [Launch an instance](launch.md)
- [Configure an instance at launch with user-data](user-data.md): install software or run a script at first boot, read it back, and change it while stopped
- [Read an instance's serial output](serial-output.md): see its boot loader's, kernel's and cloud-init's output when it doesn't boot or can't be reached
- [Stop and start an instance](stop-start.md)
- [Choose what a guest shutdown does](shutdown-behavior.md): stop the instance, or terminate it
- [Change an instance's type](change-type.md)
- [Run an instance as a service account](service-account.md)
- [Define a health check for a service on an instance](service-health-checks.md)
- [Terminate an instance](terminate.md)

## Limits and quotas

Launching an instance counts against your instance-count and vCPU quotas, at both the organization and the project level. An instance holds at most 5 health checks, or up to 10 when support raises the limit. See [Limits](../../platform/reference/limits.md#compute).

## Related

- [Container instances](../container-instances/index.md) – instances that run a container and nothing else
- [Instance storage](../instance-storage/index.md) – the root disk and extra volumes
- [Images](../images/index.md) – what an instance boots from
- [Key pairs](../key-pairs/index.md) – how you log in
- [Security groups](../../network/traffic-control/security-groups.md) – what traffic reaches an instance
- [`origin compute` commands](../reference/cli.md)
