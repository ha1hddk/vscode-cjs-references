'use strict';
/**
 * Plugin tsserver: bù "Find All References" cho hàm CommonJS xuất kiểu `module.exports = { tenHam }`.
 * Language service của TypeScript không lần tham chiếu qua kiểu xuất này (từ chỗ khai báo chỉ ra chính tệp đó, từ chỗ
 * gọi ra rỗng), nhưng Go to Definition từ chỗ gọi vẫn đúng. Plugin dựa vào đó: tìm mọi chỗ có cùng tên trong project,
 * giữ chỗ nào mà Go to Definition dẫn về đúng chỗ khai báo.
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
              found.push({ fileName: file.fileName, textSpan: { start: index, length: name.length }, isWriteAccess: false, isDefinition: false });
            }
          }
          index = text.indexOf(name, index + name.length);
        }
      }
      return found;
    }
    function merge(base, extra) {
      const seen = new Set((base || []).map((r) => r.fileName + ':' + r.textSpan.start));
      return [...(base || []), ...extra.filter((r) => !seen.has(r.fileName + ':' + r.textSpan.start))];
    }

    proxy.getReferencesAtPosition = (fileName, position) => merge(ls.getReferencesAtPosition(fileName, position), extraReferences(fileName, position));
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
    return proxy;
  }
  return { create };
}
module.exports = init;
