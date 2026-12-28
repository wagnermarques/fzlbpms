#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REQUIRED_LOCALES = ['pt-BR', 'en-US', 'es-ES']
const BASE_LOCALE = 'pt-BR'

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function flattenCatalog(obj, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (isPlainObject(value)) {
      flattenCatalog(value, fullKey, out)
    } else {
      out.set(fullKey, value)
    }
  }
  return out
}

function extractPlaceholders(str) {
  if (typeof str !== 'string') return []
  const matches = [...str.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1])
  return [...new Set(matches)].sort()
}

function checkGroup(groupName, catalogsByLocale) {
  const errors = []
  const flattened = new Map()

  for (const locale of REQUIRED_LOCALES) {
    const catalog = catalogsByLocale[locale]
    if (!isPlainObject(catalog)) {
      errors.push(`[${groupName}] Missing catalog for locale "${locale}"`)
      continue
    }
    const entries = flattenCatalog(catalog)
    flattened.set(locale, entries)
    for (const [key, value] of entries) {
      if (typeof value !== 'string' || value.trim().length === 0) {
        errors.push(`[${groupName}] Empty or non-string value in ${locale} at "${key}"`)
      }
    }
  }

  const baseEntries = flattened.get(BASE_LOCALE)
  if (!baseEntries) return { errors, keyCount: 0 }

  for (const locale of REQUIRED_LOCALES) {
    if (locale === BASE_LOCALE) continue
    const entries = flattened.get(locale)
    if (!entries) continue

    for (const [key, baseVal] of baseEntries) {
      if (!entries.has(key)) {
        errors.push(`[${groupName}] Missing key in ${locale}: "${key}"`)
        continue
      }
      const targetVal = entries.get(key)
      const baseVars = extractPlaceholders(baseVal)
      const targetVars = extractPlaceholders(targetVal)
      if (baseVars.join(',') !== targetVars.join(',')) {
        errors.push(
          `[${groupName}] Placeholder mismatch for "${key}" in ${locale}: expected [${baseVars.join(', ')}], got [${targetVars.join(', ')}]`,
        )
      }
    }

    for (const key of entries.keys()) {
      if (!baseEntries.has(key)) {
        errors.push(`[${groupName}] Extra key in ${locale} not present in ${BASE_LOCALE}: "${key}"`)
      }
    }
  }

  return { errors, keyCount: baseEntries.size }
}

async function main() {
  const allErrors = []
  let totalKeys = 0

  const shellCatalogs = {}
  for (const locale of REQUIRED_LOCALES) {
    const fileUrl = pathToFileURL(path.join(ROOT_DIR, 'appshell-lit/src/locales', `${locale}.js`)).href
    const mod = await import(fileUrl)
    shellCatalogs[locale] = mod.default
  }

  const shellResult = checkGroup('appshell-lit/src/locales', shellCatalogs)
  allErrors.push(...shellResult.errors)
  totalKeys += shellResult.keyCount

  const demoLocalesPath = path.join(ROOT_DIR, 'appshell-lit/demo/locales.js')
  if (fs.existsSync(demoLocalesPath)) {
    const demoMod = await import(pathToFileURL(demoLocalesPath).href)
    const demoCatalogs = demoMod.demoCatalogs ?? demoMod.default
    const demoResult = checkGroup('appshell-lit/demo/locales.js', demoCatalogs)
    allErrors.push(...demoResult.errors)
    totalKeys += demoResult.keyCount
  }

  if (allErrors.length > 0) {
    console.error(`[i18n:check] Found ${allErrors.length} error(s):`)
    for (const err of allErrors) {
      console.error(`  - ${err}`)
    }
    process.exit(1)
  }

  console.log(`[i18n:check] OK: ${totalKeys} translation keys verified across ${REQUIRED_LOCALES.join(', ')}.`)
}

main().catch((err) => {
  console.error('[i18n:check] Fatal error:', err)
  process.exit(1)
})
