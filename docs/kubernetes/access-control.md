---
id: access-control
title: Cluster access with Origin Cloud roles
nav_title: Cluster access and roles
description: How signing in to a cluster works, how Origin Cloud roles map to Kubernetes roles inside it, and when a role change takes effect.
page_type: concept
parent: home
nav_order: 20
tags: [kubernetes, iam, roles, security]
last_reviewed: 2026-12-29
---

# Cluster access with Origin Cloud roles

You sign in to a cluster's Kubernetes API with your Origin Cloud identity, the same one you use for the Origin Cloud API. Origin Cloud issues no static kubeconfig and no long-lived cluster credential. Your Origin Cloud roles on the cluster, or on its project, decide what you may do inside it.

## How signing in works

`kubectl` asks the `origin` CLI for a token whenever it needs one. The CLI exchanges your Origin Cloud access token at the security token service for a token made for this one cluster. The token service reads your roles at that moment and writes your access levels into the token as Kubernetes groups. The cluster's API server checks the token's signature, issuer and audience, and Kubernetes RBAC inside the cluster grants each group its role.

```mermaid
sequenceDiagram
  accTitle: Signing in to a cluster
  accDescr: kubectl runs the origin CLI, which exchanges your access token at the security token service. The service reads your roles, answers a token for the cluster naming your access levels as groups, and kubectl calls the cluster's API server with it. The API server checks the token and grants the groups' roles.
  participant kubectl
  participant CLI as origin CLI
  participant STS as Security token service
  participant K8s as Cluster's API server
  kubectl->>CLI: Run the credential plugin
  CLI->>STS: Exchange your access token, audience the cluster
  STS->>STS: Read your access levels on the cluster
  STS-->>CLI: Token for the cluster, groups your levels
  CLI-->>kubectl: Token and its expiry
  kubectl->>K8s: Request with the token
  K8s->>K8s: Check signature, issuer and audience, then RBAC by group
```

A token names exactly one cluster as its audience. Another cluster's API server doesn't accept it, and neither does the Origin Cloud API.

## How roles map to Kubernetes roles

Three permissions on a cluster are its access levels. The Managed Kubernetes roles hold them as follows:

| Origin Cloud role | Access levels | Kubernetes group in the token | Kubernetes role inside the cluster |
|---|---|---|---|
| `roles/kubernetes.admin` | `access_admin`, `access_edit`, `access_view` | `origin:kubernetes:admin` | `cluster-admin`: every object in every namespace, RBAC included |
| `roles/kubernetes.developer` | `access_edit`, `access_view` | `origin:kubernetes:edit` | `edit`, in every namespace: change workloads, but not roles or role bindings |
| `roles/kubernetes.viewer` | `access_view` | `origin:kubernetes:view` | `view`: read workloads, but not secrets |
| `roles/owner` | all three | all three | `cluster-admin` |
| No role with an access level, such as `roles/viewer` | none | none | Signing in is refused with `403` |

A token carries one group for each access level you hold, so an administrator's token carries all three groups and the highest level decides. A binding on the project covers every cluster in it; a binding on a list of clusters covers only those and their node pools, and signing in to any other is refused. A binding that lists only node pools doesn't sign you in to their cluster. `edit` can read secrets and run pods as any service account in a namespace, so grant `roles/kubernetes.developer` as carefully as `roles/kubernetes.admin`. See [Permissions and roles](reference/index.md#permissions-and-roles) for every permission, and [Assign roles](../iam/assign-roles.md) to grant one.

Inside the cluster, Origin Cloud keeps three ClusterRoleBindings, named after their groups: `origin:kubernetes:admin`, `origin:kubernetes:edit` and `origin:kubernetes:view`. They carry the label `app.kubernetes.io/managed-by: origincloud-kubernetes`. If one is changed or deleted, Origin Cloud puts it back within about a minute.

## What a binding limited to a cluster doesn't isolate

A binding limited to one cluster keeps its members out of your other clusters, but it doesn't isolate the rest of the project from them. Every cluster's cloud controller manager and CSI controller hold their roles, [`roles/compute.cloud-controller`](../iam/roles.md#rolescomputecloud-controller) and [`roles/pvs.csi-driver`](../iam/roles.md#rolespvscsi-driver), on the whole project. They act on the objects in the cluster with those roles, not with the roles of whoever created the object. So a member who can change these objects acts on the project's volumes and load balancers without holding a role on them:

- **Administrators** (`access_admin`) can create any object, including a `PersistentVolume` or `VolumeSnapshotContent` that names an existing volume or snapshot. The CSI controller doesn't check that it belongs to the cluster. Through it, an administrator can attach a volume of the project that isn't in use to a node in the same zone and read its data, or delete a volume or snapshot. They can also do everything an editor can.
- **Editors** (`access_edit`) can create a `PersistentVolumeClaim`, which creates a volume in the project, and a Service of type `LoadBalancer`, which creates a network load balancer there. Such a Service can take any Floating IP of the project that isn't in use, and an internet-facing one opens the cluster's workloads to the internet.

The same holds for a binding on the project.

> **Important:** Use one project per trust boundary. If the people or pipelines that use a cluster must not reach another team's or environment's volumes and load balancers, put the cluster in a [project](../platform/organizations/projects.md) of its own. A binding limited to the cluster isn't enough.

## Your name inside the cluster

Inside the cluster, you are `origin:` followed by your full name in IAM, such as `origin://iam.origincloudapis.eu/users/<user-id>`. A service account is `origin://iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>`. This name appears in the cluster's own audit records and in `kubectl auth whoami`.

To give one person more than their role grants, such as `edit` in a single namespace for a viewer, bind that name with a RoleBinding of your own. Your own bindings are yours: Origin Cloud doesn't change them. Bindings to other groups have no effect, because a token carries only the three groups above.

## When a role change takes effect

The token service reads your roles at every sign-in, so a role granted or removed shows in your next token. A token already issued keeps the groups it names until it expires. A token lives at most an hour, and never longer than the access token it was exchanged for. With the `origin` CLI's login session, that is a few minutes, after which `kubectl` asks for a new one. So a removed role stops working at the latest one hour after it was removed, and usually within minutes.

Every sign-in, issued or refused, is recorded in your organization's [audit log](../iam/audit-log.md) as `sts.kubernetes.sign_in`, with you as the actor and the cluster as the target.

## When signing in can't work

Signing in needs the cluster's API server to reach the security token service, and the token service to read your roles. If either fails, or a change inside the cluster locks out your usual account, use [break-glass credentials](break-glass.md): a one-hour cluster-administrator kubeconfig that doesn't depend on the token service.

## Related

- [Sign in to a cluster with kubectl](sign-in.md)
- [Cluster sign-in](../iam/reference/index.md#cluster-sign-in): the token exchange and the token's claims
- [Managed Kubernetes reference](reference/index.md)
