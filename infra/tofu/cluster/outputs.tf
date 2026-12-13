output "context" {
  description = "kubectl context of the cluster."
  value       = "kind-${kind_cluster.this.name}"
}

output "urls" {
  description = "Addresses that are reachable once the services are deployed."
  value       = { for name, port in var.published_ports : name => "http://localhost:${port.host_port}" }
}
