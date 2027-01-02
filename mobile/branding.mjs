import sharp from "sharp";
import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const logo = "../public/chess.svg";
for (const root of ["android/app/src/main/res", "ios/App/App/Assets.xcassets"]) {
  for (const name of await readdir(root, { recursive: true })) {
    if (!name.endsWith(".png")) continue;
    const file = join(root, name);
    const { width, height } = await sharp(file).metadata();
    const fraction = name.includes("splash") ? 0.23 : name.includes("foreground") ? 0.68 : 1;
    const size = Math.round(Math.min(width, height) * fraction);
    const icon = await sharp(logo, { density: 600 }).resize(size).png().toBuffer();
    const png = await sharp({ create: { width, height, channels: 3, background: "#142b49" } })
      .composite([{ input: icon }]).removeAlpha().png().toBuffer();
    await writeFile(file, png);
  }
}
