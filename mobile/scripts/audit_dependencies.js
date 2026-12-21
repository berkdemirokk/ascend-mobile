const { spawnSync } = require('node:child_process');
const { verifyDependencyBehavior } = require('./security_dependency_tests');

// Inspect advisory roots, not the duplicated npm meta-vulnerability dependents.
function assessAudit(report) {
  if (!report || report.error || !report.vulnerabilities) throw new Error('npm audit did not return a valid report');
  const blocking = [];
  const visit = (name, visited = new Set()) => {
    if (visited.has(name)) return;
    visited.add(name);
    const finding = report.vulnerabilities[name];
    if (!finding) throw new Error(`Missing audit dependency ${name}`);
    if (!finding.via?.length && ['high', 'critical'].includes(finding.severity)) blocking.push(name);
    for (const via of finding.via || []) {
      if (typeof via === 'string') { visit(via, visited); continue; }
      if (!['high', 'critical'].includes(via.severity)) continue;
      blocking.push(`${name}: ${via.title || via.url}`);
    }
  };
  Object.keys(report.vulnerabilities).forEach((name) => visit(name));
  return { blocking: [...new Set(blocking)] };
}

if (require.main === module) {
  const result = spawnSync('npm audit --omit=dev --json', { shell: true, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  if (result.error || result.status === null || result.status > 1) throw new Error(result.stderr || 'npm audit failed');
  const report = JSON.parse(result.stdout);
  const { blocking } = assessAudit(report);
  verifyDependencyBehavior();
  if (blocking.length) throw new Error(`Unmitigated high/critical advisories:\n${blocking.join('\n')}`);
  console.log('[security] No unmitigated high/critical dependency advisories');
}
module.exports = { assessAudit };
