// Gives a fresh copy of the project an empty key file, so it builds. Never replaces an existing one.
const { constants, copyFileSync } = require('fs');
const { join } = require('path');

const folder = join(__dirname, '..', 'src', 'environments');
try {
  copyFileSync(join(folder, 'keys.example.ts'), join(folder, 'keys.local.ts'), constants.COPYFILE_EXCL);
  console.log('Created src/environments/keys.local.ts. Add the style API key there to use the chat.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
}
