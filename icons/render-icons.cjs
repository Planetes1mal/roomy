'use strict';

const fs = require('node:fs');
const path = require('node:path');
const sharp = require(process.argv[2] || 'sharp');

const iconDirectory = __dirname;

async function renderIcons() {
    const master = fs.readFileSync(path.join(iconDirectory, 'icon.svg'));
    const small = fs.readFileSync(path.join(iconDirectory, 'icon16.svg'));

    await sharp(small).png().toFile(path.join(iconDirectory, 'icon16.png'));
    await sharp(master, { density: 288 })
        .extract({ left: 64, top: 64, width: 384, height: 384 })
        .resize(40, 40)
        .extend({ top: 4, bottom: 4, left: 4, right: 4, background: '#00000000' })
        .png().toFile(path.join(iconDirectory, 'icon48.png'));
    await sharp(master).png().toFile(path.join(iconDirectory, 'icon128.png'));

    for (const size of [16, 48, 128]) {
        const file = path.join(iconDirectory, `icon${size}.png`);
        const metadata = await sharp(file).metadata();
        console.log(`${path.basename(file)}: ${metadata.width}x${metadata.height}, ${metadata.channels} channels`);
    }
}

renderIcons().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
