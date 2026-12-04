locals {
  is_standard = var.deployment_profile == "standard"
  has_domain  = var.domain_name != ""

  # Origens do CORS e URL pública do backend (sem domínio, usa o DNS do ALB em HTTP).
  cors_origins = local.has_domain ? "https://app.${var.domain_name},https://${var.domain_name},https://www.${var.domain_name}" : ""
  backend_url  = local.is_standard ? (local.has_domain ? "https://api.${var.domain_name}" : "http://${module.backend[0].alb_dns_name}") : ""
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

# ------------------------------------------------------------ somente standard (nada disto existe no free)
module "network" {
  source = "../../modules/network"
  count  = local.is_standard ? 1 : 0

  app_port         = var.app_port
  enable_flow_logs = var.enable_flow_logs
}

# prevent_destroy no banco: voltar ao free (count 1 -> 0) falha de propósito; ver README.
module "database" {
  source = "../../modules/database"
  count  = local.is_standard ? 1 : 0

  subnet_ids        = module.network[0].private_subnet_ids
  security_group_id = module.network[0].db_security_group_id
}

module "backend" {
  source = "../../modules/backend"
  count  = local.is_standard ? 1 : 0

  vpc_id                = module.network[0].vpc_id
  public_subnet_ids     = module.network[0].public_subnet_ids
  alb_security_group_id = module.network[0].alb_security_group_id
  app_security_group_id = module.network[0].app_security_group_id
  app_port              = var.app_port

  ecr_repository_url        = module.base.ecr_repository_url
  ecr_repository_arn        = module.base.ecr_repository_arn
  log_group_name            = module.base.backend_log_group_name
  migrations_log_group_name = module.base.migrations_log_group_name
  image_tag                 = var.image_tag

  domain_name     = var.domain_name
  certificate_arn = local.has_domain ? module.dns[0].certificate_arn : ""
  cors_origins    = local.cors_origins

  db_host       = module.database[0].endpoint
  db_port       = module.database[0].port
  db_name       = module.database[0].db_name
  db_username   = module.database[0].master_username
  db_secret_arn = module.database[0].master_secret_arn

  cpf_hash_key_parameter_arn                  = module.base.cpf_hash_key_parameter_arn
  cpf_vault_key_parameter_arn                 = module.base.cpf_vault_key_parameter_arn
  cognito_user_pool_arn                       = module.auth.user_pool_arn
  cognito_user_pool_id                        = module.auth.user_pool_id
  cognito_issuer                              = module.auth.issuer
  cognito_backend_client_id                   = module.auth.backend_client_id
  cognito_backend_client_secret_parameter_arn = module.auth.backend_client_secret_parameter_arn
  ses_send_policy_arn                         = module.email.send_policy_arn
  ses_configuration_set_name                  = module.email.configuration_set_name
}

module "frontends" {
  source = "../../modules/frontends"
  count  = local.is_standard ? 1 : 0

  frontend_hosting    = var.frontend_hosting
  site_enabled        = var.site_enabled
  domain_name         = var.domain_name
  backend_url         = local.backend_url
  github_repository   = var.github_repository
  github_access_token = var.github_access_token
  enable_auto_build   = var.enable_auto_build

  cluster_arn           = module.backend[0].cluster_arn
  listener_arn          = module.backend[0].listener_arn
  vpc_id                = module.network[0].vpc_id
  public_subnet_ids     = module.network[0].public_subnet_ids
  app_security_group_id = module.network[0].app_security_group_id
  app_port              = var.app_port
  image_tag             = var.image_tag
}

module "dns" {
  source = "../../modules/dns"
  count  = local.is_standard && local.has_domain ? 1 : 0

  domain_name      = var.domain_name
  frontend_hosting = var.frontend_hosting
  site_enabled     = var.site_enabled
  alb_dns_name     = module.backend[0].alb_dns_name
  alb_zone_id      = module.backend[0].alb_zone_id
  dkim_tokens      = module.email.dkim_tokens
}

# Alarmes só no standard; os Budgets valem em qualquer perfil quando enable_budgets = true.
module "monitoring" {
  source = "../../modules/monitoring"
  count  = local.is_standard || var.enable_budgets ? 1 : 0

  alert_email    = var.alert_email
  enable_alarms  = local.is_standard
  enable_budgets = var.enable_budgets

  alb_arn_suffix          = local.is_standard ? module.backend[0].alb_arn_suffix : ""
  target_group_arn_suffix = local.is_standard ? module.backend[0].target_group_arn_suffix : ""
  ecs_cluster_name        = local.is_standard ? module.backend[0].cluster_name : ""
  ecs_service_name        = local.is_standard ? module.backend[0].service_name : ""
  db_instance_identifier  = local.is_standard ? module.database[0].instance_identifier : ""
}
