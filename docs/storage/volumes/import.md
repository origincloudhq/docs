---
id: volumes-import
title: Import a disk image as a volume
nav_title: Import a disk image
description: Create a volume whose initial content is a disk image downloaded from an HTTP(S) URL, size it correctly, and check that the import succeeded.
page_type: task
parent: volumes
nav_order: 40
tags: [storage, volumes, images, cli, api]
last_reviewed: 2026-11-30
---

# Import a disk image as a volume

Import a disk image when you've built one yourself and want it as a volume's initial content. The platform downloads the image from an HTTP(S) URL, checks it, converts it to raw format, and writes it into a new volume. To launch instances from the result, snapshot and protect the volume, then create an image from the snapshot.

## Before you begin

- The `origin` CLI, logged in, with a default project and zone. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region).
- Permission `pvs.volume.create` on the project, the same permission as creating a volume. See [Roles](../../iam/roles.md).
- An active organization, a billing account that can pay, and enough volume storage quota for the full size you ask for. See [Create a volume](create.md#before-you-begin).
- A disk image at an HTTP(S) URL. The platform sends a plain `GET` request with no credentials, so the URL itself must grant access.
- The image's virtual size. This is the size of the disk the image represents, not the size of the file you download. For a compressed or sparse image the file is much smaller. For a qcow2 image, `qemu-img info` shows it as `virtual size`.

## Choose the image and size

The platform detects the image format and converts it. Two formats are accepted: qcow2 (also compressed qcow2) and raw. Convert an image in another format, such as VMDK, VHDX or VHD, with `qemu-img convert -O qcow2` first. A qcow2 image must be self-contained: one with a backing file or an external data file is refused, and so is an encrypted image. `qemu-img info` shows `backing file` or `data file` for an image that has one; `qemu-img convert -O qcow2` writes a self-contained copy. Host the image file itself, not an archive of it such as `.gz` or `.xz`.

`--size-gib` is the size of the volume you get. It's what the disk becomes, what counts against your quota, and what you're billed for:

- An image whose virtual size is smaller than `--size-gib` leaves you the extra space.
- An image whose virtual size is larger than `--size-gib` is refused. The import fails and the volume ends in `ERROR`, because the platform can't shrink your image without destroying part of it.

## Check the file's SHA-256

The platform computes the SHA-256 of the file exactly as the URL serves it, before converting anything, while it downloads it. It downloads the file only once, so the digest is of the same bytes that end up in your volume. The volume shows that digest as `sourceSha256` on every import.

If you pass the digest you expect as `sourceSha256`, a file with any other digest fails the import, and you don't get a usable volume. This protects you from a file that was replaced or corrupted at the source or on the way. The value is 64 lowercase hexadecimal digits, with no prefix such as `sha256:`. Any other value is refused with [`BAD_REQUEST`](../../platform/reference/errors.md#bad_request) before anything is created.

Vendors publish their images' digests in a checksum file next to the images, usually named `SHA256SUMS`. Each line is a digest followed by a file name, and the name may start with `*`:

```text
<64-hex-digest> *my-image.qcow2
```

To get the digest of one file, take the line for that file name from the checksum file of the same release as your URL:

```sh
curl -fsS https://example.com/releases/1.0/SHA256SUMS \
  | awk '$2 == "*my-image.qcow2" || $2 == "my-image.qcow2" { print $1 }'
```

Take the checksum file from the same dated or versioned release directory as the image. A "current" or "latest" directory can move on to a new release between the moment you read the digest and the import. If the vendor signs the checksum file, as with `SHA256SUMS.gpg`, check the signature first. A matching digest proves only that you got the file the checksum file names.

For an image you built yourself, `sha256sum my-image.qcow2` prints its digest.

## Import the image

1. Start the import with a size of at least the image's virtual size.

   ```sh
   origin pvs import-volume --size-gib 20 \
     --source-url https://example.com/images/my-image.qcow2
   ```

   The command waits until the import is done and prints the volume. `state: AVAILABLE` means the import succeeded and the volume holds your image. An import can take many minutes; to return at once instead, add `--no-wait`, and wait for the operation later with `origin pvs wait-operation`. See [Wait for long-running operations](../../platform/access/cli.md#wait-for-long-running-operations).

   With the REST API, send a `POST` to the `volumes:import` method of the zone:

   ```sh
   curl -sS -X POST \
     https://pvs.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/volumes:import \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d '{"volume": {"sizeGib": 20}, "sourceUrl": "https://example.com/images/my-image.qcow2"}'
   ```

   The request returns an operation. Read the volume until it reports `AVAILABLE`.

   To have the import check the file's SHA-256, add the digest you expect as `sourceSha256`. See [Check the file's SHA-256](#check-the-files-sha-256).

   ```sh
   curl -sS -X POST \
     https://pvs.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/volumes:import \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d '{"volume": {"sizeGib": 20}, "sourceUrl": "https://example.com/images/my-image.qcow2", "sourceSha256": "<64-hex-digest>"}'
   ```

   Leave out `sourceSha256` to take the file as it's served.


   Add `--storage-class` or `volume.storageClass` to choose a class other than the default, and `--tag` to tag the volume. See [Storage classes](storage-classes.md).

2. Optional: verify the volume.

   ```sh
   origin pvs get-volume --volume <volume-id>
   ```

   To read the digest of the file the volume was imported from, read the volume with the REST API:

   ```sh
   curl -sS -H "$(origin id token --as-header --raw)" \
     https://pvs.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/volumes/<volume-id>
   ```

   `sourceSha256` is the SHA-256 of the file as it was served. It's the digest you passed, if you passed one. `sourceSha256` is empty while the import is still running, and on a volume that wasn't imported.

## Size limit in eu-central1-az1

In `eu-central1-az1`, an import's source file can be at most 32 GiB, measured as the file is downloaded, not as the image's virtual size. The platform stores the file temporarily while it converts it into your encrypted volume, and that space is limited. A larger file fails the import permanently, and the volume ends in `ERROR` with the `stateReason` `the import source is larger than this zone's import limit of 32 GiB`. Retrying doesn't help. Shrink the file first, for example with `qemu-img convert -O qcow2 -c`, which writes a compressed qcow2 image.

## Time limits

An import must finish within 25 minutes, including downloading, converting, and writing the image. The import fails with `ERR_IMPORT` when:

- it takes longer than 25 minutes, for example a very large image or a slow source,
- the source answers with an HTTP error status,
- the source sends no data for 60 seconds.

## If the import fails

A failed import fails the command and leaves the volume in `ERROR`, and the volume's `stateReason` names the cause:

**`the source file's SHA-256 is <actual>, not the expected <expected> (ERR_SOURCE_SHA256_MISMATCH)`**  
The file the URL served isn't the one whose digest you passed. Nothing of it is written to a usable volume. Check that the digest is from the checksum file of the same release as your URL, and that the URL doesn't redirect to another file, such as a newer release's. If the digest is from the right release and the import still fails, the source served a different file: don't use it. The operation's error names both digests too. Delete the volume before you import again.

**`the import source is larger than this zone's import limit of 32 GiB`**  
The source file is larger than the zone's [size limit](#size-limit-in-eu-central1-az1). Delete the volume, shrink the file, and import again.

**`other imports kept the space for the import's source`**  
Other imports in the zone used the space for source files the whole time your import was retried. Delete the volume and import again later.

**`the operation failed (ERR_IMPORT_IMAGE_TOO_LARGE)`**  
The image's virtual size is larger than the volume's `sizeGib`. Delete the volume and import again with a larger size.

**`the operation failed (ERR_IMPORT_SOURCE_REFUSED)`**  
The image isn't raw or qcow2, or it names a backing file or an external data file, or it's encrypted. Delete the volume, convert the image to a self-contained, unencrypted qcow2 or raw image, and import again. See [Choose the image and size](#choose-the-image-and-size).

**`the operation failed (ERR_IMPORT)`**  
The download, conversion, or write failed, or the import ran out of time. Delete the volume and import again, from a faster source if time was the problem.

No data from a failed import is kept, but the `ERROR` volume counts against your quota until you delete it. See [Delete a volume](delete.md).

## Next steps

- [Create and protect a snapshot](../snapshots/create-and-protect.md)
- [Create an image](../../compute/images/create.md)

## Related

- [Volume states](volume-states.md)
- [`import-volume` command](../reference/cli.md#import-volume)
