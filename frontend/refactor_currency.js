import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pagesDir = path.join(__dirname, 'src', 'pages');

const files = fs.readdirSync(pagesDir).filter(f => f.endsWith('.jsx'));

for (const file of files) {
    const filePath = path.join(pagesDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    let changed = false;

    // We must replace formatMontant and any trailing " DH".
    // Since AST parsing is not available we use simple regexes
    const funcRegex = /const formatMontant = [^;]+;\n/g;
    if (funcRegex.test(content)) {
        content = content.replace(funcRegex, '');
        changed = true;
    }
    
    // For multiline
    const multiRegex = /const formatMontant = \([^)]*\) => \{\s+(?:[^}]+\s+)*\};\n/g;
    if (multiRegex.test(content)) {
        content = content.replace(multiRegex, '');
        changed = true;
    }

    if (content.includes('DH')) {
        // Find {formatMontant(x)} DH -> {formatMontant(x)}
        content = content.replace(/\{formatMontant\(([^}]+)\)\}\s*DH/g, '{formatMontant($1)}');
        // Find formatMontant(x) + " DH" -> formatMontant(x)
        content = content.replace(/formatMontant\(([^)]+)\)\s*\+\s*['"]\s*DH['"]/g, 'formatMontant($1)');
        // Find `${formatMontant(x)} DH` -> `${formatMontant(x)}`
        content = content.replace(/\$\{formatMontant\(([^}]+)\)\}\s*DH/g, '${formatMontant($1)}');
        changed = true;
    }

    if (changed) {
        if (!content.includes('import { formatMontant')) {
            let lastImportIndex = content.lastIndexOf('import ');
            let insertPos = content.indexOf('\n', lastImportIndex) + 1;
            let impLine = `import { formatMontant } from '../utils/formatters';\n`;
            content = content.slice(0, insertPos) + impLine + content.slice(insertPos);
        }
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Updated ${file}`);
    }
}
