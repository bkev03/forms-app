# Layer 3 bootstrap: Argo CD and its root application. From here on the
# environments are reconciled from Git (deploy/argocd/).

resource "kubernetes_namespace_v1" "argocd" {
  metadata {
    name = "argocd"
    labels = merge(local.labels, {
      "pod-security.kubernetes.io/enforce" = "restricted"
    })
  }
}

resource "helm_release" "argocd" {
  name       = "argocd"
  namespace  = kubernetes_namespace_v1.argocd.metadata[0].name
  repository = "https://argoproj.github.io/argo-helm"
  chart      = "argo-cd"
  version    = var.argocd_chart_version
  timeout    = 600

  values = [yamlencode({
    configs = {
      # Plain HTTP, published on the loopback interface only: there is no
      # ingress controller and no certificate.
      params = { "server.insecure" = true }
      cm = {
        # No webhook reaches a local cluster, so Git is polled.
        "timeout.reconciliation"        = "60s"
        "timeout.reconciliation.jitter" = "10s"
      }
    }
    server = {
      service = { type = "NodePort", nodePortHttp = var.argocd_node_port }
    }
    # Not used here: single sign-on, notifications and generated applications.
    dex            = { enabled = false }
    notifications  = { enabled = false }
    applicationSet = { replicas = 0 }
  })]

  # The environments need their secrets first. On destroy the order is
  # reversed: Argo CD goes before anything it could recreate.
  depends_on = [
    kubernetes_secret_v1.mongo,
    kubernetes_secret_v1.app,
    kubernetes_secret_v1.seed,
  ]
}

# The root application ("app of apps"): every file in deploy/argocd/apps is one
# environment. A separate release, because the Application type only exists once
# Argo CD is installed.
resource "helm_release" "root_app" {
  name       = "argocd-apps"
  namespace  = helm_release.argocd.namespace
  repository = "https://argoproj.github.io/argo-helm"
  chart      = "argocd-apps"
  version    = var.argocd_apps_chart_version
  # The applications create ServiceMonitors, so those types must exist first.
  depends_on = [helm_release.monitoring]

  values = [yamlencode({
    applications = {
      root = {
        namespace = helm_release.argocd.namespace
        project   = "default"
        source = {
          repoURL        = var.gitops_repository
          targetRevision = var.gitops_root_revision
          path           = "deploy/argocd/apps"
        }
        destination = {
          server    = "https://kubernetes.default.svc"
          namespace = helm_release.argocd.namespace
        }
        syncPolicy = { automated = { prune = true, selfHeal = true } }
      }
    }
  })]
}
