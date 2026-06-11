// Test: the local contracts/ directory in maestria-user-service must be
// a byte-equal copy of the corresponding .proto from maestria-grpc-contracts.
// This is a defensive gate against the local copy silently drifting from
// the source of truth (the grpc-contracts repo).
//
// The drift gate in maestria-grpc-contracts' own CI (`git diff --exit-code
// index.ts`) covers the index.ts case. This test covers the per-service
// case: each polyrepo service must track the contracts repo's .proto files
// exactly.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const GRPC_CONTRACTS = path.resolve(ROOT, '..', 'maestria-grpc-contracts');

describe('maestria-user-service contracts/ sync with maestria-grpc-contracts', () => {
 it('the local contracts/user.proto is a byte-equal copy of the source', () => {
 const localPath = path.join(ROOT, 'contracts', 'user.proto');
 const sourcePath = path.join(GRPC_CONTRACTS, 'user.proto');

 // Skip silently if grpc-contracts is not present in this checkout. The
 // enforcement happens in CI which always has the sibling repo.
 if (!fs.existsSync(sourcePath)) {
 return;
 }

 const local = fs.readFileSync(localPath, 'utf8');
 const source = fs.readFileSync(sourcePath, 'utf8');
 expect(local).toBe(source);
 });

 it('the local contracts/index.ts is a byte-equal copy of the source', () => {
 const localPath = path.join(ROOT, 'contracts', 'index.ts');
 const sourcePath = path.join(GRPC_CONTRACTS, 'index.ts');

 if (!fs.existsSync(sourcePath)) {
 return;
 }

 const local = fs.readFileSync(localPath, 'utf8');
 const source = fs.readFileSync(sourcePath, 'utf8');
 expect(local).toBe(source);
 });
});
