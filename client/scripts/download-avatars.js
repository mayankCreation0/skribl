/**
 * Script to download Gartic Phone avatar SVGs
 * NOTE: These SVGs are property of Gartic Phone. 
 * Use only with permission or for personal/educational purposes.
 */

import https from 'https';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AVATAR_COUNT = 51; // Only 51 avatars exist on Gartic Phone
const BASE_URL = 'https://garticphone.com/images/avatar/';
const OUTPUT_DIR = path.join(__dirname, '../src/assets/avatars');

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function downloadSVG(id) {
  return new Promise((resolve, reject) => {
    const url = `${BASE_URL}${id}.svg`;
    const filePath = path.join(OUTPUT_DIR, `avatar-${id}.svg`);

    https.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download ${id}: ${response.statusCode}`));
        return;
      }

      const fileStream = fs.createWriteStream(filePath);
      response.pipe(fileStream);

      fileStream.on('finish', () => {
        fileStream.close();
        console.log(`✓ Downloaded avatar-${id}.svg`);
        resolve();
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

async function downloadAll() {
  console.log(`Downloading ${AVATAR_COUNT} avatars...`);
  
  for (let i = 0; i <1; i++) {
    try {
      await downloadSVG(i);
      // Small delay to be respectful to the server
      await new Promise(resolve => setTimeout(resolve, 200));
    } catch (error) {
      console.error(`✗ Error downloading avatar ${i}:`, error.message);
    }
  }
  
  console.log('\nDownload complete!');
}

downloadAll();

