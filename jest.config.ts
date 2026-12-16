import type { Config } from 'jest'
import nextJest from 'next/jest.js'

const createJestConfig = nextJest({ dir: './' })

// Desde o Next 16.5 o tipo aceito por next/jest só cobre opções de projeto;
// as opções globais (coverageProvider) entram depois de resolver a config do Next.
const projectConfig = createJestConfig({
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
})

export default async function config(): Promise<Config> {
  return { ...((await projectConfig()) as Config), coverageProvider: 'v8' }
}
