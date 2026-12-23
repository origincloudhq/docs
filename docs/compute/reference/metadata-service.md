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
last_reviewed: 2026-12-20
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
| `networkInterfaces` | Each network interface: its full `name`, its `privateIpv4` and `ipv6` addresses, and `publicIpv4`, the floating IP associated with it. `publicIpv4` is left out for an interface without one. |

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
| `/latest/meta-data/ipv6` | The first network interface's IPv6 address. |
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

The credential paths and the image configuration are the only ones that need a session token. Without a valid one they answer `401`; to an instance that runs as no service account, or for another name, `404`; when the instance asks for new S3 credentials too often, `429`; and while the machine can't issue them, `503`.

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
