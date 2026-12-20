---
id: instance-storage-attach-detach
title: Attach and detach volumes
description: Attach an available volume to a running or stopped instance, find its disk in the guest by serial, and detach it again to use elsewhere.
page_type: task
parent: instance-storage
nav_order: 10
tags: [compute, storage, volumes, cli, api]
related: [instance-storage]
last_reviewed: 2026-12-19
---

# Attach and detach volumes

Attach a volume to give an instance another disk. Detach it to move the disk and its data to another instance. The instance can be running or stopped.

## Before you begin

- An instance in `RUNNING` or `STOPPED`.
- A volume in `AVAILABLE` state, in the same project and zone as the instance. See [Create a volume](../../storage/volumes/create.md).
- The `origin` CLI, logged in, with a default project and zone. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region).

## Attach a volume

1. Attach the volume:

   ```sh
   origin compute create-volume-attachment \
     --instance <instance-id> \
     --volume //pvs.origincloudapis.eu/projects/<project>/zones/<zone>/volumes/<volume-id>
   ```

   `--volume` takes the volume's full name: `//pvs.origincloudapis.eu/` followed by its `name`.

   To choose the disk's slot on the instance, add `--device`, for example `--device vdb`. Slots run from `vda` to `vdz`, and `vdc` is reserved by the platform. Omitted, the platform assigns the first free one. The slot is a hint at most, not the name the guest gives the disk: the guest names its disks in the order it finds them, so a disk attached to a running instance often gets another name. Find the disk by its serial instead, as the next step shows.

   The command waits for the attachment, then prints it with its `device` and `state`. The attachment first reads `VOLUME_CLAIM_PENDING` while the volume is reserved for it, usually for a few seconds. Then:

   - On a stopped instance, the attachment reads `ATTACHED` and the disk appears in the guest at the next start.
   - On a running instance, the disk is added live. The attachment passes through `ATTACHING` and reads `ATTACHED` once the guest sees the device. If the device can't be added, the command fails, the attachment reads `FAILED`, and the volume is `AVAILABLE` again.

2. Verify inside the guest that the disk is there. Its serial is the volume's id, so the guest links it under `/dev/disk/by-id/virtio-<volume-id>`:

   ```sh
   ls -l /dev/disk/by-id/virtio-<volume-id>
   lsblk -o NAME,SERIAL,SIZE
   ```

   Use that path, not the attachment's `device` or a name such as `/dev/vdb`, to pick the disk for `mkfs` or `mount`. Formatting a disk by its name can format another volume. A new volume has no file system. Create one before you mount it.

To list an instance's attachments, the boot volume's first:

```sh
origin compute list-volume-attachments --instance <instance-id>
```

## Detach a volume

1. Unmount the file system inside the guest if the instance is running.

2. Find the attachment. The volume's `attachment` names it, and `list-volume-attachments` lists it with its `volume`:

   ```sh
   origin pvs get-volume --volume <volume-id>
   ```

3. Detach the volume, passing the attachment's whole name, or its id with `--instance`. The command refuses to run without `--yes`:

   ```sh
   origin compute delete-volume-attachment \
     --volume-attachment <attachment-name> --yes
   ```

   On a running instance the device is removed live, and the attachment reads `DETACHING` until the guest releases it. If the guest doesn't release it, the command fails and the volume stays attached. Otherwise the command waits until the volume is detached. On a stopped instance the attachment also reads `DETACHING` for a moment, until the volume is given back, and the command waits for that too.

4. Verify that the volume reads `AVAILABLE`:

   ```sh
   origin pvs get-volume --volume <volume-id>
   ```

   A detached attachment is no longer listed.

You can't detach an instance's root disk or one of its [local disks](local-disks.md).

## Using the REST API

Attach a volume with a `POST` to the instance's `volumeAttachments` collection, naming the volume by its full name. The instance and the volume must be in the same project and zone. The request returns an operation:

```sh
curl -sS -X POST \
  https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/volumeAttachments \
  -H "$(origin id token --as-header --raw)" \
  -H "Content-Type: application/json" \
  -d '{"volume": "//pvs.origincloudapis.eu/projects/<project-id>/zones/<zone>/volumes/<volume-id>", "device": "vdb"}'
```

Detach it with a `DELETE` for the attachment, found as described in [Find the instance that holds a volume](../../storage/volumes/find-instance.md):

```sh
curl -sS -X DELETE \
  https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>/volumeAttachments/<attachment-id> \
  -H "$(origin id token --as-header --raw)"
```

## If this fails

An attach is refused when the instance is neither running nor stopped, when the volume isn't `AVAILABLE`, or when the device name you asked for is already taken. If another attachment takes the volume while yours waits for it, the command fails with the reason, and your attachment reads `FAILED`; the instance is not affected. If the instance is still starting or stopping when the volume is reserved, the volume is given back and the attachment reads `DETACHED`: attach it again once the instance is running or stopped. To find which instance holds a volume that reads `IN_USE`, see [Find the instance that holds a volume](../../storage/volumes/find-instance.md).

## Related

- [`create-volume-attachment` reference](../reference/cli.md#create-volume-attachment)
- [`delete-volume-attachment` reference](../reference/cli.md#delete-volume-attachment)
- [Instance storage](index.md)
