---
id: kubernetes-troubleshooting
title: Troubleshoot the Origin cloud controller manager
nav_title: Troubleshooting
description: Fix nodes that stay uninitialized, Services whose external IP stays pending, unhealthy UDP targets, load balancers that serve nothing, PERMISSION_DENIED and nodes missing from a load balancer.
page_type: troubleshooting
parent: kubernetes
nav_order: 40
tags: [networking, kubernetes, load-balancing, troubleshooting, errors]
last_reviewed: 2026-12-29
---

# Troubleshoot the Origin cloud controller manager

Each section below describes one symptom, its cause, and how to resolve it. Most problems show up as events on the Service or the node:

```sh
kubectl describe service <service>
kubectl describe node <node>
```

The cloud controller manager's logs name the API's error and its correlation ID:

```sh
kubectl -n kube-system logs deployment/origincloud-cloud-controller-manager
```

## A node stays uninitialized

**Symptom:** A node keeps the taint `node.cloudprovider.kubernetes.io/uninitialized`, has no provider ID and no zone label, and pods other than DaemonSets stay `Pending` on it.

**Cause:** The node's instance lacks the cluster's tag, or the cloud controller manager isn't running, can't call the API, or can't find the node's instance.

**Resolution:**

1. Check that its pod runs: `kubectl -n kube-system get pods -l app.kubernetes.io/name=origincloud-cloud-controller-manager -o wide`. If it isn't scheduled, check that the node it should run on tolerates it; if it restarts, read its logs.
2. If the logs show `--cluster-name must not be empty`, set `CLUSTER_NAME` in your overlay; see [Install the cloud controller manager](install.md#install-the-cloud-controller-manager).
3. If the logs show `permission denied` or `unauthenticated`, see [PERMISSION_DENIED or UNAUTHORIZED](#permission_denied-or-unauthorized).
4. If the logs say `instance is not the cluster's` and that the instance `lacks the tag ccm.origincloud.eu/cluster=<cluster name>`, tag the instance with exactly the `CLUSTER_NAME` of your overlay, and keep its other tags; see [Tag every node's instance](install.md#tag-every-nodes-instance). The cloud controller manager needs the tag from `v0.3.0` on, and initializes the node within a few minutes of it.
5. If the logs say `instance is another node's`, two nodes claim one instance, such as after a node was renamed. The error names both: delete the `Node` that isn't the instance.
6. If the logs say the instance isn't found, or that more than one matches, the node's name and `InternalIP` don't name exactly one instance of the project. This happens when nodes are renamed, or when the instances are in another project than the one the cloud controller manager runs in. Give the kubelet its provider ID, see [Name each node's instance](install.md#optional-name-each-nodes-instance), or set `--project`.

A node that registered before the kubelet ran with `--cloud-provider=external` has no taint and is never initialized. Restart its kubelet with the flag, then delete the `Node` so it registers again: `kubectl delete node <node>`.

## EXTERNAL-IP stays pending

**Symptom:** `kubectl get service` shows `<pending>` as the Service's `EXTERNAL-IP` for longer than a few minutes.

**Cause:** The load balancer wasn't created, or is still `PROVISIONING`.

**Resolution:** Read the Service's events with `kubectl describe service <service>`.

- `SyncLoadBalancerFailed` names the error. The Service may use something that isn't supported, such as `loadBalancerIP`, or `loadBalancerSourceRanges` without node security groups; see [Limits](reference.md#limits). A quota error names the quota; see [Quotas](../load-balancing/reference.md#quotas). A Floating IP named in `load-balancer.origincloud.eu/floating-ips` must be unassociated and in the zone of a part.
- No error: the load balancer is provisioning, and the cloud controller manager checks every 15 seconds. An internal load balancer outside `eu-central1-az1` stays `PROVISIONING`; see [Scheme](../load-balancing/how-it-works.md#scheme). For other causes, see [The network load balancer stays PROVISIONING](../load-balancing/troubleshooting.md#the-network-load-balancer-stays-provisioning).
- No events at all: another load balancer controller may be answering the Service, such as the one your distribution brings or MetalLB. Turn it off; see [Start the kubelets with an external cloud provider](install.md#start-the-kubelets-with-an-external-cloud-provider).

## The load balancer has an address but clients time out

**Symptom:** The Service has an `EXTERNAL-IP`, but connections to it time out.

**Cause:** Usually the nodes' security groups don't admit the clients on the NodePort. The load balancer preserves the client's address, so the nodes see the client, not the load balancer.

**Resolution:**

1. Check that a security group of the nodes' interfaces admits the clients on the Service's NodePort, or on the range 30000–32767, for the port's protocol. If the cloud controller manager keeps the rules in [node security groups](reference.md#node-security-groups), look for a Warning event on the Service, and check that the nodes' interfaces are in those groups. See [Admit the clients on the NodePorts](expose-service.md#admit-the-clients-on-the-nodeports).
2. Check the target health of the Service's target groups. A target group is tagged with the Service's UID (`ccm.origincloud.eu/service-uid`) and named `<cluster>/<namespace>/<service>-<port>` in its `origin:name` tag. See [Read a target's health](../load-balancing/health-checks.md#read-a-targets-health).
3. If the targets are `UNHEALTHY`, check what the health check calls: see [Health checks](reference.md#health-checks). If only a UDP port's targets are, see [Every target of a UDP port is UNHEALTHY](#every-target-of-a-udp-port-is-unhealthy). With `externalTrafficPolicy: Local`, only nodes that run one of the Service's pods are healthy, by design. A firewall inside the instance, such as `ufw`, must let `169.254.169.254` reach the checked port.
4. If the targets are `HEALTHY`, see [Targets are HEALTHY but clients time out](../load-balancing/troubleshooting.md#targets-are-healthy-but-clients-time-out).

## Every target of a UDP port is UNHEALTHY

**Symptom:** A Service with `externalTrafficPolicy: Cluster` has a UDP port, and every target of that port's target group is `UNHEALTHY`, while the targets of its TCP ports are `HEALTHY`. UDP clients get no answer.

**Cause:** The load balancer health-checks a UDP port with HTTP `GET /healthz` on port `10256`, kube-proxy's health endpoint, from `169.254.169.254`. k3s binds that endpoint to `127.0.0.1` only, so the check gets no answer on any node. On a node, `ss -ltn 'sport = :10256'` shows `127.0.0.1:10256` instead of `*:10256`.

**Resolution:** Bind kube-proxy's health endpoint to every address on every k3s server and agent: add `--kube-proxy-arg=healthz-bind-address=0.0.0.0`, or `healthz-bind-address=0.0.0.0` under `kube-proxy-arg` in `/etc/rancher/k3s/config.yaml`, and restart k3s. See [k3s](install.md#k3s). The targets turn `HEALTHY` within a few health checks. A firewall inside the instance must also let `169.254.169.254` reach port `10256`.

## A node gets no traffic

**Symptom:** One node never receives the load balancer's connections, or its target health shows `UNAVAILABLE`.

**Cause:** The node's instance lacks the `ccm.origincloud.eu/cluster` or the `ccm.origincloud.eu/lb-member` tag, the node is in a zone without a zonal part, or the node is excluded.

**Resolution:**

- If the Service has the Warning event `ZoneWithoutLoadBalancerPart`, the load balancer was created before the cluster had a node in that zone, and its zones never change. Re-create the Service to add the zone; name its Floating IPs with an annotation if the addresses must stay.
- Check the instance's tags with `origin compute get-instance`. It needs two, each with the cluster's name. An instance update that replaces its tags removes both: send them along when you change an instance's tags by hand.
  - `ccm.origincloud.eu/cluster`, which you set. Without it, the cloud controller manager takes the node out of every load balancer, and its logs say `Leaving out a node`. This happens after an upgrade from a release before `v0.3.0` if the instance wasn't tagged first. See [Tag every node's instance](install.md#tag-every-nodes-instance). If no node's instance has the tag, the load balancers keep their nodes, but each Service's sync fails with `no node's instance carries the tag`.
  - `ccm.origincloud.eu/lb-member`, which the cloud controller manager sets once the instance has the first.
- A node labeled `node.kubernetes.io/exclude-from-external-load-balancers` leaves every load balancer.
- The instance's network interface must be in the load balancer's VPC.

## The load balancer serves nothing after a change

**Symptom:** A Service that worked has an address, but no listener answers, and its events show `SyncLoadBalancerFailed`.

**Cause:** The Service now uses something that isn't supported, such as `loadBalancerSourceRanges` without [node security groups](reference.md#node-security-groups). The cloud controller manager removes the listeners so the load balancer doesn't serve what the Service didn't ask for, and keeps its addresses.

**Resolution:** Remove the unsupported field. See [Limits](reference.md#limits).

## A change to the Service has no effect

**Symptom:** You changed `load-balancer.origincloud.eu/internal`, `subnets` or `floating-ips`, and the Service has the Warning event `LoadBalancerImmutable`.

**Cause:** A load balancer's scheme, zones, subnets and Floating IPs never change once it exists.

**Resolution:** Delete and re-create the Service. Its addresses change unless you name Floating IPs in `load-balancer.origincloud.eu/floating-ips`.

## PERMISSION_DENIED or UNAUTHORIZED

**Symptom:** The logs or a Service's events show `permission denied` (the API's `FORBIDDEN`) or `unauthenticated` (`UNAUTHORIZED`).

**Cause:** The instance the cloud controller manager runs on has no service account, or its service account doesn't hold `roles/compute.cloud-controller` on the cluster's project.

**Resolution:** Check the instance's service account with `origin compute get-instance`, and its role bindings with `origin iam list-role-bindings`. Bind the role on the project the nodes are in, and with node security groups also [their role](reference.md#node-security-groups), and give every instance the cloud controller manager may run on the same service account. See [Give the nodes a service account](install.md#give-the-nodes-a-service-account).

## A deleted Service stays Terminating

**Symptom:** A Service of type `LoadBalancer` you deleted stays in the cluster with a deletion timestamp, and keeps the finalizer `service.kubernetes.io/load-balancer-cleanup`.

**Cause:** Kubernetes' service controller removes the finalizer only once the cloud controller manager has deleted the Service's listeners, target groups, load balancer and Floating IPs. It isn't running, or a deletion fails.

**Resolution:** Read the Service's events and the cloud controller manager's logs, and fix what they name. A deletion that was cut short picks up where it stopped: a step that finds its resource gone is done.

Don't remove the finalizer by hand while the cloud controller manager can still run: the load balancer and the Floating IPs it created would stay in your project, billed, until you [delete them](../load-balancing/delete.md). They carry the tags `ccm.origincloud.eu/cluster` and `ccm.origincloud.eu/service-uid`. Floating IPs named in `load-balancer.origincloud.eu/floating-ips` are never deleted.

## Related

- [Cloud controller manager reference](reference.md)
- [Troubleshoot network load balancers](../load-balancing/troubleshooting.md)
- [Troubleshoot the Origin CSI driver](../../storage/kubernetes/troubleshooting.md)
