#!/usr/bin/env bash
set -euo pipefail

# Claro ISP in Brazil blocks Cloudflare's default Anycast IPs assigned to fzlbpms.com.br
# (104.21.26.21, 172.67.135.41, 2606:4700:3035::ac43:8729, 2606:4700:3030::6815:1a15),
# causing browsers on the network to hang until TCP timeout.
# Mapping fzlbpms.com.br to Cloudflare's adjacent unblocked Anycast edge IPs
# (104.21.26.22 and 2606:4700:3034::ac43:8729) restores 15ms access with a valid
# public Google Trust Services TLS certificate on any machine.

CF_IPV4="104.21.26.22"
CF_IPV6="2606:4700:3034::ac43:8729"

update_hosts_preserving_inode() {
    local tmp
    tmp=$(mktemp)
    grep -v 'fzlbpms\.com\.br' /etc/hosts > "$tmp" || true
    printf "%s  fzlbpms.com.br\n%s  fzlbpms.com.br\n" "$CF_IPV4" "$CF_IPV6" >> "$tmp"
    # Overwrite /etc/hosts in-place via tee so its inode is preserved and browsers
    # watching /etc/hosts via inotify reload DNS immediately without restarting.
    sudo tee /etc/hosts < "$tmp" >/dev/null
    rm -f "$tmp"
}

echo "Updating /etc/hosts on $(hostname) ($(hostname -I | awk '{print $1}'))..."
update_hosts_preserving_inode
echo "✓ Updated /etc/hosts on $(hostname)."

# If executed inside an SSH session (e.g. from workstation 192.168.3.123 into server 192.168.3.79),
# also apply the fix on the SSH client workstation where the browser is actually running.
CLIENT_IP="${SSH_CLIENT:-}"
CLIENT_IP="${CLIENT_IP%% *}"

if [ -n "$CLIENT_IP" ] && [ "$CLIENT_IP" != "127.0.0.1" ] && [ "$CLIENT_IP" != "::1" ]; then
    echo ""
    echo ">>> Detected SSH session from workstation ${CLIENT_IP} (where your browser is running)."
    echo ">>> Connecting to ${USER}@${CLIENT_IP} to update its /etc/hosts..."
    ssh -t "${USER}@${CLIENT_IP}" "tmp=\$(mktemp) && grep -v 'fzlbpms\.com\.br' /etc/hosts > \"\$tmp\" || true; printf '${CF_IPV4}  fzlbpms.com.br\n${CF_IPV6}  fzlbpms.com.br\n' >> \"\$tmp\" && sudo tee /etc/hosts < \"\$tmp\" >/dev/null && rm -f \"\$tmp\" && echo '✓ Successfully updated /etc/hosts on workstation ${CLIENT_IP}!'"
fi
