# Layer 2: one namespace per environment with its own generated secrets. The
# values exist only in the cluster and in the local, git-ignored state file.
# Argo CD, which deploys into these namespaces, is in argocd.tf; Prometheus and
# Grafana are in monitoring.tf.
terraform {
  required_version = ">= 1.9"

  required_providers {
    helm = {
      source  = "hashicorp/helm"
      version = "~> 3.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 3.6"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.9"
    }
  }
}

provider "kubernetes" {
  config_path    = pathexpand(var.kubeconfig_path)
  config_context = var.kube_context
}

provider "helm" {
  kubernetes = {
    config_path    = pathexpand(var.kubeconfig_path)
    config_context = var.kube_context
  }
}

locals {
  labels = {
    "app.kubernetes.io/part-of"    = "quickforms"
    "app.kubernetes.io/managed-by" = "opentofu"
  }
  # Demo accounts exist only outside production.
  seeded = toset([for name, env in var.environments : name if env.seed])
}

resource "kubernetes_namespace_v1" "env" {
  for_each = var.environments

  metadata {
    name = "forms-${each.key}"
    labels = merge(local.labels, {
      # Pods that run as root or keep privileges are rejected by the cluster.
      "pod-security.kubernetes.io/enforce" = "restricted"
    })
  }
}

resource "random_password" "mongo_root" {
  for_each = var.environments
  length   = 32
  special  = false
}

resource "random_password" "mongo_app" {
  for_each = var.environments
  length   = 32
  special  = false
}

resource "random_password" "jwt" {
  for_each = var.environments
  length   = 64
  special  = false
}

resource "random_password" "seed" {
  for_each         = local.seeded
  length           = 20
  override_special = "!_-"
  min_lower        = 1
  min_upper        = 1
  min_numeric      = 1
  min_special      = 1
}

# Database accounts: read by the MongoDB pod only.
resource "kubernetes_secret_v1" "mongo" {
  for_each = var.environments

  metadata {
    name      = "quickforms-mongo"
    namespace = kubernetes_namespace_v1.env[each.key].metadata[0].name
    labels    = local.labels
  }

  data = {
    MONGO_ROOT_USERNAME = "root"
    MONGO_ROOT_PASSWORD = random_password.mongo_root[each.key].result
    MONGO_APP_USERNAME  = var.mongo_app_username
    MONGO_APP_PASSWORD  = random_password.mongo_app[each.key].result
  }
}

# What the API and the worker need: no administrator password among it.
resource "kubernetes_secret_v1" "app" {
  for_each = var.environments

  metadata {
    name      = "quickforms-app"
    namespace = kubernetes_namespace_v1.env[each.key].metadata[0].name
    labels    = local.labels
  }

  data = {
    JWT_SECRET  = random_password.jwt[each.key].result
    MONGODB_URL = "mongodb://${var.mongo_app_username}:${random_password.mongo_app[each.key].result}@${var.mongodb_host}:27017/quickforms?authSource=quickforms"
  }
}

resource "kubernetes_secret_v1" "seed" {
  for_each = local.seeded

  metadata {
    name      = "quickforms-seed"
    namespace = kubernetes_namespace_v1.env[each.key].metadata[0].name
    labels    = local.labels
  }

  data = {
    SEED_PASSWORD = random_password.seed[each.key].result
  }
}
