const r = require(process.argv[2]);
for (const x of r) console.log(x.no, x.timing, x.kind, x.err || x.stuck || (x.manual && x.manual[0]) || '');
