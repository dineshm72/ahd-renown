/**
 * Developer tool used by .github/workflows/release.yml when a GitHub release is published. Not part of the module.
 *
 *   node tools/release.mjs check <tag>     Check that module.json (version and download URL) and CHANGELOG.md were
 *                                          prepared for the release.
 *   node tools/release.mjs prepare <tag>   Write the release's version and download URLs into module.json.
 *   node tools/release.mjs publish <tag>   Register the release with Foundry's package directory. Needs the
 *                                          FOUNDRY_RELEASE_TOKEN environment variable; FOUNDRY_DRY_RUN=true only
 *                                          validates the request.
 *
 * The repository ("owner/name") comes from the GITHUB_REPOSITORY environment variable, which GitHub Actions sets.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/** Release tags look like v1.2.3. */
const TAG_PATTERN = /^v(\d+\.\d+\.\d+)$/;

/** Repository names look like owner/name. */
const REPOSITORY_PATTERN = /^[\w.-]+\/[\w.-]+$/;

/** Name of the zip attached to each release; must match the workflow. */
export const ZIP_NAME = "ahd-renown.zip";

/** Foundry's Package Release API. */
const FOUNDRY_RELEASE_URL = "https://foundryvtt.com/_api/packages/release_version/";

const MANIFEST_PATH = fileURLToPath(new URL("../module.json", import.meta.url));
const CHANGELOG_PATH = fileURLToPath(new URL("../CHANGELOG.md", import.meta.url));

/**
 * @param {string} text
 * @returns {string}  The text with regular expression syntax escaped.
 */
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Whether a changelog has a section for a version: a "## 1.2.3" heading, optionally followed by a title.
 * @param {string} changelog   The contents of CHANGELOG.md.
 * @param {string} version
 * @returns {boolean}
 */
export function hasChangelogSection(changelog, version) {
  return new RegExp(`^##[ \\t]+${escapeRegExp(version)}(?:[ \\t].*)?\\r?$`, "m").test(String(changelog));
}

/**
 * Check that the repository was prepared for a release: module.json's version and download URL, and a CHANGELOG.md
 * section, all match the tag. The download URL must match the one the release stamps, because Foundry rewrites an
 * installed module.json (here, the symlinked repository copy) whose metadata differs from a released manifest of the
 * same version. Every problem found is reported together.
 * @param {string} tag
 * @param {{manifest: object, changelog: string, repository: string}} release  The current module.json and
 *   CHANGELOG.md, and the repository ("owner/name") the release is published from.
 * @throws {Error}  If the tag or repository is malformed, or the files don't match the tag.
 */
export function checkRelease(tag, { manifest, changelog, repository }) {
  const version = versionFromTag(tag);
  const { download } = releaseUrls(repository, tag);
  const problems = [];
  if ( manifest?.version !== version ) {
    problems.push(`module.json version is ${manifest?.version} but the tag is ${tag}. Merge a release commit that `
      + `sets "version": "${version}" before publishing.`);
  }
  if ( manifest?.download !== download ) {
    problems.push(`module.json download is ${manifest?.download} but the release's zip is ${download}. Merge a `
      + "release commit that sets it before publishing.");
  }
  if ( !hasChangelogSection(changelog, version) ) {
    problems.push(`CHANGELOG.md has no "## ${version}" section. Merge a release commit that renames "## Unreleased" `
      + `to "## ${version}" before publishing.`);
  }
  if ( problems.length ) throw new Error(`Release ${tag} is not ready:\n- ${problems.join("\n- ")}`);
}

/**
 * @param {string} tag
 * @returns {string}  The version the tag names.
 */
export function versionFromTag(tag) {
  const match = TAG_PATTERN.exec(String(tag));
  if ( !match ) throw new Error(`Release tag "${tag}" must look like v1.2.3`);
  return match[1];
}

/**
 * @param {string} repository
 * @param {string} tag
 * @returns {{latestManifest: string, releaseManifest: string, download: string, notes: string}}
 */
export function releaseUrls(repository, tag) {
  if ( !REPOSITORY_PATTERN.test(String(repository)) ) throw new Error(`Repository "${repository}" must look like owner/name`);
  const base = `https://github.com/${repository}/releases`;
  return {
    latestManifest: `${base}/latest/download/module.json`,
    releaseManifest: `${base}/download/${tag}/module.json`,
    download: `${base}/download/${tag}/${ZIP_NAME}`,
    notes: `${base}/tag/${tag}`
  };
}

/**
 * Serialize a module.json exactly as Foundry saves an installed package's manifest: two-space JSON with no final
 * newline. The repository's module.json uses the same form, so when Foundry installs a release into the symlinked
 * repository copy, or rewrites it after an install, the file's bytes do not change.
 * @param {object} manifest
 * @returns {string}
 */
export function serializeManifest(manifest) {
  return JSON.stringify(manifest, null, 2);
}

/**
 * The module.json to attach to a release: the release's version, the manifest URL that always points at the latest
 * release (so Foundry can find updates), and the download URL of this release's zip.
 * @param {object} manifest   The current module.json.
 * @param {{repository: string, tag: string}} release
 * @returns {object}
 */
export function prepareManifest(manifest, { repository, tag }) {
  const urls = releaseUrls(repository, tag);
  return { ...manifest, version: versionFromTag(tag), manifest: urls.latestManifest, download: urls.download };
}

/**
 * The request body for Foundry's Package Release API. Foundry needs a manifest URL specific to this release.
 * @param {object} manifest   The release's module.json.
 * @param {{repository: string, tag: string, dryRun: boolean}} release
 * @returns {object}
 */
export function foundryReleaseRequest(manifest, { repository, tag, dryRun }) {
  const urls = releaseUrls(repository, tag);
  const { minimum, verified, maximum } = manifest.compatibility ?? {};
  if ( !minimum || !verified ) throw new Error("module.json needs compatibility.minimum and compatibility.verified");
  const compatibility = { minimum, verified };
  if ( maximum ) compatibility.maximum = maximum;
  return {
    id: manifest.id,
    "dry-run": Boolean(dryRun),
    release: { version: versionFromTag(tag), manifest: urls.releaseManifest, notes: urls.notes, compatibility }
  };
}

/* -------------------------------------------- */

/**
 * @param {string} command
 * @param {string} tag
 */
async function main(command, tag) {
  const repository = process.env.GITHUB_REPOSITORY;
  const manifest = JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
  if ( command === "check" ) {
    checkRelease(tag, { manifest, changelog: await readFile(CHANGELOG_PATH, "utf8"), repository });
    console.log(`module.json and CHANGELOG.md are ready for ${tag}`);
    return;
  }
  if ( command === "prepare" ) {
    await writeFile(MANIFEST_PATH, serializeManifest(prepareManifest(manifest, { repository, tag })));
    console.log(`Prepared module.json for ${tag}`);
    return;
  }
  if ( command === "publish" ) {
    const token = process.env.FOUNDRY_RELEASE_TOKEN;
    if ( !token ) {
      console.log("FOUNDRY_RELEASE_TOKEN is not set; skipping Foundry release.");
      return;
    }
    const body = foundryReleaseRequest(manifest, { repository, tag, dryRun: process.env.FOUNDRY_DRY_RUN === "true" });
    const response = await fetch(FOUNDRY_RELEASE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token },
      body: JSON.stringify(body)
    });
    const text = await response.text();
    if ( !response.ok ) throw new Error(`Foundry release failed (${response.status}): ${text}`);
    console.log(`Foundry release ${body["dry-run"] ? "dry run " : ""}succeeded: ${text}`);
    return;
  }
  throw new Error(`Unknown command "${command}"; use check, prepare or publish`);
}

if ( process.argv[1] && (fileURLToPath(import.meta.url) === process.argv[1]) ) {
  main(process.argv[2], process.argv[3]).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
