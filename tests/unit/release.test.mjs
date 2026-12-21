import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  checkRelease, foundryReleaseRequest, hasChangelogSection, prepareManifest, releaseUrls, serializeManifest, versionFromTag,
  ZIP_NAME
} from "../../tools/release.mjs";

const REPOSITORY = "owner/ahd-renown";
const TAG = "v1.2.3";
const MANIFEST_TEXT = await readFile(new URL("../../module.json", import.meta.url), "utf8");
const MANIFEST = JSON.parse(MANIFEST_TEXT);

describe("release tool", () => {
  it("reads the version from a v1.2.3 tag and rejects other tags", () => {
    assert.equal(versionFromTag(TAG), "1.2.3");
    for ( const tag of ["1.2.3", "v1.2", "v1.2.3-beta", "", undefined] ) assert.throws(() => versionFromTag(tag), /must look like/);
  });

  it("rejects malformed repository names", () => {
    assert.throws(() => releaseUrls("not a repo", TAG), /must look like owner\/name/);
    assert.throws(() => releaseUrls(undefined, TAG), /must look like owner\/name/);
  });

  it("points module.json at the latest manifest and this release's zip", () => {
    const prepared = prepareManifest(MANIFEST, { repository: REPOSITORY, tag: TAG });
    assert.equal(prepared.version, "1.2.3");
    assert.equal(prepared.manifest, `https://github.com/${REPOSITORY}/releases/latest/download/module.json`);
    assert.equal(prepared.download, `https://github.com/${REPOSITORY}/releases/download/${TAG}/${ZIP_NAME}`);
    assert.equal(prepared.id, MANIFEST.id);
    assert.deepEqual(prepared.compatibility, MANIFEST.compatibility);
  });

  it("gives Foundry this release's own manifest URL and the module's compatibility", () => {
    const request = foundryReleaseRequest(MANIFEST, { repository: REPOSITORY, tag: TAG, dryRun: true });
    assert.deepEqual(request, {
      id: MANIFEST.id,
      "dry-run": true,
      release: {
        version: "1.2.3",
        manifest: `https://github.com/${REPOSITORY}/releases/download/${TAG}/module.json`,
        notes: `https://github.com/${REPOSITORY}/releases/tag/${TAG}`,
        compatibility: { minimum: MANIFEST.compatibility.minimum, verified: MANIFEST.compatibility.verified }
      }
    });
  });

  it("requires minimum and verified compatibility for Foundry", () => {
    assert.throws(() => foundryReleaseRequest({ id: "x" }, { repository: REPOSITORY, tag: TAG }), /compatibility/);
  });

  it("keeps module.json in the form Foundry saves it, which is also the form release zips use", () => {
    const text = MANIFEST_TEXT.replaceAll("\r\n", "\n");
    assert.equal(text, serializeManifest(MANIFEST), "module.json must be two-space JSON with no final newline");
    const prepared = prepareManifest(MANIFEST, { repository: "dineshm72/ahd-renown", tag: `v${MANIFEST.version}` });
    assert.equal(serializeManifest(prepared), text, "a release of the current version must not change module.json");
  });

  it("matches the repository and release links in module.json", () => {
    assert.equal(MANIFEST.manifest, releaseUrls("dineshm72/ahd-renown", "unused").latestManifest);
    const downloadTag = /\/releases\/download\/(v[^/]+)\//.exec(MANIFEST.download)?.[1];
    assert.ok(downloadTag, `module.json download URL "${MANIFEST.download}" names no release tag`);
    assert.equal(versionFromTag(downloadTag), MANIFEST.version,
      "module.json download URL must name its own version, or Foundry rewrites the symlinked module.json");
    assert.equal(MANIFEST.download, releaseUrls("dineshm72/ahd-renown", downloadTag).download);
  });

  describe("release check", () => {
    const READY_MANIFEST = { version: "1.2.3", download: `https://github.com/${REPOSITORY}/releases/download/${TAG}/${ZIP_NAME}` };
    const READY_CHANGELOG = "# Changelog\n\n## 1.2.3\n\n- Fixed something\n\n## 1.2.2\n\n- Older fix\n";

    it("accepts a matching module.json version and changelog section", () => {
      assert.doesNotThrow(() => checkRelease(TAG, { manifest: READY_MANIFEST, changelog: READY_CHANGELOG, repository: REPOSITORY }));
    });

    it("accepts a changelog heading with a title", () => {
      assert.ok(hasChangelogSection("## 1.2.3 – Milestone tracking\n", "1.2.3"));
      assert.ok(hasChangelogSection("## 1.2.3 - Fixes\n", "1.2.3"));
    });

    it("rejects headings for other versions or at other levels", () => {
      for ( const changelog of ["## 1.2.30\n", "## 11.2.3\n", "## 1.2.3.4\n", "## 1x2x3\n", "### 1.2.3\n", "# 1.2.3\n",
        "## Unreleased\n- 1.2.3\n", "Text ## 1.2.3\n", ""] ) {
        assert.equal(hasChangelogSection(changelog, "1.2.3"), false, JSON.stringify(changelog));
      }
    });

    it("finds the section anywhere in the changelog, whatever the line endings", () => {
      assert.ok(hasChangelogSection("# Changelog\r\n\r\n## 1.2.3\r\n\r\n- Fix\r\n", "1.2.3"));
    });

    it("reports a module.json version that doesn't match the tag", () => {
      assert.throws(() => checkRelease(TAG, { manifest: { ...READY_MANIFEST, version: "1.2.2" }, changelog: READY_CHANGELOG, repository: REPOSITORY }),
        /module\.json version is 1\.2\.2 but the tag is v1\.2\.3/);
    });

    it("reports a missing changelog section", () => {
      const changelog = "# Changelog\n\n## Unreleased\n\n- Fixed something\n\n## 1.2.2\n";
      assert.throws(() => checkRelease(TAG, { manifest: READY_MANIFEST, changelog, repository: REPOSITORY }), /CHANGELOG\.md has no "## 1\.2\.3"/);
    });

    it("reports a module.json download URL that isn't this release's zip", () => {
      const manifest = { ...READY_MANIFEST, download: `https://github.com/${REPOSITORY}/releases/download/v1.2.2/${ZIP_NAME}` };
      assert.throws(() => checkRelease(TAG, { manifest, changelog: READY_CHANGELOG, repository: REPOSITORY }),
        /module\.json download is .*v1\.2\.2.* but the release's zip is .*v1\.2\.3/);
    });

    it("rejects a malformed repository", () => {
      assert.throws(() => checkRelease(TAG, { manifest: READY_MANIFEST, changelog: READY_CHANGELOG, repository: undefined }),
        /must look like owner\/name/);
    });

    it("reports every problem at once", () => {
      assert.throws(() => checkRelease(TAG, { manifest: { version: "1.2.2" }, changelog: "", repository: REPOSITORY }),
        error => /module\.json version/.test(error.message) && /module\.json download/.test(error.message)
          && /CHANGELOG\.md has no/.test(error.message));
    });

    it("rejects a malformed tag before checking anything else", () => {
      assert.throws(() => checkRelease("1.2.3", { manifest: READY_MANIFEST, changelog: READY_CHANGELOG, repository: REPOSITORY }), /must look like/);
    });
  });
});
