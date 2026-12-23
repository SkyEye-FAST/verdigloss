/** Moves focus between the checkboxes of a list, and from the first one back to `before`. */
export function moveCheckboxFocus(
  event: KeyboardEvent,
  list: HTMLElement | null,
  step: 1 | -1,
  before: HTMLElement | null,
) {
  if (event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  const inputs = [...(list?.querySelectorAll('input') ?? [])]
  const index = inputs.indexOf(event.target as HTMLInputElement) + step
  const target = index < 0 ? before : inputs[index]
  target?.focus()
}
