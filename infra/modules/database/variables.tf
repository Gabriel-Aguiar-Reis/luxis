variable "name_prefix" {
  description = "Prefixo dos recursos."
  type        = string
  default     = "luxis"
}

variable "subnet_ids" {
  description = "Subnets privadas do RDS."
  type        = list(string)
}

variable "security_group_id" {
  description = "SG do banco (5432 só a partir do SG app)."
  type        = string
}

variable "instance_class" {
  description = "Classe da instância."
  type        = string
  default     = "db.t4g.micro"
}

variable "allocated_storage" {
  description = "Armazenamento em GB (gp3)."
  type        = number
  default     = 20
}

variable "db_name" {
  description = "Nome do banco."
  type        = string
  default     = "luxis"
}

variable "master_username" {
  description = "Usuário administrador."
  type        = string
  default     = "luxis"
}

variable "kms_key_arn" {
  description = "Chave KMS própria do storage. Vazio usa a chave gerenciada pela AWS (aws/rds)."
  type        = string
  default     = ""
}
