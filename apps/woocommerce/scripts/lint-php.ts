import { readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..", "notra-for-woocommerce");
const files = [
  join(root, "notra-for-woocommerce.php"),
  ...readdirSync(join(root, "includes")).map((file) => join(root, "includes", file)),
];

let failed = false;
for (const file of files) {
  const result = Bun.spawnSync(["bunx", "@php-wasm/cli", "-l", file], { stdout: "pipe", stderr: "pipe" });
  const output = `${result.stdout}${result.stderr}`.trim();
  if (!output.includes("No syntax errors")) {
    failed = true;
    console.error(output);
  }
}
console.log(failed ? "PHP lint failed" : `PHP lint passed for ${files.length} files`);
process.exit(failed ? 1 : 0);
