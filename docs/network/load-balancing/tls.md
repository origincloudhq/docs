---
id: load-balancing-tls
title: Serve TLS behind a network load balancer
nav_title: TLS
description: A network load balancer passes TLS through to your instances, which hold the certificate. Set up the listener, the certificate and its renewal.
page_type: task
parent: load-balancing
nav_order: 50
tags: [networking, load-balancing, security]
last_reviewed: 2026-12-08
---

# Serve TLS behind a network load balancer

A network load balancer forwards TCP and never looks inside it, so TLS passes through to your targets untouched: the targets hold the certificate and its private key, and terminate TLS themselves. The network load balancer has no certificate of its own, sees no plaintext, and can't route by host name or path. Each client still connects with its own address, so your targets can log and filter by it.

## Before you begin

- A network load balancer with a target group. See [Create an internet-facing network load balancer](create-internet-facing.md).
- A domain of yours, pointing at the network load balancer. See [Use your own domain](create-internet-facing.md#use-your-own-domain).

## Pass TLS through to the targets

1. Add a `TCP` listener on port 443 that forwards to a `TCP` target group whose targets serve TLS, as in [Create the network load balancer](create-internet-facing.md#create-the-network-load-balancer).
2. Install the same certificate for your domain on every target, with a web server or proxy such as nginx, HAProxy, Caddy or Envoy that terminates TLS there.
3. Connect by your domain, and check that the certificate the client sees is yours:

   ```sh
   openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null | openssl x509 -noout -subject -dates
   ```

To redirect plain HTTP to HTTPS, add a second `TCP` listener on port 80 to a target group on the targets' HTTP port, and answer with a redirect there.

## Get and renew certificates

Every target needs a valid certificate, and each has to be renewed before it expires.

- **DNS-01 validation** works behind a network load balancer: the certificate authority checks a `TXT` record in your domain, not a target. Run the ACME client on one machine and distribute the certificate to the targets, or let each target obtain its own.
- **HTTP-01 validation** is unreliable with several targets: the certificate authority's request can reach another target than the one that asked for the certificate. Use it only with one target, or serve the challenge files from every target.

## Termination at a proxy of your own

If you need HTTP routing, header rewriting or one certificate managed in one place, run your own TLS-terminating proxy, such as nginx, HAProxy or an ingress controller, on the targets, and let it forward to your application. The network load balancer spreads connections across the proxy instances.

## Related

- [How a network load balancer works](how-it-works.md#tls)
- [Aliases in DNS](../../dns/record-sets/index.md#aliases-to-a-floating-ip)
- [Choose targets by tags](choose-targets.md)
