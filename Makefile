# Run in Linux/WSL. `make env up seed smoke` gives a working, verified stack.
export APP_VERSION ?= dev
export GIT_SHA ?= $(shell git rev-parse HEAD 2>/dev/null || echo unknown)

.PHONY: help env up down clean logs ps seed seed-load install lint test smoke scan cluster cluster-down argocd-password grafana-password deploy

help:
	@echo "env        create .env with random secrets (keeps an existing one)"
	@echo "up         build and start the stack, wait until it is healthy"
	@echo "seed       demo data (users, forms, responses)"
	@echo "seed-load  large data set for export and load tests"
	@echo "smoke      verify the main user flows on the running stack"
	@echo "scan       SBOM and security scan of the images and the repository (reports/)"
	@echo "logs | ps | down | clean (also deletes the database)"
	@echo "install | lint | test   work on the source code (needs Node.js)"
	@echo "cluster | cluster-down   local Kubernetes cluster: namespaces, secrets, monitoring, Argo CD"
	@echo "argocd-password          admin password of the Argo CD UI (http://localhost:8090)"
	@echo "grafana-password         admin password of Grafana (http://localhost:8030)"
	@echo "deploy [ENV=dev|prod]    manual Helm install, only without Argo CD (it reverts manual changes)"

env:
	bash scripts/gen-env.sh

up: env
	docker compose up -d --build --wait

down:
	docker compose --profile seed down

clean:
	docker compose --profile seed down --volumes

logs:
	docker compose logs -f --tail=100

ps:
	docker compose ps

seed:
	docker compose --profile seed run --rm seed

seed-load:
	docker compose --profile seed run --rm seed node src/seedLoad.js

install:
	cd backend && npm ci
	cd frontend && npm ci

lint:
	cd backend && npm run lint
	cd frontend && npm run lint

test:
	bash scripts/test.sh

smoke:
	bash scripts/smoke.sh

scan: env
	docker compose build --pull
	bash scripts/scan-image.sh quickforms-backend:$(APP_VERSION)
	bash scripts/scan-image.sh quickforms-frontend:$(APP_VERSION)
	bash scripts/scan-repo.sh

TOFU_APPLY = tofu init -input=false && tofu apply -input=false -auto-approve

cluster:
	bash scripts/cluster-start.sh
	cd infra/tofu/cluster && $(TOFU_APPLY)
	cd infra/tofu/platform && $(TOFU_APPLY)

# The platform first: its resources live inside the cluster.
cluster-down:
	bash scripts/cluster-start.sh
	cd infra/tofu/platform && tofu destroy -input=false -auto-approve
	cd infra/tofu/cluster && tofu destroy -input=false -auto-approve

argocd-password:
	@kubectl --context kind-quickforms -n argocd get secret argocd-initial-admin-secret \
		-o jsonpath='{.data.password}' | base64 -d; echo

grafana-password:
	@kubectl --context kind-quickforms -n monitoring get secret grafana-admin \
		-o jsonpath='{.data.admin-password}' | base64 -d; echo

ENV ?= dev
HELM_RELEASE = quickforms deploy/helm/forms-app --kube-context kind-quickforms

deploy:
	helm upgrade --install $(HELM_RELEASE) -n forms-$(ENV) -f deploy/environments/$(ENV)/values.yaml --wait --timeout 5m
