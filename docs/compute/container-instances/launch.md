---
id: container-instances-launch
title: Launch a container instance
nav_title: Launch
description: Launch an instance that runs a container from an image you name, with the CLI, the REST API or Terraform, and check that the container answers.
page_type: task
parent: container-instances
nav_order: 20
tags: [compute, instances, images, cli, api]
related: [instances-launch, reference-container-configuration]
last_reviewed: 2026-12-26
---

# Launch a container instance

Launch an instance from the image family `origin-linux-13-container` and tell it in `imageConfig` which container to run. This page runs a public web server image on port 80.

## Before you begin

- An organization that is approved and has a valid payment method, and a project to launch into. See [Organizations](../../platform/organizations/index.md) and [Add a payment method](../../platform/billing/payment-method.md).
- The `origin` CLI, logged in, with a default project and zone. To launch with it, you need version 7.2.0 or later: older versions refuse `imageConfig`. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region).
- The `compute.instance.launch` permission on the project.
- A container image with a `linux/amd64` build, in a registry the instance can reach over HTTPS.

You don't need a key pair: the family refuses one.

## Launch with the CLI

1. Write the launch's recipe to `recipe.json`:

   ```json
   {
     "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
     "imageFamily": "//compute.origincloudapis.eu/imageFamilies/origin-linux-13-container",
     "bootVolume": {"sizeGib": 10},
     "networkInterfaces": [{"spec": {}}],
     "tags": {"origin:name": "web"},
     "imageConfig": {
       "image": "docker.io/library/nginx:1.29",
       "env": {"TZ": "Europe/Berlin"}
     }
   }
   ```

   - The empty `spec` puts the instance into your project's default subnet, with a public address and the default security group, which admits HTTP. To launch into another subnet, see [Launch from a recipe with the API](../instances/launch.md#launch-from-a-recipe-with-the-api).
   - `bootVolume` holds the pulled image and what the container writes to its own file system. Without it, the volume is only as large as the operating system image, which leaves little room. Make it several times the size of your container image.

2. Launch the instance:

   ```sh
   origin compute launch-instance --launch-template-data-json @recipe.json
   ```

   The command waits until the instance reads `RUNNING`, then prints it. The instance pulls the image and starts the container after that.

The other examples in this guide show the REST API's request, which holds the recipe in `launchTemplateData`. The CLI takes only the object inside. If you saved a request as `launch.json`, get the recipe with `jq`:

```sh
jq .launchTemplateData launch.json > recipe.json
```

## Launch with the REST API

1. Write the request to `launch.json`. It holds the same recipe in `launchTemplateData`:

   ```json
   {
     "launchTemplateData": {
       "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
       "imageFamily": "//compute.origincloudapis.eu/imageFamilies/origin-linux-13-container",
       "bootVolume": {"sizeGib": 10},
       "networkInterfaces": [{"spec": {}}],
       "tags": {"origin:name": "web"},
       "imageConfig": {
         "image": "docker.io/library/nginx:1.29",
         "env": {"TZ": "Europe/Berlin"}
       }
     }
   }
   ```

2. Launch the instance:

   ```sh
   curl -sS -X POST \
     "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/eu-central1-az1/instances:launch" \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d @launch.json
   ```

   The answer is the launch's operation. Its `target` names the instance.

3. Wait until the operation is done:

   ```sh
   origin compute wait-operation --operation <operation-name>
   ```

   The instance now reads `RUNNING`. It pulls the image and starts the container after that.

## Launch with Terraform

The Terraform provider `origincloud` takes the configuration as JSON in `image_config`. Write it with `jsonencode`, with the field names of the [reference](../reference/container-configuration.md).

A Terraform instance names a network interface you created, which has no public address of its own. This example gives it one, so that it can pull the image:

```hcl
variable "project" { type = string }
variable "subnet" {
  type        = string
  description = "The full name of a subnet with a route to an Internet Gateway."
}
variable "security_group" {
  type        = string
  description = "The full name of a security group that admits TCP 80 and lets all traffic out."
}

locals {
  zone = "eu-central1-az1"
}

resource "origincloud_network_network_interface" "web" {
  project = var.project
  zone    = local.zone
  subnet  = var.subnet
}

resource "origincloud_network_security_group_association" "web" {
  project           = var.project
  zone              = local.zone
  network_interface = origincloud_network_network_interface.web.id
  security_group    = var.security_group
}

resource "origincloud_network_floating_ip" "web" {
  project = var.project
  zone    = local.zone
}

resource "origincloud_network_floating_ip_association" "web" {
  project           = var.project
  zone              = local.zone
  floating_ip       = origincloud_network_floating_ip.web.id
  network_interface = origincloud_network_network_interface.web.id
}

resource "origincloud_compute_instance" "web" {
  project            = var.project
  zone               = local.zone
  instance_type      = "//compute.origincloudapis.eu/instanceTypes/gp1.core.2"
  image_family       = "//compute.origincloudapis.eu/imageFamilies/origin-linux-13-container"
  boot_volume        = { size_gib = 10 }
  network_interfaces = [origincloud_network_network_interface.web.id]
  tags               = { "origin:name" = "web" }

  image_config = jsonencode({
    image = "docker.io/library/nginx:1.29"
    env   = { TZ = "Europe/Berlin" }
  })
}

output "address" {
  value = origincloud_network_floating_ip.web.address
}
```

The configuration is fixed at launch, so a change to `image_config` replaces the instance. Before you apply one to an instance with a data volume, see [Replace with Terraform](replace.md#replace-with-terraform).

## Check that the container answers

1. Find the public address. Each floating IP shows its `address` and the `networkInterface` it belongs to:

   ```sh
   origin network list-floating-ips
   ```

2. Ask the container for a page. The first pull can take a minute or two:

   ```sh
   curl -sS -o /dev/null -w '%{http_code}\n' http://<public-address>/
   ```

   ```text
   200
   ```

If nothing answers, see [A container instance is RUNNING, but its container isn't](../troubleshooting/index.md#a-container-instance-is-running-but-its-container-isnt). If the launch was refused, see [If the launch is refused](../instances/launch.md#if-the-launch-is-refused).

To see the configuration an instance runs with, read `imageConfig` on the instance. The CLI prints it from version 7.2.0:

```sh
origin compute get-instance --instance <instance-id>
```

## Run a job once

For a job that ends, set `restartPolicy` to `NEVER` in `imageConfig`, and `shutdownBehavior` to `TERMINATE` beside it in the recipe:

```json
{
  "launchTemplateData": {
    "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
    "imageFamily": "//compute.origincloudapis.eu/imageFamilies/origin-linux-13-container",
    "bootVolume": {"sizeGib": 10},
    "networkInterfaces": [{"spec": {}}],
    "shutdownBehavior": "TERMINATE",
    "imageConfig": {
      "image": "registry.example.com/shop/nightly-report:2.1",
      "args": ["--date", "yesterday"],
      "restartPolicy": "NEVER"
    }
  }
}
```

The instance is terminated when the container exits, whatever its exit code. Have the job report its result itself, for example by writing it to a bucket.

## Run a helper beside the container

A program that needs a helper for as long as it runs, such as a proxy that adds credentials to its requests, names it in `sidecars`:

```json
"imageConfig": {
  "image": "registry.example.com/shop/web:1.4",
  "env": {"API_URL": "http://localhost:8081"},
  "sidecars": [{
    "name": "proxy",
    "image": "registry.example.com/shop/api-proxy:2.0",
    "env": {"LISTEN": "127.0.0.1:8081"}
  }]
}
```

The proxy starts before the main container and stops after it. A sidecar shares the instance's network, so give it a port the main container doesn't use, and have it listen on `127.0.0.1` if only the main container needs it. See [Sidecar containers](how-it-works.md#sidecar-containers).

## Next steps

- [Give the container secrets](secrets.md)
- [Attach a data volume](data-volume.md)
- [Define a health check for the service](../instances/service-health-checks.md)
- [Keep the recipe in a launch template](../launch-templates/create.md)

## Related

- [How container instances work](how-it-works.md)
- [Container configuration](../reference/container-configuration.md)
