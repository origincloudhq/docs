---
id: kubernetes-install
title: Install the Origin cloud controller manager
nav_title: Install
description: Install the Origin cloud controller manager on a Kubernetes cluster you run on Origin Cloud instances, with the nodes' service account and no stored credential.
page_type: task
parent: kubernetes
nav_order: 10
tags: [networking, kubernetes, service-accounts, iam]
related: [kubernetes-expose-service, kubernetes-troubleshooting]
last_reviewed: 2026-12-29
---

# Install the Origin cloud controller manager

Give the instances that run the cloud controller manager a service account that may manage the project's load balancers, tag every node's instance with the cluster's name, start every kubelet with `--cloud-provider=external`, and apply the manifests from the public repository. For what it installs and does, see [Kubernetes with the Origin cloud controller manager](index.md).

The order matters: a kubelet started without `--cloud-provider=external` registers its node without the taint the cloud controller manager initializes nodes by, and such a node never gets its provider ID, addresses or zone. A node whose instance lacks the cluster's tag doesn't get them either.

```mermaid
flowchart LR
  accTitle: Install steps
  accDescr: First give the nodes a service account with the role roles/compute.cloud-controller. Next tag every node's instance with the cluster's name. Then start the cluster with the kubelet flag --cloud-provider=external, and with any cloud controller manager or load balancer the distribution brings turned off. Then apply the manifests with the cluster's name, and check that the nodes have provider IDs and zones.
  sa[Service account and role] --> tag[Tag the instances]
  tag --> flags[Kubelet flags]
  flags --> apply[Apply the manifests]
  apply --> verify[Check the nodes]
```

## Before you begin

- A Kubernetes cluster whose nodes are Origin Cloud instances in one project and one VPC, or a plan for one, and an overlay CNI such as Flannel or Cilium.
- `kubectl` with access to the cluster as a cluster administrator, and `git` on the machine that runs it: `kubectl apply -k` fetches the remote base with `git`. The nodes need network access to `ghcr.io` to pull the image.
- The `origin` CLI, signed in as someone who can create a service account and role bindings in the organization and holds `iam.service_account.act_as`, which [`roles/iam.service-account-user`](../../iam/roles.md#rolesiamservice-account-user) grants. See [Use service accounts](../../iam/service-accounts.md).
- The project's id and its organization's id.
- A name for the cluster, such as `my-cluster`, that no other cluster in the project uses. It is 1 to 256 characters, without control characters or leading or trailing spaces.

## Give the nodes a service account

The cloud controller manager authenticates as the service account of the instance it runs on. It prefers a control-plane node, but runs on any node if the control plane runs no pods, so give the service account to every instance it may run on. If the cluster already runs the [Origin CSI driver](../../storage/kubernetes/install.md), its nodes have a service account: skip to step 2 and bind the role to that one.

1. Create a `WORKLOAD` service account for the cluster.

   ```sh
   origin iam create-service-account --organization <org-id> --display-name my-cluster-nodes --type WORKLOAD
   ```

   The output contains its `member`, `//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>`.

2. Bind the built-in role `roles/compute.cloud-controller` to it on the cluster's project.

   ```sh
   curl -X POST -H "Authorization: Bearer $(origin id token)" -H "Content-Type: application/json" \
     https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
     -d '{"member": "//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>",
          "role": "//iam.origincloudapis.eu/roles/compute.cloud-controller"}'
   ```

   The role reads the project's instances and changes their tags, and manages network load balancers, listeners, target groups and Floating IPs. It can't launch, start, stop or terminate an instance. See [`roles/compute.cloud-controller`](../../iam/roles.md#rolescomputecloud-controller).

3. Run each of these instances as the service account. For a node you launch later, pass `--service-account` at launch instead.

   ```sh
   origin compute update-instance --project <project-id> --zone eu-central1-az1 \
     --instance <instance-id> \
     --service-account //iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>
   ```

   A running instance takes the change without a restart. See [Run an instance as a service account](../../compute/instances/service-account.md).

You create no key, and the cluster holds no `Secret` for the cloud controller manager.

## Tag every node's instance

The cloud controller manager takes an instance for a node of the cluster only if the instance carries the tag `ccm.origincloud.eu/cluster` with the cluster's name, the `CLUSTER_NAME` you [install with](#install-the-cloud-controller-manager). Without the tag, the node is never initialized and gets no load balancer traffic. The cloud controller manager never sets this tag, so tag every instance, servers and agents alike, before you install it.

- **At launch:** add `--tag ccm.origincloud.eu/cluster=my-cluster` to `origin compute create-instance`. If you launch nodes from a [launch template](../../compute/launch-templates/create.md), put the tag in the recipe's `tags`, so that each new node has it.
- **On an existing instance:** `--tag` replaces all of the instance's tags, so read them first and give every one to keep.

  ```sh
  origin compute get-instance --project <project-id> --zone eu-central1-az1 --instance <instance-id>
  ```

  For an instance whose only tag is `origin:name=node-1`:

  ```sh
  origin compute update-instance --project <project-id> --zone eu-central1-az1 \
    --instance <instance-id> \
    --tag origin:name=node-1 \
    --tag ccm.origincloud.eu/cluster=my-cluster
  ```

  On a node of a running cluster, also keep `ccm.origincloud.eu/lb-member` if it is there: the load balancers choose their targets by it. A running instance takes the change without a restart. See [Tags](../../platform/tags.md#how-tags-are-written).

## Start the kubelets with an external cloud provider

Every kubelet runs with `--cloud-provider=external`, from the start. A kubelet started this way registers its node with the taint `node.cloudprovider.kubernetes.io/uninitialized`. The cloud controller manager sets the node's provider ID, addresses, instance type, zone and region, then removes the taint. Until then, only the cloud controller manager and DaemonSets that tolerate every taint run on the node.

### k3s

k3s brings its own cloud controller manager and its own load balancer for Services, `servicelb`. Turn both off. k3s also binds kube-proxy's health endpoint, port `10256`, to `127.0.0.1` only; the load balancer health-checks a UDP port of a Service with `externalTrafficPolicy: Cluster` on that endpoint, from `169.254.169.254`, so bind it to every address. On every server:

```sh
k3s server \
  --disable-cloud-controller \
  --disable=servicelb \
  --kubelet-arg=cloud-provider=external \
  --kube-proxy-arg=healthz-bind-address=0.0.0.0
```

On every agent:

```sh
k3s agent \
  --kubelet-arg=cloud-provider=external \
  --kube-proxy-arg=healthz-bind-address=0.0.0.0
```

The same settings can go in `/etc/rancher/k3s/config.yaml`:

```yaml
# on a server
disable-cloud-controller: true
disable:
  - servicelb
kubelet-arg:
  - cloud-provider=external
kube-proxy-arg:
  - healthz-bind-address=0.0.0.0
```

```yaml
# on an agent
kubelet-arg:
  - cloud-provider=external
kube-proxy-arg:
  - healthz-bind-address=0.0.0.0
```

Restart k3s after you change the file. kubeadm's kube-proxy binds its health endpoint to every address already.

### kubeadm

Set the kubelet's flag in `nodeRegistration`, in the `InitConfiguration` and in every `JoinConfiguration`:

```yaml
nodeRegistration:
  kubeletExtraArgs:
    - name: cloud-provider
      value: external
```

### Optional: name each node's instance

Without a provider ID from the kubelet, the cloud controller manager finds a node's instance by the private address in the node's name, which is the instance's hostname, such as `ip-10-0-1-23.internal`, or else by the node's `InternalIP`. If you rename nodes, or their addresses are ambiguous, give each kubelet its provider ID. The instance's metadata service answers the instance's full name:

```sh
name="$(curl -fsS http://169.254.169.254/origin/v1/instance | jq -r .name)"
provider_id="origincloud://${name#//compute.origincloudapis.eu/}"
# origincloud://projects/my-project/zones/eu-central1-az1/instances/i-0a1b2c3d
```

Then run the kubelet with `--provider-id="${provider_id}"`, or with k3s, `--kubelet-arg=provider-id=${provider_id}`.

## Install the cloud controller manager

The manifests are in the `deploy/` directory of [origincloudhq/cloud-provider-origincloud](https://github.com/origincloudhq/cloud-provider-origincloud), and each release tag installs that release's image, `ghcr.io/origincloudhq/cloud-provider-origincloud:<version>`. Everything goes to `kube-system`. The cloud controller manager needs the cluster's name, which you set in a kustomize overlay.

1. Create a directory for the overlay, such as `origin-ccm/`, with this `kustomization.yaml`:

   ```yaml
   apiVersion: kustomize.config.k8s.io/v1beta1
   kind: Kustomization
   resources:
     - https://github.com/origincloudhq/cloud-provider-origincloud/deploy?ref=v0.4.0
   configMapGenerator:
     - name: origincloud-cloud-controller-manager
       namespace: kube-system
       behavior: merge
       literals:
         - CLUSTER_NAME=my-cluster
         # Optional: the region whose API to call. Empty, the regionless one.
         # - ORIGINCLOUD_REGION=eu-central1
         # Optional: the nodes' security groups, to open the Services' NodePorts in.
         # - ORIGINCLOUD_NODE_SECURITY_GROUPS=//network.origincloudapis.eu/projects/<project-id>/regions/<region>/securityGroups/<security-group-id>
         # Optional: the cluster's NodePort range, if not 30000-32767.
         # - ORIGINCLOUD_NODE_PORT_RANGE=30000-32767
   ```

   `CLUSTER_NAME` is the value of the tag `ccm.origincloud.eu/cluster` on [every node's instance](#tag-every-nodes-instance). It also tags everything the cloud controller manager creates, so two clusters in one project need different names. Without it, the cloud controller manager exits with `--cluster-name must not be empty`.

   With `ORIGINCLOUD_NODE_SECURITY_GROUPS`, the cloud controller manager opens each Service's NodePorts to its clients in those security groups, and needs another role for it. Without it, you open them yourself. See [Node security groups](reference.md#node-security-groups).

2. Apply it and wait for the rollout.

   ```sh
   kubectl apply -k origin-ccm/
   kubectl -n kube-system rollout status deployment/origincloud-cloud-controller-manager
   ```

The install creates these objects:

| Object | Name |
|---|---|
| `Deployment` (one replica, leader election) | `origincloud-cloud-controller-manager` |
| `ConfigMap` with `CLUSTER_NAME`, `ORIGINCLOUD_REGION`, `ORIGINCLOUD_NODE_SECURITY_GROUPS` and `ORIGINCLOUD_NODE_PORT_RANGE` | `origincloud-cloud-controller-manager-<hash>` |
| `ServiceAccount`, `ClusterRole`, `Role` for its leader-election lease, and bindings | `origincloud-cloud-controller-manager*`, and bindings to `extension-apiserver-authentication-reader` and `system:auth-delegator` for its secure port |

The cloud controller manager uses the node's network (`hostNetwork`), because an instance's metadata service answers only the instance's own address, and the node's DNS resolver, because the cluster's DNS can't run before a node is initialized. Its secure port is `10258` on the node; keep it free.

The overlay is also where you add tolerations, change resources, or set `--project` with a patch to the container's args, when the nodes are in another project than the instance the cloud controller manager runs on.

For a cluster without kustomize, each release also carries the manifests as one file, `origincloud-cloud-controller-manager.yaml`. Set `CLUSTER_NAME` in its `ConfigMap` before you apply it.

## Verify the installation

List the nodes with their provider IDs and zones:

```sh
kubectl get nodes -o custom-columns='NAME:.metadata.name,PROVIDER-ID:.spec.providerID,ZONE:.metadata.labels.topology\.kubernetes\.io/zone'
```

Every node has a provider ID, `origincloud://projects/<project-id>/zones/<zone>/instances/<instance-id>`, and a zone. A node without them still carries the `node.cloudprovider.kubernetes.io/uninitialized` taint; see [Troubleshoot the Origin cloud controller manager](troubleshooting.md#a-node-stays-uninitialized).

Then [expose a Service](expose-service.md) to check the load balancers.

## Upgrade or remove the cloud controller manager

To upgrade, change the `?ref=` in the overlay to the new release tag and apply it again.

> **Warning:** Before you upgrade from a release before `v0.3.0`, [tag every node's instance](#tag-every-nodes-instance) with `ccm.origincloud.eu/cluster` and the cluster's `CLUSTER_NAME`, and keep its other tags. Those releases didn't need the tag. After the upgrade, a node whose instance lacks it leaves the cluster's load balancers. If no node's instance has it, the load balancers keep the nodes they have, but every Service's sync fails until you tag the instances.

To remove it, first delete every Service of type `LoadBalancer`, or change its type, and wait until each Service is gone or its type changed: the cloud controller manager deletes the load balancers, target groups and Floating IPs it created only while it runs, and a deleted Service waits for that. Then run `kubectl delete -k origin-ccm/`. Load balancers and Floating IPs left behind stay in your project and are billed until you [delete them](../load-balancing/delete.md); find them by their tag `ccm.origincloud.eu/cluster`. Rules it made in [node security groups](reference.md#node-security-groups) go with their Services.

## Related

- [Expose a Service through a network load balancer](expose-service.md)
- [Install the Origin CSI driver](../../storage/kubernetes/install.md)
- [Use service accounts](../../iam/service-accounts.md)
