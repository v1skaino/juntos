// Id novo para qualquer registro criado no app (linha da planilha).
export function novoId(): string {
  return crypto.randomUUID()
}
