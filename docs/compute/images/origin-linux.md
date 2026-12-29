---
id: images-origin-linux
title: Origin Linux
description: What Origin Linux is, how its standard and minimal flavors differ and which one to pick, and how running instances and new releases are kept up to date.
page_type: concept
parent: images
nav_order: 15
tags: [compute, images, security]
related: [images-image-families, instances-guest-environment, instances-launch, container-instances]
last_reviewed: 2026-12-29
---

# Origin Linux

Origin Linux is Origin Cloud's own operating system image for instances. It is based on Debian 13 (trixie) and built for x86-64. Its packages come from Debian unchanged, and it boots the way Debian's own cloud image does, so software and instructions for Debian 13 apply to it.

It comes in two flavors, standard and minimal. Each one is an [image family](image-families.md) of its own.

This page is about these two. The family `origin-linux-13-container` is a separate image that only runs a container: it has no login, no `apt` and no cloud-init. See [Container instances](../container-instances/index.md).

## Flavors

Pick standard unless you have a reason not to. It is minimal plus the tools you expect on a server, with the same configuration.

| Flavor | Image family | What's in it | Use it for |
|---|---|---|---|
| Standard | `origin-linux-13` | Everything in minimal, plus network, editing and everyday tools | Ordinary instances you log in to and work on |
| Minimal | `origin-linux-13-minimal` | Only what an instance needs to boot, be reached over SSH and stay updated. No `ping`, no `curl`, no editor. | A base for your own images, or workloads that install exactly what they need |

Both have `apt`, so you can add a missing package to either one.

### Packages in both flavors

- `systemd`, with `systemd-networkd` for the network, `systemd-resolved` for DNS and `systemd-timesyncd` for time
- `cloud-init`, which configures the instance at first boot
- The OpenSSH server
- `unattended-upgrades`, which installs updates
- `apt`, `sudo` and `iproute2` (`ip`)
- A guest agent, which lets the platform talk to the guest, for example to shut it down cleanly

Neither flavor includes man pages or other package documentation.

### Packages standard adds

Standard is sure to have the following packages. Minimal has none of them except `netcat-openbsd`, `procps` and `xz-utils`, which other packages in it need today. Don't rely on those three in minimal; install them if you use them.

| Packages | What you get |
|---|---|
| `iputils-ping`, `traceroute`, `bind9-dnsutils` | `ping`, `traceroute`, `dig`, `host`, `nslookup` |
| `curl`, `wget`, `netcat-openbsd`, `tcpdump` | HTTP requests, `nc`, packet capture |
| `nano`, `vim-tiny`, `less` | Editors and a pager. `vim` starts the small build of Vim, and `nano` is the default editor. |
| `bash-completion` | Completion in interactive shells |
| `procps`, `psmisc`, `lsof`, `htop` | `ps`, `top`, `free`, `killall`, `pstree`, open files, a process viewer |
| `rsync`, `gnupg`, `file`, `unzip`, `xz-utils` | File transfer, `gpg`, file types, archives |

None of these adds a service that starts at boot.

## Launching by family

Name the flavor's family in place of an image to get its current release:

```sh
origin compute create-instance \
  --instance-type //compute.origincloudapis.eu/instanceTypes/gp1.core.2 \
  --image-family //compute.origincloudapis.eu/imageFamilies/origin-linux-13 \
  --key-pair //compute.origincloudapis.eu/projects/<project>/keyPairs/<key-pair-id> \
  --network-interface //network.origincloudapis.eu/projects/<project>/zones/<zone>/networkInterfaces/<network-interface-id>
```

For minimal, use `//compute.origincloudapis.eu/imageFamilies/origin-linux-13-minimal`. To see whether you can launch from a family right now, check its `available` field in `origin compute list-image-families`. For the steps around the launch, see [Launch an instance](../instances/launch.md).

## Boot and login

Both flavors boot and log in the same way:

**First boot**  
cloud-init reads the instance's configuration from the metadata service, and the network comes up over DHCP. The root file system grows to the size of the boot volume. Each instance generates its own SSH host keys and machine-id. See [Guest environment](../instances/guest-environment.md).

**Default user**  
You log in as `debian`, which has passwordless `sudo`, unless the launch sets another login user:

```sh
ssh debian@<address>
```

**SSH**  
By default, SSH accepts keys only; user data that sets `ssh_pwauth` can turn password logins on. Root can't log in over SSH, and the root account is locked.

## Updates on a running instance

An instance updates its Debian packages by itself. `unattended-upgrades` runs daily and installs Debian's security updates and the updates in Debian 13's point releases.

- It doesn't restart the instance. A new kernel takes effect at the next reboot, so reboot when `/var/run/reboot-required` exists.
- It doesn't update packages from other repositories, including Origin Cloud's. Update those with `apt`.
- The instance has to reach the repositories over the internet, through a floating IP or a NAT gateway. See [Internet access](../../network/internet-access/index.md).

APT is set up for Debian's repositories and for Origin Cloud's at `packages.origincloud.eu`. Nothing from Origin Cloud's repository is preinstalled.

## Releases

Each release is built from a fixed snapshot of Debian's package archive. A new release comes out when a package in the image changes, and at least about once a month. After it has been tested on the platform, it becomes the family's current image. New launches by family then get it, and instances you already run keep the disk they have.

A new Debian release becomes a new family, such as `origin-linux-14`. A family never moves to another Debian release, and neither does an instance. To change, launch a new instance from the new family.

### Verifying a release

Each [release on GitHub](https://github.com/origincloudhq/origin-linux/releases) has the disk image, its software bill of materials (SBOM) in SPDX format, which lists every installed package and its version, and a `SHA256SUMS` file with the checksums of both.

The same files are at `https://packages.origincloud.eu/images/<family>/release-<date>/`, together with `SHA256SUMS.asc`, the signature of the checksums. The signing key is Origin Cloud's release key, with the fingerprint `FEE6 FD74 A88C 5DB8 959F 5A1B 0BE6 AF84 2E0B 034A`.

To check a release's signature and its SBOM, run the following. Replace `<date>` with the release's date, the last part of its name on GitHub, such as `20261231`:

```sh
base='https://packages.origincloud.eu/images/origin-linux-13/release-<date>'
curl -fsSLO https://packages.origincloud.eu/origincloud-release.asc
curl -fsSLO "$base/SHA256SUMS"
curl -fsSLO "$base/SHA256SUMS.asc"
curl -fsSLO "$base/origin-linux-13-amd64.spdx.json"
gpg --import origincloud-release.asc
gpg --verify SHA256SUMS.asc SHA256SUMS
sha256sum --check --ignore-missing SHA256SUMS
```

`gpg` reports a good signature and the key's fingerprint; compare it with the one above. `gpg` also warns that the key isn't certified, because you haven't signed it yourself.

To find the release an image on the platform was made from, read its `sourceUri` and `sourceSha256`, and compare the checksum with the one in `SHA256SUMS`. See [Image fields](index.md#image-fields).

## Related

- [Image families](image-families.md)
- [Guest environment](../instances/guest-environment.md)
- [Create an image](create.md)
- [Origin Linux source on GitHub](https://github.com/origincloudhq/origin-linux)
