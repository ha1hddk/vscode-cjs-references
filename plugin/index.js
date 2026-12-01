'use strict';
/**
 * Plugin tsserver: bù "Find All References" cho hàm CommonJS xuất kiểu `module.exports = { tenHam }`.
 * Language service của TypeScript không lần tham chiếu qua kiểu xuất này (từ chỗ khai báo chỉ ra chính tệp đó, từ chỗ
 * gọi ra rỗng), nhưng Go to Definition từ chỗ gọi vẫn đúng. Plugin dựa vào đó: tìm mọi chỗ có cùng tên trong project,
 * giữ chỗ nào mà Go to Definition dẫn về đúng chỗ khai báo.
 *
 * Với tệp JavaScript, danh sách chỉ giữ chỗ dùng: bỏ dòng khai báo (kể cả dòng `module.exports`) và bỏ tệp test.
 * VS Code gửi cùng một yêu cầu cho Shift+F12 và cho F12 bấm ngay tại chỗ khai báo, nên cả hai đều ra chỗ dùng.
 */
function init({ typescript: ts }) {
  function create(info) {
    const ls = info.languageService;
    const proxy = Object.create(null);
    for (const key of Object.keys(ls)) proxy[key] = (...args) => ls[key](...args);

    // Chỗ khai báo thật của tên tại vị trí (đi qua alias của require).
    function declarationsAt(fileName, position) {
      return (ls.getDefinitionAtPosition(fileName, position) || []).filter((d) => !d.fileName.includes('/node_modules/'));
    }
    function sameSpan(a, b) {
      return a.fileName === b.fileName && a.textSpan.start === b.textSpan.start;
    }
    function extraReferences(fileName, position) {
      if (!/\.(c|m)?jsx?$/.test(fileName)) return [];
      const program = ls.getProgram();
      const source = program.getSourceFile(fileName);
      if (!source) return [];
      const token = ts.getTokenAtPosition ? ts.getTokenAtPosition(source, position) : null;
      const name = token && ts.isIdentifier(token) ? token.text : null;
      if (!name) return [];
      const targets = declarationsAt(fileName, position);
      if (targets.length === 0) return [];
      const found = [];
      for (const file of program.getSourceFiles()) {
        if (file.isDeclarationFile || file.fileName.includes('/node_modules/')) continue;
        const text = file.text;
        let index = text.indexOf(name);
        while (index !== -1) {
          const before = text.charCodeAt(index - 1); const after = text.charCodeAt(index + name.length);
          const isWord = (c) => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36;
          if (!isWord(before) && !isWord(after)) {
            const defs = declarationsAt(file.fileName, index);
            if (defs.some((d) => targets.some((t) => sameSpan(d, t)))) {
              const isDefinition = targets.some((t) => t.fileName === file.fileName && t.textSpan.start === index);
              found.push({ fileName: file.fileName, textSpan: { start: index, length: name.length }, isWriteAccess: false, isDefinition });
            }
          }
          index = text.indexOf(name, index + name.length);
        }
      }
      return found;
    }
    const TEST_FILE = /(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[cm]?jsx?$/;
    const isJavaScript = (fileName) => /\.(c|m)?jsx?$/.test(fileName);
    // Tên nằm trong `module.exports = { ten }` hoặc `module.exports.ten = …` / `exports.ten = …`: chỗ xuất, không phải chỗ dùng.
    function isExportEntry(r) {
      const source = ls.getProgram().getSourceFile(r.fileName);
      const token = source && ts.getTokenAtPosition(source, r.textSpan.start);
      if (!token) return false;
      const isModuleExports = (node) => node && node.getText(source).replace(/\s+/g, '') === 'module.exports';
      const parent = token.parent;
      if (parent && (ts.isShorthandPropertyAssignment(parent) || (ts.isPropertyAssignment(parent) && parent.name === token))) {
        const objectLiteral = parent.parent;
        const assignment = objectLiteral && objectLiteral.parent;
        return !!(assignment && ts.isBinaryExpression(assignment) && assignment.right === objectLiteral && isModuleExports(assignment.left));
      }
      if (parent && ts.isPropertyAccessExpression(parent) && parent.name === token) {
        const owner = parent.expression.getText(source).replace(/\s+/g, '');
        const assignment = parent.parent;
        return (owner === 'module.exports' || owner === 'exports') && ts.isBinaryExpression(assignment) && assignment.left === parent;
      }
      return false;
    }
    const isUsage = (r) => !r.isDefinition && !TEST_FILE.test(r.fileName) && !isExportEntry(r);
    function merge(base, extra) {
      const seen = new Set((base || []).map((r) => r.fileName + ':' + r.textSpan.start));
      return [...(base || []), ...extra.filter((r) => !seen.has(r.fileName + ':' + r.textSpan.start))];
    }

    proxy.getReferencesAtPosition = (fileName, position) => {
      const all = merge(ls.getReferencesAtPosition(fileName, position), extraReferences(fileName, position));
      if (!isJavaScript(fileName)) return all;
      // getReferencesAtPosition không đánh dấu chỗ khai báo: so với Go to Definition để bỏ.
      const targets = declarationsAt(fileName, position);
      return all.filter((r) => isUsage(r) && !targets.some((t) => sameSpan(t, r)));
    };
    proxy.findReferences = (fileName, position) => {
      const groups = ls.findReferences(fileName, position) || [];
      const extra = extraReferences(fileName, position);
      if (extra.length === 0) return groups;
      if (groups.length === 0) {
        const def = declarationsAt(fileName, position)[0];
        if (!def) return groups;
        return [{ definition: { ...def, displayParts: [{ text: def.name || '', kind: 'text' }] }, references: extra }];
      }
      groups[0].references = merge(groups[0].references, extra);
      return groups;
    };
    const findReferencesWithExtra = proxy.findReferences;
    proxy.findReferences = (fileName, position) => {
      const groups = findReferencesWithExtra(fileName, position);
      if (!groups || !isJavaScript(fileName)) return groups;
      return groups.map((group) => ({ ...group, references: group.references.filter(isUsage) })).filter((group) => group.references.length > 0);
    };
    return proxy;
  }
  return { create };
}
module.exports = init;
