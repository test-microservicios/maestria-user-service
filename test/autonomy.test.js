// Test: maestria-user-service must be a standalone polyrepo
// (service-autonomy spec, scenario "Independent service repo").
//
// Encodes the contract for slice3:
// - repo has its own Dockerfile, docker-compose.yml, CI workflow
// - proto loading is repo-local (contracts/ directory, not ../grpc-contracts)
// - JSON persistence (user_profiles.json, upgraded_roles.json) is preserved
// as a documented academic divergence
// - main.ts reads contracts from join(process.cwd(), 'contracts')
// - Dockerfile copies contracts/ -> /app/protos/
// - compose joins the external maestria_network from maestria-infra
//
// The polyrepo design states that each service repo is independently
// buildable and deployable. A monorepo-only file (e.g. ../grpc-contracts
// proto path) is a regression.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const FORBIDDEN_MONOREPO_HINTS = [
 '..',
 'grpc-contracts/..',
 '../grpc-contracts',
];

function readIfExists(p) {
 if (!fs.existsSync(p)) return null;
 return fs.readFileSync(p, 'utf8');
}

describe('maestria-user-service standalone autonomy', () => {
 describe('repo layout', () => {
 it('has its own Dockerfile at the repo root', () => {
 expect(fs.existsSync(path.join(ROOT, 'Dockerfile'))).toBe(true);
 });

 it('has its own docker-compose.yml at the repo root', () => {
 expect(fs.existsSync(path.join(ROOT, 'docker-compose.yml'))).toBe(true);
 });

 it('has a CI workflow under .github/workflows/ci.yml', () => {
 expect(fs.existsSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'))).toBe(true);
 });

 it('has its own README at the repo root', () => {
 expect(fs.existsSync(path.join(ROOT, 'README.md'))).toBe(true);
 });

 it('has a local contracts/ directory for proto consumption', () => {
 expect(fs.existsSync(path.join(ROOT, 'contracts'))).toBe(true);
 });
 });

 describe('proto consumption (grpc-contracts-distribution)', () => {
 it('contracts/ contains user.proto (the proto this service implements)', () => {
 expect(fs.existsSync(path.join(ROOT, 'contracts', 'user.proto'))).toBe(true);
 });

 it('contracts/ contains the generated index.ts from grpc-contracts', () => {
 expect(fs.existsSync(path.join(ROOT, 'contracts', 'index.ts'))).toBe(true);
 });
 });

 describe('runtime proto path is repo-local', () => {
 let mainTs;
 beforeAll(() => {
 mainTs = readIfExists(path.join(ROOT, 'src', 'main.ts'));
 });

 it('src/main.ts exists', () => {
 expect(mainTs).not.toBeNull();
 });

 it('src/main.ts uses join(process.cwd(), "contracts") as the default proto path', () => {
 expect(mainTs).toMatch(/join\s*\(\s*process\.cwd\(\)\s*,\s*['"]contracts['"]\s*\)/);
 });

 it('src/main.ts does NOT reference "../grpc-contracts" (monorepo-relative path)', () => {
 // Strips strings + comments to avoid false positives.
 const stripped = (mainTs || '').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
 for (const hint of FORBIDDEN_MONOREPO_HINTS) {
 expect(stripped).not.toContain(hint);
 }
 });
 });

 describe('Dockerfile is standalone (no monorepo prefix paths)', () => {
 let dockerfile;
 beforeAll(() => {
 dockerfile = readIfExists(path.join(ROOT, 'Dockerfile'));
 });

 it('Dockerfile exists', () => {
 expect(dockerfile).not.toBeNull();
 });

 it('Dockerfile does not COPY with monorepo prefix paths like user-service/package*.json', () => {
 // Old monorepo layout: COPY user-service/package*.json ./
 // Standalone: COPY package*.json ./
 expect(dockerfile).not.toMatch(/COPY\s+user-service\//);
 expect(dockerfile).not.toMatch(/COPY\s+\.\/user-service\//);
 });

 it('Dockerfile copies contracts/ to /app/protos/', () => {
 expect(dockerfile).toMatch(/COPY\s+contracts\/\s*\/app\/protos\//);
 });

 it('Dockerfile exposes50051 (user gRPC port)', () => {
 expect(dockerfile).toMatch(/EXPOSE\s+50051/);
 });
 });

 describe('docker-compose joins the external maestria_network', () => {
 let compose;
 beforeAll(() => {
 compose = readIfExists(path.join(ROOT, 'docker-compose.yml'));
 });

 it('docker-compose.yml exists', () => {
 expect(compose).not.toBeNull();
 });

 it('declares the external maestria_network', () => {
 expect(compose).toMatch(/maestria_network/);
 expect(compose).toMatch(/external:\s*true/);
 });

 it('attaches user-service to maestria_network', () => {
 expect(compose).toMatch(/user-service:[\s\S]*?networks:[\s\S]*?maestria_network/);
 });

 it('does NOT include sibling service blocks (catalog/media/enrollment/sales/api-gateway)', () => {
 const forbidden = ['catalog-service:', 'media-service:', 'enrollment-service:', 'sales-service:', 'api-gateway:'];
 for (const block of forbidden) {
 expect(compose).not.toMatch(new RegExp(block.replace('-', '\\-')));
 }
 });
 });

 describe('documented JSON persistence divergence', () => {
 it('user_profiles.json is committed to the repo', () => {
 expect(fs.existsSync(path.join(ROOT, 'user_profiles.json'))).toBe(true);
 });

 it('upgraded_roles.json is committed to the repo', () => {
 expect(fs.existsSync(path.join(ROOT, 'upgraded_roles.json'))).toBe(true);
 });

 let readme;
 beforeAll(() => {
 readme = readIfExists(path.join(ROOT, 'README.md'));
 });

 it('README exists', () => {
 expect(readme).not.toBeNull();
 });

 it('README explicitly documents the JSON persistence divergence', () => {
 expect(readme).toMatch(/JSON/i);
 expect(readme).toMatch(/persistence/i);
 expect(readme).toMatch(/documented/i);
 expect(readme).toMatch(/academic/i);
 });

 it('README explains this is an academic exception, not a regression', () => {
 expect(readme).toMatch(/exception/i);
 });
 });
});
