---
id: sign-in
title: Sign in to a cluster with kubectl
nav_title: Sign in to a cluster
description: Write a kubeconfig with the origin CLI so that kubectl signs in to a cluster with your Origin Cloud identity and the rights your roles grant.
page_type: task
parent: home
nav_order: 30
tags: [kubernetes, iam, cli]
last_reviewed: 2026-12-27
---

# Sign in to a cluster with kubectl

`kubectl` reaches a cluster's Kubernetes API with your Origin Cloud identity. The `origin` CLI writes a kubeconfig entry for the cluster, and `kubectl` then runs the CLI to fetch a short-lived token each time it needs one. What you may do inside the cluster follows your Origin Cloud roles; see [Cluster access with Origin Cloud roles](access-control.md).

## Before you begin

- You hold `roles/kubernetes.admin`, `roles/kubernetes.developer` or `roles/kubernetes.viewer` on the cluster or its project, or `roles/owner`. See [Assign roles](../iam/assign-roles.md).
- The cluster is `RUNNING` or `UPDATING`. See [States](reference/index.md#states).
- `kubectl` is installed.
- The `origin` CLI, version 7.4.0 or later, is installed and logged in (`origin id login`), with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set. The commands below take the cluster's id, `cls-…`; `origin kubernetes list-clusters` lists your clusters.
- If the cluster has an [endpoint allow-list](restrict-api-access.md), it admits the address you connect from.

## Write the kubeconfig

1. Write the cluster's entry into your kubeconfig:

   ```sh
   origin kubernetes get-credentials <cluster-id>
   ```

   The command reads the cluster's `endpoint` and `certificateAuthority` and adds a cluster, a user and a context for it to the kubeconfig `kubectl` reads: the file `--kubeconfig` names, else the first file in `KUBECONFIG`, else `~/.kube/config`. Other entries in the file are kept. Running it again replaces the cluster's entries. The three are named `origin_<project-id>_<region>_<cluster-id>`. The context becomes the current one, unless you add `--no-set-current`.

2. Check who you are inside the cluster and what you may do:

   ```sh
   kubectl auth whoami
   kubectl auth can-i --list
   ```

   Your user name is `origin:` followed by your full name in IAM, and your groups are your access levels, such as `origin:kubernetes:view`.

3. Use `kubectl` as usual:

   ```sh
   kubectl get pods --all-namespaces
   ```

The kubeconfig holds no secret: its user entry is a credential plugin that runs `origin` to fetch a token. The token isn't written to disk.

## How the token is fetched

Each time `kubectl` runs, and again whenever the token it holds expires, it runs the credential plugin. The plugin exchanges your Origin Cloud access token at the security token service for a token for this cluster, with your access levels as its groups. It uses the same credentials as the CLI's other commands: your login session, or a service account's credentials in CI or on an instance.

The token lives at most an hour, and never longer than the access token it was exchanged for, so with a login session it usually lasts a few minutes. `kubectl` fetches a new one by itself. When your login session itself expires, log in again with `origin id login`.

Because your roles are read at every sign-in, a role granted or removed shows in your next token. A token already issued keeps its access until it expires, at most an hour.

## Sign in without the CLI

A tool that can't run a credential plugin can send a token itself. Exchange an access token for a cluster token, and pass it as a bearer token:

```sh
TOKEN=$(curl -sS https://sts.origincloudapis.eu/v1/token \
  -d grant_type=urn:ietf:params:oauth:grant-type:token-exchange \
  -d audience=//kubernetes.origincloudapis.eu/projects/<project-id>/regions/eu-central1/clusters/<cluster-id> \
  -d subject_token="$(origin id token --raw)" \
  -d subject_token_type=urn:ietf:params:oauth:token-type:access_token \
  | jq -r .access_token)

kubectl --server "<endpoint>" --certificate-authority ca.pem --token "$TOKEN" get pods
```

`<endpoint>` is the cluster's `endpoint`, and `ca.pem` holds its `certificateAuthority`. The token expires as described above; exchange a new one when it does. See [Cluster sign-in](../iam/reference/index.md#cluster-sign-in) for the exchange's fields and the token's claims.

## If signing in fails

| What you see | Cause and fix |
|---|---|
| The plugin fails with `access_denied` (403) | You hold no access level on the cluster. Ask for `roles/kubernetes.viewer`, `developer` or `admin` on the cluster or its project. `roles/viewer` reads the cluster as a resource, but doesn't sign in to it. |
| The plugin fails with `invalid_grant` | Your access token was refused, usually because your login session expired. Run `origin id login`. |
| The plugin fails with `invalid_target` | The cluster name is malformed, or names a region the token service doesn't serve. Use the cluster's full name. |
| `kubectl` answers `Unauthorized` (401) | The API server didn't accept the token: it was made for another cluster, or it expired. Run `get-credentials` again for this cluster. |
| `kubectl` answers `Forbidden` (403) for one action | You're signed in, but your access level doesn't allow it, such as a viewer creating a pod or reading a secret. |
| A timeout or connection refused | The endpoint's allow-list doesn't admit your address, or the cluster isn't `RUNNING` or `UPDATING`. |

If signing in can't work at all, for example because the cluster can't reach Origin Cloud, a cluster administrator can use [break-glass credentials](break-glass.md).

## Related

- [Cluster access with Origin Cloud roles](access-control.md)
- [Get break-glass credentials for a cluster](break-glass.md)
- [Managed Kubernetes reference](reference/index.md)
