---
id: container-instances
title: Container instances
description: A container instance is an instance that runs a container and nothing else. Learn what it's for, what it costs and which tasks to start with.
page_type: overview
parent: home
nav_order: 15
tags: [overview, compute, instances, images]
related: [instances, images-image-families, reference-container-configuration]
last_reviewed: 2026-12-26
---

# Container instances

A container instance is an instance that runs a container. You launch it from the image family `origin-linux-13-container` and name a container image instead of a key pair. The instance pulls the image, starts the container and keeps it running. There is no operating system for you to set up, patch or log in to.

It's an instance like any other in every other respect: it has an instance type, a network interface with security groups, and volumes, and you stop, start and terminate it with the same commands.

The following diagram shows what goes into a container instance.

```mermaid
flowchart LR
  accTitle: Parts of a container instance
  accDescr: A container configuration names an image in a registry, and optionally secrets, files in a bucket and data volumes. The container instance pulls the image, reads the secrets and files with its service account, mounts the volumes and runs the container.
  cfg[Container configuration] -->|given at launch| inst[Container instance]
  reg[Container registry] -->|image| inst
  sec[Secret Manager] -->|secrets| inst
  bkt[Bucket] -->|configuration files| inst
  vol[(Data volume)] ---|mounted| inst
  inst --> ctr[Your container]
```

The container configuration names the image, and optionally the secrets, the files from a bucket and the data volumes the container uses. The instance reads secrets and files with its service account.

## Key concepts

**A container on the instance's network**  
The container shares the instance's network, so it listens on the instance's addresses directly. See [Network](how-it-works.md#network).

**Sidecar containers**  
Up to four small helpers that run beside the main container for as long as it does, such as a proxy it sends its requests through. See [Sidecar containers](how-it-works.md#sidecar-containers).

**Immutable**  
The operating system is read-only and has no shell, no SSH and no package manager. You update by replacing the instance. See [An immutable operating system](how-it-works.md#an-immutable-operating-system).

**What survives**  
Only data on a volume you attach outlives the container. See [What survives what](how-it-works.md#what-survives-what).

**Container configuration**  
What the container runs and with which settings, fixed for the instance's life. See [Container configuration](../reference/container-configuration.md).

## What you can do

- [Launch a container instance](launch.md)
- [Give a container secrets](secrets.md)
- [Keep a container's configuration in a bucket](bucket-configuration.md)
- [Pull from a private registry](private-registry.md)
- [Attach and move a data volume](data-volume.md)
- [Update a container instance by replacing it](replace.md)

## When to use a container instance

Use one when a single container is the whole job of a machine: a web service, a worker, a database you operate, or a batch job that ends.

Use something else when you need:

- **Several services on one machine, scheduling or rolling updates.** A container instance does one job and isn't an orchestrator. Launch one instance per service, or run a Kubernetes cluster on your instances; see [Kubernetes networking](../../network/kubernetes/index.md).
- **A shell, your own packages or an agent on the machine.** Launch [an instance](../instances/launch.md) from another image family and run the container there yourself.

## Tools

You launch a container instance with the `origin` CLI, the REST API or Terraform. The CLI takes `imageConfig`, the field that holds the container configuration, from version 7.2.0; older versions refuse it. The console doesn't take it. Everything else about the instance, such as stopping it or attaching a volume, works as for any instance.

## Pricing

A container instance is billed as a normal instance, with no surcharge:

- **Compute**: its instance type, while it is `RUNNING`.
- **Storage**: its boot volume, at the size you launch it with, and every data volume, for as long as they exist.
- **Network**: a public IPv4 address and VPC traffic, as for any instance. Pulling an image, like reading secrets, is traffic of the instance.

Reads of secrets are billed by Secret Manager. For prices, see [Pricing](../../pricing/index.md).

## Limits and quotas

A container instance counts against the same instance, vCPU and storage quotas as any instance. See [Limits](../../platform/reference/limits.md#compute). For the limits of the configuration itself, see [Container configuration](../reference/container-configuration.md#limits).

## Related

- [How container instances work](how-it-works.md)
- [Image families](../images/image-families.md#configuration-schemas) – how a family declares what a launch configures
- [Troubleshoot Compute](../troubleshooting/index.md#a-container-instance-is-running-but-its-container-isnt)
