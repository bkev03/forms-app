# Layer 1: the local Kubernetes cluster. Everything inside it is set up by the
# platform module, which needs a running cluster to plan against.
terraform {
  required_version = ">= 1.9"

  required_providers {
    kind = {
      source  = "tehcyx/kind"
      version = "0.13.0"
    }
  }
}

resource "kind_cluster" "this" {
  name           = var.cluster_name
  node_image     = var.node_image
  wait_for_ready = true
  # Without this the provider drops the administrator kubeconfig, a secret,
  # into the module directory.
  kubeconfig_path = pathexpand(var.kubeconfig_path)

  kind_config {
    kind        = "Cluster"
    api_version = "kind.x-k8s.io/v1alpha4"

    node {
      role = "control-plane"

      # There is no ingress controller: the services are NodePorts, published
      # on the loopback interface of the host only.
      dynamic "extra_port_mappings" {
        for_each = var.published_ports

        content {
          container_port = extra_port_mappings.value.node_port
          host_port      = extra_port_mappings.value.host_port
          listen_address = "127.0.0.1"
        }
      }
    }
  }
}
