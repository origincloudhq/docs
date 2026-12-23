---
id: container-instances-data-volume
title: Attach and move a container's data volume
nav_title: Data volume
description: Keep a container's data on a volume by naming it in the configuration and attaching it after the launch, then move it to another container instance.
page_type: task
parent: container-instances
nav_order: 60
tags: [compute, instances, volumes, storage, cli, api]
related: [instance-storage-attach-detach, container-instances-replace]
last_reviewed: 2026-12-23
---

# Attach and move a container's data volume

Everything a container writes to its own file system is gone when it restarts. To keep data, name a volume in `volumeMounts` and attach it to the instance after the launch. The container starts once the volume is there.

This page runs a MariaDB database with its data on a volume.

## Before you begin

- The `origin` CLI, logged in, with a default project and zone. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region).
- A secret `db-root-password`, and a service account that can read it. See [Give a container secrets](secrets.md).

## Launch with a volume

1. Create the volume in the zone you'll launch into, and note its `name`:

   ```sh
   origin pvs create-volume --size-gib 20 --tag origin:name=db-data
   ```

2. Launch the instance with the volume in `volumeMounts`, as in [Launch with the CLI](launch.md#launch-with-the-cli) or [Launch with the REST API](launch.md#launch-with-the-rest-api):

   ```json
   {
     "launchTemplateData": {
       "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
       "imageFamily": "//compute.origincloudapis.eu/imageFamilies/origin-linux-13-container",
       "bootVolume": {"sizeGib": 10},
       "networkInterfaces": [{"spec": {}}],
       "tags": {"origin:name": "db"},
       "serviceAccount": "//iam.origincloudapis.eu/projects/<project-id>/serviceAccounts/<service-account-id>",
       "imageConfig": {
         "image": "docker.io/library/mariadb:11.8",
         "env": {
           "MARIADB_ROOT_PASSWORD": {"secret": "//secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/db-root-password/versions/latest"}
         },
         "volumeMounts": [{
           "volume": "//pvs.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/volumes/<volume-id>",
           "mountPath": "/var/lib/mysql"
         }]
       }
     }
   }
   ```

   The launch doesn't check that the volume exists. A wrong volume id shows only in that the container never starts.

3. Once the instance is `RUNNING`, attach the volume:

   ```sh
   origin compute create-volume-attachment \
     --instance <instance-id> \
     --volume //pvs.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/volumes/<volume-id>
   ```

   A blank volume gets an ext4 file system. Then the instance pulls the image and starts the container.

4. Check that the database answers, with a [health check](../instances/service-health-checks.md#create-a-health-check) on its port. The default security group doesn't admit port 3306, and a health check doesn't need it to:

   ```sh
   curl -sS -X POST \
     https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>/healthChecks \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d '{"ipv4Address": "<instance-ipv4-address>", "port": 3306, "protocol": "TCP"}'
   ```

The volume stays attached when you stop and start the instance.

## What a volume must look like

- **Blank, ext4 or XFS.** The instance formats a blank volume and mounts an ext4 or XFS one as it is. It never formats a volume that holds anything else, such as a partition table or another file system, and doesn't start the container then.
- **Writable for the container's user.** The root directory of a freshly formatted volume belongs to root. An image that starts as root and hands its data directory to its own user, as most database images do, works. A container that runs as another user from the start can't write to a new volume. Change the owner first: attach the volume to a container instance or another instance where a program runs as root, and `chown` the mounted directory there.
- **Not quite empty.** A new ext4 file system has a `lost+found` directory. If a program insists on an empty data directory, point it at a subdirectory of the mount.

## Move the volume to another container instance

A volume is attached to one instance at a time. The new instance must be in the volume's zone and name the volume in its `volumeMounts`.

1. Stop the instance that holds the volume, so that the container ends cleanly and its data is written:

   ```sh
   origin compute stop-instance --instance <old-instance-id>
   ```

2. Find the volume's attachment, and detach it:

   ```sh
   origin compute list-volume-attachments --instance <old-instance-id>
   origin compute delete-volume-attachment --volume-attachment <attachment-name> --yes
   ```

3. Attach it to the new instance:

   ```sh
   origin compute create-volume-attachment \
     --instance <new-instance-id> \
     --volume //pvs.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/volumes/<volume-id>
   ```

The new instance's container starts with the data the old one left.

> **Important:** Don't detach a volume from a running container instance. Nothing can unmount it there first, so the container loses its data directory while it's writing.

## Related

- [Update a container instance by replacing it](replace.md)
- [Attach and detach volumes](../instance-storage/attach-detach.md)
- [Container configuration](../reference/container-configuration.md#volumemounts)
