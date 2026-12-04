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

# tflint-ignore: terraform_unused_declarations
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

# tflint-ignore: terraform_unused_declarations
variable "site_enabled" {
  description = "Habilita o site institucional (frontends)."
  type        = bool
  default     = false
}

# tflint-ignore: terraform_unused_declarations
variable "github_repository" {
  description = "Repositório GitHub (dono/nome) autorizado no CI."
  type        = string
  default     = "Gabriel-Aguiar-Reis/luxis"
}
