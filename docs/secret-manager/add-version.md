---
id: add-version
title: Add and read a version
description: Add a new value to a secret as a version, read a value by its version number or as latest, and list a secret's versions.
page_type: task
parent: home
nav_order: 60
tags: [secret-manager, secrets, api]
last_reviewed: 2026-11-29
availability: preview
---

# Add and read a version

Add a version whenever a secret's value changes. Read a value by its version number when you need exactly that value, or as `latest` to follow the newest one.

## Before you begin

- A secret. See [Create a secret](create-secret.md).
- `secretmanager.secret_version.add` on the secret to add a version, and `secretmanager.secret_version.access` to read a value. `roles/secretmanager.secretAccessor` reads values and nothing else.
- `jq`, to take the value out of the response.

## Add a version

Send the value in base64:

```sh
curl -sS -X POST \
  "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password:addVersion" \
  -H "$(origin id token --as-header --raw)" \
  -H "Content-Type: application/json" \
  -d "{\"payload\": {\"data\": \"$(base64 -w0 < new-db-password.txt)\"}}"
```


The response names the new version by its number, one above the secret's newest, and it's `ENABLED`. It's `latest` from now on. The older versions stay as they are: software that reads them by number keeps getting their values.

## Read a value

Read version 2, and decode the value:

```sh
curl -sS "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password/versions/2:access" \
  -H "$(origin id token --as-header --raw)" \
  | jq -r '.payload.data' | base64 -d
```


To read the newest enabled version, name `latest` instead of a number: `.../versions/latest:access`. The response's `secretVersion` names the version it read, by its number.

- Right after adding a version, `latest` can still answer the version before it for about a second, in a zone the change hasn't reached yet. To use the value you just added, read it by the number AddSecretVersion answered. See [Where a request is answered](secrets.md#where-a-request-is-answered).
- A version number that hasn't reached the zone yet is refused with `SERVICE_UNAVAILABLE`: retry it. So is a secret or a version that doesn't exist, so check the name if retries keep failing.
- A disabled or destroyed version is refused with `CONFLICT`. With no enabled version, `latest` is refused with `NOT_FOUND`.

Every read is recorded in the audit log, and billed. Software that reads a secret often should keep the value in memory for a while rather than read it on every use.

## List the versions

```sh
curl -sS "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password/versions" \
  -H "$(origin id token --as-header --raw)"
```

The versions are listed newest first, with their states and when each was added, never their values. Destroyed versions are listed only with `showDeleted=true`.

## Related

- [Secrets and versions](secrets.md)
- [Rotate a secret by hand](rotate-secret.md)
- [API methods](reference/index.md#api-methods)
