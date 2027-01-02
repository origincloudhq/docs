---
id: roles
title: Built-in roles
description: Every built-in IAM role with its ID, what it's for and the exact permissions it grants, including the billing roles that Owner doesn't include.
page_type: reference
parent: home
nav_order: 20
tags: [iam, roles, reference]
last_reviewed: 2027-01-02
---

# Built-in roles

<!-- Source of truth: the built-in role and permission catalog in the IAM service.
     Check every table against `origin iam list-roles` when roles change. -->

Origin Cloud has fifty-four built-in roles. You can also create your own; see [Manage custom roles](custom-roles.md).

A role's name tells you who manages it. Every built-in role is named `roles/{role}`, with no organization or project in its name: Origin Cloud manages it, it changes with the platform (Owner and Viewer, for instance, gain the permissions of each new service), and you can't edit or delete it. A role with an organization or a project in its name, `organizations/{organization}/roles/{role}` or `projects/{project}/roles/{role}`, is a custom role: your own, which you create and change yourself, and bind to members the same way as a built-in role. See [Manage custom roles](custom-roles.md) and [Bind a custom role](custom-roles.md#bind-a-custom-role).

Each section lists the role's ID, where you can assign it, and every permission it grants. A role's full name is `//iam.origincloudapis.eu/` followed by its ID, such as `//iam.origincloudapis.eu/roles/iam.editor`; `origin iam get-role` and the REST API's `GetRole` take a role by its ID, and a role binding's `role`, in the CLI and the REST API, takes its full name. Permission keys have the form `<service>.<resource>.<action>`; the tables group them by `<service>.<resource>`, and [Permissions](permissions.md) says what each one allows. For how roles, scopes and permissions work together, see [Access model](access-model.md).

| ID | Name | For |
|---|---|---|
| [`roles/owner`](#rolesowner) | Owner | Full control of the organization's projects, resources and access, except billing accounts |
| [`roles/viewer`](#rolesviewer) | Viewer | Read-only access to everything Owner can change; never a secret's value, an instance's user data or serial output, an object's contents or a billing account |
| [`roles/iam.editor`](#rolesiameditor) | IAM Editor | Assigning and revoking roles, limited to roles whose permissions the holder already has; never Owner |
| [`roles/iam.service-account-user`](#rolesiamservice-account-user) | Service Account User | Launching instances that run as service accounts; no tokens |
| [`roles/iam.service-account-token-creator`](#rolesiamservice-account-token-creator) | Service Account Token Creator | Getting short-lived tokens of service accounts, by impersonating them |
| [`roles/dns.editor`](#rolesdnseditor) | DNS Editor | A program that keeps DNS records in step, such as external-dns: a project's record sets; no zones created or deleted |
| [`roles/pvs.csi-driver`](#rolespvscsi-driver) | PVS CSI Driver | A Kubernetes cluster's CSI driver: a project's volumes and snapshots, and attaching volumes to its instances |
| [`roles/compute.cloud-controller`](#rolescomputecloud-controller) | Compute Cloud Controller | A Kubernetes cluster's cloud controller manager: a project's network load balancers and floating IPs, and tagging its instances |
| [`roles/network.cluster-endpoints-agent`](#rolesnetworkcluster-endpoints-agent) | Network Cluster Endpoints Agent | The platform's Kubernetes service: the network load balancers, floating IPs, security groups and target groups of its clusters' endpoints; nothing listed |
| [`roles/network.security-group-rule-manager`](#rolesnetworksecurity-group-rule-manager) | Network Security Group Rule Manager | A program that manages the rules of certain security groups, and nothing else |
| [`roles/pvs.image-importer`](#rolespvsimage-importer) | PVS Image Importer | A program that turns a disk image into a protected snapshot; nothing in compute |
| [`roles/kms.admin`](#roleskmsadmin) | KMS Admin | Managing a project's KMS keys, without using them or making grants |
| [`roles/kms.viewer`](#roleskmsviewer) | KMS Viewer | Reading a project's KMS keys, public keys and grants |
| [`roles/kms.encrypter-decrypter`](#roleskmsencrypter-decrypter) | KMS Encrypter/Decrypter | A program that encrypts and decrypts with a project's KMS keys |
| [`roles/kms.signer`](#roleskmssigner) | KMS Signer | A program that signs with a project's KMS keys |
| [`roles/kms.grant-delegate`](#roleskmsgrant-delegate) | KMS Grant Delegate | Compute's service agent: grants that let a host decrypt with a project's KMS keys while a volume is attached there |
| [`roles/kms.grant-issuer`](#roleskmsgrant-issuer) | KMS Grant Issuer | Storage's service agent: grants that let a worker use a key for one short job, such as formatting a volume |
| [`roles/kms.volume-keys-agent`](#roleskmsvolume-keys-agent) | KMS Volume Keys Agent | Storage's service agent: each project's volumes key and the data keys of encrypted volumes |
| [`roles/kms.secret-keys-agent`](#roleskmssecret-keys-agent) | KMS Secret Keys Agent | Secret Manager's service agent: each project's default Secret Manager key and the data keys of secret versions |
| [`roles/kms.vpn-keys-agent`](#roleskmsvpn-keys-agent) | KMS VPN Keys Agent | Network's service agent: each project's VPN keys key and the data keys of VPN connections' key material |
| [`roles/kms.objectstorage-keys-agent`](#roleskmsobjectstorage-keys-agent) | KMS Object Storage Keys Agent | Object storage's service agent: each project's object-storage key and the data keys of buckets |
| [`roles/kms.log-keys-agent`](#roleskmslog-keys-agent) | KMS Log Keys Agent | Observability's service agent only: each project's logs key and the data keys of log groups |
| [`roles/secretmanager.admin`](#rolessecretmanageradmin) | Secret Manager Admin | Full control of a project's secrets, including reading their values and deleting them for good |
| [`roles/secretmanager.editor`](#rolessecretmanagereditor) | Secret Manager Editor | Managing a project's secrets and versions, without reading their values |
| [`roles/secretmanager.secretAccessor`](#rolessecretmanagersecretaccessor) | Secret Manager Secret Accessor | A workload that reads its secrets' values, and nothing else |
| [`roles/secretmanager.viewer`](#rolessecretmanagerviewer) | Secret Manager Viewer | Reading a project's secrets and versions, never their values |
| [`roles/objectstorage.admin`](#rolesobjectstorageadmin) | Object Storage Admin | Full control of a project's buckets and their objects |
| [`roles/objectstorage.viewer`](#rolesobjectstorageviewer) | Object Storage Viewer | Reading a project's buckets and their objects |
| [`roles/objectstorage.object-user`](#rolesobjectstorageobject-user) | Object Storage Object User | Reading, writing and deleting the objects in a project's buckets, without administering the buckets |
| [`roles/kubernetes.admin`](#roleskubernetesadmin) | Kubernetes Admin | Full control of a project's Kubernetes clusters and their node pools |
| [`roles/kubernetes.developer`](#roleskubernetesdeveloper) | Kubernetes Developer | Reading a project's Kubernetes clusters and node pools, and changing workloads in them |
| [`roles/kubernetes.viewer`](#roleskubernetesviewer) | Kubernetes Viewer | Reading a project's Kubernetes clusters and node pools |
| [`roles/kubernetes.node-pool-agent`](#roleskubernetesnode-pool-agent) | Kubernetes Node Pool Agent | The Kubernetes service's agent only: a project's instances, and viewing its service accounts, for node pools; reading the network path of its nodes' egress and its node pools' VPCs; deleting a deleted cluster's load balancers and floating IPs; creating and deleting its clusters' security groups |
| [`roles/kubernetes.node-account-user`](#roleskubernetesnode-account-user) | Kubernetes Node Account User | The Kubernetes service's agent only, narrowed to one of a cluster's service accounts: acting as it |
| [`roles/kubernetes.cluster-autoscaler`](#roleskubernetescluster-autoscaler) | Kubernetes Cluster Autoscaler | A Kubernetes cluster's autoscaler: reading the cluster's node pools, changing an autoscaled one's node count and removing chosen nodes |
| [`roles/observability.log-writer`](#rolesobservabilitylog-writer) | Observability Log Writer | A workload that writes its logs, and nothing else |
| [`roles/observability.log-viewer`](#rolesobservabilitylog-viewer) | Observability Log Viewer | Reading a project's log groups and their entries |
| [`roles/observability.log-admin`](#rolesobservabilitylog-admin) | Observability Log Admin | Full control of a project's log groups and their entries |
| [`roles/observability.log-store-agent`](#rolesobservabilitylog-store-agent) | Observability Log Store Agent | Observability's service agent only: the objects of the bucket Origin Cloud stores log entries in |
| [`roles/database.admin`](#rolesdatabaseadmin) | Database Admin | Full control of a project's databases and their backups, without reading passwords |
| [`roles/database.developer`](#rolesdatabasedeveloper) | Database Developer | Reading a project's databases and backups, and taking backups |
| [`roles/database.viewer`](#rolesdatabaseviewer) | Database Viewer | Reading a project's databases and backups |
| [`roles/database.infrastructure-agent`](#rolesdatabaseinfrastructure-agent) | Database Infrastructure Agent | The database service's agent only, on the platform's own project: the instances, volumes, security groups and buckets databases are made of |
| [`roles/database.node-account-user`](#rolesdatabasenode-account-user) | Database Node Account User | The database service's agent only, narrowed to a database's service account in the platform's own project: acting as it |
| [`roles/database.endpoint-agent`](#rolesdatabaseendpoint-agent) | Database Endpoint Agent | The database service's agent only: a project's private endpoints, and creating secrets |
| [`roles/database.admin-secret-agent`](#rolesdatabaseadmin-secret-agent) | Database Admin Secret Agent | The database service's agent only, narrowed to a database's admin secret: adding a version with a new password, without reading any |
| [`roles/database.interface-creator-agent`](#rolesdatabaseinterface-creator-agent) | Database Interface Creator Agent | The database service's agent only, narrowed to a subnet you chose for a database: creating the database's network interface there |
| [`roles/database.interface-operator-agent`](#rolesdatabaseinterface-operator-agent) | Database Interface Operator Agent | The database service's agent only, narrowed to a database's network interface in your subnet: viewing, changing, attaching and deleting it |
| [`roles/database.key-creator`](#rolesdatabasekey-creator) | Database Key Creator | The database service's agent only, on the platform's own project: creating KMS keys and viewing them |
| [`roles/database.ca-signer`](#rolesdatabaseca-signer) | Database CA Signer | The database service's agent only, narrowed to the KMS keys of the certificate authority for databases: signing with them |
| [`roles/database.verifier-sealer`](#rolesdatabaseverifier-sealer) | Database Verifier Sealer | The database service's agent only, narrowed to the KMS key that protects what databases check their administrators' passwords with: generating data keys with it and decrypting them |
| [`roles/database.backup-writer`](#rolesdatabasebackup-writer) | Database Backup Writer | A managed database's own service account, on its backup bucket in the platform's own project: writing and reading objects without deleting any |
| [`roles/database.backup-reader`](#rolesdatabasebackup-reader) | Database Backup Reader | A managed database's own service account while the database is restored, and the account of the platform's restore test, on the backup bucket they read in the platform's own project: reading objects |
| [`roles/billing.administrator`](#rolesbillingadministrator) | Billing Account Administrator | Full control of the organization's billing accounts |
| [`roles/billing.user`](#rolesbillinguser) | Billing Account User | The organization's billing accounts, without deleting them |
| [`roles/billing.viewer`](#rolesbillingviewer) | Billing Account Viewer | Read-only access to the organization's billing accounts |

## roles/owner

Full control of the organization's projects, resources and access. Owner doesn't include any billing account permission: an Owner can switch which billing account a project is charged to (`admin.project.attach`) and manage spend limits, but can't view, create, change or delete a billing account. For that, assign a billing role; see [Billing access](../platform/billing/billing-access.md).

**Scope:** org-wide or one project. Only an org-wide Owner can manage members and the organization's service accounts; an Owner on a project manages the project's own service accounts. Because Owner holds no billing permission, an Owner can't assign or revoke the billing roles unless it also holds `roles/billing.administrator`.

| Resource | Actions |
|---|---|
| `admin.organisation` | `get`, `list`, `update`, `create`, `delete` |
| `admin.project` | `get`, `list`, `update`, `create`, `delete`, `attach` |
| `admin.resource_quota` | `get`, `update` |
| `admin.spend_limit` | `get`, `update` |
| `admin.support_case` | `list`, `get`, `create`, `update` |
| `admin.usage` | `list` |
| `compute.health_check` | `get`, `list`, `create`, `delete`, `update` |
| `compute.image` | `get`, `list`, `create`, `delete`, `update` |
| `compute.instance` | `get`, `list`, `update`, `launch`, `terminate`, `start`, `stop`, `attach`, `detach`, `attach_network_interface`, `detach_network_interface`, `get_user_data`, `set_user_data`, `get_serial_output`, `connect_serial_console` |
| `compute.key_pair` | `get`, `list`, `create`, `delete`, `update` |
| `compute.launch_template` | `get`, `list`, `create`, `update`, `delete` |
| `compute.placement_group` | `get`, `list`, `create`, `update`, `delete` |
| `database.backup` | `get`, `list`, `create`, `delete` |
| `database.database` | `get`, `list`, `create`, `update`, `delete`, `rotate_password`, `fail_over` |
| `dns.hosted_zone` | `get`, `list`, `create`, `update`, `delete`, `verify` |
| `dns.record_set` | `get`, `list`, `create`, `update`, `delete` |
| `dns.vpc_attachment` | `get`, `list`, `create`, `delete` |
| `iam.audit_log` | `list` |
| `iam.hmac_key` | `get`, `list`, `create`, `rotate`, `delete` |
| `iam.member` | `list`, `create`, `revoke` |
| `iam.permission` | `query` |
| `iam.role` | `get`, `list`, `update`, `create`, `delete`, `assign`, `revoke` |
| `iam.service_account` | `list`, `get`, `create`, `revoke`, `act_as`, `get_access_token` |
| `iam.service_account_key` | `get`, `list`, `create`, `delete` |
| `kms.grant` | `get`, `list`, `create`, `update`, `delete` |
| `kms.key` | `get`, `list`, `create`, `update`, `delete`, `undelete`, `rotate`, `retire_context`, `encrypt`, `decrypt`, `generate_data_key`, `sign`, `get_public_key` |
| `kubernetes.cluster` | `get`, `list`, `create`, `update`, `delete`, `access_admin`, `access_edit`, `access_view` |
| `kubernetes.node_pool` | `get`, `list`, `create`, `update`, `remove_nodes`, `delete`, `resize` |
| `network.acl` | `get`, `list`, `create`, `update`, `delete` |
| `network.customer_gateway` | `get`, `list`, `create`, `update`, `delete` |
| `network.private_endpoint` | `get`, `list`, `create`, `update`, `delete` |
| `network.resolver_policy` | `get`, `list`, `create`, `update`, `set_default`, `delete`, `attach` |
| `network.floating_ip` | `get`, `list`, `create`, `attach`, `detach`, `delete` |
| `network.interface` | `get`, `list`, `create`, `delete`, `attach` |
| `network.internet_gateway` | `get`, `attach`, `detach` |
| `network.nat_gateway` | `get`, `list`, `create`, `delete` |
| `network.network_load_balancer` | `get`, `list`, `create`, `update`, `delete` |
| `network.route_table` | `get`, `list`, `create`, `update`, `delete` |
| `network.security_group` | `get`, `list`, `create`, `update`, `delete` |
| `network.security_group_rule` | `get`, `list`, `create`, `delete` |
| `network.subnet` | `get`, `list`, `create`, `update`, `delete` |
| `network.target_group` | `get`, `list`, `create`, `update`, `delete` |
| `network.vpc` | `get`, `list`, `create`, `delete` |
| `network.vpc_endpoint` | `get`, `list`, `create`, `update`, `delete` |
| `network.vpn_connection` | `get`, `list`, `create`, `update`, `delete`, `rotate_key` |
| `network.vpn_gateway` | `get`, `list`, `create`, `update`, `delete` |
| `objectstorage.bucket` | `get`, `list`, `create`, `delete`, `set_hmac_key_access`, `set_public_access`, `set_website`, `get_versioning`, `set_versioning`, `get_default_retention`, `set_default_retention`, `get_lifecycle`, `set_lifecycle` |
| `objectstorage.object` | `read`, `list`, `create`, `delete`, `set_retention`, `set_legal_hold`, `bypass_governance_retention` |
| `observability.log_entry` | `create`, `read` |
| `observability.log_group` | `get`, `list`, `create`, `update`, `delete` |
| `observability.metric` | `get`, `list` |
| `pvs.snapshot` | `get`, `list`, `create`, `delete`, `update`, `protect`, `unprotect` |
| `pvs.volume` | `get`, `list`, `create`, `delete`, `update` |
| `secretmanager.secret` | `get`, `list`, `create`, `update`, `delete`, `force_delete`, `restore` |
| `secretmanager.secret_version` | `get`, `list`, `add`, `access`, `enable`, `disable`, `destroy` |

## roles/viewer

Read-only access: the `get` and `list` permissions that Owner holds, except those listed below as never included. A Viewer can list members, pending role bindings, service accounts and the audit log, but can't change anything. Viewer includes no billing account permission, and reads secrets' names and versions but never their values, reads instances but never their [user data](../compute/instances/user-data.md) (`get_user_data`) or [serial output](../compute/instances/serial-output.md) (`get_serial_output`), and lists the objects in buckets but never downloads one.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `admin.organisation` | `get`, `list` |
| `admin.project` | `get`, `list` |
| `admin.resource_quota` | `get` |
| `admin.spend_limit` | `get` |
| `admin.support_case` | `list`, `get` |
| `admin.usage` | `list` |
| `compute.health_check` | `get`, `list` |
| `compute.image` | `get`, `list` |
| `compute.instance` | `get`, `list` |
| `compute.key_pair` | `get`, `list` |
| `compute.launch_template` | `get`, `list` |
| `compute.placement_group` | `get`, `list` |
| `database.backup` | `get`, `list` |
| `database.database` | `get`, `list` |
| `dns.hosted_zone` | `get`, `list` |
| `dns.record_set` | `get`, `list` |
| `dns.vpc_attachment` | `get`, `list` |
| `iam.audit_log` | `list` |
| `iam.hmac_key` | `get`, `list` |
| `iam.member` | `list` |
| `iam.role` | `get`, `list` |
| `iam.service_account` | `list` |
| `iam.service_account_key` | `get`, `list` |
| `kms.grant` | `get`, `list` |
| `kms.key` | `get`, `list` |
| `kubernetes.cluster` | `get`, `list` |
| `kubernetes.node_pool` | `get`, `list` |
| `network.acl` | `get`, `list` |
| `network.customer_gateway` | `get`, `list` |
| `network.private_endpoint` | `get`, `list` |
| `network.resolver_policy` | `get`, `list` |
| `network.floating_ip` | `get`, `list` |
| `network.interface` | `get`, `list` |
| `network.internet_gateway` | `get` |
| `network.nat_gateway` | `get`, `list` |
| `network.network_load_balancer` | `get`, `list` |
| `network.route_table` | `get`, `list` |
| `network.security_group` | `get`, `list` |
| `network.security_group_rule` | `get`, `list` |
| `network.subnet` | `get`, `list` |
| `network.target_group` | `get`, `list` |
| `network.vpc` | `get`, `list` |
| `network.vpc_endpoint` | `get`, `list` |
| `network.vpn_connection` | `get`, `list` |
| `network.vpn_gateway` | `get`, `list` |
| `objectstorage.bucket` | `get`, `list` |
| `objectstorage.object` | `list` |
| `observability.log_group` | `get`, `list` |
| `observability.metric` | `get`, `list` |
| `pvs.snapshot` | `get`, `list` |
| `pvs.volume` | `get`, `list` |
| `secretmanager.secret` | `get`, `list` |
| `secretmanager.secret_version` | `get`, `list` |

## roles/iam.editor

Lets a principal list members and roles, and assign and revoke roles in the organization. An IAM Editor can grant a role to a user by email address only when the address has an account: a pending role binding, which emails an invitation, needs `iam.member.create`, which Owner has. An IAM Editor can't remove members in the console or manage service accounts; those need Owner.

An IAM Editor can only hand out what it already has. Like every principal, it can assign or revoke a role only if it holds every permission of that role itself at the scope of the grant; see [Who can assign a role](access-model.md#who-can-assign-a-role). With IAM Editor alone, that is IAM Editor itself. To let it assign Viewer as well, assign it Viewer too. An IAM Editor can never make anyone an Owner, itself included.

**Scope:** org-wide. Role operations act on the organization, so a project-scoped IAM Editor can't use them.

| Resource | Actions |
|---|---|
| `iam.member` | `list` |
| `iam.role` | `get`, `list`, `assign`, `revoke` |

## roles/iam.service-account-user

Lets a principal act as service accounts, and nothing else: launching an instance that runs as a `WORKLOAD` service account needs it beside `compute.instance.launch`, and creating a service account's key or creating or rotating its HMAC key needs it beside `iam.service_account_key.create`, `iam.hmac_key.create` or `iam.hmac_key.rotate`. Assign it together with a role that can launch instances, such as Owner on a project.

**Scope:** org-wide or one project. Org-wide, it acts as every service account of the organization and of its projects; on a project, as the project's own service accounts only. See [Service accounts in a project](service-accounts.md#service-accounts-in-a-project).

| Resource | Actions |
|---|---|
| `iam.service_account` | `act_as` |

It doesn't let the principal get a service account's token; that is [`roles/iam.service-account-token-creator`](#rolesiamservice-account-token-creator).

## roles/iam.service-account-token-creator

Lets a principal get short-lived tokens of service accounts by impersonating them through the STS, and nothing else. A token it gets acts with the service account's roles, not the principal's, and names the principal as the one acting, so you can hand a tool such as an AI agent a service account with narrow roles instead of your own access. It doesn't let the principal launch an instance as a service account; that is [`roles/iam.service-account-user`](#rolesiamservice-account-user). Owner includes this permission.

**Scope:** one project, or org-wide, either limited to a list of service accounts. Limited to service accounts, its holder may impersonate those accounts and no other, and holds nothing on the organization or its projects; see [Grant impersonation of one service account](service-accounts.md#grant-impersonation-of-one-service-account). On a project, it may impersonate the project's own active service accounts and no other. An org-wide one may impersonate every active service account of the organization and of its projects, so assign it org-wide only to principals you would trust with each of them.

Tools that impersonate with this role: the CLI's [`--impersonate-service-account`](../platform/access/cli.md#act-as-a-service-account-with-your-login) (from version 2.1.0), the impersonation option of the Rust, Go and TypeScript SDKs, the Terraform provider's `impersonate_service_account` (from version 0.26.0), and the [hosted MCP server](../platform/access/hosted-mcp.md) with `?service_account=`.

| Resource | Actions |
|---|---|
| `iam.service_account` | `get_access_token` |

## roles/dns.editor

For a program that keeps a project's DNS records in step, such as Kubernetes' external-dns or an ACME client answering DNS-01 challenges: it manages the record sets of the project's hosted zones, and reads the zones and their VPC attachments. A DNS Editor can't create, delete or verify a hosted zone, nor attach one to a VPC. See the [DNS guide](../dns/index.md).

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `dns.record_set` | `get`, `list`, `create`, `update`, `delete` |
| `dns.hosted_zone` | `get`, `list` |
| `dns.vpc_attachment` | `get`, `list` |

## roles/pvs.csi-driver

For the Origin CSI driver (`pvs.csi.origincloud.eu`) of a Kubernetes cluster on Origin Cloud, bound to the service account the cluster's nodes run as. It creates, reads, resizes and deletes the project's volumes, creates, reads, protects, unprotects and deletes their snapshots (a volume is restored only from a protected snapshot, and a snapshot is deleted only once unprotected), and attaches and detaches volumes on the project's instances, running or stopped. It reads instances, so the driver can find a node's instance and zone, and lists a volume's attachments across the project's instances. Reading a storage class needs no permission, and an operation is read with its resource's `get`.

It can't launch, stop, start, change or terminate an instance. Volume attachments are guarded on their instance: `compute.instance.attach` and `compute.instance.detach` are what attaching and detaching a volume take. They don't let it attach or detach a network interface.

**Scope:** org-wide or one project. Bind it on the cluster's project.

To install the driver and give the cluster's nodes this role, see [Install the Origin CSI driver](../storage/kubernetes/install.md); for errors it reports, see [Troubleshoot the Origin CSI driver](../storage/kubernetes/troubleshooting.md#requests-refused-with-permission_denied).

| Resource | Actions |
|---|---|
| `compute.instance` | `get`, `list`, `attach`, `detach` |
| `pvs.snapshot` | `get`, `list`, `create`, `delete`, `protect`, `unprotect` |
| `pvs.volume` | `get`, `list`, `create`, `update`, `delete` |

## roles/compute.cloud-controller

For the Origin cloud controller manager of a Kubernetes cluster on Origin Cloud, bound to the service account the cluster's nodes run as. It turns a `Service` of type `LoadBalancer` into a network load balancer, and keeps the cluster's nodes in step with their instances.

It reads the project's instances, so the cloud controller manager can learn a node's addresses, zone and state, and changes an instance's tags, which is how it marks a node's instance as a load balancer target. It creates, reads, changes and deletes network load balancers and their listeners (a listener is changed with its load balancer's `update` and read with its `get`), creates, reads, changes and deletes target groups and reads their targets, allocates, reads and releases floating IPs and reads what they are associated with, and reads subnets and network interfaces. It also reads a VPC, for the address range of an internal load balancer's clients. An operation is read with its resource's `get`.

It can't launch, start, stop or terminate an instance. Because `compute.instance.update` is what changing an instance's tags takes, it can also change an instance's type, shutdown behavior or service account; setting a service account also needs `iam.service_account.act_as`, which the role doesn't hold.

**Scope:** org-wide or one project. Bind it on the cluster's project.

| Resource | Actions |
|---|---|
| `compute.instance` | `get`, `list`, `update` |
| `network.floating_ip` | `get`, `list`, `create`, `delete` |
| `network.interface` | `get`, `list` |
| `network.network_load_balancer` | `get`, `list`, `create`, `update`, `delete` |
| `network.subnet` | `get`, `list` |
| `network.target_group` | `get`, `list`, `create`, `update`, `delete` |
| `network.vpc` | `get` |

## roles/network.cluster-endpoints-agent

For the platform's Kubernetes service, which makes each managed cluster's API endpoint in the platform's own project. The platform binds it to the Kubernetes service's agent, `//iam.origincloudapis.eu/serviceAgents/kubernetes`, on that project only; see [Service agents](service-agents.md). That agent can also hold [`roles/kubernetes.node-pool-agent`](#roleskubernetesnode-pool-agent) and [`roles/kubernetes.node-account-user`](#roleskubernetesnode-account-user), and no other role.

It creates, reads, changes and deletes network load balancers (a listener and a security group association are changed with their load balancer's `update`) and security groups (a group's `update` also allows changing its rules), and creates, reads and deletes target groups and floating IPs. An operation is read with its resource's `get`. It can't list anything, nor read or change a VPC, subnet, network interface or instance.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `network.floating_ip` | `get`, `create`, `delete` |
| `network.network_load_balancer` | `get`, `create`, `update`, `delete` |
| `network.security_group` | `get`, `create`, `update`, `delete` |
| `network.target_group` | `get`, `create`, `delete` |

## roles/network.security-group-rule-manager

For a program that manages the rules of certain security groups. It reads a security group, and reads, lists, adds and deletes the group's rules. A Network Security Group Rule Manager can't create, delete or list security groups, change a group's tags, or change what is in a group.

On a project, it manages the rules of every security group there, and so decides what traffic reaches everything in them. A binding of it on an organization, or an invitation to it there, is refused with `BAD_REQUEST`.

**Scope:** one project.


| Resource | Actions |
|---|---|
| `network.security_group` | `get` |
| `network.security_group_rule` | `get`, `list`, `create`, `delete` |

## roles/pvs.image-importer

For a program that turns a disk image into a protected snapshot, such as a pipeline that publishes images. It imports a volume from an image URL (an import is a volume create), reads the volume and the import's operation, snapshots the volume, reads and protects the snapshot, and unprotects and deletes the snapshots and volumes it no longer needs. An operation is read with its resource's `get`.

A snapshot an image is built on can't be unprotected, so the role can't delete the snapshot behind an image. It can't list volumes or snapshots or resize a volume. It holds nothing in compute: it can't read, attach to or change any instance.

**Scope:** org-wide or one project. Bind it on the project the images are imported into.

| Resource | Actions |
|---|---|
| `pvs.snapshot` | `get`, `create`, `delete`, `protect`, `unprotect` |
| `pvs.volume` | `get`, `create`, `delete` |

## roles/kms.admin

Manages a project's KMS keys: creates, reads, enables, disables, rotates, deletes and undeletes them, reads their public keys, and reads and deletes their grants. A KMS Admin can't encrypt, decrypt or sign with a key, nor make a grant, so managing keys stays apart from reading the data they protect.

**Scope:** org-wide or one project.


| Resource | Actions |
|---|---|
| `kms.grant` | `get`, `list`, `delete` |
| `kms.key` | `get`, `list`, `create`, `update`, `delete`, `undelete`, `rotate`, `get_public_key` |

## roles/kms.viewer

Reads a project's KMS keys, their public keys and their grants.

**Scope:** org-wide or one project.


| Resource | Actions |
|---|---|
| `kms.grant` | `get`, `list` |
| `kms.key` | `get`, `list`, `get_public_key` |

## roles/kms.encrypter-decrypter

For a program that encrypts and decrypts its data with a project's KMS keys, directly or with data keys. It can't read, list or change the keys.

**Scope:** org-wide or one project.


| Resource | Actions |
|---|---|
| `kms.key` | `encrypt`, `decrypt`, `generate_data_key` |

## roles/kms.signer

For a program that signs with a project's KMS signing keys, and reads their public keys to hand to verifiers. It can't read, list or change the keys.

**Scope:** org-wide or one project.


| Resource | Actions |
|---|---|
| `kms.key` | `sign`, `get_public_key` |

## roles/kms.grant-delegate

For the platform's services that let a host use a project's KMS keys. Every new organization binds it org-wide to compute's service agent, `//iam.origincloudapis.eu/serviceAgents/compute`, which attaches your volumes, and only a service agent's binding of it does anything; see [Service agents](service-agents.md). It makes, renews, reads and deletes grants, each letting one host decrypt for one encryption context for at most an hour. It can't use a key itself, nor read or change the keys.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `kms.grant` | `get`, `list`, `create`, `update`, `delete` |

## roles/kms.grant-issuer

For the platform's services that let a worker or host use a key for one short job. Every organization binds it org-wide to storage's service agent, `//iam.origincloudapis.eu/serviceAgents/storage`; see [Service agents](service-agents.md). It makes a grant and deletes it, and nothing else: it can't renew, read or list grants, nor read, change or use the keys. Storage's service agent may use it only on the keys the platform manages for your projects; the KMS refuses it on your own keys.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `kms.grant` | `create`, `delete` |

## roles/kms.volume-keys-agent

For the platform's service that keeps your volumes' keys. Every organization binds it org-wide to storage's service agent, `//iam.origincloudapis.eu/serviceAgents/storage`; see [Service agents](service-agents.md). It creates a key, reads it, enables it, undeletes it, generates data keys with it and retires an encryption context on it, and nothing else: it can't list, rotate or delete a key, encrypt or decrypt with one, nor touch its grants. Storage's service agent uses it to create each project's volumes key and a data key for each new encrypted volume. Retiring an encryption context makes any ciphertext made under it unopenable for good; see [Retired encryption contexts](../kms/reference/index.md#retired-encryption-contexts). The KMS lets a service agent read, use and change only the keys the platform manages for your projects, and refuses it on your own keys.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `kms.key` | `get`, `create`, `update`, `undelete`, `generate_data_key`, `retire_context` |

## roles/kms.secret-keys-agent

For the platform's service that keeps your secrets' keys. Every organization binds it org-wide to Secret Manager's service agent, `//iam.origincloudapis.eu/serviceAgents/secretmanager`; see [Service agents](service-agents.md). It creates a key, reads it, enables it, undeletes it, generates data keys with it and decrypts them, and nothing else: it can't list, rotate or delete a key, encrypt with one, nor touch its grants. Secret Manager uses it to create each project's [default Secret Manager key](../secret-manager/encryption.md#the-default-secret-manager-key) in a region, encrypt each secret version's data key and decrypt that data key when the secret is read. The KMS lets a service agent read, use and change only the keys the platform manages for your projects, and refuses it on your own keys.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `kms.key` | `get`, `create`, `update`, `undelete`, `generate_data_key`, `decrypt` |

## roles/kms.vpn-keys-agent

For the platform's service that keeps your VPN connections' keys. Every organization binds it org-wide to network's service agent, `//iam.origincloudapis.eu/serviceAgents/network`; see [Service agents](service-agents.md). It creates a key, reads it, enables it, undeletes it, generates data keys with it, decrypts those data keys and retires an encryption context on it, and nothing else: it can't list, rotate or delete a key, encrypt with one, nor touch its grants. Site-to-site VPN, which isn't available yet, will use it to create each project's VPN keys key, encrypt each VPN connection's key material under a data key generated with it, and decrypt that data key to hand the key material, encrypted again, to the host that runs the connection's tunnel. Retiring an encryption context makes any ciphertext made under it unopenable for good; see [Retired encryption contexts](../kms/reference/index.md#retired-encryption-contexts). The KMS lets a service agent read, use and change only the keys the platform manages for your projects, and refuses it on your own keys.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `kms.key` | `get`, `create`, `update`, `undelete`, `generate_data_key`, `decrypt`, `retire_context` |

## roles/kms.objectstorage-keys-agent

For the platform's service that will encrypt your buckets' objects. Every organization binds it org-wide to object storage's service agent, `//iam.origincloudapis.eu/serviceAgents/objectstorage`; see [Service agents](service-agents.md). It creates a key, reads it, enables it, undeletes it, generates data keys with it, decrypts those data keys and retires an encryption context on it, and nothing else: it can't list, rotate or delete a key, encrypt with one, nor touch its grants. Object storage uses it to create each project's object-storage key in a region, generate a data key for each bucket with it, and retire a deleted bucket's encryption context; once object encryption is available, also to decrypt that data key to encrypt and decrypt the bucket's objects. Retiring an encryption context makes any ciphertext made under it unopenable for good; see [Retired encryption contexts](../kms/reference/index.md#retired-encryption-contexts). The KMS lets a service agent read, use and change only the keys the platform manages for your projects, and refuses it on your own keys.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `kms.key` | `get`, `create`, `update`, `undelete`, `generate_data_key`, `decrypt`, `retire_context` |

## roles/kms.log-keys-agent

For the platform's service that will encrypt your log entries, which aren't available yet. Every organization binds it org-wide to observability's service agent, `//iam.origincloudapis.eu/serviceAgents/observability`, and it can be bound to no one else: a binding to a user, a service account or another service agent, or an invitation to it, is refused with `BAD_REQUEST`; see [Service agents](service-agents.md). It creates a key, reads it, enables it, undeletes it, generates data keys with it, decrypts those data keys and retires an encryption context on it, and nothing else: it can't list, rotate or delete a key, encrypt with one, nor touch its grants. Observability uses it to create each project's logs key in a region, generate a data key for each log group with it and retire a deleted log group's encryption context, and will use it to decrypt that data key once there are log entries to encrypt and decrypt. Retiring an encryption context makes any ciphertext made under it unopenable for good; see [Retired encryption contexts](../kms/reference/index.md#retired-encryption-contexts). The KMS lets a service agent read, use and change only the keys the platform manages for your projects, and refuses it on your own keys.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `kms.key` | `get`, `create`, `update`, `undelete`, `generate_data_key`, `decrypt`, `retire_context` |

## roles/secretmanager.admin

Full control of a project's secrets: creates, reads, changes, deletes and restores them, deletes them at once with no recovery window (`force_delete`), and adds, reads the values of, enables, disables and destroys their versions. It is the only Secret Manager role that can delete a secret for good before its recovery window ends.

**Scope:** org-wide, one project, or a list of secrets.

| Resource | Actions |
|---|---|
| `secretmanager.secret` | `get`, `list`, `create`, `update`, `delete`, `force_delete`, `restore` |
| `secretmanager.secret_version` | `get`, `list`, `add`, `access`, `enable`, `disable`, `destroy` |

## roles/secretmanager.editor

Manages a project's secrets and their versions without reading their values: creates, reads, changes, deletes and restores secrets, and adds, enables, disables and destroys versions. A Secret Manager Editor can't read a version's value (`access`), and can't delete a secret at once, past its recovery window (`force_delete`).

**Scope:** org-wide, one project, or a list of secrets.

| Resource | Actions |
|---|---|
| `secretmanager.secret` | `get`, `list`, `create`, `update`, `delete`, `restore` |
| `secretmanager.secret_version` | `get`, `list`, `add`, `enable`, `disable`, `destroy` |

## roles/secretmanager.secretAccessor

For a workload that reads its secrets' values, and nothing else: it can't list, read or change secrets or versions. Bind it with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming exactly the secrets the workload needs, so it can't read the project's other secrets. See [Read a secret from an instance](../secret-manager/read-from-instance.md).

**Scope:** org-wide, one project, or a list of secrets.

| Resource | Actions |
|---|---|
| `secretmanager.secret_version` | `access` |

## roles/secretmanager.viewer

Reads a project's secrets and their versions: their names, states, KMS keys, tags and times. A Secret Manager Viewer never reads a version's value.

**Scope:** org-wide, one project, or a list of secrets.

| Resource | Actions |
|---|---|
| `secretmanager.secret` | `get`, `list` |
| `secretmanager.secret_version` | `get`, `list` |

## roles/objectstorage.admin

Full control of a project's buckets and their objects: creates, reads, lists and deletes buckets, switches whether a bucket accepts HMAC keys and whether its objects are public, sets a bucket's static website, versioning, default retention and lifecycle rules, and reads, writes, lists and deletes objects. In a bucket with object lock, it also retains objects, sets and releases their legal holds, and bypasses a `GOVERNANCE` retention. HMAC keys themselves belong to service accounts and are managed in IAM, with the `iam.hmac_key` permissions.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `objectstorage.bucket` | `get`, `list`, `create`, `delete`, `set_hmac_key_access`, `set_public_access`, `set_website`, `get_versioning`, `set_versioning`, `get_default_retention`, `set_default_retention`, `get_lifecycle`, `set_lifecycle` |
| `objectstorage.object` | `read`, `list`, `create`, `delete`, `set_retention`, `set_legal_hold`, `bypass_governance_retention` |

## roles/objectstorage.viewer

Reads and lists a project's buckets, their versioning, default retention and lifecycle rules and their objects: unlike [`roles/viewer`](#rolesviewer), an Object Storage Viewer downloads objects. It can't create, change or delete any of them.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `objectstorage.bucket` | `get`, `list`, `get_versioning`, `get_default_retention`, `get_lifecycle` |
| `objectstorage.object` | `read`, `list` |

## roles/objectstorage.object-user

For a workload or a person that uses a project's buckets without administering them. An Object Storage Object User reads, writes, lists and deletes the objects in the project's buckets, including earlier versions of an object and unfinished multipart uploads, and views and lists the buckets themselves. It can't create, delete or configure a bucket, nor switch its HMAC keys, nor lock an object or bypass its lock: give a service account this role, and the requests signed with its HMAC keys can do the same. Writing an object replaces an object of the same key.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `objectstorage.bucket` | `get`, `list` |
| `objectstorage.object` | `read`, `list`, `create`, `delete` |

## roles/kubernetes.admin

Full control of a project's Kubernetes clusters and their node pools: creates, reads, lists, changes and deletes them, and gets break-glass credentials for them. Inside a cluster, its holder is a cluster administrator (`access_admin`).

**Scope:** org-wide or one project.


| Resource | Actions |
|---|---|
| `kubernetes.cluster` | `get`, `list`, `create`, `update`, `delete`, `access_admin`, `access_edit`, `access_view`, `get_break_glass_credentials` |
| `kubernetes.node_pool` | `get`, `list`, `create`, `update`, `remove_nodes`, `delete`, `resize` |

## roles/kubernetes.developer

Reads and lists a project's Kubernetes clusters and their node pools, to deploy to them. A Kubernetes Developer can't create, change or delete a cluster or a node pool. On the clusters and node pools themselves it holds what [`roles/kubernetes.viewer`](#roleskubernetesviewer) holds; the two differ inside a cluster, where a developer changes workloads (`access_edit`) and a viewer only reads them (`access_view`).

**Scope:** org-wide or one project.


| Resource | Actions |
|---|---|
| `kubernetes.cluster` | `get`, `list`, `access_edit`, `access_view` |
| `kubernetes.node_pool` | `get`, `list` |

## roles/kubernetes.viewer

Reads and lists a project's Kubernetes clusters and their node pools: a cluster's Kubernetes version, state, endpoint and tags, and a node pool's zone, instance type, node count and state. A Kubernetes Viewer can't create, change or delete a cluster or a node pool. Inside a cluster, its holder reads workloads (`access_view`).

**Scope:** org-wide or one project.


| Resource | Actions |
|---|---|
| `kubernetes.cluster` | `get`, `list`, `access_view` |
| `kubernetes.node_pool` | `get`, `list` |

## roles/kubernetes.node-pool-agent

For the Kubernetes service's agent, `//iam.origincloudapis.eu/serviceAgents/kubernetes`, only, in a project its clusters run in: it launches, reads, lists and deletes the project's instances, the nodes of its node pools, changes their tags, and reads and lists the project's service accounts. An operation is read with its instance's `get`. It also reads the project's network interfaces, floating IPs and their associations, subnets with their route table associations, route tables with their routes, and NAT gateways: from them the Kubernetes service finds each node's public egress address (its floating IP, or the NAT gateway its subnet's route table sends default traffic to), which the cluster's endpoint admits whatever its allow-list says. It reads a node pool's VPC to check that its range doesn't overlap the cluster's own. A floating IP's associations are read with `network.floating_ip.get` and `list`, a subnet's route table association with `network.subnet.get`, and a route table's routes with `network.route_table.get`. When a cluster is deleted, it deletes the network load balancers, listeners, target groups and floating IPs that the cluster's cloud controller manager created, and detaches those floating IPs first. The Kubernetes service deletes only what the tag `ccm.origincloud.eu/cluster` names as that cluster's, but a role can't be narrowed to a tag, so the permissions cover every network load balancer, target group and floating IP in the project. `network.network_load_balancer.update` is what deleting a listener takes, and also covers creating and changing one. It also creates network interfaces, because launching a node creates one; the permission covers every subnet of the project. It also creates, reads, lists and deletes security groups, for the clusters' nodes; it lists them to find a VPC's default group. `network.security_group.delete` covers every security group in the project, yours included, but a group that is still associated can't be deleted. It can't change a security group or read or change its rules, so it can't open a port. It holds `compute.instance.update` to keep the tag on its nodes that the cluster's cloud controller manager knows them by. Because that permission is what changing an instance's tags takes, it also covers an instance's type, shutdown behavior and service account; setting a service account also needs `iam.service_account.act_as`, which this role doesn't hold. It can't create, act as, get a token of or delete a service account, start or stop an instance, create a network load balancer, target group or floating IP, attach a floating IP, create, change or delete any other network resource, or grant any role. Node pools aren't available yet, so no organization holds it; see [Service agents](service-agents.md#managed-kubernetess-roles-in-your-project).

A binding of it to anyone but the Kubernetes service's agent, or an invitation to it, is refused with `BAD_REQUEST`, and so is a binding of it on an organization: it is bound only on a project, so the agent never reaches instances in a project its clusters don't run in.

**Scope:** one project.

| Resource | Actions |
|---|---|
| `compute.instance` | `get`, `list`, `launch`, `terminate`, `update` |
| `iam.service_account` | `get`, `list` |
| `network.floating_ip` | `get`, `list`, `detach`, `delete` |
| `network.interface` | `get`, `list`, `create` |
| `network.nat_gateway` | `get`, `list` |
| `network.network_load_balancer` | `get`, `list`, `update`, `delete` |
| `network.route_table` | `get`, `list` |
| `network.security_group` | `create`, `get`, `list`, `delete` |
| `network.subnet` | `get` |
| `network.target_group` | `get`, `list`, `delete` |
| `network.vpc` | `get` |

## roles/kubernetes.node-account-user

For the Kubernetes service's agent, `//iam.origincloudapis.eu/serviceAgents/kubernetes`, only, on one of a cluster's service accounts (its node service account, or its cloud controller manager's, CSI controller's or cluster autoscaler's): it launches instances that run as the node service account. It can't delete the account, or get its tokens, keys or HMAC keys. The Kubernetes service removes a cluster's service accounts with the cluster, which takes no role.

It is bound only on a project with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming the clusters' service accounts: a binding on the whole project or organization is refused with `BAD_REQUEST` on its `resources`, since it would reach every service account there, yours included. A binding of it to anyone but the Kubernetes service's agent, or an invitation to it, is refused with `BAD_REQUEST`.

**Scope:** one project, narrowed to named service accounts.

| Resource | Actions |
|---|---|
| `iam.service_account` | `act_as` |

## roles/kubernetes.cluster-autoscaler

For the cluster autoscaler of a managed Kubernetes cluster: it finds the cluster's node pools, changes the node count of an autoscaled one within its minimum and maximum, and removes the nodes it chooses. A Kubernetes Cluster Autoscaler can't create, change or delete a node pool, launch an instance itself, read or change the cluster, or sign in to it.

The Kubernetes service binds it to each cluster's autoscaler service account, on the project with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming that cluster alone. So one cluster's autoscaler reaches no other cluster's node pools. See [Service accounts Origin Cloud manages](service-agents.md#service-accounts-origin-cloud-manages).

**Scope:** org-wide, one project, or listed clusters and node pools.

| Resource | Actions |
|---|---|
| `kubernetes.node_pool` | `get`, `list`, `remove_nodes`, `resize` |

## roles/observability.log-writer

> **Not yet available.** Logs aren't offered yet. The three log roles can be assigned, but nothing uses them until they are.

For a workload that writes its logs: it writes entries to a project's log groups and does nothing else. An Observability Log Writer can't read an entry, not even one it wrote, and can't see, create, change or delete a log group. To let a workload write to some of a project's log groups only, bind the role with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources).

**Scope:** org-wide, one project, or listed log groups.

| Resource | Actions |
|---|---|
| `observability.log_entry` | `create` |

## roles/observability.log-viewer

> **Not yet available.** Logs aren't offered yet.

Views and lists a project's log groups and reads the entries in them: unlike [`roles/viewer`](#rolesviewer), an Observability Log Viewer sees what was logged. It can't write an entry, nor create, change or delete a log group.

**Scope:** org-wide, one project, or listed log groups. Listing a project's log groups needs a binding on the project.

| Resource | Actions |
|---|---|
| `observability.log_entry` | `read` |
| `observability.log_group` | `get`, `list` |

## roles/observability.log-admin

> **Not yet available.** Logs aren't offered yet.

Full control of a project's logs: creates, views, lists, changes and deletes log groups, and writes and reads their entries. It holds no permission on metrics.

**Scope:** org-wide, one project, or listed log groups. Creating and listing log groups need a binding on the project.

| Resource | Actions |
|---|---|
| `observability.log_entry` | `create`, `read` |
| `observability.log_group` | `get`, `list`, `create`, `update`, `delete` |

## roles/observability.log-store-agent

> **Not yet available.** Logs aren't offered yet, so nothing is bound this role.

For observability's service agent, `//iam.origincloudapis.eu/serviceAgents/observability`, only, and meant for the bucket in Origin Cloud's own project that log entries are stored in: on a bucket it is bound on, it reads, writes, lists and deletes the objects. It can't see, change or delete the bucket, or set an object's retention or legal hold. You never need to bind it in your organization, and a binding there would only let the agent at your own bucket.

It is bound only with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming the buckets: a binding on a whole project or organization is refused with `BAD_REQUEST` on its `resources`, since it would reach every bucket there. A binding of it to anyone but observability's service agent, or an invitation to it, is refused with `BAD_REQUEST`.

**Scope:** named buckets.

| Resource | Actions |
|---|---|
| `objectstorage.object` | `read`, `list`, `create`, `delete` |

## roles/database.admin

> **Not yet available.** Managed databases aren't offered yet. The three database roles can be assigned, but grant nothing until they are.

Full control of a project's databases and their backups: creates, reads, lists, changes, restores and deletes databases, replaces a database's password, fails a database over to its standby, and takes and deletes backups. A Database Admin can't read a password, not even one it has just replaced: passwords are in Secret Manager, and reading one needs [`roles/secretmanager.secretAccessor`](#rolessecretmanagersecretaccessor) on the database's secret.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `database.backup` | `get`, `list`, `create`, `delete` |
| `database.database` | `get`, `list`, `create`, `update`, `delete`, `rotate_password`, `fail_over` |

## roles/database.developer

> **Not yet available.** Managed databases aren't offered yet.

Reads and lists a project's databases and their backups, and takes backups, for example before changing a schema. A Database Developer can't create, restore, change or delete a database, replace its password, fail it over or delete a backup. It can't read a password either: an application or a person that connects needs [`roles/secretmanager.secretAccessor`](#rolessecretmanagersecretaccessor) on the database's secret.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `database.backup` | `get`, `list`, `create` |
| `database.database` | `get`, `list` |

## roles/database.viewer

> **Not yet available.** Managed databases aren't offered yet.

Reads and lists a project's databases and their backups: a database's engine, size, settings, endpoint, state and health, and the name of the secret with its password. A Database Viewer can't change anything, read a password, or see what is stored in a database.

**Scope:** org-wide or one project.

| Resource | Actions |
|---|---|
| `database.backup` | `get`, `list` |
| `database.database` | `get`, `list` |

## roles/database.infrastructure-agent

> **Not yet available.** Managed databases aren't offered yet.

For the database service's agent, `//iam.origincloudapis.eu/serviceAgents/database`, only, on the platform's own project that databases run in. You never see a binding of it in your organization. The agent launches, reads, lists, starts, stops and deletes the instances databases run on, creates the network interfaces they launch with and attaches their volumes; it manages volumes, security groups, and buckets with their versioning and lifecycle rules; and it reads and lists service accounts. It can't create, act as, get a token of or delete a service account, change an instance's settings or user data, read or write an object, make a bucket public, or grant any role.

A binding of it to anyone but the database service's agent, or an invitation to it, is refused with `BAD_REQUEST`, and so is a binding of it on an organization.

**Scope:** one project.

| Resource | Actions |
|---|---|
| `compute.instance` | `get`, `list`, `launch`, `terminate`, `start`, `stop`, `attach`, `detach` |
| `iam.service_account` | `get`, `list` |
| `network.interface` | `create` |
| `network.security_group` | `get`, `list`, `create`, `update`, `delete` |
| `objectstorage.bucket` | `get`, `list`, `create`, `delete`, `get_versioning`, `set_versioning`, `get_lifecycle`, `set_lifecycle` |
| `pvs.snapshot` | `get` |
| `pvs.volume` | `get`, `list`, `create`, `update`, `delete` |

## roles/database.node-account-user

> **Not yet available.** Managed databases aren't offered yet, so nothing is bound this role.

For the database service's agent, `//iam.origincloudapis.eu/serviceAgents/database`, only, on the service account of one database in the platform's own project: it launches that database's own instances to run as that account. It can't delete the account, or get its tokens, keys or HMAC keys.

It is bound only with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming the databases' service accounts: a binding on a whole project or organization is refused with `BAD_REQUEST` on its `resources`. A binding of it to anyone but the database service's agent, or an invitation to it, is refused with `BAD_REQUEST`.

**Scope:** named service accounts.

| Resource | Actions |
|---|---|
| `iam.service_account` | `act_as` |

## roles/database.endpoint-agent

> **Not yet available.** Managed databases aren't offered yet, so nothing is bound this role.

For the database service's agent, `//iam.origincloudapis.eu/serviceAgents/database`, only, in a project with databases: it reads, lists, creates, changes and deletes private endpoints, the addresses in your subnets that databases are reached at, and creates secrets, for the databases' passwords. It can't read, change or delete a secret, change any other network resource, or grant any role.

A binding of it to anyone but the database service's agent, or an invitation to it, is refused with `BAD_REQUEST`, and so is a binding of it on an organization: it is bound only on a project, so the agent never reaches a project without databases.

**Scope:** one project.

| Resource | Actions |
|---|---|
| `network.private_endpoint` | `get`, `list`, `create`, `update`, `delete` |
| `secretmanager.secret` | `create` |

## roles/database.admin-secret-agent

> **Not yet available.** Managed databases aren't offered yet, so nothing is bound this role.

For the database service's agent, `//iam.origincloudapis.eu/serviceAgents/database`, only, on the secret that holds a database's administrator password: it adds a version with a new password, and sees the secret and which versions it has. It can't read a password, not even one it added, and can't change or delete the secret, or disable or destroy a version.

It is bound only with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming the databases' secrets: a binding on a whole project or organization is refused with `BAD_REQUEST` on its `resources`, since it would reach every secret there, your own included. A binding of it to anyone but the database service's agent, or an invitation to it, is refused with `BAD_REQUEST`.

**Scope:** named secrets.

| Resource | Actions |
|---|---|
| `secretmanager.secret` | `get` |
| `secretmanager.secret_version` | `get`, `list`, `add` |

## roles/database.interface-creator-agent

> **Not yet available.** Managed databases aren't offered yet, so nothing is bound this role.

For the database service's agent, `//iam.origincloudapis.eu/serviceAgents/database`, only, on a subnet you name for a database: it creates the database's network interface there. It can't view, change, attach or delete a network interface, or change the subnet.

It is bound only with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming the subnet: a binding on a whole project or organization is refused with `BAD_REQUEST` on its `resources`. A binding of it to anyone but the database service's agent, or an invitation to it, is refused with `BAD_REQUEST`.

**Scope:** named subnets.

| Resource | Actions |
|---|---|
| `network.interface` | `create` |

## roles/database.interface-operator-agent

> **Not yet available.** Managed databases aren't offered yet, so nothing is bound this role.

For the database service's agent, `//iam.origincloudapis.eu/serviceAgents/database`, only, on the network interface it created for a database in your subnet: it views the interface, changes its security groups and tags, attaches it to the database's server, and deletes it with the database. It can't detach it, create another one, or reach any other network interface of yours.

It is bound only with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming that one network interface: a binding on a whole project or organization, or on several network interfaces, is refused with `BAD_REQUEST` on its `resources`. A binding of it to anyone but the database service's agent, or an invitation to it, is refused with `BAD_REQUEST`.

**Scope:** one named network interface.

| Resource | Actions |
|---|---|
| `network.interface` | `get`, `update`, `attach`, `delete` |

## roles/database.key-creator

> **Not yet available.** Managed databases aren't offered yet.

For the database service's agent, `//iam.origincloudapis.eu/serviceAgents/database`, only, on the platform's own project that databases run in. You never see a binding of it in your organization. The agent creates two KMS keys with it, the one that databases' certificates are signed with and the one that protects what databases check their administrators' passwords with, and views them. The role doesn't let it use, change or delete a key.

A binding of it to anyone but the database service's agent, or an invitation to it, is refused with `BAD_REQUEST`, and so is a binding of it on an organization.

**Scope:** project.

| Resource | Actions |
|---|---|
| `kms.key` | `create`, `get` |

## roles/database.ca-signer

> **Not yet available.** Managed databases aren't offered yet.

For the database service's agent, `//iam.origincloudapis.eu/serviceAgents/database`, only, on the KMS keys of the certificate authority for databases, in the platform's own project: it signs databases' certificates with them and reads their public keys. It can't encrypt or decrypt, or change, rotate or delete a key.

It is bound only with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming those keys: a binding on a whole project or organization is refused with `BAD_REQUEST` on its `resources`. A binding of it to anyone but the database service's agent, or an invitation to it, is refused with `BAD_REQUEST`.

**Scope:** named keys.

| Resource | Actions |
|---|---|
| `kms.key` | `sign`, `get_public_key` |

## roles/database.verifier-sealer

> **Not yet available.** Managed databases aren't offered yet.

For the database service's agent, `//iam.origincloudapis.eu/serviceAgents/database`, only, on one KMS key in the platform's own project. A database checks its administrator's password with a hash of it. The platform keeps that hash, never the password, encrypted under this key: the agent generates data keys with the key and decrypts them. It can't change, rotate, disable or delete the key.

It is bound only with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming that key: a binding on a whole project or organization is refused with `BAD_REQUEST` on its `resources`. A binding of it to anyone but the database service's agent, or an invitation to it, is refused with `BAD_REQUEST`.

**Scope:** named keys.

| Resource | Actions |
|---|---|
| `kms.key` | `generate_data_key`, `decrypt` |

## roles/database.backup-writer

> **Not yet available.** Managed databases aren't offered yet, so nothing is bound this role.

For the service account a managed database runs as, in the platform's own project, on that database's backup bucket: it writes, reads and lists the backups. It can't delete an object or abort a multipart upload, change an object's lock, or view, change or delete the bucket, so nobody who takes over a database can delete its backups.

You never see the platform's binding of it in your organization. Unlike the roles of the database service's agent, you can assign it yourself, for example to a workload that writes backups into a bucket of yours. Bind it with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming that bucket: a binding on a whole project reaches every bucket there. Writing an object under a name that exists replaces it, so turn on versioning for the bucket to keep the earlier one.

**Scope:** org-wide, one project or named buckets.

| Resource | Actions |
|---|---|
| `objectstorage.object` | `read`, `list`, `create` |

## roles/database.backup-reader

> **Not yet available.** Managed databases aren't offered yet, so nothing is bound this role.

For the service account of a managed database that is restored from another one's backups, in the platform's own project, on the backup bucket of the source, while the restore takes: it reads and lists the backups. It can't write or delete an object, change an object's lock, or view, change or delete the bucket, so a restored database can never change the backups it came from.

The platform makes the binding only between two databases of the same project and region, and only for someone who may create a database in the project (`database.database.create`) and view the source's backups (`database.backup.get`). It removes the binding when the restore is over or the new database is deleted. You never see the binding itself, but your organization's [audit log](audit-log.md) records when it is made and removed, with both databases and who asked.

The platform also tests backups itself, by restoring them into a temporary server that is deleted afterwards. For each test it makes a service account that holds this role on the tested database's backup bucket and nothing else, and deletes the account when the test is over. Nobody in your organization asks for the test, so the audit log shows the platform's agent, `//iam.origincloudapis.eu/serviceAgents/database`, on your database, with the test's id (`restore_test`) and the `purpose`.

You can assign the role yourself too, for example to a workload that reads backups from a bucket of yours. Bind it with a [list of resources](access-model.md#bindings-limited-to-a-list-of-resources) naming that bucket: a binding on a whole project reaches every bucket there.

**Scope:** org-wide, one project or named buckets.

| Resource | Actions |
|---|---|
| `objectstorage.object` | `read`, `list` |

## roles/billing.administrator

Full control of the organization's billing accounts: view, create, update and delete them. Whoever creates an organization holds this role org-wide.

**Scope:** org-wide only. Assign it without a project.

| Resource | Actions |
|---|---|
| `admin.billing_account` | `get`, `list`, `create`, `update`, `delete` |

## roles/billing.user

Everything the Billing Account Administrator can do, except deleting a billing account.

**Scope:** org-wide only. Assign it without a project.

| Resource | Actions |
|---|---|
| `admin.billing_account` | `get`, `list`, `create`, `update` |

## roles/billing.viewer

Read-only access to the organization's billing accounts.

**Scope:** org-wide only. Assign it without a project.

| Resource | Actions |
|---|---|
| `admin.billing_account` | `get`, `list` |

## Related

- [Access model](access-model.md)
- [Permissions](permissions.md)
- [Assign and revoke roles](assign-roles.md)
- [Billing access](../platform/billing/billing-access.md)
- [`list-roles`](reference/cli.md#list-roles) and [`list-permissions`](reference/cli.md#list-permissions) commands
