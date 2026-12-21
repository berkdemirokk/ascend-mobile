// Upstream version is locked by npm ci. Do not modify vendor sources.
function verifyForgePatch() {
  const version = require('node-forge/package.json').version;
  if (version !== '1.4.5') throw new Error('Unexpected node-forge version ' + version);
}
if (require.main === module) verifyForgePatch();
module.exports = { verifyForgePatch };
