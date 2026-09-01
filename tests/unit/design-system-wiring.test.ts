import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { Button } from '@frufus/design-system'

/*
 * The wiring this asserts is the one that fails silently in production: the
 * package resolves and its components mount from source. It does NOT prove the
 * @source line in style.css is right — only a real build can, because a missing
 * @source produces unstyled markup and no error. `npm run build` is that check.
 */
describe('design system wiring', () => {
  it('mounts a primitive from the package and renders the label it was given', () => {
    const wrapper = mount(Button, { slots: { default: 'Kontakt' } })

    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.text()).toBe('Kontakt')
  })

  it('carries no words of its own: an empty primitive renders empty', () => {
    const wrapper = mount(Button)

    expect(wrapper.text()).toBe('')
  })
})
