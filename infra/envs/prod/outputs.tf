output "alb_dns_name" {
  description = "DNS do ALB (vazio no free)."
  value       = local.is_standard ? module.backend[0].alb_dns_name : ""
}

output "name_servers" {
  description = "Servidores de nomes da zona Route 53 (vazio sem domínio ou no free)."
  value       = local.is_standard && local.has_domain ? module.dns[0].name_servers : []
}

output "deployment_profile" {
  description = "Perfil de implantação em uso."
  value       = var.deployment_profile
}

output "ecr_repository_url" {
  description = "URL do repositório ECR do backend."
  value       = module.base.ecr_repository_url
}

output "cognito_user_pool_id" {
  description = "ID do user pool de clientes."
  value       = module.auth.user_pool_id
}

output "cognito_issuer" {
  description = "Issuer dos tokens do Cognito."
  value       = module.auth.issuer
}

output "cognito_backend_client_id" {
  description = "ID do cliente luxis-backend."
  value       = module.auth.backend_client_id
}

output "cognito_app_client_id" {
  description = "ID do cliente luxis-app."
  value       = module.auth.app_client_id
}

output "ses_dkim_tokens" {
  description = "Tokens DKIM do domínio (para os CNAMEs)."
  value       = module.email.dkim_tokens
}

output "ses_send_policy_arn" {
  description = "ARN da política luxis-ses-send."
  value       = module.email.send_policy_arn
}
