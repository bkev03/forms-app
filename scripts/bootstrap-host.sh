#!/usr/bin/env bash
# Installs ansible-core and runs the playbook that bootstraps the WSL host.
# Run it from the repository root:  bash scripts/bootstrap-host.sh
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ansible_dir="${repo_root}/infra/ansible"

# A repository under /mnt/c looks world-writable to Ansible, which then ignores
# ansible.cfg. Point to the config explicitly.
export ANSIBLE_CONFIG="${ansible_dir}/ansible.cfg"

if ! command -v ansible-playbook >/dev/null 2>&1; then
  echo "Installing ansible-core (sudo password may be required)..."
  sudo apt-get update
  sudo apt-get install -y ansible-core python3-apt
fi

cd "${ansible_dir}"
# Ansible runs sudo in its own process without a terminal, so a cached sudo
# ticket does not apply; ask for the become (sudo) password explicitly.
ansible-playbook -i inventory/local.yml site.yml --ask-become-pass "$@"
