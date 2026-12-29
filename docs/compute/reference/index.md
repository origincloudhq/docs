---
id: reference
title: Compute reference
nav_title: Reference
description: Complete reference material for Compute - every origin compute command, every status reason, the metadata service's paths, health check fields and container configuration.
page_type: reference
parent: home
nav_order: 50
tags: [reference, compute]
last_reviewed: 2026-12-29
---

# Compute reference

These pages list everything of one kind. For explanations, follow the links back to the concept pages.

## Pages

**[`origin compute` commands](cli.md)**  
Every `origin compute` command with its options.

**[Status reasons](status-reasons.md)**  
Every text an instance can report as its reason, in `stateReason`, what it means and what to do.

**[Instance metadata service](metadata-service.md)**  
Every path the metadata service at `169.254.169.254` answers on an instance, and what it returns.

**[Health checks](health-checks.md)**  
Every field, default and state of a health check you define on an instance, with its quota, history metrics and product keys.

**[Container configuration](container-configuration.md)**  
Every field of the configuration a container instance is launched with, its limits and the launch fields its image family refuses.

## REST API

The Compute API answers at `https://compute.origincloudapis.eu`. It's a preview (`v1beta1`): names and fields may still change. Requests and responses are JSON with lower camel case field names, such as `instanceType`. Every request carries an access token; see [Use the REST APIs](../../platform/access/api.md). A method that changes a resource returns a long-running operation. Instances, volume attachments, network interface attachments and images are zonal, such as `/v1beta1/projects/<project-id>/zones/<zone>/instances`; key pairs and launch templates belong to a project, such as `/v1beta1/projects/<project-id>/keyPairs`.

## Network interface attachments

A network interface attachment says which network interface an instance has. An instance gets one when you launch it and keeps it until you terminate it, also while it's stopped. An instance can have one network interface, its primary one, so creating another attachment is refused today, and so is deleting the primary's:

| Request | Returns | Permission |
| --- | --- | --- |
| `GET /v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/networkInterfaceAttachments/<attachment-id>` | One attachment | `compute.instance.get` |
| `GET /v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/networkInterfaceAttachments` | The instance's attachments, by device index | `compute.instance.get` |
| `GET /v1beta1/projects/<project-id>/zones/<zone>/instances/-/networkInterfaceAttachments` | Those of every instance in the zone | `compute.instance.list` |
| `POST /v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/networkInterfaceAttachments` | An operation that attaches an interface | `compute.instance.attach_network_interface` on the instance and `network.interface.attach` on the interface |
| `DELETE /v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/networkInterfaceAttachments/<attachment-id>` | An operation that detaches an interface | `compute.instance.detach_network_interface` |

Of the built-in roles, only Owner has the permissions to attach and detach. `compute.instance.attach` and `compute.instance.detach` are for volumes and don't include them.

A create request names the `networkInterface` and optionally a `deviceIndex`; any other field is refused. Both requests take a `requestId`, and a repeat with the same one returns the first operation. They are refused with:

| Error | Why |
| --- | --- |
| `FAILED_PRECONDITION` | The instance is at its limit of one interface, or isn't `STOPPED`; the interface is attached already or in another project; or the attachment is the primary one, which goes with the instance |
| `INVALID_ARGUMENT` | `deviceIndex` isn't one the instance can have, the interface is in another zone, or a field is set that only the platform sets |
| `PERMISSION_DENIED` | You lack one of the permissions. The message names it, and is the same if the interface doesn't exist |

| Field | Meaning |
| --- | --- |
| `networkInterface` | The interface's full name. Empty while the interface is being created |
| `deviceIndex` | The interface's place on the instance. `0` is the primary interface |
| `deleteOnTermination` | `true` when the launch created the interface: it's deleted with the instance. An interface you named is kept |
| `state` | Where the attachment is, below |
| `stateReason` | Why it is `FAILED` or `RELEASE_ABANDONED` |
| `createTime`, `creator` | When it was created, and by whom |

| State | Meaning |
| --- | --- |
| `CREATING` | The interface is being created or reserved |
| `ATTACHING` | The interface is reserved for the instance, which hasn't run with it yet |
| `ATTACHED` | The instance has the interface, running or stopped |
| `DETACHING`, `RELEASING` | The interface is being released, because the attachment was deleted or the instance is being terminated |
| `RELEASE_ABANDONED` | The interface couldn't be released and may still be held. Contact Origin Cloud support |
| `FAILED` | The interface couldn't be created or reserved. If that was the launch's, the instance is `FAILED` too |

Once the interface is released, the attachment is no longer found or listed. An instance whose first start fails keeps its interface, `ATTACHING`, until you start or terminate it. If the platform gets no answer about the interface during a launch, the instance becomes `FAILED` while its attachment stays `CREATING` until you terminate the instance.

## Serial console switch

An instance's `serialConsoleEnabled` is the switch for interactive access to its serial console. Interactive access isn't available yet: until it is, the switch changes nothing but the instance's record, and you can set it ahead of time. It is `false` unless you set it to `true`:

- at launch, in the instance or in `launchTemplateData`;
- in a launch template's recipe, which a launch from the template takes unless the launch sets it itself, `true` or `false`;
- with `UpdateInstance` and `updateMask=serialConsoleEnabled`, also while the instance runs. The change takes no restart. A terminating or terminated instance's switch can't be changed.

Every read of the instance shows it, and a change of it changes the instance's `etag`. Like any update, the change is recorded in the audit log as `compute.instance.update`.

## Owner

An instance's `owner` is the full name of the resource that an Origin Cloud service runs the instance for, such as a managed database. Your own instances have none. Only the service sets it, when it launches the instance, and it never changes: `LaunchInstance` refuses an `owner` from anyone else with `INVALID_ARGUMENT`. The audit log's entry of the launch, `compute.instance.launch`, names it in `details`.

## Names

An instance's, image's, key pair's, launch template's, volume attachment's and network interface attachment's `name` is its relative name, such as `projects/<project>/zones/<zone>/instances/<instance-id>`; the commands that act on one take it, or its id. A launch template's version is named with `@` and its number after the template's name, `projects/<project>/launchTemplates/<launch-template-id>@3`, and a read also takes `@default` and `@latest` there. Its full name is `//compute.origincloudapis.eu/` followed by its `name`. Every reference to another resource is a full name, both in what the CLI and REST API take and in what they show: an instance's `instanceType`, `image`, `imageFamily`, `keyPair`, `networkInterfaces`, `serviceAccount` and `bootVolume`, the same fields of a launch's recipe (`launchTemplateData`) with its interface specs' `subnet` and `securityGroups`, an image's block devices' `sourceSnapshot`, a public image's `imageFamily`, a volume attachment's `volume`, a network interface attachment's `networkInterface`, an operation's `target`, a launch's `launchTemplate` and an instance's `launchTemplate`. A launch template version's full name carries its `@` suffix after the full name, `//compute.origincloudapis.eu/projects/<project>/launchTemplates/<launch-template-id>@3`. A relative name or an id there is refused with `BAD_REQUEST`. `creator` is the full name of the principal that created the resource, such as `//iam.origincloudapis.eu/users/<user-id>`.

## Shared reference

- [Error codes](../../platform/reference/errors.md) – the error codes every API call can return
- [Limits](../../platform/reference/limits.md#compute) – Compute quotas
- [Global CLI options](../../platform/reference/cli.md#global-options)
