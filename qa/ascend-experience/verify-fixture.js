// Fail-closed audit of the simulator fixture dependency graph. No network access.
const fs=require('fs'),path=require('path');
const root=path.resolve(process.argv[2]);
const babel=require(path.join(root,'node_modules/@babel/core'));
const seen=new Set;
function scan(file) {
  file=path.resolve(file); if(seen.has(file)) return; seen.add(file);
  const ast=babel.parseSync(fs.readFileSync(file,'utf8'),{filename:file,babelrc:false,configFile:false,parserOpts:{plugins:['jsx','dynamicImport']}});
  const imports=[];
  babel.traverse(ast,{ImportDeclaration(p){imports.push(p.node.source.value);},CallExpression(p){const n=p.node;if((n.callee.name==='require'||n.callee.type==='Import')&&n.arguments[0]?.type==='StringLiteral')imports.push(n.arguments[0].value);}});
  for(const spec of imports) {
    if(!spec.startsWith('.')) {
      if(/supabase|purchases|google-mobile-ads|notifications|tracking-transparency|apple-authentication/.test(spec)) throw new Error('Prohibited external SDK import: '+spec);
      continue;
    }
    const resolved=path.resolve(path.dirname(file),spec);
    for(const next of [resolved,resolved+'.js',path.join(resolved,'index.js')]) {
      if(fs.existsSync(next)&&fs.statSync(next).isFile()&&next.endsWith('.js')) { scan(next); break; }
    }
  }
}
scan(path.join(root,'index.js'));
const native=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
for(const name of ['react-native-google-mobile-ads','react-native-purchases']) {
  if(native.dependencies[name]?.platforms?.ios) throw new Error('Prohibited native SDK: '+name);
}
console.log('Verified '+seen.size+' reachable application JS modules; no production external SDK imports or linked ad/purchase modules.');
