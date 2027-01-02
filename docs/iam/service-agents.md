---
id: service-agents
title: Service agents
description: Service agents are the identities the platform's own services act as in your organization. Learn which exist, which roles they hold and how to remove them.
page_type: concept
parent: home
nav_order: 15
tags: [iam, roles, security]
last_reviewed: 2027-01-02
---

# Service agents

A service agent is the identity one of the platform's own services acts as in your organization, such as compute's, `//iam.origincloudapis.eu/serviceAgents/compute`. You see it in your role bindings like any other member, and it can do only what those bindings allow. It belongs to the platform, not to your organization: you can't create or delete one, get a key or a token for it, or act as it.

## The service agents

| Member | Service | Bound in every organization |
|---|---|---|
| `//iam.origincloudapis.eu/serviceAgents/compute` | Compute. It makes the KMS grants that let a host decrypt a volume's key while the volume is attached to an instance on that host. | [`roles/kms.grant-delegate`](roles.md#roleskmsgrant-delegate), org-wide |
| `//iam.origincloudapis.eu/serviceAgents/storage` | Storage, which manages the volumes key the platform keeps in each project. It creates that key and a data key for each new encrypted volume, and makes and deletes the KMS grants that let the platform's workers decrypt a new volume's key while they prepare the volume, on the keys the platform manages only. | [`roles/kms.grant-issuer`](roles.md#roleskmsgrant-issuer) and [`roles/kms.volume-keys-agent`](roles.md#roleskmsvolume-keys-agent), org-wide |
| `//iam.origincloudapis.eu/serviceAgents/secretmanager` | [Secret Manager](../secret-manager/index.md). It creates a key the platform manages in each project and region where you store secrets, the [default Secret Manager key](../secret-manager/encryption.md#the-default-secret-manager-key), encrypts each secret version's data key with it, and decrypts that data key when a secret is read, on the keys the platform manages only. | [`roles/kms.secret-keys-agent`](roles.md#roleskmssecret-keys-agent), org-wide |
| `//iam.origincloudapis.eu/serviceAgents/network` | Network, for site-to-site VPN, which isn't available yet. Once it is, it creates a key the platform manages in each project where you have VPN connections, encrypts each connection's preshared key and private key under a data key generated with it, decrypts that data key only to hand the keys, encrypted again, to the host that runs the connection's tunnel, and retires the encryption context of a deleted connection's key material, or of the key material a rotation replaced, on the keys the platform manages only. | [`roles/kms.vpn-keys-agent`](roles.md#roleskmsvpn-keys-agent), org-wide |
| `//iam.origincloudapis.eu/serviceAgents/objectstorage` | [Object storage](../object-storage/index.md), for encrypting objects. It creates a key the platform manages in each project and region where you have buckets, generates a data key for each bucket with it, and retires a deleted bucket's encryption context once the bucket's name is released. Once object encryption is available, it decrypts a bucket's data key to encrypt and decrypt the bucket's objects. On the keys the platform manages only. | [`roles/kms.objectstorage-keys-agent`](roles.md#roleskmsobjectstorage-keys-agent), org-wide |
| `//iam.origincloudapis.eu/serviceAgents/kubernetes` | Managed Kubernetes. It makes each cluster's API endpoint (a network load balancer, its floating IP, security group and target group) in the platform's own project. For node pools, it launches and deletes each pool's instances and creates each cluster's service accounts in the cluster's project, in yours: its node service account, its cloud controller manager's, its CSI controller's and its cluster autoscaler's. | None. The platform binds [`roles/network.cluster-endpoints-agent`](roles.md#rolesnetworkcluster-endpoints-agent) on its own project only. See [Managed Kubernetes's roles in your project](#managed-kubernetess-roles-in-your-project) |
| `//iam.origincloudapis.eu/serviceAgents/database` | Managed databases, which aren't available yet. Once they are, it runs each database's instance, volume, security group and backup bucket in the platform's own project, and in yours makes the database's private endpoint and the secret with its administrator password. | None. See [Managed databases' roles in your project](#managed-databases-roles-in-your-project) |
| `//iam.origincloudapis.eu/serviceAgents/observability` | Observability, for the logs product, whose log entries aren't available yet. It creates a key the platform manages in each project and region where you have log groups, generates a data key for each log group with it, and retires a deleted log group's encryption context. Once log entries are available, it decrypts that data key to encrypt and decrypt them. On the keys the platform manages only. | [`roles/kms.log-keys-agent`](roles.md#roleskmslog-keys-agent), org-wide |

A service agent's full name is `//iam.origincloudapis.eu/serviceAgents/<name>`, such as `//iam.origincloudapis.eu/serviceAgents/compute`. The REST API and the `origin iam` commands take and show a service agent by its full name only. A name the platform has no service agent for is refused with `BAD_REQUEST`.

## What you can change

The following diagram shows how compute's binding lets it act in your organization.

```mermaid
flowchart LR
  accTitle: How compute's service agent acts in an organization
  accDescr: The organization's binding of roles/kms.grant-delegate to compute's service agent lets compute make KMS grants on the organization's keys. Each grant lets one host decrypt for one volume. Deleting the binding stops new grants; grants already made run out within an hour.
  binding["Role binding: compute's service agent holds roles/kms.grant-delegate"] --> compute[Compute acts as its service agent]
  compute -->|makes| grant[KMS grant for one host and one volume]
  grant -->|lets the host| decrypt[Decrypt the volume's key]
```

Every organization holds compute's binding of `roles/kms.grant-delegate`, made by the platform once: a new organization holds it from its creation. You can [delete it](assign-roles.md) like any other binding, if you hold the role's permissions yourself. Compute then makes no new grants on your organization's keys, and the grants it already made run out within an hour. The platform doesn't make the binding again: to let compute grant again, create it yourself.

Storage's bindings of `roles/kms.grant-issuer` and `roles/kms.volume-keys-agent` work the same way: every organization holds them, made by the platform once, and you can delete them and create them again. Without `roles/kms.grant-issuer`, storage makes no new grants in your organization. Without `roles/kms.volume-keys-agent`, storage can't create a project's volumes key or a new volume's data key, so creating an encrypted volume in your organization fails until you bind it again; volumes that already exist still open.

Secret Manager's binding of `roles/kms.secret-keys-agent` works the same way. Without it, Secret Manager can't create a project's secrets key, nor encrypt or decrypt a secret version's data key in your organization.

Network's binding of `roles/kms.vpn-keys-agent` works the same way. Without it, network can't create a project's VPN keys key, nor encrypt a VPN connection's key material in your organization, nor hand it to the host that runs its tunnel, nor retire a deleted connection's encryption context: the retire waits until the binding is back.

Object storage's binding of `roles/kms.objectstorage-keys-agent` works the same way. Without it, object storage can't create a project's object-storage key, nor generate or decrypt a bucket's data key, nor retire a deleted bucket's encryption context in your organization.

Observability's binding of `roles/kms.log-keys-agent` works the same way. Without it, observability can't create a project's logs key, nor generate or decrypt a log group's data key, nor retire a deleted log group's encryption context in your organization. This role is bound to observability's service agent only: a binding of it to a user, a service account or another service agent, or an invitation to it, is refused with `BAD_REQUEST`.

Observability's other role, [`roles/observability.log-store-agent`](roles.md#rolesobservabilitylog-store-agent), is for the bucket in Origin Cloud's own project where log entries will be stored. Your organization has no binding of it and needs none.

Whatever roles a service agent holds, the KMS lets it read, use and change only the keys the platform manages for your projects, and make, renew or delete grants only on those keys too (compute's agent excepted for grants, which it makes on the keys of the volumes you attach). On a key of your own, its request is refused with `FORBIDDEN`, and a use, change or grant is recorded in the audit log with reason `not_platform_managed`.

A service agent can hold only the roles its service needs: compute only `roles/kms.grant-delegate`, storage only `roles/kms.grant-issuer` and `roles/kms.volume-keys-agent`, Secret Manager only `roles/kms.secret-keys-agent`, network only `roles/kms.vpn-keys-agent`, object storage only `roles/kms.objectstorage-keys-agent`, the Kubernetes service only `roles/network.cluster-endpoints-agent`, `roles/kubernetes.node-pool-agent` and `roles/kubernetes.node-account-user`, the database service only `roles/database.infrastructure-agent`, `roles/database.node-account-user`, `roles/database.endpoint-agent`, `roles/database.admin-secret-agent`, `roles/database.interface-creator-agent`, `roles/database.interface-operator-agent`, `roles/database.key-creator`, `roles/database.ca-signer` and `roles/database.verifier-sealer`, and observability only `roles/kms.log-keys-agent` and `roles/observability.log-store-agent`. A binding of any other role to a service agent is refused with `BAD_REQUEST`, so a service agent never becomes a way to do what your own bindings don't allow.

A service agent never holds the permissions that take over or harm a service account on a whole project or organization, where they would reach every service account there, yours included: acting as it, getting its token or revoking it (`iam.service_account.act_as`, `iam.service_account.get_access_token`, `iam.service_account.revoke`), creating or deleting its keys (`iam.service_account_key.create`, `iam.service_account_key.delete`), and creating, rotating or deleting its HMAC keys (`iam.hmac_key.create`, `iam.hmac_key.rotate`, `iam.hmac_key.delete`). A role carrying one of them is bound to a service agent only with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming the service accounts the agent may use; without the list, the binding is refused with `BAD_REQUEST` on the binding's `resources`. Such a binding is visible and removable like any other.

## Managed Kubernetes's roles in your project

Two built-in roles are made for the Kubernetes service's agent alone, for the node pools of the clusters in your projects. The platform binds them in the cluster's project: the first when the project's first cluster is created, the second for each of a cluster's service accounts.

- [`roles/kubernetes.node-pool-agent`](roles.md#roleskubernetesnode-pool-agent), bound on the whole project, and only on a project, never on the organization: launch, view, list and delete the project's instances, change their tags, and view and list its service accounts. The permission to change tags, `compute.instance.update`, also covers an instance's type, shutdown behavior and service account; the Kubernetes service uses it only for the tags of its own nodes. It also views and lists, without changing, the project's network interfaces, floating IPs, subnets, route tables and NAT gateways, so the Kubernetes service can find each node's public egress address and admit it on the cluster's endpoint, and it views a node pool's VPC, to check that its range doesn't overlap the cluster's own. When a cluster is deleted, it deletes the network load balancers, listeners, target groups and floating IPs the cluster's cloud controller manager created. The permissions for that cover every one in the project; the Kubernetes service uses them only for those whose tag `ccm.origincloud.eu/cluster` is the deleted cluster's id. It also creates network interfaces, because launching a node creates one; the permission covers every subnet of the project. It also creates, views, lists and deletes security groups, for the clusters' nodes; the permission to delete covers every security group in the project, but one that is still associated can't be deleted. It can't change a security group or its rules. It can't create, act as, get a token of or delete a service account, start or stop an instance, create a network load balancer, target group or floating IP, or grant any role.
- [`roles/kubernetes.node-account-user`](roles.md#roleskubernetesnode-account-user), bound on the project with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming one of a cluster's service accounts (its node service account, or its cloud controller manager's, CSI controller's or cluster autoscaler's): launch instances that run as that account. A binding without the list is refused with `BAD_REQUEST`, so the agent never acts as any other service account, yours included.

Either role is bound to `//iam.origincloudapis.eu/serviceAgents/kubernetes` only: a binding of either to a user, a service account or another service agent, or an invitation to it, is refused with `BAD_REQUEST`.

## Managed databases' roles in your project

> **Not yet available.** Managed databases aren't offered yet, so the database service's agent holds no role in any project of yours.

Four built-in roles are made for what the database service's agent does in a project with databases:

- [`roles/database.endpoint-agent`](roles.md#rolesdatabaseendpoint-agent), bound on the whole project, and only on a project, never on the organization: view, list, create, change and delete private endpoints, and create secrets. It can't read, change or delete a secret, or grant any role.
- [`roles/database.admin-secret-agent`](roles.md#rolesdatabaseadmin-secret-agent), bound on the project with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming the secret with a database's administrator password: add a version with a new password, and view the secret and its versions, but never read a password. A binding without the list is refused with `BAD_REQUEST`, so the agent reaches no other secret of yours.
- [`roles/database.interface-creator-agent`](roles.md#rolesdatabaseinterface-creator-agent), bound on the project with a list naming the one subnet you chose for a database: create the database's network interface there, and nothing else.
- [`roles/database.interface-operator-agent`](roles.md#rolesdatabaseinterface-operator-agent), bound on the project with a list naming that one network interface: view, change, attach and delete it, but not detach it. The agent reaches no other network interface of yours.

The platform makes these bindings: the first with the project's first database, the second with each database, and it removes the second when you delete that database. It makes one only for someone who may create a database in the project (`database.database.create`).

The third is temporary. The platform makes it when you name a subnet for a database, with a condition that ends it after 50 minutes, and removes it within the hour. Whoever names the subnet also needs `network.interface.create` on it and, to name security groups, `network.interface.update` in the project. You can delete the binding earlier, but nobody can change its condition. Your organization's [audit log](audit-log.md) records when it is made and removed, with the database and who asked.

The fourth takes the third's place as soon as the network interface exists. Whoever asked for the database needs the same permissions again, and `network.interface.update` in the project in any case. The platform removes the binding when you delete the database. Deleting a database needs no permission in the network, only `database.database.delete`.

The secret is named after the database: `db-`, 16 hexadecimal digits that stand for the database's id, and `-admin`. The binding is on that name, not on who created the secret. If you delete the secret and create your own under the same name, the agent can still add a version to yours, which becomes `latest`, and view its versions. It can't read what you stored there, or change or delete it. Don't keep anything else in a secret of that name.

Five more, [`roles/database.infrastructure-agent`](roles.md#rolesdatabaseinfrastructure-agent), [`roles/database.node-account-user`](roles.md#rolesdatabasenode-account-user), [`roles/database.key-creator`](roles.md#rolesdatabasekey-creator), [`roles/database.ca-signer`](roles.md#rolesdatabaseca-signer) and [`roles/database.verifier-sealer`](roles.md#rolesdatabaseverifier-sealer), are for the platform's own project, where the databases run. There each database runs as a service account of its own, which holds only [`roles/database.backup-writer`](roles.md#rolesdatabasebackup-writer) on that database's backup bucket and, while the database is restored from another one's backups, [`roles/database.backup-reader`](roles.md#rolesdatabasebackup-reader) on that one's. The platform's test of a database's backups runs as a service account made for that test, which holds only `roles/database.backup-reader` on that database's bucket.

All eight are bound to `//iam.origincloudapis.eu/serviceAgents/database` only: a binding of one to a user, a service account or another service agent, or an invitation to it, is refused with `BAD_REQUEST`.

## Service accounts Origin Cloud manages

A service account a service agent created is managed by Origin Cloud: only that agent adds credentials or bindings to it, or deletes it. Today these are the service accounts the Kubernetes service creates in a cluster's project, such as the cluster's node service account and its controllers' service accounts. The account's `creator` names the agent, `//iam.origincloudapis.eu/serviceAgents/kubernetes`.

You see these accounts like any other: you can get and list them, their federated credentials, keys and role bindings, and their entries in the audit log. The following requests are refused, whoever makes them, you or another service agent. IAM answers `FAILED_PRECONDITION` and names the agent that manages the account:

- creating a federated credential, a key or an HMAC key on the account, and rotating its HMAC key;
- creating a role binding whose member is the account, or changing the list of resources of a binding whose member it is;
- deleting a federated credential, key or role binding the agent made for the account, such as its binding of `roles/compute.cloud-controller`;
- deleting the account.

The Kubernetes service removes the account, with everything it made for it, when you delete the cluster. Deleting the cluster's project revokes it too, as it revokes every service account of the project.

Nobody else acts as the account either, whatever roles they hold, `roles/owner` included:

- **Impersonation.** Nobody impersonates it. The security token service refuses the exchange with `invalid_grant`, even for a member who holds `iam.service_account.get_access_token` on the account, and records the refusal in the audit log as an `sts.token.impersonate` entry with reason `managed_account`. An impersonated token of the account is refused on every call too, by the API and by object storage alike. The agent never impersonates the account: it authenticates as itself.
- **Acting as it in compute.** Only its agent acts as it (`iam.service_account.act_as`): the Kubernetes service launching a pool's nodes as the cluster's node service account. Anyone else is refused with `FAILED_PRECONDITION`, naming the agent, when they launch an instance as the account, directly or from a launch template that names it, update an instance to run as it, or change the user data of an instance that runs as it. A caller without `iam.service_account.act_as` on the account is refused with `FORBIDDEN` first, as for any other account.

The nodes keep their credential: an instance the agent launched as the account still gets the account's token from the metadata service.

Something you added to such an account yourself, before Origin Cloud managed it, you can still delete: a federated credential, a key or a role binding whose `creator` isn't the agent. Deleting it only takes access away.

## In the audit log

A binding the platform makes for a service agent is recorded as `iam.role.assign` with the platform as the actor, `//iam.origincloudapis.eu/services/<service>` in the REST API. A change you make to it is recorded under your name, as any other. Once compute makes KMS grants as its service agent, the entries of those grants will name the agent as the actor: `//iam.origincloudapis.eu/serviceAgents/compute`. A change the Kubernetes service's agent makes through the network, compute or IAM API, such as launching or deleting an instance or creating a service account, is recorded with the agent as the actor, `//iam.origincloudapis.eu/serviceAgents/kubernetes`, and so is a change it is refused. A binding the platform makes or removes in your project for a cluster or a database has that service's agent as the actor too, and `requested_by` in its details names who asked for the cluster or database. The PVS, Object Storage and Secret Manager APIs record a service agent's changes the same way; only the database service's agent is to call them, once managed databases are available. See [Audit log](audit-log.md).

## Related

- [Access model](access-model.md) – principals, roles and scopes
- [Built-in roles](roles.md) – what `roles/kms.grant-delegate`, `roles/kms.grant-issuer`, `roles/kms.volume-keys-agent`, `roles/kms.secret-keys-agent`, `roles/kms.vpn-keys-agent`, `roles/kms.objectstorage-keys-agent`, `roles/kms.log-keys-agent`, `roles/kubernetes.node-pool-agent`, `roles/kubernetes.node-account-user` and the database service's agent's roles allow
