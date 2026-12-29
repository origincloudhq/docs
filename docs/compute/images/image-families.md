---
id: images-image-families
title: Image families
description: How an image family resolves to its current platform-provided image, what its metadata tells you about upstream support, and what happens when one is withdrawn.
page_type: concept
parent: images
nav_order: 10
tags: [compute, images]
related: [images, images-origin-linux, instances-launch]
last_reviewed: 2026-12-29
---

# Image families

An image family is a stable name for a line of platform-provided images, such as `ubuntu-22-04-minimal` or [Origin Linux](origin-linux.md)'s `origin-linux-13`. A launch that names a family gets whichever image the platform has designated as current for it. A launch that names an image gets exactly that image.

Launch by family to pick up rebuilt images automatically. Launch by image to pin the image you tested against.

## Launching by family

Launch with the family's full name in place of an image: `--image-family //compute.origincloudapis.eu/imageFamilies/<family-id>` on `origin compute create-instance`, or `imageFamily` in [a recipe through the API](../instances/launch.md#launch-from-a-recipe-with-the-api). Give exactly one of `--image` and `--image-family`. The launched instance's `image` names the public image the family resolved to.

To see which image a family currently resolves to, list the public images. Each one carries its `imageFamily` and, as `familyCurrent`, whether it is that family's current image:

```sh
origin compute list-public-images --zone eu-central1-az1
```

A family resolves separately per CPU architecture. With `X86_64` as the only architecture, a family resolves to one image.

A new image is published into a family first and designated current afterward, so a family can briefly have a newer image that isn't current yet. A family that has no current image refuses launches with "no image is currently published for this family".

## Replaced images

When a newer image becomes a family's current image, the one it replaces is deprecated. A deprecated image stays launchable by name for a retention period, 90 days, and is then obsolete. A public image's `state` tells you where it is:

| `state` | Launch by family | Launch by image |
|---|---|---|
| `PENDING` | Never: it can't be made current yet | Refused with `FAILED_PRECONDITION` until it is `AVAILABLE`, seconds after it is published |
| `AVAILABLE` | Only if it's the current image (`familyCurrent: true`) | Works |
| `DEPRECATED` | Never | Works |
| `OBSOLETE` | Never | Refused with `FAILED_PRECONDITION`, naming the image's family |

```mermaid
stateDiagram-v2
    accTitle: A public image's states
    accDescr: An image is pending when published and available once its snapshot is held, deprecated once a newer image becomes current, and obsolete after the retention period; a deprecated image made current again is available.
    [*] --> PENDING: published
    PENDING --> AVAILABLE: its snapshot is held
    AVAILABLE --> DEPRECATED: a newer image becomes current
    DEPRECATED --> OBSOLETE: retention period passes
    DEPRECATED --> AVAILABLE: made current again
```

A replaced image's `deprecateTime` says when it was replaced and `obsoleteTime` when it becomes obsolete. Both are unset on an image that hasn't been replaced. The platform can make a deprecated image current again, for example to undo a faulty update; it is then `AVAILABLE` with both times cleared.

An obsolete image only stops new launches. Instances already launched from it keep running, and a stopped one still starts. If you pin an image with `--image`, move to the family's current image before its `obsoleteTime`.

## Family metadata

Read the families with the API's `ListImageFamilies` (`GET /v1beta1/imageFamilies`) or with the CLI:

```sh
origin compute list-image-families
```

The list comes in the order the platform offers the families, which isn't alphabetical. Each family carries:

| Field | Meaning |
|---|---|
| `name` | The family's name, `imageFamilies/<family-id>`, for example `imageFamilies/ubuntu-22-04-minimal`. Launch with its full name, as above. |
| `displayName` | A short name to show for the family, for example `ubuntu 22.04`. |
| `description` | A human-readable description. |
| `vendor` | Who publishes the upstream release, for example `Canonical`. |
| `os` | The operating system the family tracks, for example `ubuntu`. |
| `osVersion` | The release, for example `22.04`. |
| `supportEndTime` | When the upstream vendor stops supporting this release, if a date is known. |
| `available` | Whether you can launch from the family right now. |
| `listed` | Whether the family is offered for picking, as the console's launch picker does. |

`supportEndTime` is advisory. No launch is refused on it, and running instances aren't affected. Treat it as notice to move to a newer family.

A family that isn't `listed` is made for one purpose, such as the nodes of a Kubernetes cluster. The console doesn't offer it, but it launches by name like any other family, through the API, the CLI or Terraform. Whether a launch from it works is `available`, not `listed`.

## Configuration schemas

Some families take their configuration at launch instead of from user data: an image that runs a container, for example, is told which image to run and with which settings (see [Container instances](../container-instances/index.md)). Such a family publishes a configuration schema, which says what that configuration may hold. Read it with `GetImageFamily` (`GET /v1beta1/imageFamilies/<family-id>`). `ListImageFamilies` leaves it out.

`configSchemas` lists the schema's versions, oldest first. Each version carries:

| Field | Meaning |
|---|---|
| `version` | `1` for the first version, then one more for each later one. |
| `fields` | The fields the configuration may hold, each with its `name`, `description`, whether it's `required`, its `defaultValue` if it has one, and its `type` with that type's constraints. |
| `launchRules` | For the configuration and the launch's other fields, such as `userData` and `keyPair`, whether a launch from an image of this version refuses, allows or requires them. |
| `jsonSchema` | The version as a JSON Schema (draft 2020-12), for editors and code generators. It checks less than the platform does: not that list elements differ in their unique field, not the configuration's size, and not whether a referenced secret, volume or bucket exists. |

A newer version accepts every configuration an older one accepted, so a configuration you wrote for a family stays valid as the family's images are rebuilt. A published version never changes. A family without a schema has an empty `configSchemas`.

Each platform-provided image of such a family names the version it implements: `configSchemaVersion` on the public image (`GetPublicImage`, `ListPublicImages`). The image decides, not the family: a launch from it is checked against that version, not against the family's newest, so a configuration valid against an older version still launches the older images. An image without a version, of a family without a schema or of none, has none, and `configSchemaVersion` is left out of the response (it reads as `0`).

To launch with a configuration, see [Configure the image at launch](../instances/launch.md#configure-the-image-at-launch).

## Stable names and withdrawn families

A family is never renamed, and a name is never reused for a different line. A name in your scripts keeps meaning what it meant.

A family can be withdrawn when a newer line supersedes it. A withdrawn family:

- Stays in `list-image-families`, with `available: false`.
- Refuses launches by its name.
- Doesn't affect anything you're already running. The images published under it stay listed and can still be launched with `--image`.

## Related

- [Images](index.md)
- [Origin Linux](origin-linux.md)
- [Launch an instance](../instances/launch.md)
- [`list-image-families` reference](../reference/cli.md#list-image-families)
