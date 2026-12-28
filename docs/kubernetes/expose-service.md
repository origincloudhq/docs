---
id: expose-service
title: Expose a Service of a managed cluster
nav_title: Expose a Service
description: Give a Service a network load balancer in a managed cluster, and open both the load balancer's and the nodes' security groups to its clients.
page_type: task
parent: home
nav_order: 34
tags: [kubernetes, load-balancing, networking, security]
last_reviewed: 2026-12-23
---

# Expose a Service of a managed cluster

A Service of type `LoadBalancer` gets a [network load balancer](../network/load-balancing/index.md) in your project. A managed cluster runs the cloud controller manager for you, so there's nothing to install. You open the nodes' security groups to your clients yourself.

## Before you begin

- The cluster has a [node pool](add-node-pool.md) whose nodes are `Ready`.
- You're [signed in](sign-in.md) with `roles/kubernetes.developer` or `roles/kubernetes.admin`.
- You can change the nodes' security groups, for example as `roles/owner` on the project.
- Your organization has room for another network load balancer and its Floating IP. Both are billed to the cluster's project.

## Who has to admit a client

A client's connection passes up to two checks, and both have to admit it:

| Security group | Applies | Rule to add |
|---|---|---|
| The nodes' | Always | Ingress from the clients' addresses on the Service's **NodePort**, 30000–32767 |
| The load balancer's | Only if you associate one with it | Ingress from the clients' addresses on the **Service port**, such as 80 |

The load balancer keeps the client's address, so the nodes' groups see the client and not the load balancer. Admitting a client on one of the two isn't enough.

```mermaid
flowchart LR
  accTitle: The two checks a client's connection passes
  accDescr: The load balancer's security group, if it has one, must admit the client on the Service port. The nodes' security groups must then admit the same client on the NodePort. Otherwise the connection is dropped.
  c[Client] --> lb{"Load balancer's group<br/>admits it on the Service port,<br/>or there is none?"}
  lb -- no --> d1[Dropped]
  lb -- yes --> n{"Nodes' groups admit it<br/>on the NodePort?"}
  n -- no --> d2[Dropped]
  n -- yes --> pod[Pod]
```

A new load balancer has no security group and admits every source, so the nodes' groups alone decide. The cloud controller manager changes neither.

## Expose the Service

1. Admit your clients on the NodePorts, in a security group the nodes are in. For a public Service, that's everyone:

   ```sh
   origin network create-security-group-rule --security-group <security-group-id> \
     --direction INGRESS --protocol TCP --first-port 30000 --last-port 32767 \
     --cidr-block 0.0.0.0/0 --description "Kubernetes NodePorts"
   ```

   Add the same rule with `--protocol UDP` if a Service has UDP ports. To admit only some clients, name their range instead of `0.0.0.0/0`.

2. Create a workload and its Service, in a file `web.yaml`:

   ```yaml
   apiVersion: apps/v1
   kind: Deployment
   metadata:
     name: web
   spec:
     replicas: 2
     selector:
       matchLabels:
         app: web
     template:
       metadata:
         labels:
           app: web
       spec:
         containers:
           - name: web
             image: nginx:stable
             ports:
               - containerPort: 80
   ---
   apiVersion: v1
   kind: Service
   metadata:
     name: web
   spec:
     type: LoadBalancer
     selector:
       app: web
     ports:
       - protocol: TCP
         port: 80
         targetPort: 80
   ```

   ```sh
   kubectl apply -f web.yaml
   ```

3. Wait until `EXTERNAL-IP` shows an address:

   ```sh
   kubectl get service web --watch
   ```

4. Connect to it:

   ```sh
   curl http://<external-ip>/
   ```

If the connection times out, check both security groups against the table above. Health checks need no rule, so a healthy target doesn't show that clients are admitted.

## Restrict clients at the load balancer

To drop clients before they reach a node, associate a security group with the Service's load balancer. In the project, the load balancer's `origin:name` tag is `<cluster-id>/<namespace>/<service>`. Follow [Restrict which clients reach a network load balancer](../network/load-balancing/security-groups.md), and keep the nodes' rule for the same clients.

The association belongs to the load balancer: a Service you delete and create again gets a new load balancer without it. `loadBalancerSourceRanges` isn't supported, and a Service that sets it gets no load balancer.

## Delete the Service

Deleting the Service deletes its load balancer and the Floating IP made for it:

```sh
kubectl delete -f web.yaml
```

## Related

- [Expose a Service through a network load balancer](../network/kubernetes/expose-service.md): internal load balancers, your own Floating IPs, and what can be changed later.
- [Cloud controller manager reference](../network/kubernetes/reference.md): annotations, health checks, events and limits.
