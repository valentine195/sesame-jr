# Hosted Sesame Jr.

Open [Sesame Jr.](https://robots.javalent.com) on home Wi-Fi.

The application runs in the `sesame-jr` namespace on `homeserver`. One replica
uses the 1 GiB `sesame-jr-data` claim for its SQLite library. The existing local
library was copied using SQLite's backup API and verified before startup.
A restart check confirmed that program data persists.

Use the hosted address on every device to share this library. The original
Mac database remains a separate local copy.

## Request path

HAProxy accepts HTTPS for `robots.javalent.com` from the verified LAN subnet
`192.168.4.0/22`, loopback, and the home connection's public IPv4
`131.241.7.67`. The last address is needed because eero uses it as the source
when a LAN client accesses the public hostname through the router.

HAProxy passes TLS to the application's ClusterIP service, which terminates
HTTPS in an nginx sidecar and proxies to the Node server within the same pod.
The shared ingress-nginx controller has no application route for this host,
so another TLS hostname with a forged HTTP Host header receives 404 there.

HTTP requests for the app redirect to HTTPS. Temporary cert-manager HTTP-01
challenge paths continue through ingress-nginx for certificate renewals.
The `sesame-jr-public` Certificate manages the trusted certificate. The
certificate reload CronJob checks every 15 minutes and rolls the pod only when
the certificate changes.

## Server configuration

The deployment sets `SESAME_PUBLIC_ORIGIN=https://robots.javalent.com`.
The server validates that hostname and browser origin without trusting
client-supplied forwarding headers. Physical robot execution remains gated.

The node's hosts file maps `registry.javalent.com` to `192.168.4.68` so
containerd can pull from the authenticated registry. This entry was added
through a temporary administrative Kubernetes Job mounting that file.
Another temporary Job installed the validated HAProxy configuration and
reloaded it through its master socket. Both setup Jobs were removed.

The active HAProxy configuration is saved in `haproxy.cfg`. A backup of the
previous configuration is retained on the server in
`/etc/haproxy/haproxy.cfg.before-robots.1794367401`.

## Deploy updates

The private registry pull credential is stored in the namespace's
`registry-credentials` Secret. Preserve it when applying updates.

Build for `linux/amd64`, push to `registry.javalent.com/sesame-jr`, and set the
new image digest in `sesame-jr.yaml`. Docker publishing from the Mac needs the
registry hostname to resolve to its LAN address. The existing helper at
`../registry/configure-lan-name.sh` is available when the user returns to the
Mac. This first image was published over trusted HTTPS with a LAN address
override.

```sh
kubectl apply -k deploy/kubernetes
kubectl -n sesame-jr rollout status deployment/sesame-jr
```

The application uses a Recreate strategy to keep its SQLite database and
in-memory executor on one active replica.

## Checks performed

- All 32 server and unit tests passed.
- The private image was pulled successfully by the node.
- Trusted HTTPS worked through both the LAN address and eero loopback path.
- Hosted browser drag, autosave, simulator playback, and undo passed.
- The original program IDs, names, and blocks were preserved after testing.
- The saved library survived a pod restart.
- A 390-pixel phone viewport rendered successfully.
- Homebridge HTTPS and the app's HTTP redirect responded correctly.
- An independent Globalping probe resolved `131.241.7.67`, connected over TCP,
  and was disconnected before TLS completed. The app was unavailable to that
  external probe.

The external probe result is available at
https://api.globalping.io/v1/measurements/2wEX7APRt6y4e93hS00021Twr.

## Operations

Squarespace has an explicit `robots` A record pointing to `131.241.7.67`
with a 30-minute TTL. If the home public IP changes, update that record and
the HAProxy `robots_lan` source rule together. Certificate renewal also depends
on public DNS reaching the home connection's port 80.

Preserve both ClusterIP Services when upgrading. Recreating the app or registry
Service with a new ClusterIP requires the corresponding HAProxy backend update.

The local-path storage class shares the node filesystem and does not enforce
a disk quota. Back up the application SQLite database consistently before
deleting its PVC. The original migration backup and test snapshots are in the
task's restricted `work/registry-access/` directory.

To stop the application while retaining programs:

```sh
kubectl -n sesame-jr scale deployment/sesame-jr --replicas=0
```

Restore with `--replicas=1`. The certificate reload job preserves the replica
count when updating the pod annotation.

## Safari and Private Relay

A phone access failure was traced to source addresses in Apple's published
Private Relay ranges. Those connections appear external to HAProxy and are
rejected by the LAN access rule before TLS completes.

On an iPhone connected to home Wi-Fi, open Settings → Wi-Fi → the information
button beside that network and turn off Limit IP Address Tracking, then reload
the app. This disables Private Relay for that Wi-Fi network. Apple's settings
may also apply this network choice to other devices on the same Apple Account.

Apple documents the network-specific control at
https://support.apple.com/en-ca/guide/iphone/iph499d287c2/ios.

Temporary connection tracking used for this diagnosis was removed afterward.
