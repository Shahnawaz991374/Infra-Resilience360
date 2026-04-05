import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')
const guidanceRoot = path.join(rootDir, 'Disaster Dashboard UX Flow', 'view guidance')
const targetRoot = path.join(rootDir, 'public', 'assets', 'videos')

const args = process.argv.slice(2)
const force = args.includes('--force')

const toSlug = (value) => value.toLowerCase().replace(/\s+/g, '-')

const findVideoInput = (folderPath) => {
  const candidates = ['video.mp4', 'Video.mp4', 'video.webm', 'Video.webm', 'video.mov', 'Video.mov']
  for (const candidate of candidates) {
    const fullPath = path.join(folderPath, candidate)
    if (existsSync(fullPath)) {
      return fullPath
    }
  }
  return null
}

const hasFfmpeg = () => {
  const check = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' })
  return check.status === 0
}

const ensureDir = (dirPath) => {
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true })
  }
}

const transcodeToH264 = (inputPath, outputPath, profile = 'main') => {
  const profileArgs =
    profile === 'baseline'
      ? ['-profile:v', 'baseline', '-level', '3.1', '-b:a', '96k']
      : ['-profile:v', 'main', '-level', '3.1', '-b:a', '128k']

  const result = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      inputPath,
      '-movflags',
      '+faststart',
      '-vf',
      'scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v',
      'libx264',
      ...profileArgs,
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'medium',
      '-c:a',
      'aac',
      '-ac',
      '2',
      '-ar',
      '44100',
      outputPath
    ],
    { stdio: 'inherit' }
  )

  return result.status === 0
}

const run = () => {
  if (!existsSync(guidanceRoot)) {
    throw new Error(`Guidance root not found: ${guidanceRoot}`)
  }

  ensureDir(targetRoot)
  const folders = readdirSync(guidanceRoot).filter((name) => {
    const fullPath = path.join(guidanceRoot, name)
    return statSync(fullPath).isDirectory()
  })

  const ffmpegAvailable = hasFfmpeg()
  if (!ffmpegAvailable) {
    console.warn('ffmpeg not found in PATH. Copying source video only; H.264 conversion skipped.')
  }

  for (const folderName of folders) {
    const sourceDir = path.join(guidanceRoot, folderName)
    const sourceVideo = findVideoInput(sourceDir)
    if (!sourceVideo) {
      console.warn(`Skipping ${folderName}: no video file found.`)
      continue
    }

    const targetDir = path.join(targetRoot, toSlug(folderName))
    ensureDir(targetDir)

    const outputH264 = path.join(targetDir, 'video_h264.mp4')
    const outputBaseline = path.join(targetDir, 'video_baseline.mp4')
    const outputPrimary = path.join(targetDir, 'video.mp4')

    if (!force && existsSync(outputH264) && existsSync(outputBaseline) && existsSync(outputPrimary)) {
      console.log(`Skipping ${folderName}: prepared files already exist.`)
      continue
    }

    if (ffmpegAvailable) {
      const mainOk = transcodeToH264(sourceVideo, outputH264, 'main')
      const baselineOk = transcodeToH264(sourceVideo, outputBaseline, 'baseline')

      if (!mainOk && !baselineOk) {
        console.warn(`H.264 transcode failed for ${folderName}; copying source as fallback.`)
        copyFileSync(sourceVideo, outputPrimary)
        continue
      }

      if (mainOk) {
        copyFileSync(outputH264, outputPrimary)
      } else if (baselineOk) {
        copyFileSync(outputBaseline, outputPrimary)
      }

      console.log(`Prepared H.264 video for ${folderName}`)
    } else {
      copyFileSync(sourceVideo, outputPrimary)
      console.log(`Copied source video for ${folderName}`)
    }
  }

  console.log('Video preparation complete.')
}

run()
