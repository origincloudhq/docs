---
id: container-instances-private-registry
title: Pull from a private registry
nav_title: Private registry
description: Store a registry's credentials as a Docker config in Secret Manager and have a container instance pull its image with them.
page_type: task
parent: container-instances
nav_order: 50
tags: [compute, instances, images, security, api]
related: [container-instances-secrets, reference-container-configuration]
last_reviewed: 2026-12-23
---

# Pull from a private registry

A container instance pulls from any registry that speaks HTTPS with a publicly trusted certificate. For a registry that asks for a login, store the credentials in Secret Manager and name the secret in `registryCredentials`.

## Before you begin

- A user name and a password or access token for the registry. Use one that can only read.
- The permissions to create a secret and a service account. See [Give a container secrets](secrets.md#before-you-begin).

## Store the credentials

The secret holds a Docker config in JSON, with one entry in `auths` for the registry:

```json
{"auths": {"registry.example.com": {"username": "<user>", "password": "<access-token>"}}}
```

1. Write it to a file only you can read, `registry.json`.

2. Create the secret and add the file as its first version:

   ```sh
   origin secretmanager create-secret --project <project-id> --region eu-central1 \
     --secret-id registry-credentials
   origin secretmanager add-secret-version \
     --parent //secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/registry-credentials \
     --data-file registry.json
   ```

3. Delete the file.

4. Bind `roles/secretmanager.secretAccessor` on this secret to the instance's service account, as in [Let a service account read the secret](secrets.md#let-a-service-account-read-the-secret).

Rules for the config:

- The key is the registry's host, with its port if it has one, exactly as in the image's name. For Docker Hub, use `docker.io` or `https://index.docker.io/v1/`.
- An entry has `username` and `password`, or `auth`: the base64 of `<user>:<password>`, as `docker login` writes it.
- A config that refers to a credential store (`credsStore`, `credHelpers`) or holds an `identitytoken` doesn't work. `docker login` writes such a config on many computers, so check the file before you upload it.
- If the config has no entry for the image's registry, the image is pulled without a login.

## Launch with the credentials

Name the secret version in `registryCredentials`, and set `serviceAccount`:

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
      "registryCredentials": "//secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/registry-credentials/versions/latest"
    }
  }
}
```

Send it as in [Launch with the CLI](launch.md#launch-with-the-cli) or [Launch with the REST API](launch.md#launch-with-the-rest-api). With Terraform, `registryCredentials` is a field of `image_config` in the same way.

The credentials are used for the pull only. The container doesn't get them, and they aren't written to a disk. The launch checks that the service account can read the secret, not that the registry accepts the login.

## Correct wrong credentials

The instance retries a failed pull, and reads the secret again each time. If you named `versions/latest`, add a corrected version to the secret, and the next attempt uses it. The delay between attempts is at most five minutes.

## Registry limits

A registry may limit pulls per source address, as Docker Hub does for pulls without a login. Instances behind one NAT gateway share its address and so its limit. Pull with a login, or give the instances public addresses of their own.

## Related

- [Container configuration](../reference/container-configuration.md#registrycredentials)
- [Tags and digests](how-it-works.md#tags-and-digests)
