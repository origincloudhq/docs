---
id: create-secret
title: Create a secret
description: Create a secret under an id you choose, give it its first value, and check that it's encrypted under your project's default Secret Manager key.
page_type: task
parent: home
nav_order: 50
tags: [secret-manager, secrets, api]
last_reviewed: 2026-11-30
availability: preview
---

# Create a secret

Create a secret under the id your software will use for it, then add its first value as version 1. A new secret has no version, and reading it fails until you add one.

## Before you begin

- The `origin` CLI, logged in, to get an access token. See [Use the REST APIs](../platform/access/api.md).
- `secretmanager.secret.create` on the project, to create the secret, and `secretmanager.secret_version.add` on it, to add a version. Owner, `roles/secretmanager.admin` and `roles/secretmanager.editor` hold both.
- The examples use `eu-central1`, `<project-id>` and the secret id `billing-db-password`. Replace them with your own.

## Create the secret

1. Choose the secret's id: 1 to 63 lowercase letters, digits and hyphens, starting with a letter. It can't be changed later.

2. Create the secret, with the id in `secretId`:

   ```sh
   curl -sS -X POST \
     "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets?secretId=billing-db-password" \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d '{"tags": {"origin:name": "Billing database password"}}'
   ```

   The response is the secret, `ACTIVE`, with `kmsKey` naming the project's default Secret Manager key in the region. The first secret of a project in a region creates that key. See [Encryption and the default key](encryption.md).

   With the `origin` CLI v4.0.0 or later, create it with `create-secret` instead:

   ```sh
   origin secretmanager create-secret --project <project-id> --region eu-central1 \
     --secret-id billing-db-password --tag "origin:name=Billing database password"
   ```

   An id already taken, also by a deleted secret in its recovery window, is refused with `CONFLICT`. An id that doesn't fit the rules is refused with `BAD_REQUEST`.

## Add the first value

1. Encode the value in base64. Keep it out of your shell history and out of files others can read: read it from a file only you can read, or from standard input.

   ```sh
   DATA=$(base64 -w0 < db-password.txt)
   ```

2. Add it as a version:

   ```sh
   curl -sS -X POST \
     "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password:addVersion" \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d "{\"payload\": {\"data\": \"$DATA\"}}"
   ```

   The response is the version, `projects/<project-id>/regions/eu-central1/secrets/billing-db-password/versions/1`, `ENABLED`. It's now `latest`. The response never holds the value.

   With the `origin` CLI v4.0.0 or later, skip the base64 step: `add-secret-version` reads the value byte for byte from the file, or from standard input with `--data-file -`:

   ```sh
   origin secretmanager add-secret-version \
     --parent //secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/billing-db-password \
     --data-file db-password.txt
   ```

   A value over 64 KiB, or an empty one, is refused with `BAD_REQUEST`.

## Verify the secret

1. Read the secret back, and check that `kmsKey` is set:

   ```sh
   curl -sS "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password" \
     -H "$(origin id token --as-header --raw)"
   ```

2. List the project's KMS keys in the region. The key `kmsKey` names is among them, tagged `origin:name=secretmanager`, with `platformManaged` set:

   ```sh
   curl -sS "https://kms.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/keys" \
     -H "$(origin id token --as-header --raw)"
   ```

## Retry safely

CreateSecret and AddSecretVersion take a `requestId`, a UUID: a repeat with the same id within a day returns what the first request did instead of creating a second secret or version. CreateSecret takes it as a query parameter, AddSecretVersion in the body. See [Retry a request safely](../platform/access/api.md#retry-a-request-safely).

## Next steps

- [Let a workload read it](read-from-instance.md)
- [Add and read a version](add-version.md)
