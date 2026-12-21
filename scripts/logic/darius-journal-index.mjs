/**
 * @typedef {object} IndexLocation
 * @property {string} uuid   UUID of the room page, with a `#anchor` when the section was found.
 * @property {string} label  Link text.
 */

/**
 * @typedef {object} IndexRow
 * @property {string} pageUuid                    UUID of the journal page being located.
 * @property {ReadonlyArray<IndexLocation>} locations  Where it is found; empty when the adventure does not say.
 */

/**
 * Escape text for inclusion in HTML.
 * @param {string} text
 * @returns {string}
 */
function escapeHtml(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;");
}

/**
 * Build a content link. Characters that would end the enricher's UUID or label early are not allowed.
 * @param {string} uuid
 * @param {string} [label]  Omitted to let Foundry show the linked document's name.
 * @returns {string}
 */
export function contentLink(uuid, label) {
  if ( /[\[\]{}]/.test(uuid) ) throw new Error(`Invalid UUID for a content link: "${uuid}"`);
  if ( label === undefined ) return `@UUID[${uuid}]`;
  if ( /[{}]/.test(label) ) throw new Error(`Invalid content link label: "${label}"`);
  return `@UUID[${uuid}]{${escapeHtml(label)}}`;
}

/**
 * Build the HTML of the index page: a table with one row per journal page, linking the page and each place it is
 * found. Page links have no label, so Foundry shows each page's current name.
 * @param {object} options
 * @param {ReadonlyArray<IndexRow>} options.rows  Rows in display order.
 * @param {string} options.intro                   Localized introduction paragraph.
 * @param {string} options.pageHeading             Localized header of the page column.
 * @param {string} options.locationHeading         Localized header of the location column.
 * @param {string} options.unknownLocation         Localized text for a page the adventure does not place.
 * @returns {string}
 */
export function buildDariusIndexContent({ rows, intro, pageHeading, locationHeading, unknownLocation }) {
  const body = rows.map(({ pageUuid, locations }) => {
    const where = locations.length
      ? locations.map(location => contentLink(location.uuid, location.label)).join("<br>")
      : `<em>${escapeHtml(unknownLocation)}</em>`;
    return `<tr><td>${contentLink(pageUuid)}</td><td>${where}</td></tr>`;
  }).join("");
  return `<p>${escapeHtml(intro)}</p><table><thead><tr><th>${escapeHtml(pageHeading)}</th>`
    + `<th>${escapeHtml(locationHeading)}</th></tr></thead><tbody>${body}</tbody></table>`;
}
