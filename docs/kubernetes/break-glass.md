---
id: break-glass
title: Get break-glass credentials for a cluster
nav_title: Break-glass credentials
description: Get a kubeconfig that signs in to a cluster as a cluster administrator for at most one hour, when you can't sign in any other way.
page_type: task
parent: home
nav_order: 50
tags: [kubernetes, security]
last_reviewed: 2026-12-27
---

# Get break-glass credentials for a cluster

Break-glass credentials are a kubeconfig that signs in to a cluster's Kubernetes API as a cluster administrator. Its client certificate is valid for at most one hour. The usual way in is [signing in with your Origin Cloud identity](sign-in.md), at the access level your roles grant, such as `kubernetes.cluster.access_admin`. Break-glass credentials are for when that sign-in fails, for example when the cluster can't reach Origin Cloud to check your identity or a broken admission webhook blocks your usual account.

## Before you begin

- You hold `roles/kubernetes.admin` on the cluster or its project, or `roles/owner`. Only these roles grant `kubernetes.cluster.get_break_glass_credentials`. See [Assign roles](../iam/assign-roles.md).
- The cluster is `RUNNING` or `UPDATING`. An `UPDATING` cluster's API keeps answering, also while a refused change is retried. See [States](reference/index.md#states).
- The `origin` CLI, version 7.4.0 or later, is logged in, with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set. The commands below take the cluster's id, `cls-…`; `origin kubernetes list-clusters` lists your clusters.
- `jq` is installed, to take the kubeconfig out of the answer.

## What you get

Each call issues a new client certificate with these properties:

- It names you. The Kubernetes user is your full name, such as `//iam.origincloudapis.eu/users/<user-id>`, so the cluster's own audit records show who acted.
- It is in the `system:masters` group. That group has every right in the cluster, and role bindings inside the cluster can't take them away.
- It expires at `expireTime`, 55 minutes after it was issued. Its validity starts five minutes before the issue, to allow for clocks that run behind, so it is valid for one hour in all. It can't be renewed or revoked: call again for a new one.
- It is recorded in your organization's [audit log](../iam/audit-log.md), with you, the cluster and the certificate's serial number. The action is `kubernetes.clusters.getBreakGlassCredentials`.

The private key is generated for your request alone and returned only in the response. Origin Cloud doesn't keep it.

The following diagram shows what happens when you call the method.

```mermaid
sequenceDiagram
  accTitle: Getting break-glass credentials
  accDescr: You ask the Managed Kubernetes API for credentials. It checks your permission, generates a key pair, has the cluster's certificate authority sign a one-hour certificate naming you, records the issue in the audit log and returns a kubeconfig. You then call the cluster's API with it.
  participant You
  participant API as Managed Kubernetes API
  participant CA as Cluster's certificate authority
  participant K8s as Cluster's Kubernetes API
  You->>API: GET <cluster>:getBreakGlassCredentials
  API->>API: Check the permission, generate a key pair
  API->>CA: Sign a certificate for the public key, naming you
  CA-->>API: Certificate, valid for one hour
  API->>API: Record the issue in the audit log
  API-->>You: kubeconfig and expireTime
  You->>K8s: kubectl, with the client certificate
```

## Get the credentials

1. Request the credentials and save the kubeconfig to a file only you can read:

   ```sh
   umask 077
   origin kubernetes get-break-glass-credentials --cluster <cluster-id> -o json \
     | jq -r .kubeconfig > break-glass.kubeconfig
   ```

2. Use the kubeconfig with `kubectl`:

   ```sh
   kubectl --kubeconfig break-glass.kubeconfig get nodes
   ```

3. When you're done, delete the file:

   ```sh
   rm break-glass.kubeconfig
   ```

Treat the kubeconfig like a password until it expires: anyone who has the file has full control of the cluster.

## If the request is refused

| Code | Cause |
|---|---|
| `FORBIDDEN` | You don't hold `kubernetes.cluster.get_break_glass_credentials` on the cluster. |
| `CONFLICT` | The cluster isn't `RUNNING` or `UPDATING`. |
| `SERVICE_UNAVAILABLE` | Retryable: the cluster's control plane can't be reached right now. |

See the [Managed Kubernetes reference](reference/index.md#errors) for every error.

## Related

- [Managed Kubernetes reference](reference/index.md)
- [What is Origin Cloud Managed Kubernetes?](index.md)
