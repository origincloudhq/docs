---
id: reference-metadata-service
title: Instance metadata service
nav_title: Metadata service
description: Every path the instance metadata service at 169.254.169.254 answers, what each returns, and which responses to expect.
page_type: reference
parent: reference
nav_order: 30
tags: [reference, compute, instances]
related: [instances-guest-environment, instances-service-account]
last_reviewed: 2026-12-31
---

# Instance metadata service

Software on an instance can read facts about the instance from the metadata service at `http://169.254.169.254`. The service answers only the instance asking, by the address the request comes from. It doesn't need credentials, and nothing outside the instance can reach it.

```mermaid
sequenceDiagram
    accTitle: Who the metadata service answers
    accDescr: The instance asks the metadata service and gets its own data. Another instance asking gets its own data or nothing, never the first instance's.
    participant A as Instance A
    participant MDS as Metadata service (169.254.169.254)
    participant B as Instance B
    A->>MDS: GET /origin/v1/instance
    MDS-->>A: instance A's metadata
    B->>MDS: GET /origin/v1/instance
    MDS-->>B: instance B's metadata, never instance A's
```

## Instance metadata

`GET /origin/v1/instance` returns the instance's metadata as JSON. This is the documented form:

```json
{
  "name": "//compute.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>",
  "instanceId": "<instance-id>",
  "zone": "eu-central1-az1",
  "hostname": "ip-10-0-1-5.internal",
  "loginUser": "cloud",
  "publicKeys": ["ssh-ed25519 AAAA... me@example.com"],
  "networkInterfaces": [
    {
      "name": "//network.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/networkInterfaces/<interface-id>",
      "privateIpv4": "10.0.1.5",
      "ipv6": "2001:db8::5",
      "publicIpv4": "203.0.113.20"
    }
  ]
}
```

| Field | Value |
|---|---|
| `name` | The instance's full name. |
| `instanceId` | The instance's id. |
| `zone` | The zone the instance runs in. |
| `hostname` | The instance's hostname, from its first network interface's private IPv4 address. |
| `loginUser` | The login user the platform created. See [Guest environment](../instances/guest-environment.md#login-user). |
| `publicKeys` | The public key of the instance's key pair. Empty for an instance launched without one. |
| `networkInterfaces` | Each network interface: its full `name`, its `privateIpv4` and `ipv6` addresses, and `publicIpv4`, the floating IP associated with it. `publicIpv4` and `ipv6` are left out for an interface without one. |

For example, with Python, which the platform's Debian images include:

```sh
python3 -c 'import json, urllib.request as r; print(json.load(r.urlopen("http://169.254.169.254/origin/v1/instance"))["zone"])'
```

## EC2-compatible paths

Tools written for EC2's metadata service can read the same facts under `/latest/meta-data/`, one plain-text value per path.

| Path | Value |
|---|---|
| `/latest/meta-data/` | The paths below that have a value for this instance, one per line. |
| `/latest/meta-data/instance-id` | The instance's id. |
| `/latest/meta-data/hostname` | The instance's hostname. |
| `/latest/meta-data/local-hostname` | The same hostname. |
| `/latest/meta-data/local-ipv4` | The first network interface's private IPv4 address. |
| `/latest/meta-data/ipv6` | The first network interface's IPv6 address, if it has one. |
| `/latest/meta-data/public-ipv4` | The floating IP associated with the first network interface. `404` without one. |
| `/latest/meta-data/placement/availability-zone` | The zone, such as `eu-central1-az1`. |
| `/latest/meta-data/public-keys/0/openssh-key` | The public key of the instance's key pair. `404` for an instance launched without one, whose `/latest/meta-data/` listing has no `public-keys/`. |

Paths EC2 has and this list doesn't answer `404`.

## Boot configuration

cloud-init's NoCloud datasource reads the instance's boot configuration from `http://169.254.169.254/nocloud/`. The instance's firmware names that address in its system serial number, `ds=nocloud;s=http://169.254.169.254/nocloud/;dsmode=net`, so cloud-init finds it with no configuration disk. See [Guest environment](../instances/guest-environment.md).

| Path | Value |
|---|---|
| `/nocloud/meta-data` | The instance id and hostname. |
| `/nocloud/vendor-data` | The platform's cloud-config: the login user with your public key, time synchronization and the resolver. See [Guest environment](../instances/guest-environment.md). |
| `/nocloud/user-data` | The instance's user data, byte for byte as its launch or its last change while stopped gave it, or empty for an instance without any. See [Configure an instance at launch with user-data](../instances/user-data.md). |
| `/nocloud/network-config` | For an instance with several network interfaces, the [network configuration](#network-configuration) in the form cloud-init reads. Routing tables, rules and pinned routes are only in the answer to Ubuntu's cloud-init, the one that applies them. Ubuntu's package for 22.04 and 24.04 doesn't ask for this path. Empty for an instance with one interface, which cloud-init configures over DHCP. The vendor-data has cloud-init apply it at every boot. |

## Image configuration

An instance launched with [`imageConfig`](../instances/launch.md#configure-the-image-at-launch) reads that block at `GET /origin/v1/image-config`. The software that reads it is the image's own, such as the program that starts the container of a [container instance](../container-instances/index.md): it applies the block, and the defaults of the schema version the block was checked against.

The path needs a [session token](#session-tokens), unlike the instance metadata and the boot configuration. Ask for one with `PUT /latest/api/token` and present it in `X-Origincloud-Metadata-Token`:

```sh
TOKEN=$(curl -s -X PUT -H 'X-Origincloud-Metadata-Token-TTL-Seconds: 300' http://169.254.169.254/latest/api/token)
curl -s -H "X-Origincloud-Metadata-Token: $TOKEN" http://169.254.169.254/origin/v1/image-config
```

The answer is JSON. This is the documented form:

```json
{
  "imageFamily": "//compute.origincloudapis.eu/imageFamilies/<family>",
  "schemaVersion": 1,
  "config": {
    "image": "registry.example.com/shop/web:1.4",
    "env": {
      "DB_PASSWORD": {
        "secret": "//secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/db-password/versions/3"
      }
    }
  },
  "schema": {
    "version": 1,
    "fields": ["…"],
    "launchRules": {"imageConfig": "REQUIRED"},
    "jsonSchema": {"…": "…"}
  }
}
```

| Field | Value |
|---|---|
| `imageFamily` | The full resource name of the image family whose schema the block was checked against. |
| `schemaVersion` | The version of that schema the block was checked against: the version of the image the instance was launched from. |
| `config` | The block, exactly as the launch gave it. Defaults the block leaves out aren't filled in. |
| `schema` | That schema version, in the same form as the image family's [configuration schemas](../images/image-families.md#configuration-schemas) in the API, its JSON Schema rendering included. |

The block names secrets and objects and never holds their values. The instance reads them itself, with the credential of the service account it runs as.

Without a valid session token the path answers `401`. An instance launched without a block gets `404`. Right after the machine hosting the instance restarted, the path can answer `503` for a short while: ask again.

## Network configuration

`GET /origin/v1/network` says what each of the instance's network interfaces is for: which one has the default route and DNS, and which routing table belongs to each further one. DHCP can't say that to an instance with several interfaces. See [Several network interfaces](../instances/guest-environment.md#several-network-interfaces).

The path needs a [session token](#session-tokens), as the image configuration does:

```sh
TOKEN=$(curl -s -X PUT -H 'X-Origincloud-Metadata-Token-TTL-Seconds: 300' http://169.254.169.254/latest/api/token)
curl -s -H "X-Origincloud-Metadata-Token: $TOKEN" http://169.254.169.254/origin/v1/network
```

The answer is JSON. This is the documented form, for an instance with two interfaces:

```json
{
  "interfaces": [
    {
      "index": 0,
      "macAddress": "52:54:00:12:34:56",
      "primary": true,
      "mtu": 1500,
      "addresses": [
        {"address": "10.0.1.5", "prefixLength": 24, "gateway": "10.0.1.1"},
        {"address": "2001:db8:0:1::5", "prefixLength": 64, "gateway": "2001:db8:0:1::1"}
      ]
    },
    {
      "index": 1,
      "macAddress": "52:54:00:65:43:21",
      "primary": false,
      "mtu": 1500,
      "addresses": [
        {"address": "10.0.2.9", "prefixLength": 24, "gateway": "10.0.2.1"},
        {"address": "2001:db8:0:2::9", "prefixLength": 64, "gateway": "2001:db8:0:2::1"}
      ]
    }
  ],
  "defaultRoute": {"interfaceIndex": 0, "gateways": ["10.0.1.1", "2001:db8:0:1::1"]},
  "dns": {"interfaceIndex": 0, "servers": ["10.0.1.2"], "searchDomains": ["internal"]},
  "routingTables": [
    {
      "interfaceIndex": 0,
      "table": 10000,
      "rulePriority": 10000,
      "sources": ["10.0.1.5/32", "2001:db8:0:1::5/128"],
      "routes": [
        {"destination": "<metadata-service>/32"},
        {"destination": "10.0.1.2/32"},
        {"destination": "10.0.1.0/24"},
        {"destination": "0.0.0.0/0", "gateway": "10.0.1.1"},
        {"destination": "2001:db8:0:1::/64"},
        {"destination": "::/0", "gateway": "2001:db8:0:1::1"}
      ]
    },
    {
      "interfaceIndex": 1,
      "table": 10001,
      "rulePriority": 10001,
      "sources": ["10.0.2.9/32", "2001:db8:0:2::9/128"],
      "routes": [
        {"destination": "10.0.2.0/24"},
        {"destination": "0.0.0.0/0", "gateway": "10.0.2.1"},
        {"destination": "2001:db8:0:2::/64"},
        {"destination": "::/0", "gateway": "2001:db8:0:2::1"}
      ]
    }
  ],
  "pinnedRoutes": [
    {"interfaceIndex": 0, "destination": "<metadata-service>/32"},
    {"interfaceIndex": 0, "destination": "10.0.1.2/32"}
  ]
}
```

| Field | Value |
|---|---|
| `interfaces` | Each network interface, the primary first: its `index` in the instance, its `macAddress`, whether it is the `primary`, its `mtu`, and its `addresses`, IPv4 and, if it has one, IPv6, each with the subnet's `prefixLength` and `gateway`. |
| `defaultRoute` | The interface that has the default route, always the primary, and its gateway for each IP version. |
| `dns` | The interface whose subnet has the DNS resolver, always the primary, with the resolver and the search domain. |
| `routingTables` | One for each interface, the primary included, or none for an instance with one interface. Traffic sent from one of its `sources` uses the routing table with the number `table`, by a rule with the priority `rulePriority`. A route without a `gateway` is on the interface's own link. |
| `pinnedRoutes` | Destinations that are always reached through the primary interface, on its own link, each a single address: the metadata service (`169.254.169.254`), and the DNS resolver, which also serves time. |

Without a valid session token the path answers `401`. An instance that was started before the platform recorded its network configuration gets `404`, with the reason in the body, until it's stopped and started. The path never answers a part of the configuration.

## Credentials

An instance that runs as a service account gets its credential from `/latest/meta-data/service-account/token`, with a session token from `PUT /latest/api/token`. These paths are described in [Run an instance as a service account](../instances/service-account.md#get-the-credential-on-the-instance).

### Session tokens

`PUT /latest/api/token` answers a session token for the instance asking. Name its lifetime, 1 to 21600 seconds, in `X-Origincloud-Metadata-Token-TTL-Seconds` or in EC2's `X-aws-ec2-metadata-token-TTL-Seconds`; the answer names it back in both. Present the token in `X-Origincloud-Metadata-Token` or in EC2's `X-aws-ec2-metadata-token`. A session works only from the address that asked for it.

### S3 credentials

An instance that runs as a service account gets temporary S3 credentials for it on EC2's credential paths, where the AWS CLI and the AWS SDKs look for them. See [Use Object Storage from an instance without keys](../../object-storage/from-an-instance.md).

| Path | Value |
|---|---|
| `/latest/meta-data/iam/security-credentials/` | The service account's id: the one name listed. |
| `/latest/meta-data/iam/security-credentials/<service-account-id>` | The account's temporary S3 credentials, as JSON. |

```json
{
  "Code": "Success",
  "LastUpdated": "2026-12-10T09:15:00Z",
  "Type": "AWS-HMAC",
  "AccessKeyId": "OT...",
  "SecretAccessKey": "...",
  "Token": "...",
  "Expiration": "2026-12-10T10:15:00Z"
}
```

The credentials are valid for an hour and are handed out with at least 30 minutes left. Asked again, the path answers the same credentials for about 20 minutes, then new ones.

The credential paths, the image configuration and the network configuration are the only ones that need a session token. Without a valid one they answer `401`. The credential paths answer to an instance that runs as no service account, or for another name, `404`; when the instance asks for new S3 credentials too often, `429`; and while the machine can't issue them, `503`.

## Responses

| Response | Meaning |
|---|---|
| `200` | The value. |
| `401` | A path that needs a session token was asked without a valid one: see [Session tokens](#session-tokens). |
| `403` | The request came through a proxy (it carried `X-Forwarded-For`). |
| `404` | The path has no value for this instance, or the request didn't come from an instance's own address. An instance started before the boot configuration and the instance metadata were served gets `404` on those paths until it's stopped and started; `instance-id` and credentials answer it as before. |

## Related

- [Guest environment](../instances/guest-environment.md)
- [Run an instance as a service account](../instances/service-account.md)
