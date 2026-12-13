{{- define "forms.labels" -}}
app.kubernetes.io/part-of: quickforms
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end }}

{{- define "forms.backendImage" -}}
{{ .Values.image.repository }}-backend:{{ .Values.image.tag }}
{{- end }}

{{- define "forms.frontendImage" -}}
{{ .Values.image.repository }}-frontend:{{ .Values.image.tag }}
{{- end }}

{{/* Pod-level settings required by the "restricted" Pod Security level. */}}
{{- define "forms.podSecurity" -}}
runAsNonRoot: true
runAsUser: {{ . }}
runAsGroup: {{ . }}
fsGroup: {{ . }}
seccompProfile:
  type: RuntimeDefault
{{- end }}

{{- define "forms.containerSecurity" -}}
allowPrivilegeEscalation: false
readOnlyRootFilesystem: true
capabilities:
  drop: ["ALL"]
{{- end }}

{{- define "forms.secretEnv" -}}
- name: {{ .name }}
  valueFrom:
    secretKeyRef:
      name: {{ .secret }}
      key: {{ .name }}
{{- end }}
