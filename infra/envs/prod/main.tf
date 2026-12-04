locals {
  is_standard = var.deployment_profile == "standard"
}

# ------------------------------------------------------------ sempre (perfil free)
module "base" {
  source = "../../modules/base"

  deployment_profile = var.deployment_profile
}

module "email" {
  source = "../../modules/email"

  domain_name     = var.domain_name
  test_recipients = var.ses_test_recipients
}

# No perfil free o SES fica em sandbox e não serve para clientes reais: o Cognito usa o remetente padrão.
module "auth" {
  source = "../../modules/auth"

  ses_from_identity_arn = ""
}

# ------------------------------------------------------------ somente standard
module "network" {
  source = "../../modules/network"
  count  = local.is_standard ? 1 : 0
}

module "database" {
  source = "../../modules/database"
  count  = local.is_standard ? 1 : 0
}

module "backend" {
  source = "../../modules/backend"
  count  = local.is_standard ? 1 : 0
}

module "frontends" {
  source = "../../modules/frontends"
  count  = local.is_standard ? 1 : 0
}

module "dns" {
  source = "../../modules/dns"
  count  = local.is_standard && var.domain_name != "" ? 1 : 0
}

# Refinado na tarefa 0.9.
module "monitoring" {
  source = "../../modules/monitoring"
  count  = local.is_standard || var.enable_budgets ? 1 : 0
}
