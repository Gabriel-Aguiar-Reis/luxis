# Testes dos perfis sem tocar a AWS (command = plan + providers simulados).
#   terraform -chdir=infra/envs/prod init -backend=false && terraform -chdir=infra/envs/prod test
# Critério: no free nada de rede/banco/ECS/ALB/Amplify/Route53/KMS/budget; no standard eles entram no plano.

mock_provider "aws" {
  mock_data "aws_availability_zones" {
    defaults = {
      names = ["us-east-2a", "us-east-2b", "us-east-2c"]
    }
  }

  mock_data "aws_region" {
    defaults = {
      name   = "us-east-2"
      region = "us-east-2"
    }
  }

  mock_data "aws_caller_identity" {
    defaults = {
      account_id = "123456789012"
    }
  }

  mock_data "aws_iam_policy_document" {
    defaults = {
      json = "{\"Version\":\"2012-10-17\",\"Statement\":[]}"
    }
  }
}

mock_provider "random" {}

# ------------------------------------------------------------ free
run "free_sem_recursos_pagos" {
  command = plan

  variables {
    deployment_profile = "free"
    enable_budgets     = false
    domain_name        = "exemplo.test"
  }

  assert {
    condition     = length(module.network) == 0 && length(module.database) == 0 && length(module.backend) == 0
    error_message = "free não pode planejar network, database nem backend"
  }

  assert {
    condition     = length(module.frontends) == 0 && length(module.dns) == 0 && length(module.monitoring) == 0
    error_message = "free não pode planejar frontends, dns nem monitoring (sem budgets)"
  }
}

# ------------------------------------------------------------ free + budgets: só o orçamento
run "free_com_budgets_so_orcamento" {
  command = plan

  variables {
    deployment_profile = "free"
    enable_budgets     = true
    alert_email        = "alertas@exemplo.test"
  }

  assert {
    condition     = length(module.monitoring) == 1 && length(module.backend) == 0 && length(module.database) == 0
    error_message = "free com budgets cria só o monitoring"
  }

  assert {
    condition     = length(module.monitoring[0].budget_names) == 2
    error_message = "esperados 2 orçamentos (US$ 20 e US$ 90)"
  }

  assert {
    condition     = length(module.monitoring[0].alerts_topic_arn) == 0
    error_message = "free não cria tópico SNS nem alarmes"
  }
}

# ------------------------------------------------------------ standard sem domínio
run "standard_sem_dominio" {
  command = plan

  variables {
    deployment_profile = "standard"
    enable_budgets     = true
    alert_email        = "alertas@exemplo.test"
  }

  assert {
    condition     = length(module.network) == 1 && length(module.database) == 1 && length(module.backend) == 1
    error_message = "standard planeja network, database e backend"
  }

  assert {
    condition     = length(module.frontends) == 1 && length(module.monitoring) == 1
    error_message = "standard planeja frontends e monitoring"
  }

  assert {
    condition     = length(module.dns) == 0
    error_message = "sem domain_name não há DNS"
  }

  assert {
    condition     = length(module.backend[0].cpf_kms_alias) > 0 && module.backend[0].cpf_kms_alias == "alias/luxis-cpf"
    error_message = "chave KMS do CPF com alias/luxis-cpf no standard"
  }

  assert {
    condition     = module.backend[0].environment_variables["CPF_VAULT_PROVIDER"] == "kms"
    error_message = "o standard injeta CPF_VAULT_PROVIDER=kms (produção não cai para o cofre local)"
  }

  assert {
    condition     = module.backend[0].environment_variables["TRUST_PROXY_HOPS"] == "1"
    error_message = "o standard injeta TRUST_PROXY_HOPS=1 (um salto: o ALB)"
  }

  assert {
    condition     = module.backend[0].environment_variables["NODE_ENV"] == "production"
    error_message = "NODE_ENV=production no backend"
  }

  assert {
    condition     = length(module.monitoring[0].budget_names) == 2
    error_message = "budgets ligados no standard"
  }
}

# ------------------------------------------------------------ standard com domínio (ecs e amplify)
run "standard_com_dominio_ecs" {
  command = plan

  variables {
    deployment_profile = "standard"
    domain_name        = "exemplo.test"
    site_enabled       = true
    frontend_hosting   = "ecs"
  }

  assert {
    condition     = length(module.dns) == 1
    error_message = "com domain_name o DNS entra no plano"
  }

  assert {
    condition     = length(module.frontends[0].ecs_service_names) == 2 && length(module.frontends[0].amplify_app_ids) == 0
    error_message = "modo ecs cria 2 serviços (admin e site) e nenhum app Amplify"
  }

  assert {
    condition     = length(module.monitoring[0].budget_names) == 0
    error_message = "enable_budgets=false não cria orçamentos"
  }
}

run "standard_com_dominio_amplify" {
  command = plan

  variables {
    deployment_profile = "standard"
    domain_name        = "exemplo.test"
    site_enabled       = true
    frontend_hosting   = "amplify"
  }

  assert {
    condition     = length(module.frontends[0].ecr_repository_urls) == 0 && length(module.frontends[0].amplify_app_ids) == 2
    error_message = "modo amplify cria 2 apps e nenhum ECR/serviço de front-end"
  }
}
