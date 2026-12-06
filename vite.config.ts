import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { extname, join, resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';

const AUDIO_MIME: Record<string, string> = {
  '.flac': 'audio/flac',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
};

const MAX_WEB_BUNDLE_BYTES = 25 * 1024 * 1024; // 25 MB cap so huge lossless FLAC won't bloat online dist/

function scanMusicTracks(
  musicDir: string,
  forBuildBundle = false
): { filename: string; url: string; label: string; size: number }[] {
  if (!existsSync(musicDir)) return [];
  const allEntries = readdirSync(musicDir)
    .filter((name) => extname(name).toLowerCase() in AUDIO_MIME)
    .map((filename) => ({
      filename,
      ext: extname(filename).toLowerCase(),
      size: statSync(join(musicDir, filename)).size,
    }));

  // If a compact web-ready version (.m4a/.mp3/.aac/.ogg <= 25MB) exists, prioritize it!
  const compact = allEntries.filter(
    (e) => e.size <= MAX_WEB_BUNDLE_BYTES && e.ext !== '.flac' && e.ext !== '.wav'
  );
  const selected =
    compact.length > 0
      ? compact
      : forBuildBundle
        ? allEntries.filter((e) => e.size <= MAX_WEB_BUNDLE_BYTES)
        : allEntries;

  selected.sort((a, b) => {
    const score = (n: string) => (/圣诞结|merry.?christmas/i.test(n) ? 0 : 1);
    return score(a.filename) - score(b.filename) || a.size - b.size;
  });

  return selected.map(({ filename, size }) => {
    const rawBase = filename
      .replace(/\.[^.]+$/, '')
      .replace(/\[[^\]]*\]/g, '')
      .trim();
    // Friendly display title if downloaded filename is a platform media ID (e.g. C400001Li1SL0DNikX)
    const isOpaqueId = /^[A-Za-z0-9_-]{8,}$/.test(rawBase);
    const label = !rawBase || isOpaqueId ? '陈奕迅 · 圣诞结' : rawBase;
    return {
      filename,
      url: `./music/${encodeURIComponent(filename)}`,
      label,
      size,
    };
  });
}

function createMusicMiddleware(musicDir: string) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = (req.url || '').split('?')[0];
    if (!rawUrl.startsWith('/music/')) {
      next();
      return;
    }

    if (rawUrl === '/music/manifest.json') {
      const tracks = scanMusicTracks(musicDir);
      const body = JSON.stringify({ tracks });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(body);
      return;
    }

    const encodedName = rawUrl.slice('/music/'.length);
    let filename = '';
    try {
      filename = decodeURIComponent(encodedName);
    } catch {
      res.statusCode = 400;
      res.end('Bad Request');
      return;
    }

    // Prevent path traversal
    if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    const filePath = join(musicDir, filename);
    if (!existsSync(filePath)) {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }

    const stat = statSync(filePath);
    const totalSize = stat.size;
    const mime = AUDIO_MIME[extname(filename).toLowerCase()] || 'application/octet-stream';

    res.setHeader('Content-Type', mime);
    res.setHeader('Accept-Ranges', 'bytes');

    if (req.method === 'HEAD') {
      res.statusCode = 200;
      res.setHeader('Content-Length', totalSize);
      res.end();
      return;
    }

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
        if (start >= totalSize || start > end) {
          res.statusCode = 416;
          res.setHeader('Content-Range', `bytes */${totalSize}`);
          res.end();
          return;
        }
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
        res.setHeader('Content-Length', end - start + 1);
        createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }

    res.statusCode = 200;
    res.setHeader('Content-Length', totalSize);
    createReadStream(filePath).pipe(res);
  };
}

function localMusicDirPlugin(): Plugin {
  const musicDir = resolve(process.cwd(), 'music');
  return {
    name: 'local-music-dir',
    configureServer(server) {
      server.middlewares.use(createMusicMiddleware(musicDir));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createMusicMiddleware(musicDir));
    },
    closeBundle() {
      const tracks = scanMusicTracks(musicDir, true);
      if (tracks.length === 0) return;
      const outMusicDir = resolve(process.cwd(), 'dist', 'music');
      mkdirSync(outMusicDir, { recursive: true });
      for (const track of tracks) {
        copyFileSync(join(musicDir, track.filename), join(outMusicDir, track.filename));
      }
      writeFileSync(
        join(outMusicDir, 'manifest.json'),
        JSON.stringify({ tracks }, null, 2),
        'utf8'
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [localMusicDirPlugin()],
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});
