# Observability: Prometheus, Alertmanager and Grafana. The application's own
# ServiceMonitors, alert rules and dashboard are part of its Helm chart.

resource "kubernetes_namespace_v1" "monitoring" {
  metadata {
    name = "monitoring"
    labels = merge(local.labels, {
      "pod-security.kubernetes.io/enforce" = "baseline"
    })
  }
}

resource "random_password" "grafana" {
  length  = 24
  special = false
}

resource "kubernetes_secret_v1" "grafana" {
  metadata {
    name      = "grafana-admin"
    namespace = kubernetes_namespace_v1.monitoring.metadata[0].name
    labels    = local.labels
  }

  data = {
    admin-user     = "admin"
    admin-password = random_password.grafana.result
  }
}

resource "helm_release" "monitoring" {
  name       = "monitoring"
  namespace  = kubernetes_namespace_v1.monitoring.metadata[0].name
  repository = "https://prometheus-community.github.io/helm-charts"
  chart      = "kube-prometheus-stack"
  version    = var.monitoring_chart_version
  timeout    = 900

  values = [yamlencode({
    # Only the application's own rules and dashboard: the defaults for a whole
    # cluster are noisy on kind.
    defaultRules = { create = false }
    # These listen on localhost in kind and would look permanently down.
    kubeControllerManager = { enabled = false }
    kubeScheduler         = { enabled = false }
    kubeEtcd              = { enabled = false }
    kubeProxy             = { enabled = false }
    # Needs access to the host. Pod metrics come from the kubelet.
    nodeExporter = { enabled = false }

    prometheus = {
      prometheusSpec = {
        retention          = "3d"
        scrapeInterval     = "15s"
        evaluationInterval = "15s"
        # Pick up the ServiceMonitors and rules of every namespace.
        serviceMonitorSelectorNilUsesHelmValues = false
        ruleSelectorNilUsesHelmValues           = false
        resources = {
          requests = { cpu = "100m", memory = "400Mi" }
          limits   = { memory = "1Gi" }
        }
      }
    }

    grafana = {
      admin                    = { existingSecret = kubernetes_secret_v1.grafana.metadata[0].name }
      service                  = { type = "NodePort", nodePort = var.grafana_node_port }
      defaultDashboardsEnabled = false
      # The dashboard is shipped by the application chart, in its namespace.
      sidecar = { dashboards = { searchNamespace = "ALL" } }
    }
  })]
}
