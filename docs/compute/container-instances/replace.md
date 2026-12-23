---
id: container-instances-replace
title: Update a container instance by replacing it
nav_title: Replace for an update
description: Move to a new container image, configuration or operating system by launching a new container instance, handing over its volume and address, and removing the old one.
page_type: task
parent: container-instances
nav_order: 70
tags: [compute, instances, volumes, cli, api]
related: [container-instances-data-volume, launch-templates, instances-terminate]
last_reviewed: 2026-12-23
---

# Update a container instance by replacing it

A container instance is never updated in place. For a new container image, a changed setting or a newer operating system, launch a new instance and remove the old one. Until you terminate the old instance, you can go back to it.

The following diagram shows the replacement of an instance with a data volume.

```mermaid
sequenceDiagram
  accTitle: Replacing a container instance with a data volume
  accDescr: You launch the new instance, which waits for the volume. You stop the old instance, detach the volume and attach it to the new instance, which then starts its container. After a check, you terminate the old instance.
  participant You
  participant Old as Old instance
  participant New as New instance
  You->>New: Launch with the new configuration
  Note over New: Waits for the volume
  You->>Old: Stop
  You->>Old: Detach the volume
  You->>New: Attach the volume
  Note over New: Pulls the image, starts the container
  You->>New: Check
  You->>Old: Terminate
```

## Before you begin

- The recipe the old instance was launched with. If you don't have it, read the instance with `origin compute get-instance -o json`, from CLI version 7.2.0, and copy its `imageConfig`.
- Quota for a second instance while both exist. See [Limits](../../platform/reference/limits.md#compute).
- For a database or any program that changes its data format between versions: a [snapshot](../../storage/snapshots/create-and-protect.md) of the volume. The old version may not be able to read what the new one wrote.

## Replace an instance without a volume

1. Change the recipe, for example `image`, and launch it as in [Launch with the CLI](launch.md#launch-with-the-cli) or [Launch with the REST API](launch.md#launch-with-the-rest-api).
2. Check that the new instance answers.
3. Send your clients to the new instance: change the DNS record or the load balancer's target, or [move the floating IP](../../network/internet-access/floating-ips.md).
4. Terminate the old instance:

   ```sh
   origin compute delete-instance --instance <old-instance-id> --yes
   ```

Both instances serve during the change. With DNS or a load balancer, your clients see no interruption. A floating IP is removed from one instance and then associated with the other, so it's unreachable for a moment.

## Replace an instance with a data volume

A volume is attached to one instance at a time, so the service is down from step 2 until the new container is up. That includes the time to pull the image, which starts only once the volume is there.

1. Change the recipe and launch it, with the same `volumeMounts`. The new instance reads `RUNNING` and waits for the volume.
2. Stop the old instance, detach the volume and attach it to the new instance, as in [Move the volume to another container instance](data-volume.md#move-the-volume-to-another-container-instance).
3. Check that the service answers on the new instance, and send your clients there.
4. Terminate the old instance:

   ```sh
   origin compute delete-instance --instance <old-instance-id> --yes
   ```

   This deletes its boot volume. The data volume isn't touched.

To go back before step 4, stop the new instance, move the volume to the old one and start it. It runs the image it ran before, also if its tag has moved in the registry since.

## Keep the address

The new instance has new addresses unless you hand them over. To keep both the private and the public address, launch your instances with a network interface you created, in `networkInterface`, with a floating IP you allocated. Such an interface is free again once the old instance is terminated, so you terminate the old instance before you launch the new one, and can't go back to it.

See [Launch from a recipe with the API](../instances/launch.md#launch-from-a-recipe-with-the-api).

## Update only the operating system

A launch by `imageFamily` always takes the family's current image. To move to it, replace the instance with an unchanged recipe. The new instance also resolves the container image's tag again. To keep the container exactly the same, name its image by digest. See [Tags and digests](how-it-works.md#tags-and-digests).

To stay on one operating system image instead, launch with `image` in place of `imageFamily`. A replaced image stays launchable for a while. See [Replaced images](../images/image-families.md#replaced-images).

## Replace with Terraform

A change to `image_config` makes Terraform destroy the instance and create a new one. A volume attachment of the instance is replaced with it, and the volume stays:

```hcl
resource "origincloud_pvs_volume" "data" {
  project  = var.project
  zone     = local.zone
  size_gib = 20
}

resource "origincloud_compute_instance" "db" {
  project            = var.project
  zone               = local.zone
  instance_type      = "//compute.origincloudapis.eu/instanceTypes/gp1.core.2"
  image_family       = "//compute.origincloudapis.eu/imageFamilies/origin-linux-13-container"
  boot_volume        = { size_gib = 10 }
  network_interfaces = [origincloud_network_network_interface.db.id]
  service_account    = origincloud_iam_service_account.db.id

  image_config = jsonencode({
    image = "docker.io/library/mariadb:11.8"
    env = {
      MARIADB_ROOT_PASSWORD = { secret = "${origincloud_secret_manager_secret.db.id}/versions/latest" }
    }
    volumeMounts = [{
      volume    = origincloud_pvs_volume.data.id
      mountPath = "/var/lib/mysql"
    }]
  })
}

resource "origincloud_compute_volume_attachment" "data" {
  project  = var.project
  zone     = local.zone
  instance = origincloud_compute_instance.db.id
  volume   = origincloud_pvs_volume.data.id
}
```

Terraform detaches the volume before it destroys the instance. Stop the instance first, so that the container has ended when its volume goes:

```sh
origin compute stop-instance --instance <instance-id>
terraform apply
```

The new instance takes over the network interface, and with it the addresses. The old instance is gone by then, so to go back, apply the old configuration again.

## Related

- [What survives what](how-it-works.md#what-survives-what)
- [Create a launch template version](../launch-templates/versions-create.md), to keep each configuration as a numbered version
- [Terminate an instance](../instances/terminate.md)
