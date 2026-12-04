variable "aws_region" {
  description = "Região AWS."
  type        = string
  default     = "us-east-2"
}

variable "deployment_profile" {
  description = "Perfil de implantação: free (somente recursos gratuitos) ou standard (produção completa, exige ordem do Gabriel)."
  type        = string
  default     = "free"

  validation {
    condition     = contains(["free", "standard"], var.deployment_profile)
    error_message = "deployment_profile deve ser \"free\" ou \"standard\"."
  }
}

variable "enable_budgets" {
  description = "Cria os AWS Budgets de alerta (módulo monitoring)."
  type        = bool
  default     = false
}

variable "domain_name" {
  description = "Domínio do projeto. Vazio desativa DNS e identidade de domínio do SES."
  type        = string
  default     = ""
}

variable "alert_email" {
  description = "E-mail que recebe alertas de orçamento e monitoramento."
  type        = string
  default     = ""
}

variable "ses_test_recipients" {
  description = "E-mails verificados para testar o SES em sandbox."
  type        = list(string)
  default     = []
}

variable "site_enabled" {
  description = "Habilita o site institucional (frontends)."
  type        = bool
  default     = false
}

variable "github_repository" {
  description = "Repositório GitHub (dono/nome): autorizado no CI e conectado ao Amplify."
  type        = string
  default     = "Gabriel-Aguiar-Reis/luxis"
}

variable "frontend_hosting" {
  description = "Hospedagem dos front-ends no standard: \"ecs\" (padrão: Next 16 é suportado pelo Amplify, mas o Node 26 exigido pelo repositório não está confirmado; risco R1) ou \"amplify\"."
  type        = string
  default     = "ecs"

  validation {
    condition     = contains(["amplify", "ecs"], var.frontend_hosting)
    error_message = "frontend_hosting deve ser \"amplify\" ou \"ecs\"."
  }
}

variable "github_access_token" {
  description = "Token do GitHub para o Amplify (só frontend_hosting = amplify). Sensível: passe por TF_VAR_github_access_token, nunca em arquivo versionado."
  type        = string
  default     = ""
  sensitive   = true
}

variable "enable_auto_build" {
  description = "Build automático do Amplify a cada push (desligado até decisão)."
  type        = bool
  default     = false
}

variable "app_port" {
  description = "Porta do backend (e dos contêineres Next.js no modo ecs)."
  type        = number
  default     = 3000
}

variable "image_tag" {
  description = "Tag das imagens (backend e front-ends) no ECR."
  type        = string
  default     = "bootstrap"
}

variable "enable_flow_logs" {
  description = "Liga os flow logs da VPC (custo de ingestão; desligado por padrão)."
  type        = bool
  default     = false
}
