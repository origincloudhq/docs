---
id: upgrade-cluster
title: Upgrade a cluster's Kubernetes version
nav_title: Upgrade a cluster
description: Upgrade a cluster's control plane to the next Kubernetes minor version, follow the upgrade, and keep your node pools within one minor version of it.
page_type: task
parent: home
nav_order: 45
tags: [kubernetes]
last_reviewed: 2026-12-27
---

# Upgrade a cluster's Kubernetes version

You upgrade a cluster by changing its `kubernetesVersion` to the next minor version, such as from `1.35` to `1.36`. Origin Cloud then replaces the control plane's servers one after another, and the cluster's API keeps answering. Your nodes and what runs on them aren't touched.

> **Warning:** An upgrade can't be undone. A cluster never goes back to an earlier Kubernetes version. Try the new version on a test cluster first.

## Before you begin

- You hold `kubernetes.cluster.update` on the cluster, for example through `roles/kubernetes.admin`. See [Assign roles](../iam/assign-roles.md).
- The `origin` CLI, version 7.4.0 or later, is logged in, with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set. The commands below take the cluster's id, `cls-…`; `origin kubernetes list-clusters` lists your clusters.
- The cluster is `RUNNING`.
- Every node pool runs the cluster's present version, and its own upgrade is finished: it's `RUNNING`. See [The order of an upgrade](#the-order-of-an-upgrade).
- Your manifests and controllers don't use an API the new version removes. Check the [Kubernetes deprecation guide](https://kubernetes.io/docs/reference/using-api/deprecation-guide/).

## Upgrade the control plane

1. Set the cluster's version to the next minor version. `--yes` confirms that the upgrade can't be undone; without it, the command changes nothing:

   ```sh
   origin kubernetes update-cluster --cluster <cluster-id> --kubernetes-version 1.36 --yes
   ```

   The command doesn't wait for the upgrade: it prints the cluster, with the new `kubernetesVersion` and the state `UPDATING`.

2. Read the cluster until its `state` is `RUNNING`:

   ```sh
   origin kubernetes get-cluster --cluster <cluster-id>
   ```

3. Check the version the API server runs:

   ```sh
   kubectl version
   ```

   `Server Version` shows a release of the new minor version.

Within a few minutes after the cluster is `RUNNING`, its [add-ons](index.md#add-ons-origin-cloud-manages) move to the versions for the new Kubernetes version.

## The order of an upgrade

A node runs the control plane's minor version or the one before it, never a newer one. So upgrade in this order:

1. The control plane, by one minor version.
2. Each node pool, to the control plane's version. See [Upgrade a node pool](upgrade-node-pools.md).
3. The control plane again, if you want to go further, once every node pool's upgrade is finished.

```mermaid
flowchart LR
  accTitle: The order of an upgrade over two minor versions
  accDescr: The control plane goes from 1.35 to 1.36 first, then every node pool goes to 1.36, and only then can the control plane go to 1.37.
  a[Control plane 1.35<br/>nodes 1.35] --> b[Control plane 1.36<br/>nodes 1.35]
  b --> c[Control plane 1.36<br/>nodes 1.36]
  c --> d[Control plane 1.37<br/>nodes 1.36]
```

An upgrade that would leave a node more than one minor version behind is refused, and the error names its node pool. What counts is the version the nodes run: while a node pool's upgrade is running or paused, it still has nodes of the version before, so finish that upgrade first.

While the control plane is being upgraded, no node of the new version is launched. A node pool you create in that time waits in `PROVISIONING` until the upgrade is done, and a node pool can't be upgraded to the new version before then.

## If the upgrade is refused

| Code | Cause | What to do |
|---|---|---|
| `CONFLICT` | The version skips a minor version. | Upgrade one minor version at a time. |
| `CONFLICT` | The version is older than the cluster's. | A cluster can't go back to an earlier version. |
| `CONFLICT` | The cluster isn't `RUNNING`. | Wait until it is, then try again. |
| `CONFLICT` | A node pool's nodes would be more than one minor version behind. | [Upgrade the node pool](upgrade-node-pools.md) the error names first. If its upgrade is running or paused, wait until it's finished. |
| `BAD_REQUEST` | The version is malformed, or the region doesn't support it. | Name a supported version as `<major>.<minor>`. |

Setting the version the cluster already has changes nothing.

## If the upgrade takes long

If the upgrade can't go on, or takes longer than 10 minutes, the cluster stays `UPDATING` and its `stateReason` says why. Origin Cloud keeps trying, and the cluster's API keeps answering. You don't need to do anything. If the cluster is still `UPDATING` after an hour, contact support with the cluster's name.

You can change the cluster's [endpoint allow-list](restrict-api-access.md) during an upgrade. The cluster is `RUNNING` again once both changes are done, and `stateReason` says which of the two it is about.

## Related

- [Upgrade a node pool](upgrade-node-pools.md): the next step after the control plane.
- [States](reference/index.md#states): what each cluster state means.
- [Restrict access to a cluster's API](restrict-api-access.md): the other change that makes a cluster `UPDATING`.
