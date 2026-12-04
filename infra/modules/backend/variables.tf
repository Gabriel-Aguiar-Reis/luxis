variable "name_prefix" {
  description = "Prefixo dos recursos."
  type        = string
  default     = "luxis"
}

# ------------------------------------------------------------ rede
variable "vpc_id" {
  description = "ID da VPC."
  type        = string
}

variable "public_subnet_ids" {
  description = "Subnets públicas (ALB e tarefas, sem NAT)."
  type        = list(string)
}

variable "alb_security_group_id" {
  description = "SG do ALB."
  type        = string
}

variable "app_security_group_id" {
  description = "SG das tarefas."
  type        = string
}

variable "app_port" {
  description = "Porta do backend."
  type        = number
  default     = 3000
}

# ------------------------------------------------------------ imagem e logs (módulo base)
variable "ecr_repository_url" {
  description = "URL do repositório ECR já criado no módulo base."
  type        = string
}

variable "ecr_repository_arn" {
  description = "ARN do repositório ECR do módulo base."
  type        = string
}

variable "image_tag" {
  description = "Tag da imagem do backend. \"bootstrap\" é só um marcador: sem imagem com essa tag a tarefa não sobe até o primeiro push."
  type        = string
  default     = "bootstrap"
}

variable "log_group_name" {
  description = "Grupo de log do backend (módulo base)."
  type        = string
}

variable "migrations_log_group_name" {
  description = "Grupo de log das migrações (módulo base)."
  type        = string
}

variable "migration_command" {
  description = "Comando da tarefa avulsa de migração (script do backend/package.json)."
  type        = list(string)
  default     = ["npm", "run", "prod:migration:run"]
}

# ------------------------------------------------------------ tamanho
variable "cpu" {
  description = "CPU da tarefa (unidades Fargate)."
  type        = number
  default     = 512
}

variable "memory" {
  description = "Memória da tarefa (MB)."
  type        = number
  default     = 1024
}

variable "desired_count" {
  description = "Número inicial de tarefas."
  type        = number
  default     = 1
}

variable "min_capacity" {
  description = "Mínimo de tarefas no autoscaling."
  type        = number
  default     = 1
}

variable "max_capacity" {
  description = "Máximo de tarefas no autoscaling."
  type        = number
  default     = 2
}

# ------------------------------------------------------------ domínio e TLS
variable "domain_name" {
  description = "Domínio do projeto. Vazio: o ALB só tem o listener HTTP 80 (sem certificado não há HTTPS)."
  type        = string
  default     = ""
}

variable "certificate_arn" {
  description = "ARN do certificado ACM já validado (módulo dns). Só é lido quando domain_name não é vazio."
  type        = string
  default     = ""
}

variable "cors_origins" {
  description = "Origens permitidas no CORS (CORS_ORIGINS), separadas por vírgula."
  type        = string
  default     = ""
}

# ------------------------------------------------------------ banco
variable "db_host" {
  description = "Endpoint do RDS."
  type        = string
}

variable "db_port" {
  description = "Porta do RDS."
  type        = number
  default     = 5432
}

variable "db_name" {
  description = "Nome do banco."
  type        = string
}

variable "db_username" {
  description = "Usuário do banco."
  type        = string
}

variable "db_secret_arn" {
  description = "ARN do segredo gerenciado pelo RDS (JSON com username/password)."
  type        = string
}

# ------------------------------------------------------------ segredos e integrações (módulos base, auth, email)
variable "cpf_hash_key_parameter_arn" {
  description = "ARN do parâmetro SSM com a chave de hash cego do CPF."
  type        = string
}

variable "cpf_vault_key_parameter_arn" {
  description = "ARN do parâmetro SSM da chave do cofre de CPF (fallback do perfil free; no standard o cofre usa o KMS)."
  type        = string
}

variable "cognito_user_pool_arn" {
  description = "ARN do user pool (escopo do cognito-idp:Admin*)."
  type        = string
}

variable "cognito_user_pool_id" {
  description = "ID do user pool."
  type        = string
}

variable "cognito_issuer" {
  description = "Issuer dos tokens do Cognito."
  type        = string
}

variable "cognito_backend_client_id" {
  description = "ID do cliente luxis-backend."
  type        = string
}

variable "cognito_backend_client_secret_parameter_arn" {
  description = "ARN do parâmetro SSM com o segredo do cliente luxis-backend."
  type        = string
}

variable "ses_send_policy_arn" {
  description = "ARN da política luxis-ses-send (módulo email)."
  type        = string
}

variable "ses_configuration_set_name" {
  description = "Nome do configuration set do SES."
  type        = string
}

variable "place_index_arn" {
  description = "ARN do índice do Amazon Location (geo:SearchPlaceIndexForText). Vazio não concede a permissão."
  type        = string
  default     = ""
}
