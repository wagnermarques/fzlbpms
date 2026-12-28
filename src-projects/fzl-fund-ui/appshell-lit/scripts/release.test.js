import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  buildChangelogSection,
  bumpSemver,
  compareSemver,
  extractLatestTagSemver,
  parseSemver,
  resolveNextVersion,
  runRelease,
} from './release.mjs'

const tempDirs = []

function makeTempGitRepo(initialVersion = '0.1.0') {
  const dir = mkdtempSync(join(tmpdir(), 'appshell-release-test-'))
  tempDirs.push(dir)
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf-8' })

  git('init', '-b', 'main')
  git('config', 'user.email', 'test@fzl.local')
  git('config', 'user.name', 'FZL Release Test')

  writeFileSync(
    join(dir, 'package.json'),
    `${JSON.stringify({ name: 'sample-app', version: initialVersion }, null, 2)}\n`,
    'utf-8',
  )
  writeFileSync(
    join(dir, 'package-lock.json'),
    `${JSON.stringify({ name: 'sample-app', version: initialVersion, packages: { '': { version: initialVersion } } }, null, 2)}\n`,
    'utf-8',
  )
  git('add', '.')
  git('commit', '-m', 'feat: initial scaffold')
  return { dir, git }
}

afterEach(() => {
  while (tempDirs.length) {
    rmSync(tempDirs.pop(), { recursive: true, force: true })
  }
})

describe('appshell-release SemVer helpers', () => {
  it('parses and compares strict semantic versions', () => {
    expect(parseSemver('v1.2.3')).toEqual({ major: 1, minor: 2, patch: 3 })
    expect(compareSemver('0.10.0', '0.2.9')).toBe(1)
    expect(compareSemver('v1.0.0', '1.0.0')).toBe(0)
    expect(() => parseSemver('1.0.0-alpha')).toThrow()
  })

  it('bumps patch, minor, major and explicit versions accurately', () => {
    expect(bumpSemver('0.1.0', 'patch')).toBe('0.1.1')
    expect(bumpSemver('0.1.5', 'minor')).toBe('0.2.0')
    expect(bumpSemver('0.2.5', 'major')).toBe('1.0.0')
    expect(bumpSemver('1.0.0', 'v1.4.0')).toBe('1.4.0')
    expect(() => bumpSemver('2.0.0', '1.9.0')).toThrow()
  })

  it('resolves next version using the highest of package.json and git v* tags', () => {
    const tags = ['v0.0.2-lergis-app', 'v0.1.0', 'v0.3.2', 'v0.2.9']
    expect(extractLatestTagSemver(tags)).toEqual({ tag: 'v0.3.2', version: '0.3.2' })
    const res = resolveNextVersion({ packageVersion: '0.1.0', gitTags: tags, bump: 'minor' })
    expect(res.baseVersion).toBe('0.3.2')
    expect(res.nextVersion).toBe('0.4.0')
    expect(res.tagName).toBe('v0.4.0')
  })

  it('formats grouped changelog entries from commit subjects', () => {
    const md = buildChangelogSection({
      version: '0.2.0',
      dateIso: '2026-12-17',
      commits: ['feat(ui): add dark mode', 'fix: prevent crash on mount', 'docs: update readme'],
    })
    expect(md).toContain('## v0.2.0 (2026-12-17)')
    expect(md).toContain('### Features\n- feat(ui): add dark mode')
    expect(md).toContain('### Fixes\n- fix: prevent crash on mount')
    expect(md).toContain('### Other Changes\n- docs: update readme')
  })
})

describe('appshell-release CLI integration', () => {
  it('supports dry-run without touching files or git state', () => {
    const { dir, git } = makeTempGitRepo('0.1.0')
    const out = runRelease(['minor', '--dry-run', '--cwd', dir])
    expect(out.dryRun).toBe(true)
    expect(out.nextVersion).toBe('0.2.0')
    expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf-8')).version).toBe('0.1.0')
    expect(git('tag', '-l')).toBe('')
  })

  it('bumps minor then major versions, updates lockfile, release branch and tags', () => {
    const { dir, git } = makeTempGitRepo('0.1.0')

    const minorRes = runRelease(['minor', '--cwd', dir])
    expect(minorRes.nextVersion).toBe('0.2.0')
    expect(minorRes.tagName).toBe('v0.2.0')
    expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf-8')).version).toBe('0.2.0')
    expect(JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf-8')).packages[''].version).toBe('0.2.0')
    expect(readFileSync(join(dir, 'CHANGELOG.md'), 'utf-8')).toContain('## v0.2.0')
    expect(git('tag', '-l').trim()).toBe('v0.2.0')
    expect(git('rev-parse', 'release').trim()).toBe(git('rev-parse', 'main').trim())

    const majorRes = runRelease(['major', '--cwd', dir])
    expect(majorRes.nextVersion).toBe('1.0.0')
    expect(git('tag', '-l').trim().split('\n')).toEqual(['v0.2.0', 'v1.0.0'])
  })

  it('creates versioned branches, updates workspace lockfile entries, avoids duplicate CHANGELOG headers, and writes notes file', () => {
    const { dir, git } = makeTempGitRepo('0.1.0')
    writeFileSync(
      join(dir, 'package.json'),
      `${JSON.stringify({ name: 'sample-monorepo', version: '0.1.0', workspaces: ['apps/*'] }, null, 2)}\n`,
      'utf-8',
    )
    execFileSync('mkdir', ['-p', join(dir, 'apps/web')])
    writeFileSync(
      join(dir, 'apps/web/package.json'),
      `${JSON.stringify({ name: '@sample/web', version: '0.1.0' }, null, 2)}\n`,
      'utf-8',
    )
    writeFileSync(
      join(dir, 'package-lock.json'),
      `${JSON.stringify(
        {
          name: 'sample-monorepo',
          version: '0.1.0',
          packages: {
            '': { version: '0.1.0' },
            'apps/web': { version: '0.1.0' },
          },
        },
        null,
        2,
      )}\n`,
      'utf-8',
    )
    writeFileSync(join(dir, 'CHANGELOG.md'), '# Changelog\n\nAll notable changes to this project will be documented in this file.\n', 'utf-8')
    git('add', '.')
    git('commit', '-m', 'chore: add workspace and changelog')

    const notesPath = join(dir, 'tmp/notes.md')
    const out = runRelease([
      'minor',
      '--sync-workspaces',
      '--version-branch',
      '--notes-file',
      notesPath,
      '--cwd',
      dir,
    ])

    expect(out.nextVersion).toBe('0.2.0')
    expect(out.versionBranch).toBe('release-0.2.0')
    expect(git('rev-parse', 'release-0.2.0').trim()).toBe(git('rev-parse', 'main').trim())
    expect(git('rev-parse', 'release').trim()).toBe(git('rev-parse', 'main').trim())
    expect(JSON.parse(readFileSync(join(dir, 'apps/web/package.json'), 'utf-8')).version).toBe('0.2.0')
    expect(JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf-8')).packages['apps/web'].version).toBe('0.2.0')

    const changelog = readFileSync(join(dir, 'CHANGELOG.md'), 'utf-8')
    expect(changelog.match(/^# Changelog$/gm)?.length).toBe(1)
    expect(readFileSync(notesPath, 'utf-8')).toContain('## v0.2.0')
  })
})
