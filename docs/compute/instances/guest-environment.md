---
id: instances-guest-environment
title: Guest environment
description: What the platform sets up inside an instance - the login user and SSH key, its network configuration, time synchronization - and why each image needs its own machine-id.
page_type: concept
parent: instances
nav_order: 50
tags: [compute, instances, images]
related: [images, key-pairs, images-create]
last_reviewed: 2027-01-02
---

# Guest environment

At first boot, the platform hands the guest a short configuration through cloud-init. It creates the login user with your SSH key and points the guest's clock at the platform's time service. Everything else inside the guest comes from the image, and from the [user data](user-data.md) you launch it with.

cloud-init reads that configuration over the network, from the [instance metadata service](../reference/metadata-service.md#boot-configuration). The instance's firmware carries the system serial number `ds=nocloud;s=http://169.254.169.254/nocloud/;dsmode=net`, which tells cloud-init's NoCloud datasource where to look, so the instance has no configuration disk. The image needs cloud-init with the NoCloud datasource, which the platform-provided images and the common distributions' cloud images include.

An instance started before the platform served its configuration this way still has a small cloud-init seed disk. It keeps the disk until it's stopped and started, and then boots without it.

## Login user

Every instance has a login user: a non-root account with passwordless `sudo` and no password of its own. The public key of the instance's key pair is its only credential, so the login is `ssh <login-user>@<address>`. An instance launched without a key pair still has its login user, with no credential at all: nobody can log in to it over SSH.

The name comes from one of two places:

**The image's `defaultUser`**  
Every image carries one. Which one depends on the image: on [Origin Linux](../images/origin-linux.md#boot-and-login) it is `debian`. When you create your own image you can set a different one. See [Images](../images/index.md).

**A `loginUser` override at launch**  
Set `--login-user` on `origin compute create-instance`, or `loginUser` in [a recipe through the API](../instances/launch.md#launch-from-a-recipe-with-the-api), to use a different name for one instance without publishing an image for it.

A login user name is a POSIX user name: lowercase letters, digits, underscores and hyphens, at most 32 characters, starting with a letter or underscore, and not `root`.

Whichever applies, the instance reports it as `loginUser`. Read the name from the instance rather than from the image. It's fixed for the instance's life, even if the image is later deleted or its family moves on.

## Network configuration

An instance gets its network configuration over DHCP, from a server on your subnet that answers only your instance's own interfaces. cloud-init sets the instance's first network interface to use DHCP for IPv4 and IPv6, and the image's own configuration decides about any other interface. An instance that asks for an IPv4 address by DHCP gets:

- the interface's private IPv4 address and the subnet's prefix length
- the subnet's gateway as the default route
- a route to `169.254.169.254` on the interface itself
- the subnet's DNS resolver, which also serves time, and the search domain `internal`
- the hostname `ip-<a>-<b>-<c>-<d>.internal`, built from the private IPv4 address

The route to `169.254.169.254` is what lets cloud-init reach its configuration, before anything in the guest is set up. The address is the interface's for as long as the instance runs: a lease lasts a day and renews twice a day, and the DHCP server never hands out any other address.

The interface's IPv6 address is available the same way, over DHCPv6. The subnet's router advertisements tell the instance to ask DHCPv6 for its address, and the server answers with the interface's private IPv6 address. The IPv6 default route and the subnet's prefix come from the router advertisements, not from DHCPv6. The DHCPv6 server hands out no DNS resolver: the resolver is the IPv4 one above. Like the IPv4 lease, the IPv6 address stays the interface's for as long as the instance runs. Its lifetime is a day, and it renews twice a day.

### Several network interfaces

On an instance with several network interfaces, each has one job:

- **The primary interface**, the one the instance was launched with, has the default route and the DNS resolver. The metadata service and the resolver are always reached through it.
- **Each further interface** gets its addresses statically: DHCP on it answers with the address alone, without a router or DNS resolver, and router advertisements don't reach it.

Every interface, the primary included, has a routing table of its own, which applies to traffic sent from that interface's addresses. So an answer leaves by the interface the question came in on. The primary needs one too when a further interface is in the same VPC: otherwise its answers to clients in the further interface's subnet leave by the wrong interface, and the platform drops them.

The platform describes this to the guest in two places that say the same: as JSON at [`/origin/v1/network`](../reference/metadata-service.md#network-configuration), and as cloud-init's `network-config`. Whether the guest is configured from it depends on the image:

| Image | cloud-init | Applied at every boot | Left to configure by hand |
|---|---|---|---|
| Ubuntu 22.04 and 24.04, minimal images included | 26.1 and later | Nothing: Ubuntu's package for these releases doesn't ask for `network-config` | Everything |
| Origin Linux 13, minimal image included, and the Kubernetes node images | 25.1.4 | Addresses and MTU | The routing tables and rules, and the pinned routes |
| AlmaLinux 9 and Rocky Linux 9 | 24.4 | Addresses and MTU | The same |
| Origin Linux 13 container image | None | Nothing | Not possible: the image has no login |
| Your own Ubuntu 26.04 image | 26.2 | Everything | Nothing |
| Your own image of another system, with cloud-init 24.3 or later | | Addresses and MTU | The routing tables and rules, and the pinned routes |
| Your own image, with an older cloud-init | | Nothing: it doesn't ask for `network-config` | Everything |

cloud-init applies the configuration at every boot, so an interface you attach to a stopped instance is configured at its next start. An image that uses DHCP on every interface does so on one that nobody has configured.

An instance that last booted before the platform asked cloud-init for this applies the configuration from its second start on. Until then only its first boot did, and a restart left a further interface unconfigured. Stop and start the instance twice to repair it.

[User data](user-data.md) that sets cloud-init's `updates.network.when` itself replaces the platform's setting. Include `boot-legacy` in your list, or a restart leaves a further interface unconfigured. `boot` alone isn't enough.

Until its routing table is set up, a further interface answers only clients in its own subnet. To set it up, read the values from `/origin/v1/network`. The examples use:

- the primary interface `<primary-device>` with the address `10.0.1.5/24`, the gateway `10.0.1.1`, the DNS resolver `10.0.1.2` and the table `10000`
- the further interface `<device>` with the address `10.0.2.9/24`, the gateway `10.0.2.1` and the table `10001`

Add the IPv6 addresses, gateways and routes of both the same way. The two routes of the primary without a table are the entries of `pinnedRoutes`. They keep the metadata service and the DNS resolver on the primary, whatever a further interface's subnet is.

On Ubuntu, write `/etc/netplan/60-interfaces.yaml`, readable by root only (`sudo chmod 600`), and run `sudo netplan apply`. It adds to the file cloud-init wrote for the primary interface:

```yaml
network:
  version: 2
  ethernets:
    <primary-device>:
      routes:
        - {to: 169.254.169.254, scope: link}
        - {to: 10.0.1.2, scope: link}
        - {to: 169.254.169.254, scope: link, table: 10000}
        - {to: 10.0.1.2, scope: link, table: 10000}
        - {to: 10.0.1.0/24, scope: link, table: 10000}
        - {to: 0.0.0.0/0, via: 10.0.1.1, on-link: true, table: 10000}
      routing-policy:
        - {from: 10.0.1.5, table: 10000, priority: 10000}
    <device>:
      addresses: [10.0.2.9/24]
      mtu: 1500
      dhcp4: false
      dhcp6: false
      accept-ra: false
      routes:
        - {to: 10.0.2.0/24, scope: link, table: 10001}
        - {to: 0.0.0.0/0, via: 10.0.2.1, on-link: true, table: 10001}
      routing-policy:
        - {from: 10.0.2.9, table: 10001, priority: 10001}
```

On Origin Linux, write `/etc/systemd/network/05-<device>.network`, which replaces the file cloud-init wrote for the interface, and run `sudo networkctl reload`:

```ini
[Match]
Name=<device>

[Link]
MTUBytes=1500

[Network]
Address=10.0.2.9/24
DHCP=no
IPv6AcceptRA=no

[Route]
Destination=10.0.2.0/24
Scope=link
Table=10001

[Route]
Destination=0.0.0.0/0
Gateway=10.0.2.1
Table=10001

[RoutingPolicyRule]
From=10.0.2.9/32
Table=10001
Priority=10001
```

For the primary interface, add to the file cloud-init wrote instead of replacing it. `networkctl status <primary-device>` shows its name as `Network File`. Write `/etc/systemd/network/<file-name>.d/table.conf`, with `<file-name>` such as `10-cloud-init-ens3.network`, and run `sudo networkctl reload` again:

```ini
[Route]
Destination=169.254.169.254
Scope=link

[Route]
Destination=10.0.1.2
Scope=link

[Route]
Destination=169.254.169.254
Scope=link
Table=10000

[Route]
Destination=10.0.1.2
Scope=link
Table=10000

[Route]
Destination=10.0.1.0/24
Scope=link
Table=10000

[Route]
Destination=0.0.0.0/0
Gateway=10.0.1.1
GatewayOnLink=yes
Table=10000

[RoutingPolicyRule]
From=10.0.1.5/32
Table=10000
Priority=10000
```

On AlmaLinux and Rocky Linux, change both interfaces' connections:

```sh
PRIMARY=$(nmcli -g GENERAL.CONNECTION device show <primary-device>)
sudo nmcli connection modify "$PRIMARY" \
  +ipv4.routes "169.254.169.254, 10.0.1.2" \
  +ipv4.routes "169.254.169.254 table=10000, 10.0.1.2 table=10000" \
  +ipv4.routes "10.0.1.0/24 table=10000, 0.0.0.0/0 10.0.1.1 table=10000" \
  +ipv4.routing-rules "priority 10000 from 10.0.1.5/32 table 10000"
sudo nmcli connection up "$PRIMARY"

CONNECTION=$(nmcli -g GENERAL.CONNECTION device show <device>)
sudo nmcli connection modify "$CONNECTION" \
  ipv4.method manual ipv4.addresses 10.0.2.9/24 \
  ipv6.method manual ipv6.addresses <ipv6-address>/64 \
  +ipv4.routes "10.0.2.0/24 table=10001, 0.0.0.0/0 10.0.2.1 table=10001" \
  +ipv4.routing-rules "priority 10001 from 10.0.2.9/32 table 10001"
sudo nmcli connection up "$CONNECTION"
```

These commands change the files that cloud-init writes, and cloud-init writes them anew at every boot. To keep your changes, turn off its network configuration:

```sh
echo 'network: {config: disabled}' | sudo tee /etc/cloud/cloud.cfg.d/99-disable-network-config.cfg
```

From then on, configure an interface you attach yourself. To have cloud-init do it again, delete the file.

An instance with one network interface needs none of this. Its configuration comes over DHCP, as described above.

## Time synchronization

Instances keep their clocks synchronized without anything to install or open up. The platform serves time on the same address inside your subnet that answers DNS, and configures the guest's `systemd-timesyncd` to use it at first boot. An instance with no floating IP and no route to the internet still keeps accurate time.

A drifting clock surfaces late and looks unrelated: TLS certificates that seem expired or not yet valid, tokens rejected as stale, clustered software disagreeing about order, and logs that don't line up across instances. To confirm synchronization inside a running instance, run:

```sh
timedatectl
```

Expect `NTP service: active` and `System clock synchronized: yes`.

You can point the guest at your own time source instead, like on any Linux machine. Reaching a time server outside your VPC needs internet access, so an instance without a floating IP or a NAT gateway can only use the platform's. See [Internet access](../../network/internet-access/index.md).

### Host clock trust

The time an instance receives comes from the physical machine it runs on. If that machine's own clock isn't synchronized, the platform tells the guest so instead of passing bad time off as good. The guest then declines to sync and reports `System clock synchronized: no`.

That's the safe direction, but it means an unsynchronized clock can be a platform problem rather than yours. If `System clock synchronized: no` persists on an instance that uses the platform's time service, contact Origin Cloud support.

## Machine identity

A Linux instance's machine-id (`/etc/machine-id`) comes from its image. The platform-provided images ship it empty, so each instance generates its own on first boot.

An image you create from a volume contains the machine-id of the instance that volume belonged to. Every instance launched from that image starts with the same machine-id. Clear it before you snapshot the volume. For the steps, see [Create an image](../images/create.md).

Two instances that share a machine-id break in a way you're likely to hit. systemd derives the MAC address of virtual network devices from the machine-id, so same-named VXLAN devices on both instances get the same MAC address and can't exchange packets. That's what Kubernetes pod networking with VXLAN or Geneve encapsulation looks like when it fails this way. Run `cat /etc/machine-id` on both instances first.

## Related

- [Key pairs](../key-pairs/index.md)
- [Images](../images/index.md)
- [Launch an instance](launch.md)
- [Troubleshoot Compute](../troubleshooting/index.md)
