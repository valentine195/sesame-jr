#!/bin/bash
set -eu
if [ "$EUID" -ne 0 ]; then
    echo "Run this script with sudo to update the registry hostname."
    exit 1
fi
name=registry.javalent.com
address=192.168.4.68
existing="$(awk -v name="$name" '$1 !~ /^#/ {for (i=2; i<=NF; i++) if ($i==name) print $1}' /etc/hosts)"
if [ -n "$existing" ] && [ "$existing" != "$address" ]; then
    echo "An existing hosts entry for the registry has a different address."
    echo "Review /etc/hosts before continuing."
    exit 1
fi
if [ -z "$existing" ]; then
    backup="/etc/hosts.before-sesame-registry.$(date +%Y%m%d-%H%M%S)"
    cp -p /etc/hosts "$backup"
    printf '\n%s %s\n' "$address" "$name" >> /etc/hosts
    echo "Added the registry LAN address. Backup saved at $backup"
fi
if [ "$(uname -s)" = Darwin ]; then
    dscacheutil -flushcache
    killall -HUP mDNSResponder
else
    resolvectl flush-caches 2>/dev/null || true
fi
echo "Registry hostname configured for this machine."
