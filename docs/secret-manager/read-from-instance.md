---
id: read-from-instance
title: Read a secret from an instance
description: Let software on an instance read its secrets with the instance's service account, so no password, key or token is stored on the machine.
page_type: task
parent: home
nav_order: 70
tags: [secret-manager, instances, service-accounts, api]
last_reviewed: 2026-12-16
---

# Read a secret from an instance

An instance that runs as a `WORKLOAD` service account reads secrets with the credential its metadata service hands out. Bind the account to exactly the secrets the software needs, and nothing secret is stored on the instance, in its image or in its snapshots.

```mermaid
sequenceDiagram
  accTitle: An instance reads a secret
  accDescr: Software on the instance gets its service account's access token from the metadata service, then reads the secret's value from Secret Manager, which allows it because a role binding lists that secret for the service account.
  participant App as Software on the instance
  participant MDS as Metadata service
  participant SM as Secret Manager
  App->>MDS: session token, then the service account's access token
  MDS-->>App: access token, valid 5 minutes
  App->>SM: AccessSecretVersion with the access token
  SM-->>App: the value, if a binding lists the secret for the account
```

## Before you begin

- A secret with a version. See [Create a secret](create-secret.md).
- A `WORKLOAD` service account for the software, and an instance that runs as it. See [Run an instance as a service account](../compute/instances/service-account.md).
- A route from the instance's subnet to the internet, through an Internet Gateway or a NAT gateway: the instance reaches Secret Manager at its public address.
- `iam.role.assign` on the organization, and the permissions of `roles/secretmanager.secretAccessor` on the secret yourself, to bind the role. See [Who can assign a role](../iam/access-model.md#who-can-assign-a-role).

## Let the service account read the secret

Bind `roles/secretmanager.secretAccessor` to the service account on the secret's project, limited to the secret:

```sh
curl -X POST -H "Authorization: Bearer $(origin id token)" -H "Content-Type: application/json" \
  https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
  -d '{"member": "//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>",
       "role": "//iam.origincloudapis.eu/roles/secretmanager.secretAccessor",
       "resources": ["//secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/billing-db-password"]}'
```

List each secret the software reads in `resources`, up to 100. To give it one more secret later, replace the binding's list with `UpdateRoleBinding`; see [Add or remove a resource from a binding](../iam/assign-roles.md#add-or-remove-a-resource-from-a-binding).

Check the binding before you rely on it: list the bindings that apply to the secret.

```sh
origin iam list-role-bindings --organization <org-id> \
  --resource //secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/billing-db-password
```

## Read the secret on the instance

### Read the secret with the CLI

With the `origin` CLI v4.0.0 or later installed on the instance and no login session, it calls as the instance's service account, with the credential of the metadata service. Give the project and region, or set them in the environment (`ORIGINCLOUD_PROJECT`, `ORIGINCLOUD_REGION`):

```sh
origin secretmanager access-secret-version --project <project-id> --region eu-central1 \
  --secret billing-db-password --version latest --out-file /run/billing/db-password
```

The value is written byte for byte to the file, which only the user that ran the command can read, and appears nowhere else; without `--out-file`, it goes to standard output. Put the file in a directory held in memory, such as one under `/run`, so the value isn't written to the instance's disk.

### Read the secret from your program

On the instance, get the service account's access token from the metadata service, then read the value. The platform's Debian images include Python and not `curl`, so this example uses Python's standard library:

```sh
python3 - <<'EOF'
import base64, json, urllib.request as request

metadata = "http://169.254.169.254"
session = request.urlopen(request.Request(
    metadata + "/latest/api/token", method="PUT",
    headers={"X-Origincloud-Metadata-Token-TTL-Seconds": "300"})).read().decode()
token = json.load(request.urlopen(request.Request(
    metadata + "/latest/meta-data/service-account/token",
    headers={"X-Origincloud-Metadata-Token": session})))["access_token"]

secret = "projects/<project-id>/regions/eu-central1/secrets/billing-db-password"
answer = json.load(request.urlopen(request.Request(
    "https://secretmanager.origincloudapis.eu/v1beta1/" + secret + "/versions/latest:access",
    headers={"Authorization": "Bearer " + token})))
value = base64.b64decode(answer["payload"]["data"])
print("read", answer["secretVersion"], len(value), "bytes")
EOF
```

Use `value` in your program; don't print it or write it to a file. The access token lives five minutes: get a new one from the metadata service before it expires, rather than keeping one.

The read is recorded in the audit log with the service account as the actor and the instance in `details.instance`.

## If the read is refused

| Response | Meaning |
|---|---|
| `403` `FORBIDDEN` | No binding gives the service account `secretmanager.secret_version.access` on this secret. Check that the binding lists this secret, by its full name, in the right project and region. |
| `409` `CONFLICT` | The version is disabled or destroyed, the secret is deleted, or its key can't be used. The message says which. |
| `404` `NOT_FOUND` | The request named `latest`, and no version is enabled. |
| `503` `SERVICE_UNAVAILABLE` | Retry: a version just added hasn't reached the zone that answered yet. If it goes on for more than a few seconds, the name is wrong: the secret or the version doesn't exist. |
| No answer | The instance can't reach the internet. Check its subnet's route table. |

For errors from the metadata service, see [Get the credential on the instance](../compute/instances/service-account.md#get-the-credential-on-the-instance).

## Related

- [Access to secrets](access.md)
- [Run an instance as a service account](../compute/instances/service-account.md)
- [Troubleshoot Secret Manager](troubleshooting/index.md)
