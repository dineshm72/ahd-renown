import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  foundryReleaseRequest, prepareManifest, releaseUrls, versionFromTag, ZIP_NAME
} from "../../tools/release.mjs";

const REPOSITORY = "owner/ahd-renown";
const TAG = "v1.2.3";
const MANIFEST = JSON.parse(await readFile(new URL("../../module.json", import.meta.url), "utf8"));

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

  it("matches the repository and release links in module.json", () => {
    assert.equal(MANIFEST.manifest, releaseUrls("dineshm72/ahd-renown", "unused").latestManifest);
    assert.equal(MANIFEST.download, releaseUrls("dineshm72/ahd-renown", `v${MANIFEST.version}`).download);
  });
});
