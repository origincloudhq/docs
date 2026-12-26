---
id: reference-container-configuration
title: Container configuration
description: Every field of imageConfig for the image family origin-linux-13-container, with its type, default, limits and the launch fields the family refuses.
page_type: reference
parent: reference
nav_order: 50
tags: [reference, compute, instances, images]
related: [container-instances, instances-launch]
last_reviewed: 2026-12-26
---

# Container configuration

This page lists the fields of `imageConfig` for the image family `origin-linux-13-container`, whose instances run a container. For what they do together, see [How container instances work](../container-instances/how-it-works.md).

It describes version 1 of the family's configuration schema. To read the schema itself, also as a JSON Schema for your editor, use `GetImageFamily`:

```sh
curl -sS https://compute.origincloudapis.eu/v1beta1/imageFamilies/origin-linux-13-container \
  -H "$(origin id token --as-header --raw)"
```

See [Configuration schemas](../images/image-families.md#configuration-schemas).


## Example

```json
{
  "image": "registry.example.com/shop/web:1.4",
  "args": ["--config", "/etc/app/app.conf"],
  "env": {
    "LOG_LEVEL": "info",
    "DB_PASSWORD": {"secret": "//secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/db-password/versions/latest"}
  },
  "files": [
    {"path": "/etc/app/app.conf", "content": "listen = 0.0.0.0:8080\n"}
  ],
  "volumeMounts": [
    {"volume": "//pvs.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/volumes/<volume-id>", "mountPath": "/data"}
  ],
  "user": "1000:1000",
  "restartPolicy": "ALWAYS"
}
```

## Fields

| Field | Type | Required | Default |
|---|---|---|---|
| [`image`](#image) | string | yes | – |
| [`command`](#command) | list of strings | no | The image's `ENTRYPOINT` |
| [`args`](#args) | list of strings | no | The image's `CMD` |
| [`env`](#env) | map | no | – |
| [`files`](#files) | list of objects | no | – |
| [`volumeMounts`](#volumemounts) | list of objects | no | – |
| [`workingDir`](#workingdir) | string | no | The image's |
| [`user`](#user) | string | no | The image's |
| [`restartPolicy`](#restartpolicy) | string | no | `ALWAYS` |
| [`registryCredentials`](#registrycredentials) | string | no | – |

A field that isn't listed here is refused. There is no field for ports: the container uses the instance's network. See [Network](../container-instances/how-it-works.md#network).

## image

The container image to run: `[registry/]repository[:tag][@sha256:digest]`.

- A name without a registry means Docker Hub, so `nginx` is `docker.io/library/nginx`.
- A name without a tag or a digest means the tag `latest`.
- With both a tag and a digest, the digest counts.
- A tag is resolved to a digest once, at the instance's first pull. See [Tags and digests](../container-instances/how-it-works.md#tags-and-digests).

The image needs a `linux/amd64` build.

## command

Replaces the image's `ENTRYPOINT`: the program and its first arguments, one list item each, at most 64. No shell interprets it. Setting `command` also drops the image's `CMD`, as Docker does; give the arguments in `args`.

## args

Replaces the image's `CMD`: the arguments passed to the entrypoint, one list item each, at most 64. No shell interprets them.

## env

Environment variables by name, at most 100. A name consists of letters, digits and underscores and doesn't start with a digit. Each value is one of these:

| Value | Meaning |
|---|---|
| A string | The value itself. It isn't secret: every read of the instance or the launch template returns it. |
| `{"secret": "<secret-version>"}` | The full name of a [secret version](#references), whose value is read at every start of the container. |

A variable set here replaces one of the same name from the image. Numbers and booleans have to be written as strings, such as `"8080"`.

## files

Files put into the container read-only, at most 32, each with a different `path`:

| Field | Type | Required | Default | Description |
|---|---|---|---|---|
| `path` | string | yes | – | Where the file appears: an absolute path, not `/` and not under `/proc`, `/sys` or `/dev`. |
| `mode` | string | no | `"0444"` | The file's permissions in octal, at most 4 characters, such as `"0400"`. |
| `content` | string | one of the three | – | The content, inline. It isn't secret: every read of the instance or the launch template returns it. |
| `secret` | string | one of the three | – | The full name of the [secret version](#references) that holds the content. |
| `object` | object | one of the three | – | The [bucket object](#references) that holds the content: `bucket` and `key`, a key of at most 1,024 characters. At most 64 MiB. |

Each file has exactly one of `content`, `secret` and `object`. A file from `secret` or `object` belongs to the user the container runs as and is read again at every start. A file from `content` belongs to root, so keep it readable for others if the container runs as another user.

> **Important:** The launch doesn't check that `mode` is octal. With a mode such as `"rw"`, the instance is launched, and its container never starts.

## volumeMounts

Volumes mounted into the container, at most 8, each with a different `mountPath`:

| Field | Type | Required | Default | Description |
|---|---|---|---|---|
| `volume` | string | yes | – | The [volume](#references)'s full name, in the instance's project and zone. |
| `mountPath` | string | yes | – | Where the volume appears: an absolute path, not `/` and not under `/proc`, `/sys` or `/dev`. |
| `readOnly` | boolean | no | `false` | Whether the container may only read the volume. |

Attach each volume to the instance after the launch. The container starts once all of them are there. See [Attach and move a container's data volume](../container-instances/data-volume.md).

## workingDir

The directory the container's program starts in, an absolute path.

## user

The user the program runs as, `uid[:gid]` in numbers, such as `"1000"` or `"1000:1000"`. A name isn't accepted here.

## restartPolicy

What happens when the container exits: `ALWAYS`, `ON_FAILURE` or `NEVER`. See [Restarts](../container-instances/how-it-works.md#restarts).

## registryCredentials

The full name of the [secret version](#references) that holds the login for a private registry, a Docker config in JSON with `auths`. It's used to pull the image only. See [Pull from a private registry](../container-instances/private-registry.md).


## References

A secret, a bucket or a volume is named by its full name:

| Reference | Form | Checked at launch |
|---|---|---|
| Secret version | `//secretmanager.origincloudapis.eu/projects/<project-id>/regions/<region>/secrets/<secret-id>/versions/<version>`, with a number or `latest` as `<version>` | It exists and is enabled, and the service account can read it. |
| Bucket object | `{"bucket": "//objectstorage.origincloudapis.eu/projects/<project-id>/regions/<region>/buckets/<bucket>", "key": "<key>"}` | The bucket exists, and the service account can read objects in it. Not whether the object exists. |
| Volume | `//pvs.origincloudapis.eu/projects/<project-id>/zones/<zone>/volumes/<volume-id>` | Only the name's form. A volume that doesn't exist, or is in another project or zone, can never be attached, so the container never starts. |

A configuration that names a secret version or a bucket object needs `serviceAccount` in the launch. The service account needs `secretmanager.secret_version.access` on the secret, or `objectstorage.object.read` on the bucket.

## Launch fields

What the family does with the launch's other fields:

| Field of the launch | Rule |
|---|---|
| `imageConfig` | Required |
| `serviceAccount` | Allowed; required when the configuration names a secret version or a bucket object |
| `keyPair`, `loginUser`, `userData` | Refused: the operating system has no SSH and no cloud-init |

Every other field, such as `bootVolume` or `shutdownBehavior`, works as for any instance.

## Limits

| What | Limit |
|---|---|
| The whole configuration, as JSON | 16 KiB |
| Items in `command`, and in `args` | 64 each |
| Entries in `env` | 100 |
| `files` | 32 |
| `volumeMounts` | 8 |
| One file from a bucket | 64 MiB |
| All files of a container together | Half of the instance's memory |


## Errors

A configuration that breaks a rule is refused with `INVALID_ARGUMENT`, and a secret or bucket the service account can't read with `FAILED_PRECONDITION`. Both name the field, such as `launchTemplateData.imageConfig.files[0].path`. See [If the launch is refused](../instances/launch.md#if-the-launch-is-refused).


## Related

- [Launch a container instance](../container-instances/launch.md)
- [Image configuration in the metadata service](metadata-service.md#image-configuration)
