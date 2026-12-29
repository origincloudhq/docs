---
id: instances-launch
title: Launch an instance
description: Launch a virtual machine with the CLI or the API - choose an image, instance type, key pair and network interface - and log in over SSH.
page_type: task
parent: instances
nav_order: 60
tags: [compute, instances, cli, api]
related: [instances-instance-types, instances-lifecycle, reference-cli]
last_reviewed: 2026-12-29
---

# Launch an instance

Launch an instance to get a running Linux machine you can log in to over SSH. You choose what it boots from, its size, its key pair, and the network interface that places it on the network.

## Before you begin

- An organization that is approved and has a valid payment method, and a project to launch into. See [Organizations](../../platform/organizations/index.md) and [Add a payment method](../../platform/billing/payment-method.md).
- The `origin` CLI, logged in, with a default project and zone. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region).
- A key pair in the project, to log in over SSH. See [Create a key pair](../key-pairs/create.md). A launch without one is taken, but the instance has no SSH key installed and nobody can log in to it; see [Key pairs](../key-pairs/index.md).
- A subnet in your default zone to launch into, and a security group in its VPC that admits the traffic you need, such as SSH. Your project's [default VPC](../../network/vpcs/default-vpc.md) has both once the platform has created it. Otherwise, build a VPC first; see [Create a VPC and subnets](../../network/vpcs/create.md).
- The `compute.instance.launch` permission on the project, and `network.interface.attach` on the network interface you launch with. Of the built-in roles, only Owner has both. A [custom role](../../iam/custom-roles.md) needs both, unless it only launches [from a recipe](#launch-from-a-recipe-with-the-api) that creates the interface.
- Free quota for one more instance and its vCPUs, and for its root disk. See [Limits](../../platform/reference/limits.md#compute).

## How a launch fits together

An instance's network interface is a resource of its own: you create it in a subnet, open it with a security group, and name it at launch. It keeps its addresses for the instance's whole life, and stays when the instance is terminated.

With the API, you can instead launch from a recipe that holds the interface's spec, and the launch creates the interface for you. See [Launch from a recipe with the API](#launch-from-a-recipe-with-the-api).

The recipe can also be a version of a [launch template](../launch-templates/index.md) you keep in the project.

```mermaid
flowchart LR
  accTitle: Steps of a launch with the CLI
  accDescr: Create a network interface in a subnet, associate a security group with it, launch the instance with the interface, the image, the instance type and the key pair, and optionally associate a floating IP with the interface for a public address.
  nic[Create a network interface in a subnet] --> sg[Associate a security group]
  sg --> launch[Create the instance with the interface]
  launch --> fip["Associate a floating IP (optional)"]
  fip --> ssh[Log in over SSH]
```

## Choose what to launch

1. Choose an instance type. The list holds only the types you can launch now:

   ```sh
   origin compute list-instance-types
   ```

   For what the fields mean, see [Instance types](instance-types.md).

2. Choose an image. List the platform-provided images in your zone, and your project's own:

   ```sh
   origin compute list-public-images --zone eu-central1-az1
   origin compute list-images --zone eu-central1-az1
   ```

   To launch the current image of a family instead, note the family's `name` from `origin compute list-image-families`, and use `--image-family //compute.origincloudapis.eu/<family-name>` in place of `--image` in the launch below. See [Image families](../images/image-families.md).

## Create the network interface

1. Find the subnet and the security group. List the VPCs of your default region, then the subnets and security groups of the one to launch into:

   ```sh
   origin network list-vpcs
   origin network list-subnets --vpc //network.origincloudapis.eu/projects/<project>/regions/<region>/vpcs/<vpc-id> --zone eu-central1-az1
   origin network list-security-groups --vpc //network.origincloudapis.eu/projects/<project>/regions/<region>/vpcs/<vpc-id>
   ```

   The default VPC reads `projectDefault: true`, and its default security group `vpcDefault: true`. The default security group admits SSH, HTTP, HTTPS and ICMP from anywhere. See [Security groups](../../network/traffic-control/security-groups.md).

2. Create a network interface in the subnet, and note its `name` from the output:

   ```sh
   origin network create-network-interface --subnet //network.origincloudapis.eu/projects/<project>/zones/<zone>/subnets/<subnet-id>
   ```

   The interface gets the subnet's next free IPv4 and IPv6 addresses. It admits and sends nothing until a security group opens it.

3. Open the interface with the security group:

   ```sh
   origin network create-security-group-association \
     --network-interface <network-interface-id> \
     --security-group //network.origincloudapis.eu/projects/<project>/regions/<region>/securityGroups/<security-group-id>
   ```

   Repeat this step for each further group. An interface admits the traffic any of its groups allows. For more on interfaces, see [Network interfaces](../../network/vpcs/network-interfaces.md).

## Launch the instance

1. Launch the instance with the interface:

   ```sh
   origin compute create-instance \
     --instance-type //compute.origincloudapis.eu/instanceTypes/gp1.core.2 \
     --image-family //compute.origincloudapis.eu/imageFamilies/<family-id> \
     --key-pair //compute.origincloudapis.eu/projects/<project>/keyPairs/<key-pair-id> \
     --network-interface //network.origincloudapis.eu/projects/<project>/zones/<zone>/networkInterfaces/<network-interface-id> \
     --tag origin:name=web-1
   ```

   Each flag that names another resource takes its full name: its service's host, such as `//compute.origincloudapis.eu/`, followed by the `name` its list or create command prints.

   The instance passes through `INITIALIZING` and `PENDING`. The command waits until it reads `RUNNING`, then prints it. If the launch fails, the command fails with the reason; the instance still exists as `FAILED`, with the reason in `stateReason`. See [Status reasons](../reference/status-reasons.md).

2. Add the options you need. Each is optional:

   | Option | Use it to |
   |---|---|
   | `--image <image>` | Launch a specific image instead of a family's current one, by its full name: a public image's is `//compute.origincloudapis.eu/zones/<zone>/images/<image-id>`, one of your own `//compute.origincloudapis.eu/projects/<project>/zones/<zone>/images/<image-id>`. Give exactly one of `--image` and `--image-family`. |
   | `--boot-volume size_gib=<size>,storage_class=//pvs.origincloudapis.eu/storageClasses/<class>` | Make the root disk bigger than the image, or pick its storage class. Either key can be left out. See [Instance storage](../instance-storage/index.md) and [Storage classes](../../storage/volumes/storage-classes.md). |
   | `--login-user <name>` | Override the image's default user. See [Guest environment](guest-environment.md#login-user). |
   | `--tag <KEY=VALUE>` | Tag the instance; `--tag origin:name=web-1` names it. Repeat it for more tags. See [Tags](../../platform/tags.md). |
   | `--no-wait` | Print the launch's operation at once instead of waiting. Wait for it later with `origin compute wait-operation --operation <operation-name>`. See [Wait for long-running operations](../../platform/access/cli.md#wait-for-long-running-operations). |

3. Find the instance's private addresses. The instance's `interfaceAddresses` lists each network interface with its `ipv4Address` and `ipv6Address`:

   ```sh
   origin compute get-instance --instance <instance-id>
   ```

   `list-instances` shows the same for every instance. See [Network interfaces](../../network/vpcs/network-interfaces.md).

## Give the instance a public address

An instance launched with an interface you created gets no public address of its own, even in a subnet whose auto-assign public IP setting is on. To reach it from the internet, associate a floating IP with its interface. Its subnet's route table also needs a default route to an internet gateway, as the default VPC's has.

1. Allocate a floating IP, and note its `name` and `address`:

   ```sh
   origin network create-floating-ip
   ```

2. Associate it with the instance's network interface:

   ```sh
   origin network create-floating-ip-association \
     --floating-ip <floating-ip-id> \
     --network-interface //network.origincloudapis.eu/projects/<project>/zones/<zone>/networkInterfaces/<network-interface-id>
   ```

See [Floating IPs](../../network/internet-access/floating-ips.md).

## Log in

Verify that you can log in, as the instance's `loginUser`, with the private key of the key pair:

```sh
ssh -i <private-key-file> <login-user>@<public-address>
```

One of the interface's security groups must allow inbound TCP port 22 from your address. The default VPC's default security group allows SSH from anywhere. In a VPC you created, the subnet also needs a route to the internet gateway; see [Create a VPC and subnets](../../network/vpcs/create.md#build-a-network-that-reaches-the-internet).

## Launch from a recipe with the API

A launch can also take a recipe of the instance: its type, image or image family, and optionally its key pair, login user, boot volume, service account, tags, network interface, [local disks](../instance-storage/local-disks.md), [user data](user-data.md) for cloud-init and a [placement group](../placement-groups/launch.md). Where the recipe gives the interface as a spec, a subnet and security groups, the launch creates the interface for the instance. You don't create one beforehand.

Send the recipe as `launchTemplateData` to the `:launch` method of the zone's instances:

```sh
curl -s -X POST \
  "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/eu-central1-az1/instances:launch" \
  -H "Authorization: Bearer $(origin id token --raw)" \
  -H "Content-Type: application/json" \
  -d '{
    "launchTemplateData": {
      "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
      "imageFamily": "//compute.origincloudapis.eu/imageFamilies/<family>",
      "keyPair": "//compute.origincloudapis.eu/projects/<project-id>/keyPairs/<key-pair-id>",
      "bootVolume": {"sizeGib": 40},
      "tags": {"origin:name": "web-1"},
      "networkInterfaces": [{
        "spec": {
          "subnet": "//network.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/subnets/<subnet-id>",
          "securityGroups": ["//network.origincloudapis.eu/projects/<project-id>/regions/eu-central1/securityGroups/<security-group-id>"]
        }
      }]
    }
  }'
```

The answer is the launch's operation, done once the instance is `RUNNING`, as for a launch with an interface you created.

Each entry of `networkInterfaces` holds exactly one of these, and a recipe holds at most one entry:

| Entry | What the launch does |
|---|---|
| `spec` | Creates an interface in `subnet`, in the security groups of `securityGroups`. Without a `subnet`, it uses your project's default subnet, and creates the [default VPC](../../network/vpcs/default-vpc.md) and its subnet the first time a launch needs them. A default subnet gives the interface a public address. Without `securityGroups`, the interface gets its VPC's default security group. |
| `networkInterface` | Takes the existing interface of that full name, which must be free and in the instance's project and zone. It brings its own subnet and security groups. You need `network.interface.attach` on it. |

A recipe with no `networkInterfaces` launches with one interface, as from an empty `spec`.

An interface created from a spec belongs to its instance. It is deleted when you terminate the instance. An instance that ends `FAILED` keeps it, so starting the instance again can use it. An existing interface you named is only released when the instance is terminated, and stays.

A launch refused before the instance exists creates no instance and no interface. A refusal names the recipe's field, such as `launchTemplateData.networkInterfaces[0].spec.subnet`.

To launch from a recipe you keep instead of sending it each time, name a launch template's version as `launchTemplate`, and set in `launchTemplateData` only the fields to change for this launch. See [Launch an instance from a launch template](../launch-templates/launch.md).

## Configure the image at launch

Some image families take their configuration at launch, in `imageConfig`, instead of from user data: an image that runs a container, for example, is told which container image to run and with which settings. Such a family publishes a [configuration schema](../images/image-families.md#configuration-schemas) that says what `imageConfig` may hold and which of the launch's other fields the family refuses or requires. A family without a schema refuses `imageConfig`. To run a container this way, see [Launch a container instance](../container-instances/launch.md).

`imageConfig` is a JSON object, set in `launchTemplateData` or, with `CreateInstance`, on the instance:

```json
"launchTemplateData": {
  "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
  "imageFamily": "//compute.origincloudapis.eu/imageFamilies/<family>",
  "serviceAccount": "//iam.origincloudapis.eu/projects/<project-id>/serviceAccounts/<service-account-id>",
  "imageConfig": {
    "image": "registry.example.com/shop/web:1.4",
    "env": {
      "DB_PASSWORD": {"secret": "//secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/db-password/versions/latest"}
    }
  }
}
```

The launch checks `imageConfig` against the schema version of the image it launches: a launch by `image` against that image's `configSchemaVersion`, a launch by `imageFamily` against the version of the family's current image. A block that is valid against an older version still launches the older images.

- **Whole numbers stay whole.** A number such as `8080` reads back as `8080`. A field the schema types as an integer refuses a fraction such as `8080.5`.
- **References, not values.** A secret or a storage object is named by its full name, never by its content. The instance reads them with its service account, so a block that names a secret version or a storage object needs `serviceAccount`.
- **References are checked at launch.** Each name must be well formed. The launch also checks that the instance's service account could read each reference now:
  - A secret version must exist and be enabled, and its secret must not be deleted. For `versions/latest`, the secret must have an enabled version. The service account needs `secretmanager.secret_version.access` on the secret, for example through `roles/secretmanager.secretAccessor`.
  - A storage object's bucket must exist and not be blocked. The service account needs `objectstorage.object.read` on the bucket. The object itself isn't checked: you can write it after the launch.
  - A volume is checked as a name only. Whether it exists isn't checked.
- **What the launch check doesn't promise.** A launch template version is checked for well-formed names when you create it, and fully at each launch from it. A role binding, a secret or a bucket can change after the launch. The instance's own read decides at run time, and no error is reported to you if it fails then.
- **At most 16 KiB.** That's `imageConfig` serialized as JSON.
- **Fixed for the instance's life.** The instance returns `imageConfig` as given on every read, with `imageConfigSchemaVersion`, the schema version it was checked against (`0` without a block). An update can't change it: launch a new instance with the new configuration.

`imageConfig` holds names, never secret values, so anyone who can read the instance sees it. Keep secret values in Secret Manager and name their versions.

The image's software on the instance reads the block, with the schema version it was checked against, from the [metadata service](../reference/metadata-service.md#image-configuration).

## If the launch is refused

A refused launch creates nothing and costs nothing.

- **`INSUFFICIENT_CAPACITY`**: no machine has room for this type right now. The message names the type and what was short. Retry later or launch a smaller type. See [`INSUFFICIENT_CAPACITY`](../../platform/reference/errors.md#insufficient_capacity).
- **`PRODUCT_UNAVAILABLE`**: the instance type or storage class isn't offered. Pick one whose `available` is `true`. See [`PRODUCT_UNAVAILABLE`](../../platform/reference/errors.md#product_unavailable).
- **Quota**: the launch would take the organization or project past an instance, vCPU or storage limit. The error names the quota. See [Limits](../../platform/reference/limits.md#compute).
- **Root disk too small**: the boot volume's `size_gib` is smaller than the image. The error names the smallest size that works.
- **Local disk refused**: a local disk's size or device name breaks a rule. The error names the disk's field, such as `launchTemplateData.localDisks[0].device`. See [Local disk reference](../instance-storage/local-disks-reference.md#rules-a-launch-checks).
- **`network.interface.attach` missing** (`PERMISSION_DENIED`): the launch names an existing network interface, and you may not attach it. The message names the permission and the interface, and is the same if the interface doesn't exist. Ask for a role with the permission, or launch from a recipe with an interface spec, which doesn't need it.
- **Network interface in use or elsewhere**: the interface is attached to another instance, or isn't in the instance's project and zone. Create a new one in a subnet of the instance's zone, or launch from a recipe with an interface spec.
- **Subnet full**: the subnet of an interface spec has no free address left. Name another subnet of the zone.
- **Subnet or security group elsewhere**: a spec's subnet isn't in the instance's project and zone, or one of its security groups isn't in the instance's project and region.
- **Image configuration refused** (`INVALID_ARGUMENT`): the error names the field and says why.
  - A path in the block, such as `launchTemplateData.imageConfig.env.DB_PASSWORD.secret`, when that value doesn't fit the family's schema: a missing required field, a field the schema doesn't have, a value of the wrong type or out of its range, or a name that isn't well formed. Fix the value; when the block breaks more rules, the message counts the others.
  - `launchTemplateData.imageConfig` when the image's family has no configuration schema, when the family requires a block and the launch has none, or when the block is larger than 16 KiB.
  - Another field of the launch, such as `launchTemplateData.keyPair`, when the family refuses or requires it. The message names the family, for example `the image family <family> takes no SSH key pair`. Leave the field out, or set it.
  - `launchTemplateData.serviceAccount` when the block names a secret version or a storage object and the launch has no service account. The message names the path that needs it.
- **Reference can't be read** (`FAILED_PRECONDITION`): a secret version or a bucket the block names doesn't exist, or the service account can't read it. The message names the path, such as `launchTemplateData.imageConfig.env.DB_PASSWORD.secret: not found, or the service account can't read it`. Both cases give the same message, so the error doesn't tell you about secrets or buckets the service account can't see. Check the name, that the version is enabled, and the service account's role bindings, then launch again.
- **`UNAVAILABLE`**: the launch couldn't check a reference right now. Nothing was created. Retry the launch. A subnet, security group or network interface you created a moment ago can answer this for a few seconds; if it keeps doing so, check that the one you named exists.

For other problems, see [Troubleshoot Compute](../troubleshooting/index.md).

## Next steps

- [Configure the instance at launch with user-data](user-data.md), to install software or run a script at first boot
- [Attach a volume](../instance-storage/attach-detach.md)
- [Associate a floating IP](../../network/internet-access/floating-ips.md)
- [Stop and start an instance](stop-start.md)
- [Terminate the instance when its guest shuts down](shutdown-behavior.md), for an instance that does one job and ends

## Related

- [`create-instance` reference](../reference/cli.md#create-instance)
- [`create-network-interface` reference](../../network/reference/cli.md#create-network-interface)
- [Instance lifecycle](lifecycle.md)
