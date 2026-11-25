# Home cluster registry

The registry is deployed in namespace `registry` on the `homeserver` k3s node.
The manifest pins Distribution 3.1.2 by digest and uses a 5 GiB local-path claim.
It runs as one non-root replica, with bcrypt password authentication and HTTPS.

The local-path provisioner stores data below `/var/lib/rancher/k3s/storage`.
Its directory storage shares the node filesystem. The claim size does not
enforce a disk quota, and the StorageClass does not support volume expansion.
Back up the registry data and its Secrets before deleting the claim. The
StorageClass's default reclaim policy deletes backing storage with the claim.

## Current access

The registry is available through HAProxy at `https://registry.javalent.com`.
It serves a trusted Let's Encrypt certificate from `registry-public-tls`,
managed by cert-manager's `registry-public` Certificate.

A namespace-scoped CronJob checks the certificate every 15 minutes and
restarts the registry only when its certificate hash changes. Initial-change
and unchanged-certificate checks have both passed.

The node's registry hostname is configured. Mac hostname configuration is deferred.
Until then, use this read-only check with a DNS override:

```sh
curl --resolve registry.javalent.com:443:192.168.4.68 https://registry.javalent.com/v2/
```

Anonymous requests return HTTP 401. HTTPS validation uses the normal trust
store. The bootstrap self-signed certificate remains in the old
`registry-tls` Secret as a recovery artifact.

Initial credentials, the certificate and key, and the HTTP signing secret are in
the task's restricted `work/registry-access/` directory outside this app.
Its directory permissions are 0700 and the credential file permissions are 0600.
The deployment uses `registry-auth` and cert-manager-managed `registry-public-tls`.
The credentials grant both push and pull access.

An OCI test image is stored as `registry-smoke:check`. A local HTTPS API test
verified authentication, blob upload, manifest upload, and retrieval. Pod
replacement verified persistence. The node has now completed a fresh
authenticated image pull.

## HAProxy route

The installed configuration and guarded installer are staged on the home server at
`~/sesame-registry/haproxy.cfg` and `~/sesame-registry/install-haproxy.sh`.
The configuration adds an HTTPS SNI route for `registry.javalent.com` directly
to the registry's current ClusterIP `10.43.93.163:5000`.

Clients must originate in the verified LAN subnet `192.168.4.0/22` or loopback.
The gateway address `192.168.4.1` is excluded so traffic source-translated by
the router fails closed. Clients should use LAN DNS pointing directly to
`192.168.4.68`.

The registry has no shared ingress route. With this direct backend design,
a different TLS hostname followed by a registry HTTP Host header cannot
select the registry through ingress-nginx. Keep that property when adding
future routes.

The server sudo password is required to run the installer:

```sh
sudo bash ~/sesame-registry/install-haproxy.sh
```

The installer checks that the original configuration has not changed,
validates the candidate, backs up the original file, installs the candidate
and reloads HAProxy. A failed reload restores the backup.

The registry service ClusterIP must remain stable. If the Service is
recreated with a different address, update this backend before reloading.

## Ingress service correction

The ingress-nginx Service originally used type LoadBalancer. k3s ServiceLB
intercepted host ports 80 and 443 before connections reached HAProxy.
The Service now uses type NodePort with the existing ports 32602 and 31647.
The ClusterIP and selectors are preserved. The automatic ServiceLB pod was
removed by k3s. Homebridge HTTPS and HTTP redirect checks passed afterward.

The correction is now saved in revision 4 of the existing Helm release.
The upgrade reused chart version 4.12.0 and existing values with
`ingress-nginx-values.yaml`. It recorded the NodePort service type and ports
without changing the controller template. Preserve these values on subsequent
upgrades. The original Service JSON and Helm values are in the task's
`work/registry-access/` directory.

## Finish LAN access

1. HAProxy is installed and authenticated HTTPS image retrieval from the Mac
   has passed using a temporary DNS override. Anonymous requests return 401.
2. Configure LAN DNS so the Mac and node resolve `registry.javalent.com` to
   `192.168.4.68`. It currently resolves through public DNS.
3. Trusted TLS and certificate reload checks are configured. HAProxy passes
   TLS through to the registry.
4. Verify external access is blocked through eero and HAProxy.
5. Test Docker login and image push from the Mac, then a fresh authenticated
   pull from the node using an image pull Secret.
6. Push Sesame Jr. for linux/amd64 and deploy it using the image digest.

## Apply and inspect

Existing Secrets must be present before applying the manifest.

```sh
kubectl apply -f deploy/registry/certificate.yaml
kubectl -n registry wait --for=condition=Ready certificate/registry-public --timeout=120s
kubectl apply -f deploy/registry/registry.yaml -f deploy/registry/certificate-reload.yaml
kubectl -n registry rollout status deployment/registry
kubectl -n registry get pods,pvc,service
```

The certificate reload job handles renewed certificates. Registry configuration
and authentication changes should be followed by a controlled restart.

## Rollback

Remove any added registry ingress first. To stop the registry while retaining
its storage:

```sh
kubectl -n registry scale deployment/registry --replicas=0
```

Keep the namespace, claim and Secrets to retain data and credentials.

## DNS configuration

Squarespace now has an explicit A record for `registry` pointing to
`131.241.7.67`, with a 30-minute TTL. Authoritative DNS confirmed the change.
The domain's existing root and wildcard records are preserved.

cert-manager uses HTTP-01 validation through ingress-nginx. The public record
must track the home connection's current public IP for automatic renewal.
Certificate issuance has succeeded. Renewal requires port 80 to remain
reachable for cert-manager's temporary validation path.

For normal use, configure `registry.javalent.com` to resolve to `192.168.4.68`
on both the Mac and the node. The guarded `configure-lan-name.sh` helper backs
up and updates each machine's hosts file. The copy for the server is staged at
`~/sesame-registry/configure-lan-name.sh`.

The node's hosts entry is now configured and a private image pull has passed.
The Mac's hosts entry remains deferred at the user's request. A hosts-file
entry applies only to that machine. Additional build machines need the same
entry or a LAN DNS override.

External blocking still needs a check from an independent network. The
public-address route tested from inside the LAN was rejected.

## Container build

The Sesame Jr. `linux/amd64` image `sesame-jr:0.1.0` built successfully on the
Mac and passed a container startup check with a temporary in-memory data mount.
Its uncompressed image size is 285,020,097 bytes. The updated hosted image has since been published as a private image digest,
and the node has pulled it successfully. See ../kubernetes/README.md.
