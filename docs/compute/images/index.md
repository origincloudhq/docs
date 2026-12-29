---
id: images
title: Images
description: An image is what an instance boots from. Learn the difference between platform-provided and your own images, and what each image field means.
page_type: overview
parent: home
nav_order: 30
tags: [overview, compute, images]
last_reviewed: 2026-12-29
---

# Images

An image is the template an instance boots from: the operating system and whatever else was built into it. You choose one at launch. The launch copies the image onto the new instance's root disk, and from then on the instance doesn't depend on the image.

The following diagram shows where images come from and how they're used.

```mermaid
flowchart LR
  accTitle: Where images come from
  accDescr: Platform-provided images are grouped in image families. Your own images are created from a protected snapshot of a volume. Either kind of image is launched into an instance.
  fam[Image family] -->|resolves to| pub[Platform-provided image]
  vol[(Volume)] -->|snapshot| snap[Protected snapshot]
  snap -->|create-image| own[Your image]
  pub -->|launch| inst[Instance]
  own -->|launch| inst
```

## Key concepts

**Platform-provided image**  
An image the platform publishes, such as [Origin Linux](origin-linux.md) or an Ubuntu base image. Any project can launch from one. `origin compute list-public-images` lists them per zone, and each one's name has no project: `zones/<zone>/images/<image-id>`.

**Your own image**  
An image you create from a protected snapshot of one of your volumes. It belongs to the project and zone you create it in, and `origin compute list-images` lists it. See [Create an image](create.md).

**Image family**  
A stable name for a line of platform-provided images that resolves to the current one. See [Image families](image-families.md).

**Origin Linux**  
Origin Cloud's own image, based on Debian, in a standard and a minimal flavor. See [Origin Linux](origin-linux.md).

**Default user**  
The account an instance launched from the image logs in as. Every image has a `defaultUser`. Which one depends on the image: on [Origin Linux](origin-linux.md#boot-and-login) it is `debian`. See [Guest environment](../instances/guest-environment.md#login-user).

## Image fields

Three image fields are typed enums in the API. Handle the value you get, and let a value your client doesn't recognize surface rather than defaulting it away.

| Field | Value | Meaning |
|---|---|---|
| `status` | `AVAILABLE` | The image can be launched from. |
| | `PENDING` | One of your own images, just created, while storage checks its snapshots once more. A launch from it is refused with `FAILED_PRECONDITION` until it is `AVAILABLE`, usually within seconds. See [Create an image](create.md#create-the-image). A platform-provided image is `PENDING` for the same reason just after the platform publishes it, and no family resolves to it until it is `AVAILABLE`. |
| | `FAILED` | One of your own images whose snapshot can't be cloned from, for example because it was unprotected before the image was created. `stateReason` names the snapshot and says why. It launches nothing. Delete it and create it again. See [Troubleshooting](../troubleshooting/index.md#image-status-is-failed). A platform-provided image the platform failed to publish is `FAILED` too, until the platform removes it; launch its family instead. |
| | `DEPRECATED`, `OBSOLETE` | A platform-provided image a newer one replaced in its family: still launchable by name while `DEPRECATED`, refused once `OBSOLETE`. See [Replaced images](image-families.md#replaced-images). |
| `architecture` | `X86_64` | The CPU architecture the image's contents are built for. An instance launched from it runs on a machine of that architecture. |
| `platform` | `LINUX_UNIX` | The operating-system family. It covers every Linux and UNIX-like distribution. |

Platform-provided images also carry the family they belong to and whether the family currently resolves to that image: `family` and `isFamilyCurrent` in the API, `imageFamily` and `familyCurrent` in `list-public-images`. The CLI prints an image's status as `state`, and a `FAILED` image's reason as `stateReason`.

A platform-provided image also records the file it was made from: `sourceUri`, the URL the file was downloaded from, and `sourceSha256`, that file's SHA-256 as it was downloaded, before any conversion. For an image of a vendor's release, `sourceUri` is the vendor's URL of that build, and you can compare `sourceSha256` with the vendor's published checksum file, such as Ubuntu's `SHA256SUMS`. Neither ever changes. Both are empty on an image that doesn't record a source.

## What you can do

- [Create an image](create.md) from one of your volumes
- List your images with `origin compute list-images` and read one with `origin compute get-image`; list the platform-provided ones with `origin compute list-public-images` and read one with `origin compute get-public-image`
- [Launch an instance](../instances/launch.md) from an image

## Related

- [Image families](image-families.md)
- [Origin Linux](origin-linux.md)
- [Snapshots](../../storage/snapshots/index.md)
- [`origin compute` commands](../reference/cli.md)
