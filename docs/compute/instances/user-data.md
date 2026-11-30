---
id: instances-user-data
title: Configure an instance at launch with user-data
nav_title: User data
description: Pass cloud-init user-data in a launch recipe to install packages, write files or run a script at an instance's first boot, without logging in.
page_type: task
parent: instances
nav_order: 65
tags: [compute, instances, api]
related: [instances-launch, instances-guest-environment, launch-templates-launch]
last_reviewed: 2026-11-30
---

# Configure an instance at launch with user-data

User data is configuration that cloud-init in the guest reads at the instance's first boot. Use it to install and start software, write files or run a script, so the instance is ready without anyone logging in.

You set it as `userData` in a launch recipe: the `launchTemplateData` of a launch, of a [launch template](../launch-templates/index.md) or of one of its versions, or an override at a launch from a template.

## How user-data reaches the guest

```mermaid
flowchart LR
  accTitle: How user data reaches the guest
  accDescr: The launch recipe carries userData. The platform keeps it with the instance and hands it to the machine the instance runs on. At first boot, cloud-init in the guest fetches it from the instance metadata service as user-data, merges it with the platform's vendor-data, and runs it.
  recipe["Launch recipe with userData"] --> instance[Instance]
  instance --> mds["Instance metadata service: /nocloud/user-data"]
  vendor["Platform's vendor-data: login user, key, time"] --> ci
  mds --> ci["cloud-init at first boot"]
  ci --> guest[Configured guest]
```

The platform keeps your user data with the instance and serves it to the guest from the [instance metadata service](../reference/metadata-service.md#boot-configuration) as its NoCloud `user-data`. Beside it, the platform serves its own configuration as `vendor-data`: the login user with your key pair's public key, and time synchronization. See [Guest environment](guest-environment.md).

cloud-init merges the two, and where both set the same thing, yours wins. A `users` list of your own replaces the platform's, so the login user isn't created unless you list it yourself. A script, or a `#cloud-config` without `users`, leaves the login user as it is.

cloud-init runs most of what user data asks for once per instance, at its first boot: a script, `packages`, `runcmd` and `write_files` don't run again when you stop and start the instance. User data is fixed for the instance's life. To change it, launch a new instance.

> **Warning:** Anyone on the instance can read its user data from the metadata service, without credentials. Don't put passwords, keys or tokens in it. Fetch a secret at boot instead, for example with the instance's [service account](service-account.md) and [Secret Manager](../../secret-manager/read-from-instance.md).

## Formats and limits

`userData` is bytes, sent base64-encoded in JSON. Any format cloud-init accepts works, and the platform checks nothing but the size:

| Format | Starts with |
|---|---|
| cloud-config | `#cloud-config` |
| Shell script | `#!`, such as `#!/bin/sh` |
| MIME multipart, several parts in one | `Content-Type: multipart/mixed` |
| Any of these, gzip-compressed | the gzip header; cloud-init decompresses it |

User data is at most 16 KiB (16,384 bytes) after base64 decoding. Compress a larger cloud-config with gzip, or have a short script download the rest.

Without `userData`, the guest's `user-data` is empty and the instance boots with the platform's configuration only.

## Before you begin

- What [Launch an instance](launch.md#before-you-begin) needs.
- An image with cloud-init, which the platform-provided images include.
- A security group on the instance's interface that admits the traffic your software serves, such as TCP port 80. The default VPC's default security group admits SSH, HTTP, HTTPS and ICMP.

## Launch an instance that serves a web page

1. Write a cloud-config that installs and starts nginx, as `cloud-config.yaml`:

   ```yaml
   #cloud-config
   packages:
     - nginx
   runcmd:
     - systemctl enable --now nginx
   ```

2. Launch with it, base64-encoded, as the recipe's `userData`:

   ```sh
   USER_DATA="$(base64 -w0 cloud-config.yaml)"
   curl -s -X POST \
     "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/eu-central1-az1/instances:launch" \
     -H "Authorization: Bearer $(origin id token --raw)" \
     -H "Content-Type: application/json" \
     -d '{
       "launchTemplateData": {
         "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
         "imageFamily": "//compute.origincloudapis.eu/imageFamilies/<family>",
         "keyPair": "//compute.origincloudapis.eu/projects/<project-id>/keyPairs/<key-pair-id>",
         "tags": {"origin:name": "web-1"},
         "userData": "'"${USER_DATA}"'"
       }
     }'
   ```

   On macOS, `base64 -i cloud-config.yaml` encodes without line breaks.

   The answer is the launch's operation. With no `networkInterfaces`, the launch creates an interface in your project's default subnet, which has a public address. See [Launch from a recipe with the API](launch.md#launch-from-a-recipe-with-the-api).

A shell script works the same way: encode a file that starts with `#!/bin/sh` and send it as `userData`. cloud-init runs it as `root` once, at the end of the first boot.

## Keep user-data in a launch template

Set `userData` in the template's `launchTemplateData` when you [create the template](../launch-templates/create.md) or [a version](../launch-templates/versions-create.md). Every launch from the version gets it.

At a launch from a template, `userData` in `launchTemplateData` replaces the version's whole for that launch. Leave it out to keep the version's. See [Launch from a template](../launch-templates/launch.md).

No response shows user data: not the instance, not the template, not its versions. Keep your own copy of what you sent.

## Verify

Once the operation is done and the instance is `RUNNING`, give cloud-init a minute or two to install the packages, then ask the instance's public address for the page:

```sh
curl -sS http://<public-address>/
```

nginx's welcome page answers. To see what cloud-init did, log in and read its log:

```sh
sudo cloud-init status --long
sudo tail -n 50 /var/log/cloud-init-output.log
```

## If this fails

- **`BAD_REQUEST` on `launchTemplateData.userData`, naming 16384 bytes.** The decoded user data is larger than 16 KiB. Compress it with gzip, or download the rest at boot.
- **`BAD_REQUEST`: invalid request.** `userData` isn't valid base64. Encode the file without line breaks, as above.
- **The instance runs, but nothing was configured.** cloud-init reported an error: read `/var/log/cloud-init-output.log` on the instance. A cloud-config must start with `#cloud-config` on its first line, and a script with `#!`.
- **You can't log in.** Your user data has a `users` list without the login user. Launch again with the login user in the list, or without `users`.

## Related

- [Guest environment](guest-environment.md)
- [Instance metadata service](../reference/metadata-service.md)
- [Launch an instance](launch.md)
- [Launch an instance from a launch template](../launch-templates/launch.md)
