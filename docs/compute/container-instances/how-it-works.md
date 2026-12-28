---
id: container-instances-how-it-works
title: How container instances work
nav_title: How they work
description: How a container instance starts and restarts its container, how the container uses the network, and which data survives a restart, a stop or a replacement.
page_type: concept
parent: container-instances
nav_order: 10
tags: [compute, instances, networking, volumes]
related: [container-instances-replace, instances-lifecycle, reference-container-configuration]
last_reviewed: 2026-12-26
---

# How container instances work

A container instance runs the container named in the configuration given at launch. The container starts afresh from its image every time, on an operating system that can't be changed. Data that has to last belongs on a volume.

## From launch to a running container

The following diagram shows what the instance does after it boots.

```mermaid
flowchart TD
  accTitle: How a container instance starts its container
  accDescr: The instance reads its configuration, waits until every volume is attached and mounts them, pulls the image, reads secrets and bucket files, and starts the container. When the container exits, the restart policy decides whether secrets and files are read again and the container is started again, or the instance powers off.
  cfg[Read the configuration] --> vol[Wait for every volume, mount them]
  vol --> pull[Pull the image]
  pull --> fetch[Read secrets and bucket files]
  fetch --> run[Run the container]
  run -->|exits| policy{Restart policy}
  policy -->|restart, after a delay| fetch
  policy -->|don't restart| off[Power the instance off]
```

1. **Read the configuration.** It's the one given at launch.
2. **Wait for the volumes.** The container doesn't start before every volume in `volumeMounts` is attached. There is no time limit. A blank volume gets an ext4 file system.
3. **Pull the image.** The instance pulls over HTTPS only, and needs a `linux/amd64` build of the image.
4. **Read secrets and bucket files**, with the instance's service account.
5. **Start the container.**

The first three steps run once per boot. Steps 4 and 5 run at every start of the container, restarts included. If a pull, a read or a start fails, the instance tries again, with the same growing delay as a [restart](#restarts).

An instance reads `RUNNING` as soon as its virtual machine runs. That doesn't say that the container does. To know whether your service answers, define a [health check](../instances/service-health-checks.md) for it.

## Network

The container has no network of its own. It uses the instance's, so a program that listens on port 80 listens on port 80 of the instance's addresses. There are no port mappings to configure.

- **Who reaches the container** is decided by the security groups of the instance's network interface, as for any instance. See [Security groups](../../network/traffic-control/security-groups.md).
- **The instance needs a way out.** It pulls the image and reads secrets over the internet: it needs a public address, or a NAT gateway for its subnet, and a security group that lets the traffic out. Bucket files can also come through a [gateway endpoint](../../network/gateway-endpoints/index.md).
- **The container reaches the [metadata service](../reference/metadata-service.md)**, and with it the credentials of the instance's service account. Give the service account only the roles the container may have.

## An immutable operating system

The instance runs Origin Linux 13 reduced to what starts a container. Its root file system is read-only, and its content is verified as it's read.

There is no shell, no SSH, no package manager and no cloud-init. That's why a launch with a key pair, a login user or user data is refused. Nobody can log in, and no command can be run on the instance or in its container from outside.

Nothing updates in place, neither the operating system nor the container. A newer image of the family, a newer container image or a changed setting all take effect in the same way: you launch a new instance and terminate the old one. See [Update a container instance by replacing it](replace.md).

Origin Cloud releases a new operating system image when one of its packages changes, and at least every 30 days. A running instance keeps the image it was launched from, so replace your instances regularly to get security fixes.

## The container's sandbox

The container has its own processes and file system. It runs with a container runtime's usual default capabilities and system call filter. It can't be privileged, and it gets no extra capabilities or devices. Running as root in the container is allowed. The boundary to other customers is the virtual machine, as for any instance.

## Restarts

`restartPolicy` decides what happens when the container exits:

| `restartPolicy` | Exit code 0 | Any other exit code |
|---|---|---|
| `ALWAYS`, the default | Restart | Restart |
| `ON_FAILURE` | Power the instance off | Restart |
| `NEVER` | Power the instance off | Power the instance off |

The delay before a restart starts at one second and doubles up to five minutes. It's back at one second once the container has run for ten minutes.

When the instance powers itself off, its `shutdownBehavior` decides whether it is stopped or terminated. A job that runs once and leaves nothing behind is a container instance with `restartPolicy` `NEVER` and `shutdownBehavior` `TERMINATE`. See [Choose what a guest shutdown does](../instances/shutdown-behavior.md).

When you stop or terminate a running instance, the container's program gets `SIGTERM` and has 30 seconds to end before it's killed.

## Sidecar containers

A sidecar is a helper that the main container needs for as long as it runs: a proxy that adds credentials to its requests, or an exporter for its metrics. The configuration names up to four in [`sidecars`](../reference/container-configuration.md#sidecars), each with an image and settings of its own. The list is fixed at launch, like the rest of the configuration.

The following diagram shows the order in which an instance with two sidecars starts and stops its containers.

```mermaid
flowchart LR
  accTitle: Start and stop order of sidecars
  accDescr: The first sidecar starts, then the second, then the main container. When the instance stops, the main container stops first, then the second sidecar, then the first.
  subgraph start [Start]
    a1[Sidecar 1] --> b1[Sidecar 2] --> m1[Main container]
  end
  subgraph stop [Stop]
    m2[Main container] --> b2[Sidecar 2] --> a2[Sidecar 1]
  end
  start --> stop
```

- **Start.** Sidecars start in the list's order, each once the one before it runs, and the main container after the last one. A container counts as running once its program was started, not once it answers, so let the main program retry its first requests to a sidecar. A sidecar that can't start, for example because its image can't be pulled, is tried again with the delays of a [restart](#restarts), and holds back the containers after it.
- **Restart.** A sidecar is restarted whenever it exits, whatever its exit code and the `restartPolicy`, with the same delays. No container's restart affects another. Once the main container has started, a sidecar that fails doesn't stop it.
- **Stop.** The main container ends first, with its 30 seconds, while the sidecars still run. Then the sidecars get `SIGTERM` in reverse order. All of them together have 15 seconds before they're killed. The same happens when the main container ends for good, before the instance powers off.
- **Shared.** All containers use the instance's network and reach each other on `localhost`, so each needs ports of its own. They also share the instance's service account and its processors and memory.
- **Not shared.** Each container has its own files and processes. A sidecar can't mount a volume.

### Coming from a Kubernetes pod

Sidecars behave as Kubernetes' [sidecar containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) do. The parts of a pod map as follows:

| In the pod | In the container configuration |
|---|---|
| The main entry of `containers` | The configuration's own fields: `image`, `command`, `args`, `env` and so on |
| An entry of `initContainers` with `restartPolicy: Always` | An entry of `sidecars`, in the same order |
| Another entry of `containers` that helps the main one | An entry of `sidecars`. It then starts before the main container and stops after it |
| An entry of `initContainers` that runs once | No equivalent. Do its work in the main container's image |
| A Secret or ConfigMap as variables or files | `env` and `files`, for each container |
| A persistent volume | `volumeMounts`, for the main container only |
| An `emptyDir` shared between containers | No equivalent. Let the containers talk over `localhost` |
| `ports` | Nothing to set. See [Network](#network) |
| Probes, and `resources` for each container | No equivalent. Define a [health check](../instances/service-health-checks.md) for the service, and choose an instance type with room for all containers |

## Tags and digests

An image named by tag, such as `nginx:1.29`, is resolved to a digest at the instance's first pull. The instance uses that digest for its whole life, through every restart, stop and start. If the tag moves in the registry, running instances don't change, and an instance launched later gets the new image.

To know exactly what an instance runs, name the image by digest: `nginx@sha256:…`.

## What survives what

| | The container restarts | The instance stops and starts | The instance is replaced |
|---|---|---|---|
| Files the container wrote to its own file system | Lost | Lost | Lost |
| Data on a mounted volume | Kept | Kept | Kept, once you attach the volume to the new instance |
| The configuration | Kept | Kept | Given anew at launch |
| The pulled image and the digest its tag resolved to | Kept | Kept | Pulled and resolved anew |
| Secrets named as `versions/latest`, bucket files | Read again | Read again | Read again |
| The containers' output on the serial port | Kept, up to the last 768 KiB | Kept for 24 hours | Lost |

A volume you attached is never deleted with the instance.

## Output and logs

The container's standard output and standard error go to the instance's serial port, each line marked with its stream and a timestamp, beside the instance's own messages: waiting for a volume, pulling the image, the container's exit codes and restarts. Read them as the instance's [serial output](../instances/serial-output.md), which needs `compute.instance.get_serial_output`. A sidecar's lines carry its name.

The serial port carries about 11 KB a second. When the containers write more, lines are dropped there and the gap is marked, such as `[… 4812 bytes dropped]`; the instance's own messages are never dropped. What is kept is the last 768 KiB to 1 MiB of each start, for 24 hours after the instance stops. For complete or longer-lived logs, let your program send them to a log service of yours.

What you can observe from outside is the instance's [health](../instances/health-checks.md), the [health checks](../instances/service-health-checks.md) you define, and its [metrics](../../observability/index.md), such as CPU, network and volume traffic. If a container doesn't come up, see [A container instance is RUNNING, but its container isn't](../troubleshooting/index.md#a-container-instance-is-running-but-its-container-isnt).

## Related

- [Launch a container instance](launch.md)
- [Container configuration](../reference/container-configuration.md)
- [Instance lifecycle](../instances/lifecycle.md)
