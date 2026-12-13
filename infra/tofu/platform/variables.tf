variable "kubeconfig_path" {
  type    = string
  default = "~/.kube/config"
}

variable "kube_context" {
  description = "Context of the cluster created by the cluster module."
  type        = string
  default     = "kind-quickforms"
}

variable "environments" {
  description = "Environments to prepare; seed marks the ones that get demo accounts."
  type        = map(object({ seed = bool }))
  default = {
    dev  = { seed = true }
    prod = { seed = false }
  }
}

variable "mongo_app_username" {
  description = "Database user of the application (read and write on its own database only)."
  type        = string
  default     = "quickforms"
}

variable "mongodb_host" {
  description = "Service name of MongoDB inside a namespace, as the Helm chart creates it."
  type        = string
  default     = "mongodb"
}

variable "argocd_chart_version" {
  type    = string
  default = "10.20.9"
}

variable "argocd_apps_chart_version" {
  type    = string
  default = "2.0.10"
}

variable "argocd_node_port" {
  description = "Must match a published port of the cluster module."
  type        = number
  default     = 30090
}

variable "monitoring_chart_version" {
  description = "Version of the kube-prometheus-stack chart."
  type        = string
  default     = "96.2.1"
}

variable "grafana_node_port" {
  description = "Must match a published port of the cluster module."
  type        = number
  default     = 30030
}

variable "gitops_repository" {
  description = "Repository Argo CD reads. It is public, so no credential is needed."
  type        = string
  default     = "https://github.com/bkev03/forms-app.git"
}

variable "gitops_root_revision" {
  description = "Branch of the list of applications: main, the released state."
  type        = string
  default     = "main"
}
