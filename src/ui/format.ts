export function referenceLabel(id: string) {
  return id.length <= 12 ? id : id.slice(-8).toUpperCase()
}
