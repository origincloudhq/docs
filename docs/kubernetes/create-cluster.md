---
id: create-cluster
title: Create a cluster
description: Create a Managed Kubernetes cluster with the origin CLI, choose its Kubernetes version and who can reach its endpoint, and wait until it runs.
page_type: task
parent: home
nav_order: 25
tags: [kubernetes, getting-started, cli]
last_reviewed: 2026-12-28
---

# Create a cluster

You create a cluster by naming its Kubernetes version. Origin Cloud brings up its control plane and its endpoint, and installs the [managed add-ons](index.md#add-ons-origin-cloud-manages). The cluster has no nodes until you [add a node pool](add-node-pool.md).

A cluster is billed from its creation until its deletion completes, whatever its state. See [Pricing](index.md#pricing).

## Before you begin

- You hold `kubernetes.cluster.create` on the project, for example through `roles/kubernetes.admin`. See [Assign roles](../iam/assign-roles.md).
- The project's billing account has a verified payment method. See [Add a payment method](../platform/billing/payment-method.md).
- Your organization has room for another cluster. See [Limits](reference/index.md#limits).
- The `origin` CLI, version 7.4.0 or later, is logged in, with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set.

## Create the cluster

1. Choose one of the [supported versions](reference/index.md#supported-versions). You can upgrade a cluster later, one minor version at a time, but never go back to an earlier version.

2. Create the cluster:

   ```sh
   origin kubernetes create-cluster --kubernetes-version 1.36 \
     --tag origin:name=my-cluster \
     --endpoint-allow-list 203.0.113.0/24
   ```

   `--endpoint-allow-list` names an IPv4 range that can reach the cluster's API; repeat it for more. Leave it out to admit every source, and change the list whenever you like; see [Restrict access to a cluster's API](restrict-api-access.md).

   The command waits until the cluster is `RUNNING`, then prints it. The last part of its `name` is the cluster's id, `cls-…`, which the other commands take. With `--no-wait`, the command prints the [operation](reference/index.md#operations) at once instead; see [Wait for long-running operations](../platform/access/cli.md#wait-for-long-running-operations).

3. Read the cluster. Its `state` is `RUNNING`, and its `endpoint` is the URL of its Kubernetes API:

   ```sh
   origin kubernetes get-cluster --cluster <cluster-id>
   ```

If the cluster is `FAILED`, its `stateReason` says why. A `FAILED` cluster doesn't recover and is still billed: [delete it](delete-cluster.md), resolve the cause and create it again.

## What a cluster adds to your project

Creating a cluster changes the project's IAM as well. You see these entries among the project's role bindings and service accounts:

- **The Kubernetes service agent's binding.** With the project's first cluster, `//iam.origincloudapis.eu/serviceAgents/kubernetes` is bound `roles/kubernetes.node-pool-agent` on the project, by the time the cluster is `RUNNING`. It launches and deletes the nodes of your node pools with it.
- **Four service accounts per cluster.** One is for the cluster's nodes, one for its cloud controller manager, one for its CSI controller and one for its cluster autoscaler. For each, the agent is also bound `roles/kubernetes.node-account-user`, limited to that account.

> **Important:** Don't remove the agent's bindings. Nothing makes them again on its own, and without them node pools can't be created, changed or deleted. The refusal names the missing binding and how to restore it.

Deleting the cluster removes its service accounts and their bindings. For what each role allows, see [Managed Kubernetes's roles in your project](../iam/service-agents.md#managed-kubernetess-roles-in-your-project).

## If the request is refused

| Code | Cause |
|---|---|
| `BAD_REQUEST` on `kubernetesVersion` | The version is missing, malformed or not supported. The message lists the supported ones. |
| `BAD_REQUEST` on `quota` | Your organization has reached its cluster quota. Delete a cluster, or ask Origin Cloud support for more. |
| `PAYMENT_METHOD_REQUIRED` | The project's billing account has no verified payment method. |
| `FORBIDDEN` | You don't hold `kubernetes.cluster.create` on the project. |
| `INSUFFICIENT_CAPACITY` | The region has no room for another control plane right now. Try again later. |

See the [reference](reference/index.md#errors) for every error.

## Next steps

1. [Sign in to the cluster with kubectl](sign-in.md).
2. [Add a node pool](add-node-pool.md), so that the cluster can run your workloads.
