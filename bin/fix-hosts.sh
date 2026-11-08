#!/usr/bin/env bash
set -euo pipefail

# Maps fzlbpms.com.br to 127.0.0.1 in /etc/hosts to bypass router Hairpin NAT
if grep -qE "^\s*127\.0\.0\.1\s+.*(^|\s)fzlbpms\.com\.br(\s|$)" /etc/hosts 2>/dev/null; then
    echo "✓ fzlbpms.com.br is already mapped in /etc/hosts."
else
    echo "Adding '127.0.0.1  fzlbpms.com.br' to /etc/hosts..."
    if [ -w /etc/hosts ]; then
        echo "127.0.0.1  fzlbpms.com.br" >> /etc/hosts
        echo "✓ Successfully added to /etc/hosts."
    else
        echo "127.0.0.1  fzlbpms.com.br" | sudo tee -a /etc/hosts >/dev/null
        echo "✓ Successfully added to /etc/hosts with sudo."
    fi
fi
