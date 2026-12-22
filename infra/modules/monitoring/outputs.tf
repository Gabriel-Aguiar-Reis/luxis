output "alerts_topic_arn" {
  description = "ARN do tópico SNS de alertas (vazio sem alarmes)."
  value       = try(aws_sns_topic.alerts[0].arn, "")
}

output "budget_names" {
  description = "Nomes dos orçamentos criados."
  value       = [for b in aws_budgets_budget.monthly : b.name]
}

output "alarm_names" {
  description = "Nomes dos alarmes criados (vazio sem alarmes)."
  value = [for a in concat(
    aws_cloudwatch_metric_alarm.instance_status,
    aws_cloudwatch_metric_alarm.instance_cpu,
    aws_cloudwatch_metric_alarm.instance_memory,
    aws_cloudwatch_metric_alarm.instance_disk,
    aws_cloudwatch_metric_alarm.rds_free_storage,
    aws_cloudwatch_metric_alarm.rds_connections,
  ) : a.alarm_name]
}
