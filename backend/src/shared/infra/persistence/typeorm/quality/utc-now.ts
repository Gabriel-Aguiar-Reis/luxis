/**
 * "Agora" em UTC como `timestamp` (sem fuso), na mesma base das colunas
 * `sent_at`, `returned_at` e `closed_at` do módulo de qualidade. `now()` puro é
 * `timestamptz`: ao gravar numa coluna `timestamp` ele vira a hora local da
 * SESSÃO e, ao comparar, o `timestamp` é reinterpretado no fuso da sessão de
 * quem lê — conexões com TimeZone diferente davam dias negativos e atrasos
 * errados. Gravar e comparar sempre em UTC deixa o resultado independente do
 * TimeZone da sessão.
 */
export const UTC_NOW = `timezone('UTC', now())`
