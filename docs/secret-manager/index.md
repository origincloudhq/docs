---
id: home
title: What is Origin Cloud Secret Manager?
nav_title: Secret Manager
description: Secret Manager keeps passwords, API keys and other secrets as versioned values encrypted by the KMS, readable per secret by the workloads you allow.
page_type: overview
parent: null
nav_order: 0
tags: [overview, secret-manager, secrets]
last_reviewed: 2026-11-29
availability: preview
---

# What is Origin Cloud Secret Manager?

Secret Manager keeps the values your software needs but shouldn't carry: a database password, an API key, a TLS private key. You store a value once, as a version of a secret, and your programs read it when they need it. A value is always encrypted with a KMS key of your project, every read is recorded in your organization's audit log, and you decide secret by secret who may read it.

An instance that runs as a service account reads its secrets with the credential the platform gives it, so no password, key or token sits on the machine, in its image or in its snapshots.

> **Note:** Secret Manager is a preview (`v1beta1`): names and fields may still change. Use it with the Terraform provider from v0.39.0, the SDKs, the MCP tools or the REST API. See [Tools](reference/index.md#tools).

The following diagram shows how the parts relate.

```mermaid
flowchart TD
  accTitle: Parts of Origin Cloud Secret Manager
  accDescr: A project holds secrets in a region. A secret has numbered versions, each one value; latest is the newest enabled one. Every value is encrypted under a KMS key of the project. A workload reads a version when a role binding lets it.
  proj[Project] --> secret[Secret in a region]
  secret --> v1[Version 1, disabled]
  secret --> v2[Version 2, enabled = latest]
  key[KMS key of the project] -.->|encrypts every value| secret
  sa[Service account of a workload] -->|reads, if a binding allows| v2
```

A secret belongs to a project and a region, such as `eu-central1`. Every availability zone of the region answers reads of its values, so they keep working while any one zone of the region is down.

## Key concepts

**Secret**  
A named container for one value that changes over time, named `projects/<project-id>/regions/<region>/secrets/<secret-id>`. You choose its id, such as `billing-db-password`. See [Secrets and versions](secrets.md).

**Version**  
One value of a secret, which never changes. Versions are numbered from 1; `latest` is the newest enabled one. See [Versions](secrets.md#versions).

**Encryption key**  
The KMS key every value of a secret is encrypted under: by default, a key Secret Manager creates in your project. See [Encryption and the default key](encryption.md).

**Access per secret**  
A role binding can list exactly the secrets it covers, so a workload reads its own secrets and no others. See [Access to secrets](access.md).

**Recovery window**  
A deleted secret can be restored for 7 to 30 days before it's destroyed. See [Deletion and the recovery window](deletion.md).

## What you can do

- [Create a secret](create-secret.md) and give it its first value.
- [Add and read a version](add-version.md).
- [Read a secret from an instance](read-from-instance.md) with the instance's service account.
- [Rotate a secret by hand](rotate-secret.md): add a new value, move your software to it, then retire the old one.
- [Delete and restore a secret](delete-restore.md).

## Ways to access Secret Manager

**REST API**  
The Secret Manager API answers at `https://secretmanager.origincloudapis.eu`, and at the regional name `https://secretmanager.eu-central1.origincloudapis.eu`. See [Call the Secret Manager API](reference/index.md#call-the-secret-manager-api) and [API methods](reference/index.md#api-methods).

## Access

Each method needs a `secretmanager.secret.*` or `secretmanager.secret_version.*` permission on the secret, or on its project to list and create secrets. Owner holds them all, and Viewer reads secrets and versions but never a value. To give a person or a program only what it uses, assign one of the Secret Manager roles:

- `roles/secretmanager.secretAccessor`: read values, nothing else. For a workload.
- `roles/secretmanager.viewer`: read secrets and versions, never their values.
- `roles/secretmanager.editor`: manage secrets and versions without reading their values.
- `roles/secretmanager.admin`: full control, including reading values and deleting a secret at once.

See [Access to secrets](access.md) and [Permissions and roles](reference/index.md#permissions-and-roles).

## Pricing

Secret Manager bills two things: the time each version is kept, enabled or disabled, until it's destroyed, and each read of a value that's answered with the value. See the [price list](../pricing/reference/price-list-api.md#secretmanager_secret_version).

## Related services

- [KMS](../kms/index.md) – the keys your secrets' values are encrypted with
- [IAM](../iam/index.md) – roles, service accounts and the audit log that records every read
- [Compute](../compute/index.md) – instances that run as a service account

## Next steps

- [Create a secret](create-secret.md)
- [Read a secret from an instance](read-from-instance.md)
- [Troubleshoot Secret Manager](troubleshooting/index.md)
