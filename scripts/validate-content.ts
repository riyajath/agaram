import fs from 'node:fs';
import path from 'node:path';
import type {
  FleetVehicle,
  GalleryEntry,
  SiteSettings,
} from '../src/lib/content';
import {
  findForbiddenLicenceWords,
  findPlaceholders,
  validateClaimProofs,
  validateFleetVehicles,
  validateGalleryEntries,
  validateServicesAndDistricts,
  type GuardError,
} from '../src/lib/guards';

interface ParsedContentJson {
  relPath: string;
  parsed: unknown;
}

function toRepoRelativePath(rootDir: string, absolutePath: string): string {
  return path.relative(rootDir, absolutePath).split(path.sep).join('/');
}

function listFilesRecursive(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  const results: string[] = [];
  const entries = fs
    .readdirSync(dirPath, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }

  return results;
}

function listDirectJsonFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => path.join(dirPath, entry.name))
    .sort((a, b) => a.localeCompare(b));
}

function readJsonFile<T>(absolutePath: string): T {
  const raw = fs.readFileSync(absolutePath, 'utf8');
  return JSON.parse(raw) as T;
}

function isHiddenRecord(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    'hidden' in value &&
    (value as { hidden?: unknown }).hidden === true
  );
}

function main(): void {
  const rootDir = process.cwd();
  const deployEnv = (process.env.DEPLOY_ENV ?? 'development')
    .trim()
    .toLowerCase();

  const contentDir = path.join(rootDir, 'content');
  const srcDir = path.join(rootDir, 'src');
  const settings = readJsonFile<SiteSettings>(path.join(contentDir, 'site-settings.json'));
  const errors: GuardError[] = [];

  const allContentJsonPaths = listFilesRecursive(contentDir).filter((filePath) =>
    filePath.endsWith('.json'),
  );
  allContentJsonPaths.sort((a, b) => {
    const relA = toRepoRelativePath(rootDir, a);
    const relB = toRepoRelativePath(rootDir, b);
    if (relA === 'content/site-settings.json') return -1;
    if (relB === 'content/site-settings.json') return 1;
    return relA.localeCompare(relB);
  });

  const parsedContentFiles: ParsedContentJson[] = allContentJsonPaths.map(
    (absPath) => ({
      relPath: toRepoRelativePath(rootDir, absPath),
      parsed: readJsonFile<unknown>(absPath),
    }),
  );

  // Rule 1: Production Placeholder Guard
  if (deployEnv === 'production') {
    for (const { relPath, parsed } of parsedContentFiles) {
      const isFleetOrGalleryEntry =
        /^content\/(fleet|gallery)\/[^/]+\.json$/.test(relPath);
      if (isFleetOrGalleryEntry && isHiddenRecord(parsed)) {
        continue;
      }
      errors.push(...findPlaceholders(parsed, relPath));
    }
  }

  // Rule 2: Claim Proof Guard
  errors.push(...validateClaimProofs(settings));

  // Rule 3: Licence Word Guard
  const hasPublishedLicence = settings.licences.some(
    (licence) => licence.showOnSite === true,
  );
  if (!hasPublishedLicence) {
    for (const { relPath, parsed } of parsedContentFiles) {
      if (isHiddenRecord(parsed)) {
        continue;
      }
      errors.push(
        ...findForbiddenLicenceWords(
          JSON.stringify(parsed),
          relPath,
          hasPublishedLicence,
        ),
      );
    }

    const sourceFiles = listFilesRecursive(srcDir).filter((absPath) => {
      const relPath = toRepoRelativePath(rootDir, absPath);
      if (!/\.(astro|tsx?)$/.test(relPath)) {
        return false;
      }
      if (relPath === 'src/lib/guards.ts') {
        return false;
      }
      if (relPath.startsWith('src/pages/keystatic/')) {
        return false;
      }
      return true;
    });

    for (const absPath of sourceFiles) {
      const relPath = toRepoRelativePath(rootDir, absPath);
      const sourceText = fs.readFileSync(absPath, 'utf8');
      errors.push(
        ...findForbiddenLicenceWords(sourceText, relPath, hasPublishedLicence),
      );
    }
  }

  // Rule 4: Gallery Integrity Guard
  const galleryEntries: Array<{ filePath: string; entry: GalleryEntry }> =
    listDirectJsonFiles(path.join(contentDir, 'gallery')).map((absPath) => ({
      filePath: toRepoRelativePath(rootDir, absPath),
      entry: readJsonFile<GalleryEntry>(absPath),
    }));

  const getFileSize = (src: string): number | null => {
    try {
      const resolvedPath = path.resolve(rootDir, src);
      const stat = fs.statSync(resolvedPath);
      return stat.isFile() ? stat.size : null;
    } catch {
      return null;
    }
  };

  errors.push(...validateGalleryEntries(galleryEntries, getFileSize));

  // Rule 5: Fleet Integrity Guard
  const fleetEntries: Array<{ filePath: string; entry: FleetVehicle }> =
    listDirectJsonFiles(path.join(contentDir, 'fleet')).map((absPath) => ({
      filePath: toRepoRelativePath(rootDir, absPath),
      entry: readJsonFile<FleetVehicle>(absPath),
    }));

  errors.push(...validateFleetVehicles(fleetEntries));

  // Rule 6: Service & District Integrity
  const serviceSlugs = listDirectJsonFiles(path.join(contentDir, 'services')).map(
    (absPath) => path.basename(absPath, '.json'),
  );

  errors.push(...validateServicesAndDistricts(serviceSlugs, settings));

  if (errors.length > 0) {
    for (const error of errors) {
      const fieldPart = error.field ? ` (${error.field})` : '';
      console.error(
        `ERROR [${error.rule}] ${error.filePath}${fieldPart}: ${error.message}`,
      );
    }
    console.error(
      `\nContent validation failed: ${errors.length} ${errors.length === 1 ? 'error' : 'errors'} found (DEPLOY_ENV=${deployEnv}).`,
    );
    process.exit(1);
  }

  const fleetPublishedCount = fleetEntries.filter(
    (item) => item.entry.hidden !== true,
  ).length;
  const galleryPublishedCount = galleryEntries.filter(
    (item) => item.entry.hidden !== true,
  ).length;
  const districtsCount = settings.districtsServed
    .map((district) => district.trim())
    .filter((district) => district.length > 0).length;

  console.log(
    `Content validation passed (DEPLOY_ENV=${deployEnv}) — ` +
      `services: ${serviceSlugs.length}, ` +
      `fleet: ${fleetPublishedCount}/${fleetEntries.length} published, ` +
      `gallery: ${galleryPublishedCount}/${galleryEntries.length} published, ` +
      `districts: ${districtsCount}.`,
  );
  process.exit(0);
}

try {
  main();
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`ERROR [fatal] scripts/validate-content.ts: ${message}`);
  process.exit(1);
}
