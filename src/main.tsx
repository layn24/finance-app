import './fonts.css'
import './index.css'

import { renderBootError } from './app/bootError'
import { startUpdates } from './app/updates'
import { initTheme } from './lib/theme'

initTheme()
// Before loading the app: even a build that crashes on load can receive the fixed version.
startUpdates()

const root = document.getElementById('root')
if (!root) throw new Error('#root not found')

import('./app/boot')
  .then(({ mount }) => mount(root))
  .catch((error: unknown) => {
    console.error(error)
    renderBootError(root)
  })
