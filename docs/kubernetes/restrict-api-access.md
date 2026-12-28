---
id: restrict-api-access
title: Restrict access to a cluster's API
nav_title: Restrict API access
description: Limit which IPv4 ranges can reach a cluster's Kubernetes API endpoint with its endpoint allow-list, and change the list without cutting off clients.
page_type: task
parent: home
nav_order: 40
tags: [kubernetes, security]
last_reviewed: 2026-12-27
---

# Restrict access to a cluster's API

A cluster's endpoint admits clients from every source until you restrict it. Its endpoint allow-list, the cluster field `endpointAllowList`, names the IPv4 ranges that can reach it. Each range is admitted on both ports the endpoint listens on: the Kubernetes API server's, `6443`, and konnectivity's, `8132`, which the cluster's nodes connect to. The cluster's own nodes, and the Kubernetes service that manages the cluster, are always admitted as well, whatever the list says. Any other source is dropped before it reaches the API server.

## Before you begin

- You hold `kubernetes.cluster.update` on the cluster, for example through `roles/kubernetes.admin`, or `kubernetes.cluster.create` on the project to set the list when you create the cluster. See [Assign roles](../iam/assign-roles.md).
- The `origin` CLI, version 7.4.0 or later, is logged in, with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set. The commands below take the cluster's id, `cls-…`; `origin kubernetes list-clusters` lists your clusters.
- You know the public IPv4 ranges your clients connect from, such as your office's or your CI runners'. A single address is a `/32`. A range must not have host bits set: write `203.0.113.0/24`, not `203.0.113.7/24`.

## Set the allow-list

1. Replace the cluster's list with the ranges to admit. Give every range to keep: one you leave out is no longer admitted.

   ```sh
   origin kubernetes update-cluster --cluster <cluster-id> \
     --endpoint-allow-list 203.0.113.0/24 \
     --endpoint-allow-list 198.51.100.7/32
   ```

   The command prints the cluster at once. If the list changed, its `state` is `UPDATING`.

2. Read the cluster until its `state` is `RUNNING` again, usually within seconds:

   ```sh
   origin kubernetes get-cluster --cluster <cluster-id>
   ```

   Once it is `RUNNING`, the endpoint admits the listed ranges, your nodes and the Kubernetes service, and no other source.

To set the list when you create the cluster, give `create-cluster` the same flag. The endpoint is made with it.

To admit every source again, empty the list:

```sh
origin kubernetes update-cluster --cluster <cluster-id> --no-endpoint-allow-list
```

## How a change takes effect

A change never cuts off a client that both the old and the new list admit. The endpoint first admits the ranges the new list adds, and only then stops admitting the ranges it drops. Ranges in both lists aren't touched. While this happens, the cluster is `UPDATING` and its API keeps answering.

```mermaid
stateDiagram-v2
  accTitle: A cluster while its allow-list changes
  accDescr: A changed list moves a running cluster to updating. The endpoint admits the new ranges first, then drops the old ones, and the cluster runs again. A refused change stays updating with a reason and is tried again.
  RUNNING --> UPDATING: endpointAllowList changed
  UPDATING --> UPDATING: refused, stateReason set, tried again
  UPDATING --> RUNNING: new ranges admitted, dropped ranges removed
```

## If the change is refused

If the change can't be applied, the cluster stays `UPDATING`. Its `stateReason` says why, and it is tried again about a minute later. The endpoint keeps admitting everything it admitted before the change, and the cluster's API keeps answering.

The usual cause is the endpoint's rule limit. The endpoint holds up to 120 rules. Each range in the list takes 2 of them, one for each port, and so does each public address your nodes leave from (see [Your nodes are admitted automatically](#your-nodes-are-admitted-automatically)). The Kubernetes service takes a few more, one for each address it connects from (see [The Kubernetes service is admitted automatically](#the-kubernetes-service-is-admitted-automatically)). A full list of 40 ranges takes 80 rules, which leaves 40 for the service and your nodes: room for a little under 20 node addresses. Because new ranges are admitted before old ones are dropped, a change that replaces many ranges at once briefly needs room for both lists. If that's refused, change the list in smaller steps: add the new ranges while keeping the old ones, wait until the cluster is `RUNNING`, and then remove the old ones. Each change you make starts a new attempt right away.

## Your nodes are admitted automatically

Your cluster's nodes reach its control plane through the same endpoint: the kubelet on port `6443`, and the konnectivity agent on port `8132`. While the list is set, the endpoint also admits the public address each node's traffic leaves from, on both ports. You don't need to list your nodes' addresses yourself, and narrowing the list never cuts off a running node. These addresses don't appear in `endpointAllowList`, which always shows your list as you set it.

A node's traffic leaves from:

- the floating IP associated with its network interface, if there is one;
- otherwise, the address of the NAT gateway its subnet's route table sends the default route (`0.0.0.0/0`) to.

A node with neither has no public address and can't reach the endpoint.

The addresses are kept up to date as nodes come and go:

- When you change the list, the nodes' addresses are admitted before the old ranges are dropped.
- If you associate a floating IP with a running node, its address is admitted within about a minute. Until then, the node's konnectivity connection may drop briefly while its traffic moves to the new address.
- A new node is launched only once its address is admitted. A node launched into a subnet that routes through a NAT gateway leaves from that gateway's address. If that address isn't admitted yet, for example because the node pool is new or its subnet routes through a new NAT gateway, the node pool waits in `PROVISIONING` or `UPDATING` until it is, usually about a minute, and then launches the node.
- An address is no longer admitted once no node of the cluster leaves from it. The address of the NAT gateway that the node pool's subnet routes through stays admitted, because new nodes leave from it.
- If your network resources can't be read, for example while the network API is unavailable, no node's address stops being admitted. A change that stops admitting every source then waits in `UPDATING` until the addresses can be read.

With an empty list, every source is admitted, so no separate rules for the nodes are needed.

## The Kubernetes service is admitted automatically

Origin's Kubernetes service manages your cluster through the same endpoint: it lets new nodes join, drains nodes before they are removed, and keeps add-ons and access bindings up to date. While the list is set, the endpoint also admits the service's own addresses, on port `6443` only. You don't need to list them, and they don't appear in `endpointAllowList`. Being admitted only lets a connection through: the API server still authenticates every request.

## Related

- [Endpoint allow-list](reference/index.md#endpoint-allow-list): the field's rules and limits.
- [States](reference/index.md#states): what each cluster state means.
