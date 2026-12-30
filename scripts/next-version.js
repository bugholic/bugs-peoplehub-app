/**
 * Picks the version of the next Android release and writes it into app.json.
 * Used by .github/workflows/release-eas.yml.
 *
 *   node scripts/next-version.js 1.0.11             last published version -> writes and prints 1.0.12
 *   node scripts/next-version.js --at-least 1.0.12  raises app.json to 1.0.12 unless it is already higher
 *
 * If app.json is already ahead of the published version (raised by hand for a minor or major release), it is used
 * as it is. Minor and patch stop at 99 because of the versionCode formula in app.config.js, so 1.0.99 -> 1.1.0.
 */
const fs = require('fs');
const path = require('path');

const APP_JSON = path.join(__dirname, '..', 'app.json');

function parse(version) {
  const m = /^(\d+)\.(\d{1,2})\.(\d{1,2})$/.exec(version ?? '');
  if (!m) throw new Error(`Expected MAJOR.MINOR.PATCH, got "${version}"`);
  return m.slice(1).map(Number);
}

const code = (version) => parse(version).reduce((sum, part) => sum * 100 + part, 0);

function increment(version) {
  let [major, minor, patch] = parse(version);
  if (++patch > 99) [minor, patch] = [minor + 1, 0];
  if (minor > 99) [major, minor] = [major + 1, 0];
  return [major, minor, patch].join('.');
}

const nextVersion = (current, published) => (code(current) > code(published) ? current : increment(published));

function main([first, second]) {
  const source = fs.readFileSync(APP_JSON, 'utf8');
  const current = JSON.parse(source).expo.version;
  const next = first === '--at-least' ? (code(current) > code(second) ? current : second) : nextVersion(current, first);
  // Replace only the value, so the file keeps its formatting.
  const updated = source.replace(/("version"\s*:\s*")[^"]*"/, (_, prefix) => `${prefix}${next}"`);
  if (JSON.parse(updated).expo.version !== next) throw new Error('Could not update expo.version in app.json');
  if (updated !== source) fs.writeFileSync(APP_JSON, updated);
  console.log(next);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { increment, nextVersion };
