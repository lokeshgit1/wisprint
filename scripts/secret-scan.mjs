import fs from "node:fs";
import path from "node:path";

const STATIC_DIR = path.resolve(process.cwd(), ".next", "static");

const FORBIDDEN_PATTERNS = [
  { name: "Supabase service role / secret key", regex: /\bsb_secret_[A-Za-z0-9_-]{10,}/g },
  { name: "Clerk live/test secret key", regex: /\bsk_(live|test)_[A-Za-z0-9]{16,}/g },
  { name: "Clerk webhook secret", regex: /\bwhsec_[A-Za-z0-9+/=]{16,}/g },
  { name: "Private key PEM", regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
];

const secretValue = process.env.SUPABASE_SECRET_KEY;

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (entry.isFile() && /\.(js|mjs|css|json|txt|html)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

if (!fs.existsSync(STATIC_DIR)) {
  console.error(`secret-scan: build output not found at ${STATIC_DIR}. Run "pnpm build" first.`);
  process.exit(1);
}

const files = walkFiles(STATIC_DIR);
const findings = [];

for (const file of files) {
  const content = fs.readFileSync(file, "utf8");
  for (const { name, regex } of FORBIDDEN_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(content)) {
      findings.push({ file: path.relative(process.cwd(), file), reason: name });
    }
  }
  if (secretValue && secretValue.length >= 16 && content.includes(secretValue)) {
    findings.push({
      file: path.relative(process.cwd(), file),
      reason: "SUPABASE_SECRET_KEY literal found in client bundle",
    });
  }
}

if (findings.length > 0) {
  console.error("secret-scan FAILED! Sensitive patterns found in .next/static:");
  for (const finding of findings) {
    console.error(` - ${finding.file}: ${finding.reason}`);
  }
  process.exit(1);
}

console.log(`secret-scan passed (${files.length} static files checked).`);
