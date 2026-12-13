variable "cluster_name" {
  description = "Name of the kind cluster; the kubectl context is kind-<name>."
  type        = string
  default     = "quickforms"
}

variable "kubeconfig_path" {
  description = "Kubeconfig the cluster's context is merged into."
  type        = string
  default     = "~/.kube/config"
}

variable "node_image" {
  description = "Node image of the Kubernetes version, pinned by digest (from the kind release notes)."
  type        = string
  default     = "kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5"
}

variable "published_ports" {
  description = "NodePorts of the cluster that are reachable on localhost."
  type = map(object({
    node_port = number
    host_port = number
  }))
  default = {
    frontend_dev  = { node_port = 30081, host_port = 8081 }
    frontend_prod = { node_port = 30082, host_port = 8082 }
    argocd        = { node_port = 30090, host_port = 8090 }
    grafana       = { node_port = 30030, host_port = 8030 }
  }
}
