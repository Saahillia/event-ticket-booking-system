import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('communicates the product direction and current foundation status', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', {
        name: 'Great events start with a good plan.',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Project foundation')).toBeInTheDocument()
  })
})
