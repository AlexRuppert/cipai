import { FormatRegistry } from 'elysia/type-system'
FormatRegistry.Set('hex-color', (value) => {
  return /^#[0-9A-Fa-f]{6}$/.test(value)
})
