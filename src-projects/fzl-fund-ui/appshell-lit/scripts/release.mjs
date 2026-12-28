#!/usr/bin/env node
/**
 * Semantic Release automation CLI for FZL AppShell and consumer apps.
 *
 * Usage:
 *   appshell-release <patch|minor|major|vX.Y.Z> [options]
 *
 * Options:
 *   --dry-run                    Preview the next version and git operations without writing
 *   --push                       Push source branch, release branches, and tag to remote
 *   --no-tag                     Skip creating the annotated vX.Y.Z git tag
 *   --no-branch                  Skip updating the rolling release branch
 *   --version-branch             Also create/update a versioned branch (e.g. release-0.2.0)
 *   --version-branch-prefix <p>  Prefix for the versioned branch (default: release-)
 *   --no-changelog               Skip updating CHANGELOG.md
 *   --notes-file <path>          Write generated release notes markdown to a file
 *   --sync-workspaces            Also bump version across npm workspace package.json files
 *   --github-output              Write resolved metadata to $GITHUB_OUTPUT (when set)
 *   --allow-dirty                Allow running with uncommitted local changes
 *   --branch <name>              Rolling stable release branch name (default: release)
 *   --source <name>              Source development branch (default: current branch)
 *   --remote <name>              Git remote name (default: origin)
 *   --cwd <dir>                  Target repository directory (default: process.cwd())
 *   --help, -h                   Show this help message
 */

import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)$/

/** Parses a strict X.Y.Z or vX.Y.Z string into numeric parts. */
export function parseSemver(input) {
  const raw = String(input ?? '').trim()
  const match = SEMVER_RE.exec(raw)
  if (!match) {
    throw new Error(`Invalid semantic version "${input}". Expected X.Y.Z or patch|minor|major.`)
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  }
}

/** Formats numeric SemVer parts as X.Y.Z. */
export function formatSemver({ major, minor, patch }) {
  return `${major}.${minor}.${patch}`
}

/** Compares two SemVer strings numerically (-1, 0, 1). */
export function compareSemver(a, b) {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1
  return 0
}

/** Returns the higher of two SemVer strings (normalized without leading 'v'). */
export function maxSemver(a, b) {
  return compareSemver(a, b) >= 0 ? formatSemver(parseSemver(a)) : formatSemver(parseSemver(b))
}

/** Computes the next semantic version from current version and bump specifier. */
export function bumpSemver(current, bump, { allowSame = false } = {}) {
  const cur = parseSemver(current)
  const spec = String(bump ?? '').trim().toLowerCase()

  if (spec === 'major') return formatSemver({ major: cur.major + 1, minor: 0, patch: 0 })
  if (spec === 'minor') return formatSemver({ major: cur.major, minor: cur.minor + 1, patch: 0 })
  if (spec === 'patch') return formatSemver({ major: cur.major, minor: cur.minor, patch: cur.patch + 1 })

  const explicit = formatSemver(parseSemver(bump))
  const cmp = compareSemver(explicit, formatSemver(cur))
  if (cmp < 0 || (cmp === 0 && !allowSame)) {
    throw new Error(`Target version ${explicit} must be greater than current version ${formatSemver(cur)}.`)
  }
  return explicit
}

/** Finds the highest strict vX.Y.Z tag from a list of git tag names. */
export function extractLatestTagSemver(tags = []) {
  let latest = null
  for (const tag of tags) {
    const trimmed = String(tag ?? '').trim()
    if (!SEMVER_RE.test(trimmed)) continue
    const normalized = formatSemver(parseSemver(trimmed))
    if (!latest || compareSemver(normalized, latest.version) > 0) {
      latest = { tag: trimmed, version: normalized }
    }
  }
  return latest
}

/** Resolves current baseline and next semantic version from package.json and git tags. */
export function resolveNextVersion({ packageVersion, gitTags = [], bump, allowSame = false }) {
  const pkgNormalized = formatSemver(parseSemver(packageVersion || '0.0.0'))
  const latestTagInfo = extractLatestTagSemver(gitTags)
  const baseVersion = latestTagInfo ? maxSemver(pkgNormalized, latestTagInfo.version) : pkgNormalized
  const nextVersion = bumpSemver(baseVersion, bump, { allowSame })

  return {
    packageVersion: pkgNormalized,
    latestTag: latestTagInfo?.tag ?? null,
    baseVersion,
    nextVersion,
    tagName: `v${nextVersion}`,
  }
}

/** Formats commits into a grouped Markdown changelog section. */
export function buildChangelogSection({ version, dateIso, commits = [] }) {
  const cleanCommits = commits.map((c) => String(c).trim()).filter(Boolean)
  const features = []
  const fixes = []
  const others = []

  for (const line of cleanCommits) {
    if (/^feat(\([^)]+\))?!?:/i.test(line)) features.push(line)
    else if (/^fix(\([^)]+\))?!?:/i.test(line)) fixes.push(line)
    else others.push(line)
  }

  const lines = [`## v${version} (${dateIso})`, '']
  if (features.length) {
    lines.push('### Features', ...features.map((c) => `- ${c}`), '')
  }
  if (fixes.length) {
    lines.push('### Fixes', ...fixes.map((c) => `- ${c}`), '')
  }
  if (others.length) {
    lines.push('### Other Changes', ...others.map((c) => `- ${c}`), '')
  }
  if (!cleanCommits.length) {
    lines.push('- Release maintenance build.', '')
  }
  return lines.join('\n')
}

function runGit(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch (err) {
    const stderr = err?.stderr?.toString?.().trim()
    throw new Error(stderr ? `git ${args[0]} failed: ${stderr}` : err.message)
  }
}

function parseCliArgs(argv) {
  const opts = {
    bump: '',
    dryRun: false,
    push: false,
    createTag: true,
    updateBranch: true,
    createVersionBranch: false,
    versionBranchPrefix: 'release-',
    updateChangelog: true,
    notesFile: '',
    syncWorkspaces: false,
    githubOutput: false,
    allowDirty: false,
    allowSame: false,
    releaseBranch: 'release',
    sourceBranch: '',
    remote: 'origin',
    cwd: process.cwd(),
    help: false,
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') opts.help = true
    else if (arg === '--dry-run') opts.dryRun = true
    else if (arg === '--push') opts.push = true
    else if (arg === '--no-push') opts.push = false
    else if (arg === '--no-tag') opts.createTag = false
    else if (arg === '--no-branch') opts.updateBranch = false
    else if (arg === '--version-branch') opts.createVersionBranch = true
    else if (arg === '--no-version-branch') opts.createVersionBranch = false
    else if (arg === '--version-branch-prefix' && argv[i + 1]) {
      opts.versionBranchPrefix = argv[++i]
    }
    else if (arg === '--no-changelog') opts.updateChangelog = false
    else if (arg === '--notes-file' && argv[i + 1]) opts.notesFile = resolve(argv[++i])
    else if (arg === '--sync-workspaces') opts.syncWorkspaces = true
    else if (arg === '--github-output') opts.githubOutput = true
    else if (arg === '--allow-dirty') opts.allowDirty = true
    else if (arg === '--allow-same') opts.allowSame = true
    else if (arg === '--branch' && argv[i + 1]) opts.releaseBranch = argv[++i]
    else if (arg === '--source' && argv[i + 1]) opts.sourceBranch = argv[++i]
    else if (arg === '--remote' && argv[i + 1]) opts.remote = argv[++i]
    else if (arg === '--cwd' && argv[i + 1]) opts.cwd = resolve(argv[++i])
    else if (!arg.startsWith('-') && !opts.bump) opts.bump = arg
    else throw new Error(`Unknown or incomplete option: ${arg}`)
  }
  return opts
}

function resolveWorkspacePackageFiles(cwd, rootPkg) {
  const patterns = Array.isArray(rootPkg.workspaces) ? rootPkg.workspaces : []
  const files = []
  for (const pat of patterns) {
    if (pat.endsWith('/*')) {
      const parent = join(cwd, pat.slice(0, -2))
      if (!existsSync(parent)) continue
      for (const entry of readdirSync(parent, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        const candidate = join(parent, entry.name, 'package.json')
        if (existsSync(candidate)) files.push(candidate)
      }
    } else {
      const candidate = join(cwd, pat, 'package.json')
      if (existsSync(candidate)) files.push(candidate)
    }
  }
  return files
}

function writeJsonVersion(filePath, nextVersion, { isLockfile = false, workspaceDirs = [] } = {}) {
  const content = readFileSync(filePath, 'utf-8')
  const json = JSON.parse(content)
  json.version = nextVersion
  if (isLockfile && json.packages) {
    if (json.packages['']) {
      json.packages[''].version = nextVersion
    }
    for (const dir of workspaceDirs) {
      if (json.packages[dir]) {
        json.packages[dir].version = nextVersion
      }
    }
  }
  writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`, 'utf-8')
}

function prependChangelogFile(cwd, section) {
  const changelogPath = join(cwd, 'CHANGELOG.md')
  const header = '# Changelog\n\nAll notable changes to this project will be documented in this file.\n\n'
  if (!existsSync(changelogPath)) {
    writeFileSync(changelogPath, `${header}${section}`, 'utf-8')
    return changelogPath
  }
  const existing = readFileSync(changelogPath, 'utf-8')
  const stripped = existing.replace(/^# Changelog[\s\S]*?(?=\n## |$)/, '')
  const body = stripped.trimStart()
  writeFileSync(changelogPath, `${header}${section}${body ? `\n${body}` : ''}`, 'utf-8')
  return changelogPath
}

function writeGithubOutput(result) {
  const outputPath = process.env.GITHUB_OUTPUT
  if (!outputPath) return
  const lines = [
    `version=${result.nextVersion}`,
    `base_version=${result.baseVersion}`,
    `tag=${result.tagName}`,
    `source_branch=${result.sourceBranch}`,
    `release_branch=${result.updateBranch === false ? '' : result.releaseBranch}`,
    `version_branch=${result.versionBranch || ''}`,
  ]
  appendFileSync(outputPath, `${lines.join('\n')}\n`, 'utf-8')
}

function getCommitsSinceTag(cwd, latestTag) {
  try {
    const range = latestTag ? `${latestTag}..HEAD` : 'HEAD'
    const raw = runGit(cwd, ['log', range, '--no-merges', '--pretty=format:%s'])
    return raw ? raw.split('\n') : []
  } catch {
    return []
  }
}

/** Runs the full semantic release flow for a repository directory. */
export function runRelease(argv = []) {
  const opts = parseCliArgs(argv)
  if (opts.help) {
    return { help: true }
  }
  if (!opts.bump) {
    throw new Error('Missing release bump argument. Expected: patch | minor | major | vX.Y.Z')
  }

  const cwd = opts.cwd
  const pkgPath = join(cwd, 'package.json')
  if (!existsSync(pkgPath)) {
    throw new Error(`package.json not found in ${cwd}`)
  }

  if (!opts.dryRun && !opts.allowDirty) {
    const dirty = runGit(cwd, ['status', '--porcelain'])
    if (dirty) {
      throw new Error('Working tree has uncommitted changes. Commit or stash them, or pass --allow-dirty.')
    }
  }

  const rootPkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
  const sourceBranch = opts.sourceBranch || runGit(cwd, ['rev-parse', '--abbrev-ref', 'HEAD'])
  if (sourceBranch === 'HEAD') {
    throw new Error('Cannot release from detached HEAD. Checkout a branch or pass --source <branch>.')
  }

  const tagsRaw = runGit(cwd, ['tag', '-l', 'v*'])
  const gitTags = tagsRaw ? tagsRaw.split('\n') : []
  const resolution = resolveNextVersion({
    packageVersion: rootPkg.version,
    gitTags,
    bump: opts.bump,
    allowSame: opts.allowSame,
  })

  const commits = getCommitsSinceTag(cwd, resolution.latestTag)
  const dateIso = new Date().toISOString().slice(0, 10)
  const changelogSection = buildChangelogSection({
    version: resolution.nextVersion,
    dateIso,
    commits,
  })

  const filesToTouch = [pkgPath]
  const lockPath = join(cwd, 'package-lock.json')
  if (existsSync(lockPath)) filesToTouch.push(lockPath)
  const cleanCwd = cwd.endsWith('/') ? cwd : `${cwd}/`
  const wsFiles = opts.syncWorkspaces ? resolveWorkspacePackageFiles(cwd, rootPkg) : []
  const wsDirs = wsFiles.map((f) => {
    const rel = f.startsWith(cleanCwd) ? f.slice(cleanCwd.length) : f
    return rel.replace(/\/package\.json$/, '').replace(/^package\.json$/, '')
  }).filter(Boolean)
  filesToTouch.push(...wsFiles)
  if (opts.updateChangelog) filesToTouch.push(join(cwd, 'CHANGELOG.md'))

  const versionBranch = opts.createVersionBranch
    ? `${opts.versionBranchPrefix}${resolution.nextVersion}`
    : null

  if (opts.notesFile) {
    mkdirSync(dirname(opts.notesFile), { recursive: true })
    writeFileSync(opts.notesFile, changelogSection, 'utf-8')
  }

  if (opts.dryRun) {
    const dryResult = {
      ...resolution,
      dryRun: true,
      sourceBranch,
      updateBranch: opts.updateBranch,
      releaseBranch: opts.releaseBranch,
      versionBranch,
      commitsCount: commits.length,
      files: filesToTouch,
      changelogPreview: changelogSection,
    }
    if (opts.githubOutput) writeGithubOutput(dryResult)
    return dryResult
  }

  writeJsonVersion(pkgPath, resolution.nextVersion)
  if (existsSync(lockPath)) writeJsonVersion(lockPath, resolution.nextVersion, { isLockfile: true, workspaceDirs: wsDirs })
  for (const wsFile of wsFiles) {
    writeJsonVersion(wsFile, resolution.nextVersion)
  }
  if (opts.updateChangelog) {
    prependChangelogFile(cwd, changelogSection)
  }

  const relFiles = filesToTouch.map((f) => (f.startsWith(cleanCwd) ? f.slice(cleanCwd.length) : f))
  runGit(cwd, ['add', ...relFiles])
  runGit(cwd, ['commit', '-m', `chore(release): ${resolution.tagName}`])

  if (opts.updateBranch && opts.releaseBranch && opts.releaseBranch !== sourceBranch) {
    runGit(cwd, ['branch', '-f', opts.releaseBranch, 'HEAD'])
  }

  if (versionBranch && versionBranch !== sourceBranch) {
    runGit(cwd, ['branch', '-f', versionBranch, 'HEAD'])
  }

  if (opts.createTag) {
    runGit(cwd, ['tag', '-a', resolution.tagName, '-m', `Release ${resolution.tagName}`])
  }

  if (opts.push) {
    const refs = new Set([sourceBranch])
    if (opts.updateBranch && opts.releaseBranch) refs.add(opts.releaseBranch)
    if (versionBranch) refs.add(versionBranch)
    if (opts.createTag) refs.add(`refs/tags/${resolution.tagName}`)
    runGit(cwd, ['push', opts.remote, ...refs])
  }

  const result = {
    ...resolution,
    dryRun: false,
    pushed: opts.push,
    sourceBranch,
    updateBranch: opts.updateBranch,
    releaseBranch: opts.releaseBranch,
    versionBranch,
    commitsCount: commits.length,
    files: relFiles,
  }
  if (opts.githubOutput) writeGithubOutput(result)
  return result
}

function isExecutedDirectly() {
  if (!process.argv[1]) return false
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
  } catch {
    return false
  }
}

if (isExecutedDirectly()) {
  try {
    const result = runRelease(process.argv.slice(2))
    if (result.help) {
      console.log(`Usage: appshell-release <patch|minor|major|vX.Y.Z> [--dry-run] [--push] [--sync-workspaces] [--branch release] [--source main]`)
      process.exit(0)
    }
    console.log(JSON.stringify(result, null, 2))
  } catch (err) {
    console.error(`[appshell-release] ${err.message}`)
    process.exit(1)
  }
}
