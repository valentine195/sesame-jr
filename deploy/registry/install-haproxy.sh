#!/bin/bash
set -eu
source_dir="$(cd -- "$(dirname -- "$0")" && pwd)"
target=/etc/haproxy/haproxy.cfg
expected=9ebbe880822551b53f9cabc264e9b1dabdb8e81eb2c15abccae26fe2da5eb75a
actual="$(sha256sum "$target" | cut -d ' ' -f 1)"
if [ "$actual" != "$expected" ]; then
    echo "HAProxy configuration changed. Rebuild the candidate before installing."
    exit 1
fi
/usr/sbin/haproxy -c -f "$source_dir/haproxy.cfg"
backup="$target.before-registry.$(date +%Y%m%d-%H%M%S)"
cp -p "$target" "$backup"
install -o root -g root -m 0644 "$source_dir/haproxy.cfg" /etc/haproxy/.haproxy.cfg.registry
mv /etc/haproxy/.haproxy.cfg.registry "$target"
if ! systemctl reload haproxy; then
    cp -p "$backup" "$target"
    systemctl reload haproxy
    echo "Reload failed. Restored the previous configuration."
    exit 1
fi
systemctl is-active haproxy
echo "Registry route installed. Previous configuration saved at $backup"
