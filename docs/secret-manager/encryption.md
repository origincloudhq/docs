---
id: encryption
title: Encryption and the default key
description: How Secret Manager encrypts every value with a KMS key of your project, what the default Secret Manager key is, and what happens when the key is disabled.
page_type: concept
parent: home
nav_order: 20
tags: [secret-manager, encryption]
last_reviewed: 2026-11-27
availability: preview
---

# Encryption and the default key

Every value Secret Manager stores is encrypted under a KMS key of the secret's own project and region, named in the secret's `kmsKey`. Secret Manager never stores a value, or a key that would decrypt it, in plaintext.

## How a value is encrypted

Secret Manager uses envelope encryption, as you would with [a data key](../kms/envelope-encryption.md):

```mermaid
sequenceDiagram
  accTitle: Encrypting and reading a secret version
  accDescr: When a version is added, Secret Manager asks the KMS for a data key under the secret's key, encrypts the value with it and stores the ciphertext with the encrypted data key. When the version is read, the zone answering asks its KMS to decrypt the data key and decrypts the value in memory.
  participant You
  participant SM as Secret Manager
  participant KMS
  You->>SM: AddSecretVersion (value)
  SM->>KMS: GenerateDataKey under the secret's key
  KMS-->>SM: data key, and the data key encrypted
  SM->>SM: encrypt the value, keep the ciphertext and the encrypted data key
  You->>SM: AccessSecretVersion
  SM->>KMS: Decrypt the encrypted data key
  KMS-->>SM: data key
  SM-->>You: the value
```

1. Each version gets a data key of its own from the KMS, generated under the secret's key.
2. Secret Manager encrypts the value with the data key, keeps the ciphertext and the data key's own ciphertext, and forgets the data key.
3. To answer a read, the zone answering asks its KMS to decrypt the data key, decrypts the value in memory and returns it.

The data key's encryption context names the secret and the version, so an encrypted value copied to another version doesn't decrypt there. Every `GenerateDataKey` and `Decrypt` shows in your audit log as a use of the key by Secret Manager's [service agent](../iam/service-agents.md), `//iam.origincloudapis.eu/serviceAgents/secretmanager`, beside the `secretmanager.secretVersions.add` or `.access` entry of the request that caused it.

## The default Secret Manager key

A secret created without a `kmsKey` is encrypted under the project's default Secret Manager key in its region. Secret Manager creates that key in your project with the first such secret there:

- It's an `ENCRYPT_DECRYPT` key tagged `origin:name=secretmanager`, one per project and region, shared by every secret of the project in that region that names no key.
- It's a [key the platform manages](../kms/keys.md#keys-the-platform-manages): you see it in your KMS key list, with its uses in the audit log, but you can't disable, rotate or delete it.
- It's deleted with its project, like the project's other keys the platform manages. See [Delete a project](../platform/organizations/projects.md#delete-a-project).

The secret's `kmsKey` names it by its full name, `//kms.origincloudapis.eu/projects/<project-id>/regions/<region>/keys/<key-id>`.

## A key of your own

> **Not yet available.** A secret can't be encrypted under a KMS key you created yet. A `kmsKey` given to CreateSecret is refused with `BAD_REQUEST` on the field `secret.kmsKey`; leave it out to use the default key.

A secret's key is fixed when the secret is created and can't be changed.

## When the key can't be used

While the secret's key is disabled or deleted, adding a version and reading a value are refused with [`CONFLICT`](../platform/reference/errors.md#conflict), and the message names the key. The refusal is recorded in the audit log with reason `key_not_usable`. Once the key is enabled again, or undeleted and enabled before its purge time, both succeed again; nothing about the secret has changed. A value whose key's material was destroyed can't be read again.

Reading or listing secrets and versions doesn't use the key, so it keeps working.

## Related

- [Secrets and versions](secrets.md)
- [KMS keys and versions](../kms/keys.md)
- [Encryption at rest](../platform/encryption-at-rest.md)
