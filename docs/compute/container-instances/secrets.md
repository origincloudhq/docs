---
id: container-instances-secrets
title: Give a container secrets
nav_title: Use secrets
description: Pass a password or a key from Secret Manager to a container instance as an environment variable or a file, without the value in the configuration.
page_type: task
parent: container-instances
nav_order: 30
tags: [compute, instances, security, service-accounts, api]
related: [instances-service-account, reference-container-configuration]
last_reviewed: 2026-12-23
---

# Give a container secrets

Name a secret version in the container configuration, and the instance reads its value from Secret Manager each time it starts the container. The value reaches the container as an environment variable or as a file. It never appears in the configuration, and the instance never writes it to a disk.

> **Important:** A plain `env` value and a file's `content` are not secret. Every read of the instance or of a launch template returns them. Put passwords and keys in Secret Manager.

## Before you begin

- A secret with an enabled version, for example `db-password`. See [Create a secret](../../secret-manager/create-secret.md).
- `iam.service_account.act_as` on the service account the instance runs as, to launch with it. See [Run an instance as a service account](../instances/service-account.md#before-you-begin).
- Permission to create a service account and to bind roles. See [Use service accounts](../../iam/service-accounts.md#before-you-begin).
- A way out to the internet for the instance: it reads secrets at Secret Manager's public address. See [Network](how-it-works.md#network).

## Let a service account read the secret

1. Create a `WORKLOAD` service account in the project, and note the `name` in the answer:

   ```sh
   curl -sS -X POST \
     https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/serviceAccounts \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d '{"displayName": "shop-web", "type": "WORKLOAD"}'
   ```

2. Let it read exactly this secret:

   ```sh
   curl -sS -X POST \
     https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d '{
       "member": "//iam.origincloudapis.eu/projects/<project-id>/serviceAccounts/<service-account-id>",
       "role": "//iam.origincloudapis.eu/roles/secretmanager.secretAccessor",
       "resources": ["//secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/db-password"]
     }'
   ```

## Launch with the secret

Set `serviceAccount` in the recipe, and name the secret version in `env`, in `files` or in both:

```json
{
  "launchTemplateData": {
    "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
    "imageFamily": "//compute.origincloudapis.eu/imageFamilies/origin-linux-13-container",
    "bootVolume": {"sizeGib": 10},
    "networkInterfaces": [{"spec": {}}],
    "serviceAccount": "//iam.origincloudapis.eu/projects/<project-id>/serviceAccounts/<service-account-id>",
    "imageConfig": {
      "image": "registry.example.com/shop/web:1.4",
      "env": {
        "DB_USER": "shop",
        "DB_PASSWORD": {"secret": "//secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/db-password/versions/latest"}
      },
      "files": [{
        "path": "/run/secrets/db-password",
        "mode": "0400",
        "secret": "//secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/db-password/versions/latest"
      }]
    }
  }
}
```

Send it as in [Launch with the CLI](launch.md#launch-with-the-cli) or [Launch with the REST API](launch.md#launch-with-the-rest-api). With Terraform, set `service_account` on the instance and write the same fields in `image_config`:

```hcl
  service_account = origincloud_iam_service_account.web.id

  image_config = jsonencode({
    image = "registry.example.com/shop/web:1.4"
    env = {
      DB_USER     = "shop"
      DB_PASSWORD = { secret = "${origincloud_secret_manager_secret.db.id}/versions/latest" }
    }
  })
```

The launch checks that each version exists and that the service account can read it. If not, it's refused with `FAILED_PRECONDITION`, naming the field, and nothing is created. See [If the launch is refused](../instances/launch.md#if-the-launch-is-refused).

## Choose between a variable and a file

Use a file for a certificate, a private key or any value longer than a line, and wherever the program can read one: environment variables are inherited by every process the program starts, and often end up in crash reports.

A secret file holds the value byte for byte. It belongs to the user the container runs as, so mode `0400` lets that user alone read it.

## Use a new value

`versions/latest` means the newest enabled version at the moment the container starts. A running container keeps the value it started with. To pick up a new one, stop and start the instance:

```sh
origin compute stop-instance --instance <instance-id>
origin compute start-instance --instance <instance-id>
```

A version named by its number never changes. To move to another number, [replace the instance](replace.md). See also [Rotate a secret by hand](../../secret-manager/rotate-secret.md).

If the value can't be read at a start, for example because the version was disabled, the container isn't started, and the instance tries again until it can.

## Verify

Every read is recorded in your organization's [audit log](../../iam/audit-log.md), with the service account as the actor and the instance in `details.instance`. An entry shows that the instance got as far as starting the container.

## Related

- [Container configuration](../reference/container-configuration.md#env)
- [Access to secrets](../../secret-manager/access.md)
