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
